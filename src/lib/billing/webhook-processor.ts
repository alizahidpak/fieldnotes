import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/admin";
import { isSeededDemoEmail } from "@/lib/auth/demo";
import type { NormalizedBillingEvent } from "@/lib/billing/provider";
import type { PaidTier, SubscriptionStatus } from "@/lib/domain/access";

export type WebhookProcessOutcome =
  | "processed"
  | "ignored_duplicate"
  | "ignored_stale"
  | "failed";

export interface WebhookProcessResult {
  status: WebhookProcessOutcome;
  eventId: string;
  error?: string;
}

/**
 * Applies a verified, normalized billing event to `subscriptions` and logs it to `billing_events`.
 * Guarantees:
 * - Idempotency via unique `billing_events.event_id`
 * - Out-of-order safety via `occurred_at > subscriptions.last_event_at`
 * - Preserves original `past_due_since` on repeated past_due events so grace windows cannot be reset
 */
export async function processNormalizedBillingEvent(
  event: NormalizedBillingEvent
): Promise<WebhookProcessResult> {
  const admin = createServiceRoleClient();

  // 1. Idempotency check
  const { data: existingEvent } = await admin
    .from("billing_events")
    .select("id")
    .eq("event_id", event.eventId)
    .maybeSingle();

  if (existingEvent) {
    return { status: "ignored_duplicate", eventId: event.eventId };
  }

  async function recordAudit(
    status: WebhookProcessOutcome,
    errorMessage: string | null = null
  ) {
    const { error: insertErr } = await admin.from("billing_events").insert({
      provider: event.provider,
      event_id: event.eventId,
      type: event.rawType || event.type,
      occurred_at: event.occurredAt,
      payload_hash: event.payloadHash,
      status,
      error: errorMessage,
      processed_at: new Date().toISOString(),
    });

    // Unique violation on concurrent duplicate delivery -> treat cleanly as duplicate
    if (insertErr && insertErr.code === "23505") {
      return "ignored_duplicate" as const;
    }
    return status;
  }

  if (event.type === "ignored") {
    const recorded = await recordAudit("processed", null);
    return { status: recorded, eventId: event.eventId };
  }

  try {
    // 2. Resolve target user_id
    let userId = event.userId;

    if (!userId && event.providerSubscriptionId) {
      const { data: subByProviderId } = await admin
        .from("subscriptions")
        .select("user_id")
        .eq("provider_subscription_id", event.providerSubscriptionId)
        .maybeSingle();
      userId = subByProviderId?.user_id ?? null;
    }

    if (!userId && event.providerCustomerId) {
      const { data: subByCustomer } = await admin
        .from("subscriptions")
        .select("user_id")
        .eq("provider_customer_id", event.providerCustomerId)
        .maybeSingle();
      userId = subByCustomer?.user_id ?? null;
    }

    if (!userId && event.customerEmail) {
      const { data: profileByEmail } = await admin
        .from("profiles")
        .select("id")
        .ilike("email", event.customerEmail)
        .maybeSingle();
      userId = profileByEmail?.id ?? null;
    }

    if (!userId) {
      const msg = "Could not map webhook customer to any Fieldnotes user.";
      await recordAudit("failed", msg);
      return { status: "failed", eventId: event.eventId, error: msg };
    }

    // Protect the 4 fixed seeded demo accounts from being overwritten by external webhooks
    const { data: targetProfile } = await admin
      .from("profiles")
      .select("email")
      .eq("id", userId)
      .maybeSingle();

    if (isSeededDemoEmail(targetProfile?.email)) {
      const recorded = await recordAudit(
        "ignored_stale",
        "Seeded demo account tiers are locked to preserve consistent demo lock states."
      );
      return { status: recorded, eventId: event.eventId };
    }

    // 3. Load current subscription row for out-of-order & state continuity checks
    const { data: existingSub } = await admin
      .from("subscriptions")
      .select(
        "id, user_id, tier, status, provider_customer_id, provider_subscription_id, current_period_end, ends_at, past_due_since, last_event_at"
      )
      .eq("user_id", userId)
      .maybeSingle();

    const incomingMs = Date.parse(event.occurredAt);
    const existingMs = existingSub?.last_event_at
      ? Date.parse(existingSub.last_event_at)
      : -Infinity;

    if (
      existingSub &&
      !Number.isNaN(incomingMs) &&
      !Number.isNaN(existingMs) &&
      incomingMs <= existingMs
    ) {
      const recorded = await recordAudit("ignored_stale", null);
      return { status: recorded, eventId: event.eventId };
    }

    // 4. Compute next subscription state
    const resolvedTier: PaidTier | null =
      event.tier ?? (existingSub?.tier as PaidTier | undefined) ?? null;

    if (!resolvedTier) {
      const msg = "Could not resolve subscription tier from product or existing row.";
      await recordAudit("failed", msg);
      return { status: "failed", eventId: event.eventId, error: msg };
    }

    let nextStatus: SubscriptionStatus =
      event.status ?? (existingSub?.status as SubscriptionStatus) ?? "active";
    let nextEndsAt: string | null =
      event.endsAt !== undefined ? event.endsAt : (existingSub?.ends_at ?? null);
    let nextPastDueSince: string | null = existingSub?.past_due_since ?? null;
    const nextPeriodEnd: string | null =
      event.currentPeriodEnd ?? existingSub?.current_period_end ?? null;

    if (
      event.type === "subscription.activated" ||
      event.type === "payment.succeeded"
    ) {
      nextStatus = event.status === "trialing" ? "trialing" : "active";
      nextPastDueSince = null;
      nextEndsAt = null;
    } else if (
      event.type === "subscription.past_due" ||
      event.type === "payment.failed"
    ) {
      nextStatus = "past_due";
      // Keep the FIRST failed payment timestamp so retries do not extend the grace period
      nextPastDueSince =
        existingSub?.past_due_since ?? event.pastDueSince ?? event.occurredAt;
    } else if (event.type === "subscription.canceled") {
      nextStatus = "canceled";
      nextEndsAt = event.endsAt ?? nextPeriodEnd ?? event.occurredAt;
    } else if (event.type === "subscription.updated") {
      if (nextStatus === "active" || nextStatus === "trialing") {
        nextPastDueSince = null;
      } else if (nextStatus === "past_due") {
        nextPastDueSince =
          existingSub?.past_due_since ?? event.pastDueSince ?? event.occurredAt;
      }
    }

    const nowIso = new Date().toISOString();

    const { error: upsertErr } = await admin.from("subscriptions").upsert(
      {
        user_id: userId,
        provider: event.provider,
        provider_customer_id:
          event.providerCustomerId ?? existingSub?.provider_customer_id ?? null,
        provider_subscription_id:
          event.providerSubscriptionId ??
          existingSub?.provider_subscription_id ??
          null,
        tier: resolvedTier,
        status: nextStatus,
        current_period_end: nextPeriodEnd,
        ends_at: nextEndsAt,
        past_due_since: nextPastDueSince,
        last_event_at: event.occurredAt,
        updated_at: nowIso,
      },
      { onConflict: "user_id" }
    );

    if (upsertErr) {
      await recordAudit("failed", upsertErr.message);
      return {
        status: "failed",
        eventId: event.eventId,
        error: upsertErr.message,
      };
    }

    const recorded = await recordAudit("processed", null);
    return { status: recorded, eventId: event.eventId };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown webhook processing error";
    await recordAudit("failed", message);
    return { status: "failed", eventId: event.eventId, error: message };
  }
}

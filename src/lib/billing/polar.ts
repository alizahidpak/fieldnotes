import "server-only";

import { createHash } from "node:crypto";
import {
  createPolar,
  webhooks,
  type Environment,
} from "@polar-sh/sdk/2026-10";
import type { PaidTier, SubscriptionStatus } from "@/lib/domain/access";
import {
  BillingConfigError,
  WebhookVerificationError,
  type BillingProvider,
  type CreateCheckoutInput,
  type GetPortalUrlInput,
  type NormalizedBillingEvent,
  type NormalizedBillingEventType,
} from "@/lib/billing/provider";

function getPolarEnvironment(): Environment {
  return process.env.POLAR_ENVIRONMENT === "production"
    ? "production"
    : "sandbox";
}

function getPolarClient() {
  const accessToken = process.env.POLAR_ACCESS_TOKEN;
  if (!accessToken) {
    throw new BillingConfigError(
      "POLAR_ACCESS_TOKEN is not configured in environment variables."
    );
  }
  return createPolar({
    accessToken,
    environment: getPolarEnvironment(),
  });
}

export function getProductIdForTier(tier: PaidTier): string {
  const map: Record<PaidTier, string | undefined> = {
    basic: process.env.POLAR_PRODUCT_BASIC,
    gold: process.env.POLAR_PRODUCT_GOLD,
    premium: process.env.POLAR_PRODUCT_PREMIUM,
  };
  const productId = map[tier];
  if (!productId) {
    throw new BillingConfigError(
      `Missing Polar product ID environment variable for tier "${tier}".`
    );
  }
  return productId;
}

export function resolveTierFromProduct(
  productId: string | null | undefined,
  metadata?: Record<string, unknown> | null
): PaidTier | null {
  if (productId) {
    if (productId === process.env.POLAR_PRODUCT_BASIC) return "basic";
    if (productId === process.env.POLAR_PRODUCT_GOLD) return "gold";
    if (productId === process.env.POLAR_PRODUCT_PREMIUM) return "premium";
  }

  const metaTier = metadata?.tier;
  if (metaTier === "basic" || metaTier === "gold" || metaTier === "premium") {
    return metaTier;
  }

  return null;
}

function isUsableSandboxEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  // Polar sandbox rejects synthetic .demo / @example.com domains at checkout.
  const lower = email.toLowerCase();
  if (lower.endsWith(".demo") || lower.endsWith("@example.com")) {
    return false;
  }
  return true;
}

function normalizeStatus(raw: string | null | undefined): SubscriptionStatus | null {
  switch (raw) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
      return "past_due";
    case "canceled":
    case "revoked":
      return "canceled";
    case "incomplete":
    case "incomplete_expired":
      return "incomplete";
    case "unpaid":
      return "unpaid";
    default:
      return null;
  }
}

function extractUserId(
  externalCustomerId: string | null | undefined,
  metadata: Record<string, unknown> | null | undefined
): string | null {
  if (typeof externalCustomerId === "string" && externalCustomerId.length > 0) {
    return externalCustomerId;
  }
  const metaUserId = metadata?.user_id;
  if (typeof metaUserId === "string" && metaUserId.length > 0) {
    return metaUserId;
  }
  return null;
}

export class PolarBillingProvider implements BillingProvider {
  readonly name = "polar";

  async createCheckout(
    input: CreateCheckoutInput
  ): Promise<{ checkoutId: string; url: string }> {
    const polar = getPolarClient();
    const productId = getProductIdForTier(input.tier);

    const checkout = await polar.checkouts.create({
      products: [productId],
      external_customer_id: input.userId,
      customer_email: isUsableSandboxEmail(input.userEmail)
        ? input.userEmail ?? undefined
        : undefined,
      metadata: {
        user_id: input.userId,
        tier: input.tier,
      },
      success_url: input.successUrl,
      return_url: input.returnUrl,
    });

    return {
      checkoutId: checkout.id,
      url: checkout.url,
    };
  }

  async getPortalUrl(input: GetPortalUrlInput): Promise<{ url: string }> {
    const polar = getPolarClient();

    const session = input.providerCustomerId
      ? await polar.customerSessions.create({
          customer_id: input.providerCustomerId,
          return_url: input.returnUrl,
        })
      : await polar.customerSessions.create({
          external_customer_id: input.userId,
          return_url: input.returnUrl,
        });

    return { url: session.customer_portal_url };
  }

  async cancel(subscriptionId: string, atPeriodEnd: boolean): Promise<void> {
    const polar = getPolarClient();
    if (atPeriodEnd) {
      await polar.subscriptions.update(subscriptionId, {
        cancel_at_period_end: true,
      });
    } else {
      await polar.subscriptions.revoke(subscriptionId);
    }
  }

  async changePlan(subscriptionId: string, tier: PaidTier): Promise<void> {
    const polar = getPolarClient();
    const productId = getProductIdForTier(tier);
    await polar.subscriptions.update(subscriptionId, {
      product_id: productId,
    });
  }

  async verifyAndParseWebhook(
    request: Request
  ): Promise<NormalizedBillingEvent> {
    const webhookSecret = process.env.POLAR_WEBHOOK_SECRET;
    if (!webhookSecret) {
      throw new BillingConfigError("POLAR_WEBHOOK_SECRET is not configured.");
    }

    const rawBody = await request.text();
    const webhookId = request.headers.get("webhook-id") ?? "";
    const webhookTimestamp = request.headers.get("webhook-timestamp") ?? "";
    const webhookSignature = request.headers.get("webhook-signature") ?? "";

    if (!webhookId || !webhookTimestamp || !webhookSignature) {
      throw new WebhookVerificationError(
        "Missing Standard Webhooks signature headers."
      );
    }

    let event: webhooks.WebhookPayload;
    try {
      event = await webhooks.validateEvent(
        rawBody,
        {
          "webhook-id": webhookId,
          "webhook-timestamp": webhookTimestamp,
          "webhook-signature": webhookSignature,
        },
        webhookSecret
      );
    } catch (error) {
      if (
        error instanceof webhooks.PolarWebhookVerificationError ||
        error instanceof webhooks.PolarWebhookError
      ) {
        throw new WebhookVerificationError(error.message);
      }
      if (error instanceof webhooks.PolarWebhookUnknownTypeError) {
        return {
          provider: this.name,
          eventId: webhookId,
          type: "ignored",
          rawType: "unknown",
          occurredAt: new Date().toISOString(),
          payloadHash: createHash("sha256").update(rawBody).digest("hex"),
          userId: null,
          customerEmail: null,
          providerCustomerId: null,
          providerSubscriptionId: null,
          tier: null,
          status: null,
          currentPeriodEnd: null,
          endsAt: null,
          pastDueSince: null,
        };
      }
      throw new WebhookVerificationError("Webhook signature verification failed.");
    }

    const payloadHash = createHash("sha256").update(rawBody).digest("hex");
    const occurredAt =
      typeof event.timestamp === "string"
        ? event.timestamp
        : new Date().toISOString();

    if (
      event.type === "subscription.active" ||
      event.type === "subscription.created" ||
      event.type === "subscription.updated" ||
      event.type === "subscription.canceled" ||
      event.type === "subscription.uncanceled" ||
      event.type === "subscription.revoked" ||
      event.type === "subscription.past_due"
    ) {
      const sub = event.data;
      const tier =
        resolveTierFromProduct(sub.product_id, sub.product?.metadata) ??
        resolveTierFromProduct(null, sub.metadata);
      const userId = extractUserId(sub.customer?.external_id, sub.metadata);

      let normalizedType: NormalizedBillingEventType = "subscription.updated";
      let status = normalizeStatus(sub.status);
      let endsAt: string | null = sub.ends_at ?? sub.ended_at ?? null;

      if (event.type === "subscription.active" || event.type === "subscription.uncanceled") {
        normalizedType = "subscription.activated";
        status = status ?? "active";
        endsAt = null;
      } else if (event.type === "subscription.past_due") {
        normalizedType = "subscription.past_due";
        status = "past_due";
      } else if (event.type === "subscription.revoked") {
        normalizedType = "subscription.canceled";
        status = "canceled";
        endsAt = sub.ended_at ?? occurredAt;
      } else if (event.type === "subscription.canceled") {
        normalizedType = "subscription.canceled";
        status = "canceled";
        endsAt = sub.ends_at ?? sub.current_period_end ?? occurredAt;
      } else if (sub.cancel_at_period_end) {
        normalizedType = "subscription.canceled";
        status = "canceled";
        endsAt = sub.ends_at ?? sub.current_period_end ?? null;
      }

      return {
        provider: this.name,
        eventId: webhookId,
        type: normalizedType,
        rawType: event.type,
        occurredAt,
        payloadHash,
        userId,
        customerEmail: sub.customer?.email ?? null,
        providerCustomerId: sub.customer_id ?? null,
        providerSubscriptionId: sub.id,
        tier,
        status,
        currentPeriodEnd: sub.current_period_end ?? null,
        endsAt,
        pastDueSince:
          (sub as { past_due_at?: string | null }).past_due_at ??
          (status === "past_due" ? occurredAt : null),
      };
    }

    if (event.type === "order.paid") {
      const order = event.data;
      const tier =
        resolveTierFromProduct(order.product_id, order.product?.metadata) ??
        resolveTierFromProduct(null, order.metadata);
      const userId = extractUserId(order.customer?.external_id, order.metadata);

      return {
        provider: this.name,
        eventId: webhookId,
        type: "payment.succeeded",
        rawType: event.type,
        occurredAt,
        payloadHash,
        userId,
        customerEmail: order.customer?.email ?? null,
        providerCustomerId: order.customer_id ?? null,
        providerSubscriptionId: order.subscription_id ?? null,
        tier,
        status: "active",
        currentPeriodEnd: null,
        endsAt: null,
        pastDueSince: null,
      };
    }

    return {
      provider: this.name,
      eventId: webhookId,
      type: "ignored",
      rawType: event.type,
      occurredAt,
      payloadHash,
      userId: null,
      customerEmail: null,
      providerCustomerId: null,
      providerSubscriptionId: null,
      tier: null,
      status: null,
      currentPeriodEnd: null,
      endsAt: null,
      pastDueSince: null,
    };
  }
}

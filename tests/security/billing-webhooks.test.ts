import { createHmac, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { config as loadEnv } from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { MS_PER_DAY } from "@/lib/domain/access";

vi.mock("server-only", () => ({}));

loadEnv({ path: path.resolve(process.cwd(), ".env.local"), override: true });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const TEST_WEBHOOK_SECRET = "whsec_dGVzdF90aWVybGluZV93ZWJob29rX3NlY3JldA==";

type TypedClient = SupabaseClient<Database>;

function signStandardWebhook(
  secret: string,
  webhookId: string,
  timestampSec: number,
  rawBody: string
): string {
  // Polar Standard Webhooks signs with HMAC-SHA256 using UTF-8 secret bytes (matching @polar-sh/sdk)
  const hmac = createHmac("sha256", Buffer.from(secret, "utf8"))
    .update(`${webhookId}.${timestampSec}.${rawBody}`)
    .digest("base64");
  return `v1,${hmac}`;
}

function buildWebhookRequest(
  rawBody: string,
  webhookId: string,
  signatureOverride?: string
): Request {
  const timestampSec = Math.floor(Date.now() / 1000);
  const signature =
    signatureOverride ??
    signStandardWebhook(TEST_WEBHOOK_SECRET, webhookId, timestampSec, rawBody);

  return new Request("http://localhost:3000/api/billing/webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "webhook-id": webhookId,
      "webhook-timestamp": String(timestampSec),
      "webhook-signature": signature,
    },
    body: rawBody,
  });
}

describe("Billing webhook security, idempotency, and lifecycle state machine", () => {
  let serviceClient: TypedClient;
  let POST: (request: Request) => Promise<Response>;
  let testUserId = "";
  const createdEventIds: string[] = [];

  beforeAll(async () => {
    vi.stubEnv("POLAR_WEBHOOK_SECRET", TEST_WEBHOOK_SECRET);
    ({ POST } = await import("@/app/api/billing/webhook/route"));

    serviceClient = createClient<Database>(
      SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const testEmail = `webhook-test-${randomUUID().slice(0, 8)}@fieldnotes.demo`;
    const { data: created, error } = await serviceClient.auth.admin.createUser({
      email: testEmail,
      password: "Webhook-Test-Password-2026!",
      email_confirm: true,
    });
    if (error || !created.user) {
      throw new Error(`Failed creating webhook test user: ${error?.message}`);
    }
    testUserId = created.user.id;
  });

  afterAll(async () => {
    if (createdEventIds.length > 0) {
      await serviceClient
        .from("billing_events")
        .delete()
        .in("event_id", createdEventIds);
    }
    if (testUserId) {
      await serviceClient.auth.admin.deleteUser(testUserId);
    }
    vi.unstubAllEnvs();
  });

  async function loadFixture(
    filename: string,
    mutate: (payload: Record<string, unknown>) => void
  ): Promise<string> {
    const raw = await readFile(
      path.resolve(process.cwd(), "tests/fixtures/polar", filename),
      "utf8"
    );
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    mutate(parsed);
    return JSON.stringify(parsed);
  }

  it("rejects invalid and missing webhook signatures with HTTP 401", async () => {
    const eventId = `msg_bad_sig_${randomUUID()}`;
    const body = await loadFixture("subscription.active.json", () => {});

    const badSigResponse = await POST(
      buildWebhookRequest(body, eventId, "v1,invalid_signature_bytes")
    );
    expect(badSigResponse.status).toBe(401);

    const missingHeadersResponse = await POST(
      new Request("http://localhost:3000/api/billing/webhook", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
      })
    );
    expect(missingHeadersResponse.status).toBe(401);

    const { data: auditRows } = await serviceClient
      .from("billing_events")
      .select("id")
      .eq("event_id", eventId);
    expect(auditRows).toEqual([]);
  });

  it("applies signed subscription.active and ignores replayed duplicate event_id", async () => {
    const t1 = new Date(Date.now() - 60_000).toISOString();
    const eventId = `msg_active_${randomUUID()}`;
    createdEventIds.push(eventId);

    const body = await loadFixture("subscription.active.json", (payload) => {
      payload.timestamp = t1;
      const data = payload.data as Record<string, unknown>;
      data.id = `sub_test_${testUserId.slice(0, 8)}`;
      data.product_id = process.env.POLAR_PRODUCT_GOLD;
      data.status = "active";
      data.metadata = { user_id: testUserId, tier: "gold" };
      const customer = data.customer as Record<string, unknown>;
      customer.external_id = testUserId;
    });

    const first = await POST(buildWebhookRequest(body, eventId));
    expect(first.status).toBe(200);
    const firstJson = (await first.json()) as { status: string };
    expect(firstJson.status).toBe("processed");

    const { data: sub } = await serviceClient
      .from("subscriptions")
      .select("tier, status, provider")
      .eq("user_id", testUserId)
      .single();
    expect(sub?.tier).toBe("gold");
    expect(sub?.status).toBe("active");
    expect(sub?.provider).toBe("polar");

    // Replay the exact same event_id -> idempotent acknowledgement, no duplicate row
    const replay = await POST(buildWebhookRequest(body, eventId));
    expect(replay.status).toBe(200);
    const replayJson = (await replay.json()) as { status: string };
    expect(replayJson.status).toBe("ignored_duplicate");
  });

  it("ignores out-of-order older webhook events so stale deliveries never overwrite newer state", async () => {
    const staleTimestamp = new Date(Date.now() - 3_600_000).toISOString();
    const staleEventId = `msg_stale_${randomUUID()}`;
    createdEventIds.push(staleEventId);

    const staleBody = await loadFixture("subscription.updated.json", (payload) => {
      payload.timestamp = staleTimestamp;
      const data = payload.data as Record<string, unknown>;
      data.id = `sub_test_${testUserId.slice(0, 8)}`;
      data.product_id = process.env.POLAR_PRODUCT_BASIC;
      data.status = "canceled";
      data.metadata = { user_id: testUserId, tier: "basic" };
      const customer = data.customer as Record<string, unknown>;
      customer.external_id = testUserId;
    });

    const response = await POST(buildWebhookRequest(staleBody, staleEventId));
    expect(response.status).toBe(200);
    const json = (await response.json()) as { status: string };
    expect(json.status).toBe("ignored_stale");

    // Subscription must remain active gold
    const { data: sub } = await serviceClient
      .from("subscriptions")
      .select("tier, status")
      .eq("user_id", testUserId)
      .single();
    expect(sub?.tier).toBe("gold");
    expect(sub?.status).toBe("active");
  });

  it("handles past_due grace window and canceled-until-period-end in SQL effective_tier()", async () => {
    const now = Date.now();
    const pastDueEventId = `msg_past_due_${randomUUID()}`;
    createdEventIds.push(pastDueEventId);

    const pastDueTime = new Date(now - 10_000).toISOString();
    const pastDueBody = await loadFixture(
      "subscription.updated.json",
      (payload) => {
        payload.type = "subscription.past_due";
        payload.timestamp = pastDueTime;
        const data = payload.data as Record<string, unknown>;
        data.id = `sub_test_${testUserId.slice(0, 8)}`;
        data.product_id = process.env.POLAR_PRODUCT_GOLD;
        data.status = "past_due";
        data.past_due_at = pastDueTime;
        data.metadata = { user_id: testUserId, tier: "gold" };
        const customer = data.customer as Record<string, unknown>;
        customer.external_id = testUserId;
      }
    );

    const res1 = await POST(buildWebhookRequest(pastDueBody, pastDueEventId));
    expect(res1.status).toBe(200);

    // Within 7-day grace window -> still gold in SQL
    const { data: tierDuringGrace } = await serviceClient.rpc("effective_tier", {
      p_user_id: testUserId,
      p_now: new Date(now + 3 * MS_PER_DAY).toISOString(),
    });
    expect(tierDuringGrace).toBe("gold");

    // After 7-day grace window -> drops to none in SQL
    const { data: tierAfterGrace } = await serviceClient.rpc("effective_tier", {
      p_user_id: testUserId,
      p_now: new Date(now + 8 * MS_PER_DAY).toISOString(),
    });
    expect(tierAfterGrace).toBe("none");

    // Now cancel at period end (ends 14 days in the future)
    const cancelEventId = `msg_cancel_${randomUUID()}`;
    createdEventIds.push(cancelEventId);
    const endsAt = new Date(now + 14 * MS_PER_DAY).toISOString();

    const cancelBody = await loadFixture(
      "subscription.canceled.json",
      (payload) => {
        payload.timestamp = new Date(now + 5_000).toISOString();
        const data = payload.data as Record<string, unknown>;
        data.id = `sub_test_${testUserId.slice(0, 8)}`;
        data.product_id = process.env.POLAR_PRODUCT_GOLD;
        data.status = "canceled";
        data.ends_at = endsAt;
        data.current_period_end = endsAt;
        data.metadata = { user_id: testUserId, tier: "gold" };
        const customer = data.customer as Record<string, unknown>;
        customer.external_id = testUserId;
      }
    );

    const res2 = await POST(buildWebhookRequest(cancelBody, cancelEventId));
    expect(res2.status).toBe(200);

    const { data: tierBeforeEnd } = await serviceClient.rpc("effective_tier", {
      p_user_id: testUserId,
      p_now: new Date(now + 10 * MS_PER_DAY).toISOString(),
    });
    expect(tierBeforeEnd).toBe("gold");

    const { data: tierAfterEnd } = await serviceClient.rpc("effective_tier", {
      p_user_id: testUserId,
      p_now: new Date(now + 15 * MS_PER_DAY).toISOString(),
    });
    expect(tierAfterEnd).toBe("none");
  });
});

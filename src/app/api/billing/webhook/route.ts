import { NextResponse } from "next/server";
import { getBillingProvider } from "@/lib/billing";
import {
  BillingConfigError,
  WebhookVerificationError,
} from "@/lib/billing/provider";
import { processNormalizedBillingEvent } from "@/lib/billing/webhook-processor";

/**
 * Public webhook endpoint authenticated strictly by Standard Webhooks cryptographic signature.
 * - Rejects invalid/missing signatures with HTTP 401.
 * - Idempotent on `webhook-id` via unique `billing_events.event_id`.
 * - Out-of-order safe via `occurred_at > subscriptions.last_event_at`.
 */
export async function POST(request: Request) {
  const provider = getBillingProvider();

  try {
    const normalized = await provider.verifyAndParseWebhook(request);
    const result = await processNormalizedBillingEvent(normalized);

    return NextResponse.json(
      {
        received: true,
        eventId: result.eventId,
        status: result.status,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof WebhookVerificationError) {
      return NextResponse.json(
        { received: false, error: error.message },
        { status: 401 }
      );
    }

    if (error instanceof BillingConfigError) {
      return NextResponse.json(
        { received: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { received: false, error: "Webhook processing failed" },
      { status: 500 }
    );
  }
}

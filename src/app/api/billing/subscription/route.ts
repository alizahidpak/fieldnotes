import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getBillingProvider } from "@/lib/billing";
import { BillingConfigError } from "@/lib/billing/provider";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("cancel"),
    atPeriodEnd: z.boolean().default(true),
  }),
  z.object({
    action: z.literal("change_plan"),
    tier: z.enum(["basic", "gold", "premium"]),
  }),
]);

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = actionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid subscription action payload." },
      { status: 400 }
    );
  }

  const { data: sub } = await supabase
    .from("subscriptions")
    .select("provider, provider_subscription_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!sub || sub.provider === "seeded" || !sub.provider_subscription_id) {
    return NextResponse.json(
      {
        error:
          "Seeded demo subscriptions are read-only. Complete a sandbox checkout to test live Polar upgrades and cancellations.",
      },
      { status: 400 }
    );
  }

  const provider = getBillingProvider();

  try {
    if (parsed.data.action === "cancel") {
      await provider.cancel(
        sub.provider_subscription_id,
        parsed.data.atPeriodEnd
      );
      return NextResponse.json({
        ok: true,
        message: parsed.data.atPeriodEnd
          ? "Cancellation scheduled at period end. Polar will sync the update via webhook."
          : "Subscription revoked. Polar will sync the update via webhook.",
      });
    }

    await provider.changePlan(sub.provider_subscription_id, parsed.data.tier);
    return NextResponse.json({
      ok: true,
      message: `Plan change to ${parsed.data.tier} submitted. Effective tier updates immediately on webhook delivery.`,
    });
  } catch (error) {
    if (error instanceof BillingConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    const message =
      error instanceof Error ? error.message : "Failed updating subscription";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isSeededDemoEmail } from "@/lib/auth/demo";
import { getBillingProvider } from "@/lib/billing";
import { BillingConfigError } from "@/lib/billing/provider";

const checkoutBodySchema = z.object({
  tier: z.enum(["basic", "gold", "premium"]),
});

function resolveAppUrl(request: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (configured) return configured;
  return request.nextUrl.origin;
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Sign in to start checkout." },
      { status: 401 }
    );
  }

  if (isSeededDemoEmail(user.email)) {
    return NextResponse.json(
      {
        error:
          "Seeded demo accounts have fixed tiers so every visitor sees accurate lock states. Create a free reader account on /login to test live Polar sandbox checkout.",
      },
      { status: 403 }
    );
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = checkoutBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Valid tier (basic, gold, or premium) is required." },
      { status: 400 }
    );
  }

  const appUrl = resolveAppUrl(request);
  const provider = getBillingProvider();

  try {
    const session = await provider.createCheckout({
      userId: user.id,
      userEmail: user.email ?? null,
      tier: parsed.data.tier,
      interval: "month",
      successUrl: `${appUrl}/account?checkout=success&checkout_id={CHECKOUT_ID}`,
      returnUrl: `${appUrl}/pricing`,
    });

    return NextResponse.json({
      url: session.url,
      checkoutId: session.checkoutId,
    });
  } catch (error) {
    if (error instanceof BillingConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    const message =
      error instanceof Error ? error.message : "Failed creating checkout session";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

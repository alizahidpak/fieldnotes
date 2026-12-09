import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getBillingProvider } from "@/lib/billing";
import { BillingConfigError } from "@/lib/billing/provider";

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
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const { data: sub } = await supabase
    .from("subscriptions")
    .select("provider, provider_customer_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!sub || sub.provider === "seeded") {
    return NextResponse.json(
      {
        error:
          "This demo account uses a seeded subscription. Complete a sandbox checkout on /pricing first to open the Polar customer portal.",
      },
      { status: 400 }
    );
  }

  const appUrl = resolveAppUrl(request);
  const provider = getBillingProvider();

  try {
    const portal = await provider.getPortalUrl({
      userId: user.id,
      providerCustomerId: sub.provider_customer_id,
      returnUrl: `${appUrl}/account`,
    });

    return NextResponse.json({ url: portal.url });
  } catch (error) {
    if (error instanceof BillingConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    const message =
      error instanceof Error ? error.message : "Unable to open customer portal";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

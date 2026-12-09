import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { AccountBillingPanel } from "@/components/account-billing-panel";
import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Account",
};

async function AccountDetails({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const [{ checkout }, viewer, supabase] = await Promise.all([
    searchParams,
    requireAuth("/account"),
    createClient(),
  ]);

  const { data: settings } = await supabase
    .from("app_settings")
    .select("past_due_grace_days")
    .eq("id", 1)
    .maybeSingle();

  const graceDays =
    settings?.past_due_grace_days ??
    Number(process.env.PAST_DUE_GRACE_DAYS ?? 7);

  return (
    <AccountBillingPanel
      profile={
        viewer.profile ?? {
          email: "",
          displayName: "Member",
          role: "user",
        }
      }
      effectiveTier={viewer.effectiveTier}
      subscription={
        viewer.subscription
          ? {
              provider: viewer.subscription.provider,
              tier: viewer.subscription.tier,
              status: viewer.subscription.status,
              currentPeriodEnd: viewer.subscription.currentPeriodEnd,
              endsAt: viewer.subscription.endsAt,
              pastDueSince: viewer.subscription.pastDueSince,
            }
          : null
      }
      graceDays={graceDays}
      checkoutSuccess={checkout === "success"}
      nowIso={new Date().toISOString()}
    />
  );
}

export default function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-medium tracking-tight text-foreground">
          Account and membership
        </h1>
        <p className="text-base text-muted-foreground">
          Your effective tier is calculated in PostgreSQL from the
          subscriptions table, synced exclusively via signed billing webhooks.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="grid gap-6 md:grid-cols-2">
            <Skeleton className="h-56 w-full" />
            <Skeleton className="h-56 w-full" />
          </div>
        }
      >
        <AccountDetails searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { PricingGrid } from "@/components/pricing-grid";
import { getViewerContext } from "@/lib/auth/session";
import { isSeededDemoEmail } from "@/lib/auth/demo";
import { TIER_LABELS } from "@/lib/domain/access";

export const metadata: Metadata = {
  title: "Pricing",
};

async function PricingContent() {
  const viewer = await getViewerContext();

  return (
    <>
      <div className="flex max-w-2xl flex-col gap-3">
        <h1 className="text-4xl font-medium tracking-tight text-foreground sm:text-5xl">
          Simple membership pricing
        </h1>
        <p className="text-base text-muted-foreground">
          {viewer.userId
            ? `Signed in as ${viewer.profile?.email} (${TIER_LABELS[viewer.effectiveTier]} effective tier).`
            : "Every plan unlocks the full Fieldnotes catalog on its tier release schedule."}
        </p>
      </div>

      <PricingGrid
        isAuthenticated={Boolean(viewer.userId)}
        isSeededDemo={isSeededDemoEmail(viewer.profile?.email)}
        effectiveTier={viewer.effectiveTier}
        isLiveProviderSub={viewer.subscription?.provider === "polar"}
      />
    </>
  );
}

export default function PricingPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-12 px-6 py-12">
      <Suspense
        fallback={
          <div className="grid gap-8 md:grid-cols-3">
            <Skeleton className="h-96 w-full" />
            <Skeleton className="h-96 w-full" />
            <Skeleton className="h-96 w-full" />
          </div>
        }
      >
        <PricingContent />
      </Suspense>
    </div>
  );
}

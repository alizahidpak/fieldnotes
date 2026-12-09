import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getViewerContext } from "@/lib/auth/session";
import { TIER_LABELS } from "@/lib/domain/access";

export const metadata: Metadata = {
  title: "Pricing",
};

const TIERS = [
  {
    key: "basic" as const,
    name: "Basic",
    price: "$19",
    window: "+30 days after publish",
    features: [
      "Full research archive after 30 days",
      "Downloadable PDFs and video briefings",
      "Cancel anytime via customer portal",
    ],
  },
  {
    key: "gold" as const,
    name: "Gold",
    price: "$49",
    window: "+7 days after publish",
    featured: true,
    features: [
      "Early access 7 days after publish",
      "Full reports, PDFs, and analyst videos",
      "Instant tier upgrade on payment",
    ],
  },
  {
    key: "premium" as const,
    name: "Premium",
    price: "$129",
    window: "Day-zero access (+0 days)",
    features: [
      "Immediate access on publish day",
      "Every report, brief, PDF, and video",
      "Direct sandbox billing lifecycle demo",
    ],
  },
];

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
            : "Every plan unlocks the full Fieldnotes catalog on its tier schedule."}
        </p>
      </div>

      <div className="grid gap-8 md:grid-cols-3">
        {TIERS.map((tier) => {
          const isCurrent = viewer.effectiveTier === tier.key;
          return (
            <div
              key={tier.key}
              className={`flex flex-col justify-between gap-8 rounded-md border bg-card p-7 ${
                tier.featured ? "border-primary" : "border-border"
              }`}
            >
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-1">
                  <h2 className="text-2xl font-medium text-foreground">
                    {tier.name}
                  </h2>
                  <p className="text-sm font-medium text-primary">
                    {tier.window}
                  </p>
                </div>

                <div className="flex items-baseline gap-1.5 tabular-nums">
                  <span className="font-heading text-4xl font-medium text-foreground">
                    {tier.price}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    per month
                  </span>
                </div>

                <ul className="flex flex-col gap-2.5 text-sm text-foreground">
                  {tier.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {isCurrent ? (
                <Button
                  variant="outline"
                  render={<Link href="/account" />}
                  nativeButton={false}
                  className="w-full"
                >
                  Current plan
                </Button>
              ) : (
                <Button
                  variant={tier.featured ? "default" : "outline"}
                  render={
                    <Link href={viewer.userId ? "/account" : "/login"} />
                  }
                  nativeButton={false}
                  className="w-full"
                >
                  {viewer.userId
                    ? `Switch to ${tier.name}`
                    : "Sign in to subscribe"}
                </Button>
              )}
            </div>
          );
        })}
      </div>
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

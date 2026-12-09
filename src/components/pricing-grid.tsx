"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Check, CreditCard } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { PaidTier, Tier } from "@/lib/domain/access";

interface PricingGridProps {
  isAuthenticated: boolean;
  effectiveTier: Tier;
  isLiveProviderSub: boolean;
}

const TIERS: {
  key: PaidTier;
  name: string;
  price: string;
  window: string;
  featured?: boolean;
  description: string;
  features: string[];
}[] = [
  {
    key: "basic",
    name: "Basic",
    price: "$19",
    window: "+30 days after publish",
    description:
      "Full access to the permanent Fieldnotes research archive once the 30-day window opens.",
    features: [
      "Complete archive after 30 days",
      "Full report bodies and private PDFs",
      "Cancel anytime with access through period end",
    ],
  },
  {
    key: "gold",
    name: "Gold",
    price: "$49",
    window: "+7 days after publish",
    featured: true,
    description:
      "Early-window access for teams tracking infrastructure, silicon, and capital cycles each week.",
    features: [
      "Early access 7 days after publication",
      "60-second signed private PDF & video streams",
      "Immediate tier upgrade via Polar webhook",
    ],
  },
  {
    key: "premium",
    name: "Premium",
    price: "$129",
    window: "Day-zero access (+0 days)",
    description:
      "Immediate access on publish day for desks acting on primary supply-chain and grid intelligence.",
    features: [
      "Day-zero release (+0 days) on every item",
      "All reports, briefs, PDFs, and field videos",
      "Customer portal for cards, invoices, and plan changes",
    ],
  },
];

export function PricingGrid({
  isAuthenticated,
  effectiveTier,
  isLiveProviderSub,
}: PricingGridProps) {
  const router = useRouter();
  const [loadingTier, setLoadingTier] = useState<PaidTier | null>(null);

  async function handleCheckout(tier: PaidTier) {
    setLoadingTier(tier);
    try {
      const endpoint = isLiveProviderSub
        ? "/api/billing/subscription"
        : "/api/billing/checkout";
      const body = isLiveProviderSub
        ? { action: "change_plan", tier }
        : { tier };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json();

      if (!response.ok) {
        toast.error(payload.error ?? "Unable to start Polar checkout.");
        return;
      }

      if (payload.url) {
        window.location.assign(payload.url);
        return;
      }

      toast.success(payload.message ?? "Plan update requested.");
      router.push("/account");
    } catch {
      toast.error("Network error while contacting billing endpoint.");
    } finally {
      setLoadingTier(null);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="grid gap-6 md:grid-cols-3">
        {TIERS.map((tier) => {
          const isCurrent = effectiveTier === tier.key;
          const busy = loadingTier === tier.key;

          return (
            <motion.div
              key={tier.key}
              whileHover={{ y: -4 }}
              transition={{ duration: 0.22 }}
              className={`flex flex-col justify-between gap-8 rounded-xl border p-7 ${
                tier.featured
                  ? "border-primary bg-[#0e1514] text-[#f5f4ef] shadow-xl"
                  : "border-border bg-card text-foreground"
              }`}
            >
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-1">
                  <h2
                    className={`font-heading text-2xl font-medium ${
                      tier.featured ? "text-[#faf9f5]" : "text-foreground"
                    }`}
                  >
                    {tier.name}
                  </h2>
                  <p
                    className={`text-sm font-medium ${
                      tier.featured ? "text-[#6ee7b7]" : "text-primary"
                    }`}
                  >
                    {tier.window}
                  </p>
                </div>

                <div className="flex items-baseline gap-1.5 tabular-nums">
                  <span className="font-heading text-5xl font-medium">
                    {tier.price}
                  </span>
                  <span
                    className={`text-sm ${
                      tier.featured ? "text-[#a3aca7]" : "text-muted-foreground"
                    }`}
                  >
                    per month
                  </span>
                </div>

                <p
                  className={`text-sm leading-relaxed ${
                    tier.featured ? "text-[#c6ccc8]" : "text-muted-foreground"
                  }`}
                >
                  {tier.description}
                </p>

                <ul className="flex flex-col gap-2.5 text-sm">
                  {tier.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check
                        className={`mt-0.5 size-4 shrink-0 ${
                          tier.featured ? "text-[#6ee7b7]" : "text-primary"
                        }`}
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {!isAuthenticated ? (
                <Button
                  variant={tier.featured ? "default" : "outline"}
                  render={<Link href={`/login?next=/pricing`} />}
                  nativeButton={false}
                  className={
                    tier.featured
                      ? "w-full bg-[#1b7a59] text-white hover:bg-[#166549]"
                      : "w-full"
                  }
                >
                  Sign in to subscribe
                  <ArrowRight data-icon="inline-end" />
                </Button>
              ) : isCurrent && isLiveProviderSub ? (
                <Button
                  variant="outline"
                  render={<Link href="/account" />}
                  nativeButton={false}
                  className={
                    tier.featured
                      ? "w-full border-white/20 bg-transparent text-white hover:bg-white/10"
                      : "w-full"
                  }
                >
                  Current Polar plan
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={loadingTier !== null}
                  variant={tier.featured ? "default" : "outline"}
                  onClick={() => handleCheckout(tier.key)}
                  className={
                    tier.featured
                      ? "w-full bg-[#1b7a59] text-white hover:bg-[#166549]"
                      : "w-full"
                  }
                >
                  <span>
                    {busy
                      ? "Opening Polar sandbox..."
                      : isLiveProviderSub
                        ? `Switch to ${tier.name}`
                        : `Subscribe to ${tier.name} (Sandbox)`}
                  </span>
                  <ArrowRight data-icon="inline-end" />
                </Button>
              )}
            </motion.div>
          );
        })}
      </div>

      <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-secondary/45 px-5 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center">
        <span className="flex items-center gap-2">
          <CreditCard className="size-4 shrink-0 text-primary" />
          <span>
            Polar Sandbox accepts Stripe test card{" "}
            <strong className="font-medium text-foreground tabular-nums">
              4242 4242 4242 4242
            </strong>{" "}
            (any future expiry & CVC). Access updates automatically via signed
            webhook.
          </span>
        </span>
        <span className="tabular-nums">Merchant of Record: Polar (Sandbox)</span>
      </div>
    </div>
  );
}

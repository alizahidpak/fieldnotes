"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { isSeededDemoEmail } from "@/lib/auth/demo";
import {
  formatUtcDate,
  MS_PER_DAY,
  TIER_LABELS,
  type PaidTier,
  type SubscriptionStatus,
  type Tier,
} from "@/lib/domain/access";

interface AccountBillingPanelProps {
  profile: {
    email: string;
    displayName: string;
    role: "user" | "admin";
  };
  effectiveTier: Tier;
  subscription: {
    provider: string;
    tier: PaidTier;
    status: SubscriptionStatus;
    currentPeriodEnd: string | null;
    endsAt: string | null;
    pastDueSince: string | null;
  } | null;
  graceDays: number;
  checkoutSuccess: boolean;
  nowIso: string;
}

export function AccountBillingPanel({
  profile,
  effectiveTier,
  subscription,
  graceDays,
  checkoutSuccess,
  nowIso,
}: AccountBillingPanelProps) {
  const router = useRouter();
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const isPolarSub = subscription?.provider === "polar";
  const isSeededDemo = isSeededDemoEmail(profile.email);

  async function openCustomerPortal() {
    setBusyAction("portal");
    try {
      const response = await fetch("/api/billing/portal", { method: "POST" });
      const payload = await response.json();
      if (!response.ok) {
        toast.error(payload.error ?? "Unable to open Polar customer portal.");
        return;
      }
      window.location.assign(payload.url);
    } catch {
      toast.error("Network error while opening customer portal.");
    } finally {
      setBusyAction(null);
    }
  }

  async function startSandboxCheckout(tier: PaidTier) {
    setBusyAction(`checkout-${tier}`);
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier }),
      });
      const payload = await response.json();
      if (!response.ok) {
        toast.error(payload.error ?? "Unable to start sandbox checkout.");
        return;
      }
      window.location.assign(payload.url);
    } catch {
      toast.error("Network error while creating checkout.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handlePlanChange(tier: PaidTier) {
    setBusyAction(`plan-${tier}`);
    try {
      const response = await fetch("/api/billing/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "change_plan", tier }),
      });
      const payload = await response.json();
      if (!response.ok) {
        toast.error(payload.error ?? "Plan change failed.");
        return;
      }
      toast.success(payload.message ?? "Plan change submitted.");
      router.refresh();
    } catch {
      toast.error("Network error while updating plan.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCancel() {
    if (
      !window.confirm(
        "Cancel your subscription at the end of the current billing period? You will retain access until then."
      )
    ) {
      return;
    }
    setBusyAction("cancel");
    try {
      const response = await fetch("/api/billing/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel", atPeriodEnd: true }),
      });
      const payload = await response.json();
      if (!response.ok) {
        toast.error(payload.error ?? "Cancellation failed.");
        return;
      }
      toast.success(payload.message ?? "Cancellation scheduled.");
      router.refresh();
    } catch {
      toast.error("Network error while canceling subscription.");
    } finally {
      setBusyAction(null);
    }
  }

  const graceCutoff =
    subscription?.status === "past_due" && subscription.pastDueSince
      ? new Date(
          Date.parse(subscription.pastDueSince) + graceDays * MS_PER_DAY
        )
      : null;

  return (
    <div className="flex flex-col gap-6">
      {checkoutSuccess ? (
        <Alert>
          <CheckCircle2 className="size-4" />
          <AlertTitle>Sandbox checkout completed</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              Polar is delivering your signed subscription webhook. Your
              effective tier updates automatically once processed.
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => router.refresh()}
            >
              <RefreshCw data-icon="inline-start" />
              <span>Refresh status</span>
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {subscription?.status === "past_due" ? (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle>Payment past due</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {graceCutoff
                ? `Your last payment failed. You keep ${TIER_LABELS[subscription.tier]} access during the ${graceDays}-day grace period until ${formatUtcDate(graceCutoff)}.`
                : "Your last payment failed. Update your payment method to restore uninterrupted access."}
            </span>
            {isPolarSub ? (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={busyAction !== null}
                onClick={openCustomerPortal}
              >
                Update payment method
                <ExternalLink data-icon="inline-end" />
              </Button>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}

      {subscription?.status === "canceled" && subscription.endsAt ? (
        <Alert>
          <CalendarClock className="size-4" />
          <AlertTitle>Subscription canceled</AlertTitle>
          <AlertDescription>
            {Date.parse(subscription.endsAt) > Date.parse(nowIso)
              ? `Your ${TIER_LABELS[subscription.tier]} access remains active until ${formatUtcDate(new Date(subscription.endsAt))}, then drops automatically to free briefings.`
              : `Your ${TIER_LABELS[subscription.tier]} subscription ended on ${formatUtcDate(new Date(subscription.endsAt))}.`}
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Reader profile</CardTitle>
            <CardDescription>{profile.email}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <div className="flex justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Name</span>
              <span className="font-medium text-foreground">
                {profile.displayName}
              </span>
            </div>
            <div className="flex justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Role</span>
              <span className="font-medium text-foreground capitalize">
                {profile.role}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                Effective tier (SQL)
              </span>
              <span className="font-medium text-primary">
                {TIER_LABELS[effectiveTier]}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Subscription status</CardTitle>
            <CardDescription>
              {subscription
                ? `Source of truth: subscriptions table (${subscription.provider})`
                : "No active subscription"}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 text-sm">
            {subscription ? (
              <div className="flex flex-col gap-3">
                <div className="flex justify-between border-b border-border pb-2">
                  <span className="text-muted-foreground">Plan tier</span>
                  <span className="font-medium text-foreground">
                    {TIER_LABELS[subscription.tier]}
                  </span>
                </div>
                <div className="flex justify-between border-b border-border pb-2">
                  <span className="text-muted-foreground">Status</span>
                  <span className="font-medium text-foreground capitalize">
                    {subscription.status.replace("_", " ")}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {subscription.status === "canceled"
                      ? "Access ends"
                      : "Next billing date"}
                  </span>
                  <span className="font-medium text-foreground tabular-nums">
                    {subscription.endsAt
                      ? formatUtcDate(new Date(subscription.endsAt))
                      : subscription.currentPeriodEnd
                        ? formatUtcDate(
                            new Date(subscription.currentPeriodEnd)
                          )
                        : "Not scheduled"}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground">
                You currently have access to open briefings. Start a Polar
                sandbox subscription to unlock delayed and day-zero research.
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              {isPolarSub ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyAction !== null}
                    onClick={openCustomerPortal}
                  >
                    <span>
                      {busyAction === "portal"
                        ? "Opening portal..."
                        : "Update payment / portal"}
                    </span>
                    <ExternalLink data-icon="inline-end" />
                  </Button>
                  {subscription.status !== "canceled" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyAction !== null}
                      onClick={handleCancel}
                    >
                      {busyAction === "cancel" ? "Canceling..." : "Cancel plan"}
                    </Button>
                  ) : null}
                </>
              ) : isSeededDemo ? (
                <Button
                  size="sm"
                  render={<Link href="/login?tab=signup&next=/pricing" />}
                  nativeButton={false}
                >
                  <span>Sign up to test Polar checkout</span>
                  <ArrowUpRight data-icon="inline-end" />
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  disabled={busyAction !== null}
                  onClick={() => startSandboxCheckout("gold")}
                >
                  <span>
                    {busyAction === "checkout-gold"
                      ? "Opening Polar..."
                      : "Subscribe via Polar sandbox"}
                  </span>
                  <ArrowUpRight data-icon="inline-end" />
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                render={<Link href="/pricing" />}
                nativeButton={false}
              >
                Compare plans
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Direct upgrade/downgrade controls for active Polar subscriptions */}
      {isPolarSub && subscription.status !== "canceled" ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Change plan tier</CardTitle>
            <CardDescription>
              Upgrades apply immediately on webhook confirmation; downgrades
              reflect provider billing state.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {(["basic", "gold", "premium"] as PaidTier[]).map((tier) => {
              const isCurrent = subscription.tier === tier;
              return (
                <Button
                  key={tier}
                  type="button"
                  size="sm"
                  variant={isCurrent ? "secondary" : "outline"}
                  disabled={isCurrent || busyAction !== null}
                  onClick={() => handlePlanChange(tier)}
                >
                  {isCurrent
                    ? `${TIER_LABELS[tier]} (current)`
                    : busyAction === `plan-${tier}`
                      ? `Switching to ${TIER_LABELS[tier]}...`
                      : `Switch to ${TIER_LABELS[tier]}`}
                </Button>
              );
            })}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

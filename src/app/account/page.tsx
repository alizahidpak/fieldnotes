import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAuth } from "@/lib/auth/session";
import { formatUtcDate, TIER_LABELS } from "@/lib/domain/access";

export const metadata: Metadata = {
  title: "Account",
};

async function AccountDetails() {
  const viewer = await requireAuth("/account");

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Reader profile</CardTitle>
          <CardDescription>{viewer.profile?.email}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <div className="flex justify-between border-b border-border pb-2">
            <span className="text-muted-foreground">Name</span>
            <span className="font-medium text-foreground">
              {viewer.profile?.displayName}
            </span>
          </div>
          <div className="flex justify-between border-b border-border pb-2">
            <span className="text-muted-foreground">Role</span>
            <span className="font-medium text-foreground capitalize">
              {viewer.profile?.role}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Effective tier</span>
            <span className="font-medium text-primary">
              {TIER_LABELS[viewer.effectiveTier]}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Subscription status</CardTitle>
          <CardDescription>
            {viewer.subscription
              ? `Managed via ${viewer.subscription.provider}`
              : "No active subscription"}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-sm">
          {viewer.subscription ? (
            <div className="flex flex-col gap-3">
              <div className="flex justify-between border-b border-border pb-2">
                <span className="text-muted-foreground">Plan tier</span>
                <span className="font-medium text-foreground">
                  {TIER_LABELS[viewer.subscription.tier]}
                </span>
              </div>
              <div className="flex justify-between border-b border-border pb-2">
                <span className="text-muted-foreground">Status</span>
                <span className="font-medium text-foreground capitalize">
                  {viewer.subscription.status.replace("_", " ")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {viewer.subscription.status === "canceled"
                    ? "Access ends"
                    : "Next billing date"}
                </span>
                <span className="font-medium text-foreground tabular-nums">
                  {viewer.subscription.endsAt
                    ? formatUtcDate(new Date(viewer.subscription.endsAt))
                    : viewer.subscription.currentPeriodEnd
                      ? formatUtcDate(
                          new Date(viewer.subscription.currentPeriodEnd)
                        )
                      : "Not scheduled"}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground">
              You currently have access to free Fieldnotes briefings. Upgrade to
              unlock delayed and day-zero research.
            </p>
          )}

          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/pricing" />}
              nativeButton={false}
            >
              Compare plans
            </Button>
            <form action="/auth/signout" method="post">
              <Button type="submit" variant="ghost" size="sm">
                Sign out
              </Button>
            </form>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AccountPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-medium tracking-tight text-foreground">
          Account and membership
        </h1>
        <p className="text-base text-muted-foreground">
          Your effective tier is calculated in PostgreSQL from the
          subscriptions table.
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
        <AccountDetails />
      </Suspense>
    </div>
  );
}

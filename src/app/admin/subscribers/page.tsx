import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { maskEmailForPublicAdmin } from "@/lib/auth/demo";
import {
  computeEffectiveTier,
  formatUtcDate,
  TIER_LABELS,
  type PaidTier,
  type SubscriptionStatus,
} from "@/lib/domain/access";

export const metadata: Metadata = {
  title: "Admin Subscribers",
};

export default async function AdminSubscribersPage() {
  const supabase = await createClient();

  const [profilesResult, subsResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, display_name, role, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("subscriptions")
      .select(
        "user_id, provider, tier, status, current_period_end, ends_at, past_due_since"
      ),
  ]);

  const subsByUser = new Map(
    (subsResult.data ?? []).map((sub) => [sub.user_id, sub])
  );
  const profiles = profilesResult.data ?? [];
  const now = new Date();

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-4xl font-medium tracking-tight text-foreground">
          Subscribers
        </h1>
        <p className="text-base text-muted-foreground">
          Read-only view of reader accounts and webhook-synced subscriptions.
          Billing state changes flow exclusively through the payment provider.
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Member</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Effective tier</TableHead>
              <TableHead>Provider</TableHead>
              <TableHead>Renewal / ends</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {profiles.map((profile) => {
              const sub = subsByUser.get(profile.id);
              const effectiveTier = computeEffectiveTier(
                sub
                  ? {
                      tier: sub.tier as PaidTier,
                      status: sub.status as SubscriptionStatus,
                      ends_at: sub.ends_at,
                      past_due_since: sub.past_due_since,
                    }
                  : null,
                now
              );

              return (
                <TableRow key={profile.id}>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium text-foreground">
                        {profile.display_name || "Reader"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {maskEmailForPublicAdmin(profile.email)}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="capitalize text-sm">
                    {profile.role}
                  </TableCell>
                  <TableCell className="capitalize text-sm">
                    {sub ? sub.tier : "None"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        sub?.status === "active" || sub?.status === "trialing"
                          ? "default"
                          : sub?.status === "past_due"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {sub ? sub.status.replace("_", " ") : "no plan"}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium text-primary">
                    {TIER_LABELS[effectiveTier]}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {sub?.provider ?? "—"}
                  </TableCell>
                  <TableCell className="tabular-nums text-xs text-muted-foreground">
                    {sub?.ends_at
                      ? formatUtcDate(new Date(sub.ends_at))
                      : sub?.current_period_end
                        ? formatUtcDate(new Date(sub.current_period_end))
                        : "—"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

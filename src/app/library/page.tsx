import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Lock, Unlock } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/server";
import { getViewerContext } from "@/lib/auth/session";
import {
  evaluateAccessDecision,
  formatUtcDate,
  TIER_LABELS,
  type ContentStatus,
  type ContentType,
} from "@/lib/domain/access";

export const metadata: Metadata = {
  title: "Research Library",
};

const TYPE_LABELS: Record<ContentType, string> = {
  report: "Report",
  video: "Video",
  brief: "Brief",
};

async function LibraryFeed({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ error }, viewer, supabase] = await Promise.all([
    searchParams,
    getViewerContext(),
    createClient(),
  ]);

  const { data: teasers } = await supabase
    .from("content_teasers")
    .select(
      "id, slug, title, summary, type, topic, cover_path, is_free, status, published_at, offset_premium_days, offset_gold_days, offset_basic_days"
    )
    .order("published_at", { ascending: false });

  const now = new Date();
  const items = teasers ?? [];

  return (
    <>
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-8 sm:flex-row sm:items-end">
        <div className="flex max-w-2xl flex-col gap-2">
          <h1 className="text-4xl font-medium tracking-tight text-foreground">
            Research library
          </h1>
          <p className="text-base text-muted-foreground">
            Viewing as{" "}
            <span className="font-medium text-foreground">
              {viewer.profile
                ? `${viewer.profile.displayName} (${TIER_LABELS[viewer.effectiveTier]})`
                : "Anonymous visitor"}
            </span>
            . Access windows are evaluated in PostgreSQL for your active tier.
          </p>
        </div>
        <div className="text-sm text-muted-foreground tabular-nums">
          {items.length} published items
        </div>
      </div>

      {error === "admin_required" ? (
        <Alert variant="destructive">
          <AlertTitle>Admin role required</AlertTitle>
          <AlertDescription>
            Your current account does not have editorial admin permissions. Use
            the demo switcher in the header to sign in as Admin.
          </AlertDescription>
        </Alert>
      ) : null}

      {items.length === 0 ? (
        <div className="rounded-md border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          No published research items yet. Run the database seed script to
          populate the Fieldnotes catalog.
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const decision = evaluateAccessDecision(
              {
                status: (item.status ?? "published") as ContentStatus,
                is_free: Boolean(item.is_free),
                published_at: item.published_at,
                offset_premium_days: item.offset_premium_days ?? 0,
                offset_gold_days: item.offset_gold_days ?? 7,
                offset_basic_days: item.offset_basic_days ?? 30,
              },
              viewer.effectiveTier,
              now
            );

            let statusText = "Available now";
            if (decision.allowed && decision.reason === "free") {
              statusText = "Free access";
            } else if (!decision.allowed) {
              if (decision.reason === "scheduled_for_tier") {
                const upgradeHint =
                  decision.fasterTier && decision.fasterTierAvailableNow
                    ? ` or upgrade to ${TIER_LABELS[decision.fasterTier]}`
                    : "";
                statusText = `Available ${formatUtcDate(decision.availableAt)}${upgradeHint}`;
              } else if (decision.reason === "subscription_required") {
                statusText = decision.recommendedAvailableNow
                  ? `Requires ${TIER_LABELS[decision.recommendedTier]}`
                  : `Unlocks ${formatUtcDate(decision.earliestAvailableAt)}`;
              } else {
                statusText = "Scheduled";
              }
            }

            const itemType = (item.type ?? "report") as ContentType;

            return (
              <Link
                key={item.id}
                href={`/library/${item.slug}`}
                className="group flex flex-col justify-between gap-6 rounded-md border border-border bg-card p-6 transition-colors hover:border-primary/60"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                    <span>
                      {TYPE_LABELS[itemType]} · {item.topic}
                    </span>
                    <span>
                      {item.published_at
                        ? formatUtcDate(new Date(item.published_at))
                        : "Draft"}
                    </span>
                  </div>
                  <h2 className="text-xl font-medium leading-snug text-foreground transition-colors group-hover:text-primary">
                    {item.title}
                  </h2>
                  <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                    {item.summary}
                  </p>
                </div>

                <div className="flex items-center gap-2 border-t border-border pt-4 text-xs font-medium tabular-nums">
                  {decision.allowed ? (
                    <>
                      <Unlock className="size-3.5 shrink-0 text-primary" />
                      <span className="text-primary">{statusText}</span>
                    </>
                  ) : (
                    <>
                      <Lock className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="text-muted-foreground">{statusText}</span>
                    </>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}

export default function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-12">
      <Suspense
        fallback={
          <div className="flex flex-col gap-8">
            <Skeleton className="h-20 w-full" />
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-56 w-full" />
              ))}
            </div>
          </div>
        }
      >
        <LibraryFeed searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

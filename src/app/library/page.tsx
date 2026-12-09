import type { Metadata } from "next";
import { Suspense } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import {
  LibraryBrowser,
  type LibraryCardItem,
} from "@/components/library-browser";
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
  const rawItems = teasers ?? [];

  const cardItems: LibraryCardItem[] = rawItems.map((item) => {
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
            ? ` · Upgrade to ${TIER_LABELS[decision.fasterTier]}`
            : "";
        statusText = `Unlocks ${formatUtcDate(decision.availableAt)}${upgradeHint}`;
      } else if (decision.reason === "subscription_required") {
        statusText = decision.recommendedAvailableNow
          ? `Upgrade to ${TIER_LABELS[decision.recommendedTier]}`
          : `Unlocks ${formatUtcDate(decision.earliestAvailableAt)}`;
      } else {
        statusText = "Scheduled";
      }
    }

    const pOff = item.offset_premium_days ?? 0;
    const gOff = item.offset_gold_days ?? 7;
    const bOff = item.offset_basic_days ?? 30;
    const isCustomSchedule =
      !item.is_free && (pOff !== 0 || gOff !== 7 || bOff !== 30);

    return {
      id: item.id ?? "",
      slug: item.slug ?? "",
      title: item.title ?? "",
      summary: item.summary ?? "",
      type: (item.type ?? "report") as ContentType,
      topic: item.topic ?? "Research",
      coverPath: item.cover_path,
      publishedLabel: item.published_at
        ? formatUtcDate(new Date(item.published_at))
        : "Draft",
      allowed: decision.allowed,
      isFree: Boolean(item.is_free),
      isCustomSchedule,
      statusText,
      offsetsLabel: item.is_free
        ? "Open"
        : `+${pOff}/+${gOff}/+${bOff} days`,
    };
  });

  const unlockedCount = cardItems.filter((c) => c.allowed).length;
  const topics = Array.from(new Set(cardItems.map((c) => c.topic))).sort();

  return (
    <>
      <div className="flex flex-col justify-between gap-6 border-b border-border pb-8 lg:flex-row lg:items-end">
        <div className="flex max-w-2xl flex-col gap-2">
          <h1 className="text-4xl font-medium tracking-tight text-foreground sm:text-5xl">
            Research library
          </h1>
          <p className="text-base text-muted-foreground">
            Viewing as{" "}
            <span className="font-medium text-foreground">
              {viewer.profile
                ? `${viewer.profile.displayName} (${TIER_LABELS[viewer.effectiveTier]})`
                : "Anonymous visitor"}
            </span>
            . Teasers load from the public view; full bodies and media require
            PostgreSQL RLS authorization.
          </p>
        </div>

        <div className="flex items-center gap-6 text-sm tabular-nums">
          <div className="flex flex-col">
            <span className="font-heading text-2xl font-medium text-primary">
              {unlockedCount}
            </span>
            <span className="text-xs text-muted-foreground">
              Unlocked for you
            </span>
          </div>
          <div className="h-8 w-px bg-border" />
          <div className="flex flex-col">
            <span className="font-heading text-2xl font-medium text-foreground">
              {cardItems.length - unlockedCount}
            </span>
            <span className="text-xs text-muted-foreground">
              Upcoming / locked
            </span>
          </div>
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

      <LibraryBrowser items={cardItems} topics={topics} />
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
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-16 w-full" />
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-80 w-full" />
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

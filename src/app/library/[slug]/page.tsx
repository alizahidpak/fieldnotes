import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ReadingProgress } from "@/components/reading-progress";
import {
  MediaAttachmentCard,
  type MediaAttachmentMeta,
} from "@/components/media-attachment-card";
import { EditorialMarkdown } from "@/lib/markdown";
import { createClient } from "@/lib/supabase/server";
import { getViewerContext } from "@/lib/auth/session";
import { resolveCoverForItem } from "@/lib/domain/covers";
import {
  evaluateAccessDecision,
  formatUtcDate,
  getReleaseDateForTier,
  TIER_LABELS,
  type ContentStatus,
  type ContentType,
  type PaidTier,
} from "@/lib/domain/access";

const TYPE_LABELS: Record<ContentType, string> = {
  report: "Research report",
  video: "Analyst video",
  brief: "Desk brief",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: teaser } = await supabase
    .from("content_teasers")
    .select("title, summary, topic, cover_path")
    .eq("slug", slug)
    .maybeSingle();

  if (!teaser || !teaser.title) {
    return {
      title: "Not Found",
    };
  }

  const cover = resolveCoverForItem(teaser.cover_path, teaser.topic);
  return {
    title: teaser.title,
    description: teaser.summary ?? undefined,
    openGraph: {
      title: `${teaser.title} | Fieldnotes`,
      description: teaser.summary ?? undefined,
      type: "article",
      images: [{ url: cover.src, alt: cover.alt }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${teaser.title} | Fieldnotes`,
      description: teaser.summary ?? undefined,
      images: [cover.src],
    },
  };
}

export default async function LibraryItemPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [{ slug }, viewer, supabase] = await Promise.all([
    params,
    getViewerContext(),
    createClient(),
  ]);

  // 1. Read teaser from public teaser view (contains ZERO body columns)
  const { data: teaser } = await supabase
    .from("content_teasers")
    .select(
      "id, slug, title, summary, type, topic, cover_path, is_free, status, published_at, offset_premium_days, offset_gold_days, offset_basic_days"
    )
    .eq("slug", slug)
    .maybeSingle();

  if (!teaser || !teaser.id) {
    notFound();
  }

  // 2. Attempt to read protected body & media through the user's RLS-enforced session.
  // PostgreSQL returns null/[] automatically if can_access(auth.uid(), id) is false.
  const [fullResult, mediaResult] = await Promise.all([
    supabase
      .from("content_items_full")
      .select("body")
      .eq("id", teaser.id)
      .maybeSingle(),
    supabase
      .from("content_media")
      .select("id, filename, kind, mime_type, size_bytes")
      .eq("content_id", teaser.id)
      .order("created_at", { ascending: true }),
  ]);

  const scheduleInput = {
    status: (teaser.status ?? "published") as ContentStatus,
    is_free: Boolean(teaser.is_free),
    published_at: teaser.published_at,
    offset_premium_days: teaser.offset_premium_days ?? 0,
    offset_gold_days: teaser.offset_gold_days ?? 7,
    offset_basic_days: teaser.offset_basic_days ?? 30,
  };

  const isCustomSchedule =
    !scheduleInput.is_free &&
    (scheduleInput.offset_premium_days !== 0 ||
      scheduleInput.offset_gold_days !== 7 ||
      scheduleInput.offset_basic_days !== 30);

  const now = new Date();
  const decision = evaluateAccessDecision(
    scheduleInput,
    viewer.effectiveTier,
    now
  );

  // Body is rendered ONLY when PostgreSQL RLS actually returned it.
  const body = fullResult.data?.body ?? null;
  const mediaList: MediaAttachmentMeta[] = (mediaResult.data ?? []).map(
    (m) => ({
      id: m.id,
      filename: m.filename,
      kind: m.kind as "pdf" | "video" | "image",
      mimeType: m.mime_type,
      sizeBytes: m.size_bytes,
    })
  );

  const cover = resolveCoverForItem(teaser.cover_path, teaser.topic);
  const itemType = (teaser.type ?? "report") as ContentType;

  const scheduleRows: { tier: PaidTier; label: string; date: Date | null }[] = [
    {
      tier: "premium",
      label: `Premium (+${scheduleInput.offset_premium_days} days)`,
      date: getReleaseDateForTier(scheduleInput, "premium"),
    },
    {
      tier: "gold",
      label: `Gold (+${scheduleInput.offset_gold_days} days)`,
      date: getReleaseDateForTier(scheduleInput, "gold"),
    },
    {
      tier: "basic",
      label: `Basic (+${scheduleInput.offset_basic_days} days)`,
      date: getReleaseDateForTier(scheduleInput, "basic"),
    },
  ];

  return (
    <>
      {body ? <ReadingProgress /> : null}

      <article className="mx-auto flex max-w-4xl flex-col gap-10 px-6 py-10">
        <div className="flex items-center justify-between">
          <Link
            href="/library"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            <span>Back to library</span>
          </Link>
          <span className="text-xs text-muted-foreground tabular-nums">
            {TYPE_LABELS[itemType]} · {teaser.topic}
          </span>
        </div>

        {/* Editorial Header */}
        <header className="flex flex-col gap-5">
          <h1 className="font-heading text-4xl font-medium leading-[1.05] tracking-tight text-foreground sm:text-5xl">
            {teaser.title}
          </h1>
          <p className="max-w-[65ch] text-lg leading-relaxed text-muted-foreground">
            {teaser.summary}
          </p>
          <div className="flex flex-wrap items-center gap-4 border-y border-border py-3 text-xs text-muted-foreground tabular-nums">
            <span>
              Published{" "}
              {teaser.published_at
                ? formatUtcDate(new Date(teaser.published_at))
                : "Unpublished"}
            </span>
            <span>·</span>
            <span>
              Viewer tier:{" "}
              <strong className="font-medium text-foreground">
                {TIER_LABELS[viewer.effectiveTier]}
              </strong>
            </span>
            {teaser.is_free ? (
              <>
                <span>·</span>
                <span className="font-medium text-primary">
                  Open access briefing
                </span>
              </>
            ) : isCustomSchedule ? (
              <>
                <span>·</span>
                <span className="font-medium text-primary">
                  Custom per-item release schedule
                </span>
              </>
            ) : null}
          </div>
        </header>

        {/* Flow-generated cover image */}
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-border bg-[#121819]">
          <img
            src={cover.src}
            alt={cover.alt}
            className="h-full w-full object-cover"
          />
        </div>

        {/* Release timeline bar */}
        {!teaser.is_free ? (
          <div className="grid gap-3 rounded-xl border border-border bg-secondary/45 p-5 sm:grid-cols-3">
            {scheduleRows.map((row) => {
              const released = row.date
                ? now.getTime() >= row.date.getTime()
                : false;
              const isViewerTier = viewer.effectiveTier === row.tier;
              return (
                <div
                  key={row.tier}
                  className={`flex flex-col gap-1 rounded-lg border px-4 py-3 ${
                    isViewerTier
                      ? "border-primary bg-card"
                      : "border-border/70 bg-card/60"
                  }`}
                >
                  <span className="text-xs font-medium text-foreground">
                    {row.label}
                    {isViewerTier ? " (your plan)" : ""}
                  </span>
                  <span
                    className={`text-xs tabular-nums ${
                      released
                        ? "font-medium text-primary"
                        : "text-muted-foreground"
                    }`}
                  >
                    {row.date
                      ? `${released ? "Unlocked" : "Unlocks"} ${formatUtcDate(row.date)}`
                      : "Pending"}
                  </span>
                </div>
              );
            })}
          </div>
        ) : null}

        {/* Protected Body OR Access Vault */}
        {body ? (
          <div className="flex flex-col gap-10">
            <EditorialMarkdown content={body} />

            {mediaList.length > 0 ? (
              <section className="flex flex-col gap-4 border-t border-border pt-8">
                <div className="flex flex-col gap-1">
                  <h2 className="font-heading text-2xl font-medium text-foreground">
                    Private research attachments
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Stored in a private bucket and served on demand via
                    60-second signed URLs after server-side PostgreSQL RLS
                    verification.
                  </p>
                </div>

                <div className="flex flex-col gap-4">
                  {mediaList.map((media) => (
                    <MediaAttachmentCard key={media.id} media={media} />
                  ))}
                </div>
              </section>
            ) : null}

            <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/40 px-4 py-3 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 shrink-0 text-primary" />
              <span>
                Verified via PostgreSQL Row Level Security using your live
                session token.
              </span>
            </div>
          </div>
        ) : (
          <section className="relative overflow-hidden rounded-2xl border border-border bg-[#0e1415] p-8 text-[#f5f4ef] sm:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-25"
              style={{
                background:
                  "radial-gradient(65% 70% at 85% 15%, rgba(28, 128, 94, 0.45), transparent 70%)",
              }}
            />

            <div className="relative flex flex-col gap-6">
              <div className="flex items-center gap-3 text-[#6ee7b7]">
                {decision.allowed === false &&
                decision.reason === "scheduled_for_tier" ? (
                  <CalendarClock className="size-6" />
                ) : (
                  <Lock className="size-6" />
                )}
                <span className="text-sm font-medium">
                  Full report and attached media protected by PostgreSQL RLS
                </span>
              </div>

              <div className="flex max-w-2xl flex-col gap-2">
                <h2 className="font-heading text-3xl font-medium text-[#faf9f5]">
                  {decision.allowed === false &&
                  decision.reason === "scheduled_for_tier"
                    ? `Available to your ${TIER_LABELS[viewer.effectiveTier]} plan on ${formatUtcDate(decision.availableAt)}`
                    : decision.allowed === false &&
                        decision.reason === "subscription_required"
                      ? `Unlock with ${TIER_LABELS[decision.recommendedTier]} membership`
                      : "Access restricted"}
                </h2>
                <p className="text-sm leading-relaxed text-[#c6ccc8]">
                  {decision.allowed === false &&
                  decision.reason === "scheduled_for_tier"
                    ? decision.fasterTier && decision.fasterTierAvailableNow
                      ? `Your current plan unlocks this dossier in ${decision.daysRemaining} days. Upgrade to ${TIER_LABELS[decision.fasterTier]} to read the full report and access private attachments immediately.`
                      : `This item enters your tier window in ${decision.daysRemaining} days. Zero bytes of the full report body were queried or returned to your browser.`
                    : "Sign in with a demo account or subscribe to read the full report body and unlock private PDF dossiers and analyst video streams."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  size="lg"
                  render={<Link href="/pricing" />}
                  nativeButton={false}
                  className="bg-[#1b7a59] text-white hover:bg-[#166549]"
                >
                  {decision.allowed === false &&
                  decision.reason === "scheduled_for_tier" &&
                  decision.fasterTier
                    ? `Upgrade to ${TIER_LABELS[decision.fasterTier]}`
                    : "View membership plans"}
                </Button>
                {!viewer.userId ? (
                  <Button
                    size="lg"
                    variant="outline"
                    render={
                      <Link
                        href={`/login?next=${encodeURIComponent(`/library/${slug}`)}`}
                      />
                    }
                    nativeButton={false}
                    className="border-white/20 bg-transparent text-white hover:bg-white/10"
                  >
                    Try demo login
                  </Button>
                ) : null}
              </div>
            </div>
          </section>
        )}
      </article>
    </>
  );
}

import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { AdminPreviewWorkbench } from "@/components/admin-preview-workbench";
import {
  evaluateAccessDecision,
  formatUtcDate,
  TIER_LABELS,
  type ContentStatus,
  type Tier,
} from "@/lib/domain/access";

export const metadata: Metadata = {
  title: "Admin View-as Preview",
};

const VALID_TIERS = new Set<Tier>(["none", "basic", "gold", "premium"]);

export default async function AdminPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string; tier?: string }>;
}) {
  const { slug: requestedSlug, tier: requestedTier } = await searchParams;
  const asTier: Tier =
    requestedTier && VALID_TIERS.has(requestedTier as Tier)
      ? (requestedTier as Tier)
      : "basic";

  const supabase = await createClient();

  const { data: items } = await supabase
    .from("content_items")
    .select(
      "id, slug, title, summary, type, topic, cover_path, is_free, status, published_at, offset_premium_days, offset_gold_days, offset_basic_days"
    )
    .order("published_at", { ascending: false, nullsFirst: false });

  const allItems = items ?? [];
  if (allItems.length === 0) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-12 text-sm text-muted-foreground">
        No content items found. Seed or create an item first.
      </div>
    );
  }

  const selected =
    allItems.find((item) => item.slug === requestedSlug) ?? allItems[0];

  // Call the exact admin-only SQL RPC (never bypasses tier logic!)
  const [rpcResult, bodyResult, mediaResult] = await Promise.all([
    supabase.rpc("admin_preview_access", {
      p_content_id: selected.id,
      p_as_tier: asTier,
    }),
    supabase
      .from("content_bodies")
      .select("body")
      .eq("content_id", selected.id)
      .maybeSingle(),
    supabase
      .from("content_media")
      .select("id")
      .eq("content_id", selected.id),
  ]);

  const sqlAllowed = Boolean(rpcResult.data);
  const decision = evaluateAccessDecision(
    {
      status: selected.status as ContentStatus,
      is_free: selected.is_free,
      published_at: selected.published_at,
      offset_premium_days: selected.offset_premium_days,
      offset_gold_days: selected.offset_gold_days,
      offset_basic_days: selected.offset_basic_days,
    },
    asTier,
    new Date()
  );

  let decisionSummary = "";
  if (decision.allowed) {
    decisionSummary =
      decision.reason === "free"
        ? "Open-access briefing (is_free = true)"
        : `Unlocked since ${formatUtcDate(decision.unlockedAt)}`;
  } else if (decision.reason === "unpublished") {
    decisionSummary = `Blocked because item status is "${selected.status}"`;
  } else if (decision.reason === "scheduled_for_tier") {
    decisionSummary = `Unlocks for ${TIER_LABELS[asTier]} on ${formatUtcDate(decision.availableAt)} (${decision.daysRemaining}d remaining)`;
  } else {
    decisionSummary = `Requires ${TIER_LABELS[decision.recommendedTier]} membership`;
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-10">
      <AdminPreviewWorkbench
        items={allItems.map((i) => ({
          id: i.id,
          slug: i.slug,
          title: i.title,
          status: i.status,
        }))}
        selectedItem={{
          id: selected.id,
          slug: selected.slug,
          title: selected.title,
          summary: selected.summary,
          body: bodyResult.data?.body ?? "",
          type: selected.type,
          topic: selected.topic,
          coverPath: selected.cover_path,
          status: selected.status,
          isFree: selected.is_free,
          publishedAt: selected.published_at,
          offsets: {
            premium: selected.offset_premium_days,
            gold: selected.offset_gold_days,
            basic: selected.offset_basic_days,
          },
          mediaCount: mediaResult.data?.length ?? 0,
        }}
        asTier={asTier}
        sqlAllowed={sqlAllowed}
        decisionSummary={decisionSummary}
      />
    </div>
  );
}

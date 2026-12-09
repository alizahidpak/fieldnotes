import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/admin";
import { MS_PER_DAY } from "@/lib/domain/access";

const SEEDED_DAYS_AGO: Record<string, number | null> = {
  "fieldnotes-methodology-release-windows": 45,
  "global-grid-interconnection-primer": 18,
  "maritime-chokepoints-open-briefing": 5,
  "packaging-yields-free-glossary": 62,
  "substation-transformer-backlog-q4": 1,
  "inference-cluster-power-density-video": 2,
  "hbm-packaging-yield-tracker": 3,
  "european-sovereign-refinancing-wall": 4,
  "port-automation-labor-economics": 5,
  "biotech-phase2-licensing-multiples": 2,
  "custom-silicon-tco-benchmark": 10,
  "nordic-hydro-reservoir-dispatch": 12,
  "wafer-fab-water-recycling-video": 15,
  "lng-carrier-orderbook-glut": 17,
  "glp1-oral-manufacturing-capacity": 20,
  "japan-jgb-insurer-repatriation": 24,
  "enterprise-rag-latency-audit": 35,
  "battery-storage-ancillary-saturation": 42,
  "lithography-pellicle-throughput-video": 50,
  "nearshoring-rail-border-congestion": 58,
  "adc-linker-chemistry-patent-cliff": 70,
  "em-local-currency-reserve-buffers": 84,
  "upcoming-draft-nuclear-smr-financing": null,
  "archived-2024-cobalt-supply-note": 400,
};

export interface DemoResetSummary {
  removedVisitorItems: number;
  removedVisitorFiles: number;
  refreshedSeededItems: number;
  refreshedDemoSubs: number;
}

/**
 * Idempotent daily reset executed by Vercel Schedules:
 * 1. Deletes any visitor-created non-seeded items (`is_seeded = false`) and their uploaded files.
 * 2. Refreshes `published_at` on the 24 seeded items relative to now so all lock windows remain live forever.
 * 3. Renews `current_period_end` on seeded demo subscriptions.
 */
export async function resetDemoEnvironment(): Promise<DemoResetSummary> {
  const admin = createServiceRoleClient();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  // 1. Clean up visitor-uploaded media files (non-seeded)
  const { data: visitorMedia } = await admin
    .from("content_media")
    .select("id, storage_path")
    .eq("is_seeded", false);

  let removedVisitorFiles = 0;
  if (visitorMedia && visitorMedia.length > 0) {
    const paths = visitorMedia.map((m) => m.storage_path);
    await admin.storage.from("content-media").remove(paths);
    await admin
      .from("content_media")
      .delete()
      .in(
        "id",
        visitorMedia.map((m) => m.id)
      );
    removedVisitorFiles = visitorMedia.length;
  }

  // 2. Delete visitor-created non-seeded content items
  const { data: deletedItems } = await admin
    .from("content_items")
    .delete()
    .eq("is_seeded", false)
    .select("id");

  const removedVisitorItems = deletedItems?.length ?? 0;

  // 3. Refresh relative publish dates on seeded items so every tier lock state stays visible
  let refreshedSeededItems = 0;
  for (const [slug, daysAgo] of Object.entries(SEEDED_DAYS_AGO)) {
    const publishedAt =
      daysAgo === null
        ? null
        : new Date(nowMs - daysAgo * MS_PER_DAY).toISOString();

    const { error } = await admin
      .from("content_items")
      .update({
        published_at: publishedAt,
        updated_at: nowIso,
      })
      .eq("slug", slug)
      .eq("is_seeded", true);

    if (!error) {
      refreshedSeededItems += 1;
    }
  }

  // 4. Refresh seeded demo subscription renewal dates
  const nextPeriodEnd = new Date(nowMs + 30 * MS_PER_DAY).toISOString();
  const { data: updatedSubs } = await admin
    .from("subscriptions")
    .update({
      status: "active",
      current_period_end: nextPeriodEnd,
      ends_at: null,
      past_due_since: null,
      updated_at: nowIso,
    })
    .eq("provider", "seeded")
    .select("id");

  return {
    removedVisitorItems,
    removedVisitorFiles,
    refreshedSeededItems,
    refreshedDemoSubs: updatedSubs?.length ?? 0,
  };
}

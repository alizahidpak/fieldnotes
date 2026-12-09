import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import {
  AdminContentManager,
  type AdminContentRow,
} from "@/components/admin-content-manager";
import type { ContentStatus, ContentType } from "@/lib/domain/access";

export const metadata: Metadata = {
  title: "Admin Content",
};

export default async function AdminContentPage() {
  const supabase = await createClient();

  const [itemsResult, mediaResult] = await Promise.all([
    supabase
      .from("content_items")
      .select(
        "id, slug, title, type, topic, is_free, is_seeded, status, published_at, offset_premium_days, offset_gold_days, offset_basic_days, updated_at"
      )
      .order("updated_at", { ascending: false }),
    supabase.from("content_media").select("content_id"),
  ]);

  const mediaCountMap = new Map<string, number>();
  for (const row of mediaResult.data ?? []) {
    mediaCountMap.set(
      row.content_id,
      (mediaCountMap.get(row.content_id) ?? 0) + 1
    );
  }

  const rows: AdminContentRow[] = (itemsResult.data ?? []).map((item) => ({
    id: item.id,
    slug: item.slug,
    title: item.title,
    type: item.type as ContentType,
    topic: item.topic,
    is_free: item.is_free,
    is_seeded: item.is_seeded,
    status: item.status as ContentStatus,
    published_at: item.published_at,
    offset_premium_days: item.offset_premium_days,
    offset_gold_days: item.offset_gold_days,
    offset_basic_days: item.offset_basic_days,
    updated_at: item.updated_at,
    mediaCount: mediaCountMap.get(item.id) ?? 0,
  }));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <AdminContentManager initialRows={rows} />
    </div>
  );
}

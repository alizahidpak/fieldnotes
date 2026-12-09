import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminContentEditor } from "@/components/admin-content-editor";
import type { ContentStatus, ContentType } from "@/lib/domain/access";

export const metadata: Metadata = {
  title: "Edit Content Item",
};

export default async function AdminEditContentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [itemResult, bodyResult, mediaResult] = await Promise.all([
    supabase
      .from("content_items")
      .select(
        "id, slug, title, summary, type, topic, cover_path, is_free, is_seeded, status, published_at, offset_premium_days, offset_gold_days, offset_basic_days"
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("content_bodies")
      .select("body")
      .eq("content_id", id)
      .maybeSingle(),
    supabase
      .from("content_media")
      .select("id, filename, kind, mime_type, size_bytes")
      .eq("content_id", id)
      .order("created_at", { ascending: true }),
  ]);

  const item = itemResult.data;
  if (!item) {
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-10">
      <AdminContentEditor
        initial={{
          id: item.id,
          title: item.title,
          slug: item.slug,
          summary: item.summary,
          body: bodyResult.data?.body ?? "",
          type: item.type as ContentType,
          topic: item.topic,
          cover_path: item.cover_path,
          is_free: item.is_free,
          is_seeded: item.is_seeded,
          status: item.status as ContentStatus,
          published_at: item.published_at,
          offset_premium_days: item.offset_premium_days,
          offset_gold_days: item.offset_gold_days,
          offset_basic_days: item.offset_basic_days,
          media: mediaResult.data ?? [],
        }}
      />
    </div>
  );
}

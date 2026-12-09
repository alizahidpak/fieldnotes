"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";

const statusSchema = z.enum(["draft", "published", "archived"]);

const contentInputSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(180),
  slug: z
    .string()
    .trim()
    .min(3, "Slug must be at least 3 characters")
    .max(120)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug must contain lowercase letters, numbers, and hyphens only"
    ),
  summary: z
    .string()
    .trim()
    .min(10, "Summary must be at least 10 characters")
    .max(600),
  body: z.string().trim().min(20, "Body must be at least 20 characters"),
  type: z.enum(["report", "video", "brief"]),
  topic: z.string().trim().min(2, "Topic is required").max(80),
  cover_path: z.string().trim().nullable().optional(),
  is_free: z.boolean(),
  status: statusSchema,
  published_at: z.string().nullable().optional(),
  offset_premium_days: z.coerce.number().int().min(0).max(365),
  offset_gold_days: z.coerce.number().int().min(0).max(365),
  offset_basic_days: z.coerce.number().int().min(0).max(365),
});

export type SaveContentInput = z.infer<typeof contentInputSchema>;

export async function updateContentStatusAction(
  id: string,
  nextStatus: "draft" | "published" | "archived"
): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();

  const parsedId = z.string().uuid().safeParse(id);
  const parsedStatus = statusSchema.safeParse(nextStatus);
  if (!parsedId.success || !parsedStatus.success) {
    return { ok: false, error: "Invalid item or status." };
  }

  const supabase = await createClient();
  const { data: current } = await supabase
    .from("content_items")
    .select("published_at, slug")
    .eq("id", parsedId.data)
    .maybeSingle();

  if (!current) {
    return { ok: false, error: "Content item not found." };
  }

  const updatePayload: {
    status: "draft" | "published" | "archived";
    published_at?: string | null;
    updated_at: string;
  } = {
    status: parsedStatus.data,
    updated_at: new Date().toISOString(),
  };

  if (parsedStatus.data === "published" && !current.published_at) {
    updatePayload.published_at = new Date().toISOString();
  }

  const { error } = await supabase
    .from("content_items")
    .update(updatePayload)
    .eq("id", parsedId.data);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/content");
  revalidatePath("/library");
  revalidatePath(`/library/${current.slug}`);
  return { ok: true };
}

export async function saveContentItemAction(
  input: SaveContentInput
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const viewer = await requireAdmin();
  const parsed = contentInputSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid content fields.",
    };
  }

  const data = parsed.data;
  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  let publishedAt: string | null = null;
  if (data.published_at && data.published_at.trim() !== "") {
    const ms = Date.parse(data.published_at);
    if (Number.isNaN(ms)) {
      return { ok: false, error: "Invalid publish timestamp." };
    }
    publishedAt = new Date(ms).toISOString();
  } else if (data.status === "published") {
    publishedAt = nowIso;
  }

  const coverPath =
    data.cover_path && data.cover_path.trim() !== ""
      ? data.cover_path.trim()
      : null;

  if (data.id) {
    const { error: itemErr } = await supabase
      .from("content_items")
      .update({
        title: data.title,
        slug: data.slug,
        summary: data.summary,
        type: data.type,
        topic: data.topic,
        cover_path: coverPath,
        is_free: data.is_free,
        status: data.status,
        published_at: publishedAt,
        offset_premium_days: data.offset_premium_days,
        offset_gold_days: data.offset_gold_days,
        offset_basic_days: data.offset_basic_days,
        updated_at: nowIso,
      })
      .eq("id", data.id);

    if (itemErr) {
      return { ok: false, error: itemErr.message };
    }

    const { error: bodyErr } = await supabase.from("content_bodies").upsert(
      {
        content_id: data.id,
        body: data.body,
        updated_at: nowIso,
      },
      { onConflict: "content_id" }
    );

    if (bodyErr) {
      return { ok: false, error: bodyErr.message };
    }

    revalidatePath("/admin/content");
    revalidatePath(`/admin/content/${data.id}/edit`);
    revalidatePath("/library");
    revalidatePath(`/library/${data.slug}`);
    return { ok: true, id: data.id };
  }

  const { data: created, error: createErr } = await supabase
    .from("content_items")
    .insert({
      title: data.title,
      slug: data.slug,
      summary: data.summary,
      type: data.type,
      topic: data.topic,
      cover_path: coverPath,
      is_free: data.is_free,
      status: data.status,
      published_at: publishedAt,
      offset_premium_days: data.offset_premium_days,
      offset_gold_days: data.offset_gold_days,
      offset_basic_days: data.offset_basic_days,
      created_by: viewer.userId,
      updated_at: nowIso,
    })
    .select("id")
    .single();

  if (createErr || !created) {
    return {
      ok: false,
      error: createErr?.message ?? "Failed to create content item.",
    };
  }

  const { error: bodyErr } = await supabase.from("content_bodies").insert({
    content_id: created.id,
    body: data.body,
    updated_at: nowIso,
  });

  if (bodyErr) {
    await supabase.from("content_items").delete().eq("id", created.id);
    return { ok: false, error: bodyErr.message };
  }

  revalidatePath("/admin/content");
  revalidatePath("/library");
  return { ok: true, id: created.id };
}

export async function deleteContentItemAction(
  id: string
): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = z.string().uuid().safeParse(id);
  if (!parsed.success) {
    return { ok: false, error: "Invalid item ID." };
  }

  const supabase = await createClient();
  const { data: mediaRows } = await supabase
    .from("content_media")
    .select("storage_path")
    .eq("content_id", parsed.data);

  if (mediaRows && mediaRows.length > 0) {
    const serviceClient = createServiceRoleClient();
    await serviceClient.storage
      .from("content-media")
      .remove(mediaRows.map((m) => m.storage_path));
  }

  const { error } = await supabase
    .from("content_items")
    .delete()
    .eq("id", parsed.data);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/content");
  revalidatePath("/library");
  return { ok: true };
}

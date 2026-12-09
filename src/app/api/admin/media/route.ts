import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";

const ALLOWED_MIME_TYPES: Record<string, "pdf" | "video" | "image"> = {
  "application/pdf": "pdf",
  "video/mp4": "video",
  "video/webm": "video",
  "image/png": "image",
  "image/jpeg": "image",
  "image/webp": "image",
};

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB cap in protected demo mode

const deleteSchema = z.object({
  mediaId: z.string().uuid(),
});

async function verifyAdminRequest() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false as const, status: 401, error: "Authentication required" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    return { ok: false as const, status: 403, error: "Admin access required" };
  }

  return { ok: true as const, userId: user.id };
}

export async function POST(request: NextRequest) {
  const auth = await verifyAdminRequest();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const formData = await request.formData();
  const contentIdRaw = formData.get("contentId");
  const file = formData.get("file");

  const contentIdParsed = z.string().uuid().safeParse(contentIdRaw);
  if (!contentIdParsed.success) {
    return NextResponse.json({ error: "Valid contentId is required" }, { status: 400 });
  }

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File upload is required" }, { status: 400 });
  }

  const kind = ALLOWED_MIME_TYPES[file.type];
  if (!kind) {
    return NextResponse.json(
      { error: `Unsupported file type: ${file.type || "unknown"}` },
      { status: 400 }
    );
  }

  if (file.size <= 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "File size must be between 1 byte and 2 MB in demo mode." },
      { status: 400 }
    );
  }

  const serviceClient = createServiceRoleClient();

  const { data: targetItem } = await serviceClient
    .from("content_items")
    .select("id, is_seeded")
    .eq("id", contentIdParsed.data)
    .maybeSingle();

  if (!targetItem) {
    return NextResponse.json({ error: "Content item not found" }, { status: 404 });
  }

  if (targetItem.is_seeded) {
    return NextResponse.json(
      {
        error:
          "Seeded demo items are protected. Create a new item to test private media uploads.",
      },
      { status: 403 }
    );
  }

  const safeFilename = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  const storagePath = `items/${contentIdParsed.data}/${Date.now()}-${safeFilename}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await serviceClient.storage
    .from("content-media")
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadErr) {
    return NextResponse.json(
      { error: `Storage upload failed: ${uploadErr.message}` },
      { status: 500 }
    );
  }

  const { data: inserted, error: insertErr } = await serviceClient
    .from("content_media")
    .insert({
      content_id: contentIdParsed.data,
      storage_path: storagePath,
      filename: safeFilename,
      kind,
      mime_type: file.type,
      size_bytes: file.size,
    })
    .select("id, content_id, storage_path, filename, kind, mime_type, size_bytes, created_at")
    .single();

  if (insertErr || !inserted) {
    await serviceClient.storage.from("content-media").remove([storagePath]);
    return NextResponse.json(
      { error: `Failed saving media metadata: ${insertErr?.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ media: inserted }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const auth = await verifyAdminRequest();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid mediaId" }, { status: 400 });
  }

  const serviceClient = createServiceRoleClient();
  const { data: existing } = await serviceClient
    .from("content_media")
    .select("id, storage_path, is_seeded")
    .eq("id", parsed.data.mediaId)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Media not found" }, { status: 404 });
  }

  if (existing.is_seeded) {
    return NextResponse.json(
      { error: "Seeded demo media attachments are protected." },
      { status: 403 }
    );
  }

  await serviceClient.storage.from("content-media").remove([existing.storage_path]);
  await serviceClient.from("content_media").delete().eq("id", existing.id);

  return NextResponse.json({ deleted: true });
}

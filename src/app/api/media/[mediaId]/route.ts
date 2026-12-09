import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/admin";

const SIGNED_URL_TTL_SECONDS = 60;

const paramsSchema = z.object({
  mediaId: z.string().uuid("Invalid media identifier"),
});

/**
 * Private media access gate.
 * 1. Verifies the caller's session via `@supabase/ssr` so RLS runs as the caller.
 * 2. Explicitly checks `can_access(auth.uid(), content_id)` (or admin role) in Postgres.
 * 3. Only if authorized, issues a 60-second signed URL from the private `content-media` bucket.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ mediaId: string }> }
) {
  const rawParams = await context.params;
  const parsed = paramsSchema.safeParse(rawParams);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid media ID" },
      { status: 400, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const { mediaId } = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Query content_media through the user's session client (RLS enforced)
  const { data: authorizedMedia } = await supabase
    .from("content_media")
    .select("id, content_id, storage_path, filename, kind, mime_type, size_bytes")
    .eq("id", mediaId)
    .maybeSingle();

  const serviceClient = createServiceRoleClient();

  if (!authorizedMedia) {
    // Distinguish 404 (non-existent) vs 403 (exists, but caller lacks tier access)
    const { data: existsRow } = await serviceClient
      .from("content_media")
      .select("id")
      .eq("id", mediaId)
      .maybeSingle();

    if (!existsRow) {
      return NextResponse.json(
        { error: "Media attachment not found" },
        { status: 404, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    return NextResponse.json(
      {
        error:
          "Your current subscription tier does not have access to this media asset.",
      },
      { status: 403, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  // Defense in depth: double-check SQL can_access() or admin role before signing
  let isAdmin = false;
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    isAdmin = profile?.role === "admin";
  }

  if (!isAdmin) {
    const { data: allowed, error: accessErr } = await supabase.rpc(
      "can_access",
      {
        p_user_id: user?.id ?? (null as unknown as string),
        p_content_id: authorizedMedia.content_id,
      }
    );

    if (accessErr || !allowed) {
      return NextResponse.json(
        { error: "Access denied for your current tier." },
        { status: 403, headers: { "Cache-Control": "private, no-store" } }
      );
    }
  }

  const download = request.nextUrl.searchParams.get("download") === "1";

  const { data: signed, error: signErr } = await serviceClient.storage
    .from("content-media")
    .createSignedUrl(authorizedMedia.storage_path, SIGNED_URL_TTL_SECONDS, {
      download: download ? authorizedMedia.filename : undefined,
    });

  if (signErr || !signed?.signedUrl) {
    return NextResponse.json(
      { error: "Failed to sign private media URL" },
      { status: 500, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  return NextResponse.json(
    {
      url: signed.signedUrl,
      expiresIn: SIGNED_URL_TTL_SECONDS,
      expiresAt: new Date(
        Date.now() + SIGNED_URL_TTL_SECONDS * 1000
      ).toISOString(),
      filename: authorizedMedia.filename,
      kind: authorizedMedia.kind,
      mimeType: authorizedMedia.mime_type,
      sizeBytes: authorizedMedia.size_bytes,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
      },
    }
  );
}

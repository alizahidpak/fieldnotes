import { config as loadEnv } from "dotenv";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { DEMO_PASSWORD } from "@/lib/auth/demo";

loadEnv({ path: path.resolve(process.cwd(), ".env.local"), override: true });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const PREMIUM_MEDIA_PATH =
  "seeded/substation-transformer-backlog-q4/fieldnotes-transformer-backlog-q4.pdf";
const BASIC_MEDIA_PATH =
  "seeded/enterprise-rag-latency-audit/fieldnotes-enterprise-rag-audit.pdf";
const FREE_MEDIA_PATH =
  "seeded/global-grid-interconnection-primer/fieldnotes-grid-interconnection-primer.pdf";

type TypedClient = SupabaseClient<Database>;

function makeClient(key = SUPABASE_ANON_KEY): TypedClient {
  return createClient<Database>(SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function signInAs(email: string): Promise<TypedClient> {
  const client = makeClient();
  const { error } = await client.auth.signInWithPassword({
    email,
    password: DEMO_PASSWORD,
  });
  if (error) {
    throw new Error(`Sign-in failed for ${email}: ${error.message}`);
  }
  return client;
}

describe("Private storage & signed media security", () => {
  let serviceClient: TypedClient;
  let anonClient: TypedClient;
  let basicClient: TypedClient;
  let premiumClient: TypedClient;
  let premiumMediaId: string;

  beforeAll(async () => {
    serviceClient = makeClient(SUPABASE_SERVICE_ROLE_KEY);
    anonClient = makeClient();
    [basicClient, premiumClient] = await Promise.all([
      signInAs("basic@fieldnotes.demo"),
      signInAs("premium@fieldnotes.demo"),
    ]);

    const { data: row, error } = await serviceClient
      .from("content_media")
      .select("id")
      .eq("storage_path", PREMIUM_MEDIA_PATH)
      .single();

    if (error || !row) {
      throw new Error(
        `Seeded premium media missing. Run pnpm db:seed first. Error: ${error?.message}`
      );
    }

    premiumMediaId = row.id;
  });

  it("hides Premium content_media rows from Basic and Anonymous via RLS", async () => {
    const { data: basicRows } = await basicClient
      .from("content_media")
      .select("id, storage_path")
      .eq("id", premiumMediaId);
    expect(basicRows).toEqual([]);

    const { data: anonRows } = await anonClient
      .from("content_media")
      .select("id, storage_path")
      .eq("id", premiumMediaId);
    expect(anonRows).toEqual([]);

    const { data: premiumRows } = await premiumClient
      .from("content_media")
      .select("id, storage_path")
      .eq("id", premiumMediaId);
    expect(premiumRows).toHaveLength(1);
  });

  it("denies Basic and Anonymous direct download from the private content-media storage bucket", async () => {
    const { data: basicDownload, error: basicErr } = await basicClient.storage
      .from("content-media")
      .download(PREMIUM_MEDIA_PATH);

    expect(basicDownload).toBeNull();
    expect(basicErr).not.toBeNull();

    const { data: anonDownload, error: anonErr } = await anonClient.storage
      .from("content-media")
      .download(BASIC_MEDIA_PATH);

    expect(anonDownload).toBeNull();
    expect(anonErr).not.toBeNull();

    // Even direct unauthenticated public object URL must fail because bucket is private
    const publicAttempt = await fetch(
      `${SUPABASE_URL}/storage/v1/object/public/content-media/${PREMIUM_MEDIA_PATH}`
    );
    expect(publicAttempt.ok).toBe(false);
  });

  it("serves valid PDF bytes via short-lived signed URL and rejects expired signed URLs", async () => {
    const { data: freshSigned, error: signErr } = await serviceClient.storage
      .from("content-media")
      .createSignedUrl(FREE_MEDIA_PATH, 60);

    expect(signErr).toBeNull();
    expect(freshSigned?.signedUrl).toBeTruthy();

    const freshResponse = await fetch(freshSigned!.signedUrl);
    expect(freshResponse.status).toBe(200);
    const pdfText = await freshResponse.text();
    expect(pdfText.startsWith("%PDF-1.4")).toBe(true);

    // Issue a 1-second signed URL, wait past expiry, and verify Supabase rejects it
    const { data: expiringSigned, error: expSignErr } =
      await serviceClient.storage
        .from("content-media")
        .createSignedUrl(PREMIUM_MEDIA_PATH, 1);

    expect(expSignErr).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 2200));

    const expiredResponse = await fetch(expiringSigned!.signedUrl);
    expect(expiredResponse.ok).toBe(false);
    expect([400, 401, 403]).toContain(expiredResponse.status);
  });
});

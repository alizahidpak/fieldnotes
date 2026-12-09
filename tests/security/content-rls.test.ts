import { config as loadEnv } from "dotenv";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { DEMO_PASSWORD } from "@/lib/auth/demo";

loadEnv({ path: path.resolve(process.cwd(), ".env.local"), override: true });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const PREMIUM_ONLY_SLUG = "substation-transformer-backlog-q4"; // published 1 day ago (+0/+7/+30)
const GOLD_ELIGIBLE_SLUG = "custom-silicon-tco-benchmark"; // published 10 days ago (+0/+7/+30)
const BASIC_ELIGIBLE_SLUG = "enterprise-rag-latency-audit"; // published 35 days ago (+0/+7/+30)
const FREE_SLUG = "global-grid-interconnection-primer"; // is_free = true
const DRAFT_SLUG = "upcoming-draft-nuclear-smr-financing"; // status = draft
const ARCHIVED_SLUG = "archived-2024-cobalt-supply-note"; // status = archived

type TypedClient = SupabaseClient<Database>;

function makeAnonClient(): TypedClient {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required for security tests."
    );
  }
  return createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function signInAs(email: string): Promise<{
  client: TypedClient;
  userId: string;
}> {
  const client = makeAnonClient();
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password: DEMO_PASSWORD,
  });
  if (error || !data.user) {
    throw new Error(`Failed signing in as ${email}: ${error?.message}`);
  }
  return { client, userId: data.user.id };
}

describe("Supabase RLS & SQL security enforcement", () => {
  let anonClient: TypedClient;
  let basic: { client: TypedClient; userId: string };
  let gold: { client: TypedClient; userId: string };
  let premium: { client: TypedClient; userId: string };
  let admin: { client: TypedClient; userId: string };

  let itemIds: Record<string, string> = {};

  beforeAll(async () => {
    anonClient = makeAnonClient();
    [basic, gold, premium, admin] = await Promise.all([
      signInAs("basic@fieldnotes.demo"),
      signInAs("gold@fieldnotes.demo"),
      signInAs("premium@fieldnotes.demo"),
      signInAs("admin@fieldnotes.demo"),
    ]);

    const { data: items, error } = await admin.client
      .from("content_items")
      .select("id, slug")
      .in("slug", [
        PREMIUM_ONLY_SLUG,
        GOLD_ELIGIBLE_SLUG,
        BASIC_ELIGIBLE_SLUG,
        FREE_SLUG,
        DRAFT_SLUG,
        ARCHIVED_SLUG,
      ]);

    if (error || !items || items.length < 6) {
      throw new Error(
        `Seeded content items missing (${items?.length ?? 0}/6). Run pnpm db:seed first. Error: ${error?.message}`
      );
    }

    itemIds = Object.fromEntries(items.map((row) => [row.slug, row.id]));
  });

  it("blocks Basic user from reading Premium-only body directly via Supabase REST API", async () => {
    const { data: bodyRows, error: bodyErr } = await basic.client
      .from("content_bodies")
      .select("content_id, body")
      .eq("content_id", itemIds[PREMIUM_ONLY_SLUG]);

    expect(bodyErr).toBeNull();
    expect(bodyRows).toEqual([]);

    const { data: fullRows, error: fullErr } = await basic.client
      .from("content_items_full")
      .select("id, slug, body")
      .eq("slug", PREMIUM_ONLY_SLUG);

    expect(fullErr).toBeNull();
    expect(fullRows).toEqual([]);
  });

  it("blocks Basic user from reading Gold-only body (+10d), while allowing Basic-eligible (+35d) body", async () => {
    const { data: goldRows } = await basic.client
      .from("content_items_full")
      .select("id, body")
      .eq("slug", GOLD_ELIGIBLE_SLUG);
    expect(goldRows).toEqual([]);

    const { data: basicRows, error } = await basic.client
      .from("content_items_full")
      .select("id, body")
      .eq("slug", BASIC_ELIGIBLE_SLUG);

    expect(error).toBeNull();
    expect(basicRows).toHaveLength(1);
    expect(basicRows?.[0]?.body?.length ?? 0).toBeGreaterThan(50);
  });

  it("allows Gold user to read Gold-eligible (+10d) body, but blocks Premium-only (+1d) body", async () => {
    const { data: allowed } = await gold.client
      .from("content_items_full")
      .select("id, body")
      .eq("slug", GOLD_ELIGIBLE_SLUG);
    expect(allowed).toHaveLength(1);

    const { data: denied } = await gold.client
      .from("content_items_full")
      .select("id, body")
      .eq("slug", PREMIUM_ONLY_SLUG);
    expect(denied).toEqual([]);
  });

  it("allows Premium user to read day-zero (+1d) body, while blocking draft and archived items", async () => {
    const { data: dayZero } = await premium.client
      .from("content_items_full")
      .select("id, body")
      .eq("slug", PREMIUM_ONLY_SLUG);
    expect(dayZero).toHaveLength(1);

    const { data: draftRows } = await premium.client
      .from("content_bodies")
      .select("content_id, body")
      .eq("content_id", itemIds[DRAFT_SLUG]);
    expect(draftRows).toEqual([]);

    const { data: archivedRows } = await premium.client
      .from("content_bodies")
      .select("content_id, body")
      .eq("content_id", itemIds[ARCHIVED_SLUG]);
    expect(archivedRows).toEqual([]);
  });

  it("allows Anonymous visitor to read teasers and free bodies, but zero paid bodies", async () => {
    const { data: teasers, error: teaserErr } = await anonClient
      .from("content_teasers")
      .select("id, slug, title, summary")
      .eq("slug", PREMIUM_ONLY_SLUG);

    expect(teaserErr).toBeNull();
    expect(teasers).toHaveLength(1);
    expect("body" in (teasers?.[0] ?? {})).toBe(false);

    const { data: paidRows } = await anonClient
      .from("content_items_full")
      .select("id, body")
      .eq("slug", BASIC_ELIGIBLE_SLUG);
    expect(paidRows).toEqual([]);

    const { data: freeRows } = await anonClient
      .from("content_items_full")
      .select("id, body")
      .eq("slug", FREE_SLUG);
    expect(freeRows).toHaveLength(1);
  });

  it("prevents non-admins from reading other users' subscriptions or mutating their own subscription tier", async () => {
    const { data: allSubs, error: subsErr } = await basic.client
      .from("subscriptions")
      .select("user_id, tier");

    expect(subsErr).toBeNull();
    expect(allSubs).toHaveLength(1);
    expect(allSubs?.[0]?.user_id).toBe(basic.userId);
    expect(allSubs?.[0]?.tier).toBe("basic");

    // Attempt self-upgrade directly via Supabase REST API -> explicitly rejected by DB grants/RLS
    const { data: updatedRows, error: updateErr } = await basic.client
      .from("subscriptions")
      .update({ tier: "premium" })
      .eq("user_id", basic.userId)
      .select("tier");

    expect(updateErr).not.toBeNull();
    expect(updatedRows).toBeNull();

    const { data: effectiveTier, error: tierErr } = await basic.client.rpc(
      "effective_tier",
      { p_user_id: basic.userId }
    );
    expect(tierErr).toBeNull();
    expect(effectiveTier).toBe("basic");
  });

  it("prevents non-admins from reading billing_events or escalating profiles.role to admin", async () => {
    const { data: events, error: eventsErr } = await basic.client
      .from("billing_events")
      .select("id");
    expect(eventsErr).toBeNull();
    expect(events).toEqual([]);

    const { error: escalateErr } = await basic.client
      .from("profiles")
      .update({ role: "admin" })
      .eq("id", basic.userId);

    expect(escalateErr).not.toBeNull();
  });

  it("restricts admin_preview_access RPC to admins and evaluates explicit tiers without bypassing checks", async () => {
    const { error: basicRpcErr } = await basic.client.rpc(
      "admin_preview_access",
      {
        p_content_id: itemIds[PREMIUM_ONLY_SLUG],
        p_as_tier: "premium",
      }
    );
    expect(basicRpcErr).not.toBeNull();

    const { data: asBasic, error: err1 } = await admin.client.rpc(
      "admin_preview_access",
      {
        p_content_id: itemIds[PREMIUM_ONLY_SLUG],
        p_as_tier: "basic",
      }
    );
    expect(err1).toBeNull();
    expect(asBasic).toBe(false);

    const { data: asPremium, error: err2 } = await admin.client.rpc(
      "admin_preview_access",
      {
        p_content_id: itemIds[PREMIUM_ONLY_SLUG],
        p_as_tier: "premium",
      }
    );
    expect(err2).toBeNull();
    expect(asPremium).toBe(true);
  });

  it("denies non-admin direct reads on private content-media storage bucket", async () => {
    const { data, error } = await basic.client.storage
      .from("content-media")
      .download(
        "seeded/substation-transformer-backlog-q4/fieldnotes-transformer-backlog-q4.pdf"
      );

    expect(data).toBeNull();
    expect(error).not.toBeNull();
  });

  it("protects seeded demo items from edits/deletions and restricts visitor-created items to draft status", async () => {
    const { error: updateSeededErr } = await admin.client
      .from("content_items")
      .update({ title: "Attempted vandalism" })
      .eq("id", itemIds[PREMIUM_ONLY_SLUG]);
    expect(updateSeededErr).not.toBeNull();

    const { error: deleteSeededErr } = await admin.client
      .from("content_items")
      .delete()
      .eq("id", itemIds[PREMIUM_ONLY_SLUG]);
    expect(deleteSeededErr).not.toBeNull();

    // Visitor demo admin cannot publish arbitrary spam to the public /library
    const spamSlug = `visitor-spam-${Date.now()}`;
    const { error: publishErr } = await admin.client
      .from("content_items")
      .insert({
        slug: spamSlug,
        title: "Unauthorized public post",
        summary: "Must be blocked from publishing in protected demo mode.",
        type: "brief",
        topic: "Energy Grids",
        status: "published",
        is_free: true,
      });
    expect(publishErr).not.toBeNull();

    // Creating and deleting a draft visitor item still works seamlessly
    const slug = `visitor-smoke-${Date.now()}`;
    const { data: created, error: createErr } = await admin.client
      .from("content_items")
      .insert({
        slug,
        title: "Visitor test draft",
        summary: "Temporary item verifying protected demo mode allows new drafts.",
        type: "brief",
        topic: "Energy Grids",
        status: "draft",
        is_free: false,
        is_seeded: true, // trigger must force this to false
      })
      .select("id, is_seeded")
      .single();

    expect(createErr).toBeNull();
    expect(created?.is_seeded).toBe(false);

    const { error: cleanupErr } = await admin.client
      .from("content_items")
      .delete()
      .eq("id", created!.id);
    expect(cleanupErr).toBeNull();
  });
});

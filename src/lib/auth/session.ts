import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type {
  PaidTier,
  SubscriptionStatus,
  Tier,
} from "@/lib/domain/access";

export interface ViewerProfile {
  id: string;
  email: string;
  displayName: string;
  role: "user" | "admin";
}

export interface ViewerSubscription {
  id: string;
  provider: string;
  tier: PaidTier;
  status: SubscriptionStatus;
  currentPeriodEnd: string | null;
  endsAt: string | null;
  pastDueSince: string | null;
}

export interface ViewerContext {
  userId: string | null;
  profile: ViewerProfile | null;
  subscription: ViewerSubscription | null;
  effectiveTier: Tier;
  isAdmin: boolean;
}

const VALID_TIERS = new Set<Tier>(["none", "basic", "gold", "premium"]);

function toTier(value: string | null | undefined): Tier {
  if (value && VALID_TIERS.has(value as Tier)) {
    return value as Tier;
  }
  return "none";
}

/**
 * Loads the current viewer using the user's Supabase session (@supabase/ssr),
 * so RLS is strictly enforced and effective tier comes directly from SQL `effective_tier()`.
 */
export async function getViewerContext(): Promise<ViewerContext> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      userId: null,
      profile: null,
      subscription: null,
      effectiveTier: "none",
      isAdmin: false,
    };
  }

  const [profileResult, subscriptionResult, effectiveTierResult] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, email, display_name, role")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("subscriptions")
        .select(
          "id, provider, tier, status, current_period_end, ends_at, past_due_since"
        )
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase.rpc("effective_tier", {
        p_user_id: user.id,
      }),
    ]);

  const profileRow = profileResult.data;
  const subRow = subscriptionResult.data;

  const profile: ViewerProfile = profileRow
    ? {
        id: profileRow.id,
        email: profileRow.email,
        displayName: profileRow.display_name,
        role: profileRow.role === "admin" ? "admin" : "user",
      }
    : {
        id: user.id,
        email: user.email ?? "",
        displayName: user.email?.split("@")[0] ?? "Member",
        role: "user",
      };

  const subscription: ViewerSubscription | null = subRow
    ? {
        id: subRow.id,
        provider: subRow.provider,
        tier: subRow.tier as PaidTier,
        status: subRow.status as SubscriptionStatus,
        currentPeriodEnd: subRow.current_period_end,
        endsAt: subRow.ends_at,
        pastDueSince: subRow.past_due_since,
      }
    : null;

  return {
    userId: user.id,
    profile,
    subscription,
    effectiveTier: toTier(effectiveTierResult.data),
    isAdmin: profile.role === "admin",
  };
}

export async function requireAuth(nextPath = "/account"): Promise<ViewerContext> {
  const viewer = await getViewerContext();
  if (!viewer.userId) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return viewer;
}

export async function requireAdmin(): Promise<ViewerContext> {
  const viewer = await getViewerContext();
  if (!viewer.userId) {
    redirect("/login?next=/admin/content");
  }
  if (!viewer.isAdmin) {
    redirect("/library?error=admin_required");
  }
  return viewer;
}

export type PaidTier = "basic" | "gold" | "premium";
export type Tier = "none" | PaidTier;

export type SubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "unpaid";

export type ContentStatus = "draft" | "published" | "archived";
export type ContentType = "report" | "video" | "brief";

export const TIER_ORDER: Record<Tier, number> = {
  none: 0,
  basic: 1,
  gold: 2,
  premium: 3,
};

export const TIER_LABELS: Record<Tier, string> = {
  none: "Anonymous",
  basic: "Basic",
  gold: "Gold",
  premium: "Premium",
};

export const MS_PER_DAY = 86_400_000;

export interface SubscriptionSnapshot {
  tier: PaidTier;
  status: SubscriptionStatus;
  ends_at: string | null;
  past_due_since: string | null;
}

export interface ContentScheduleInput {
  status: ContentStatus;
  is_free: boolean;
  published_at: string | null;
  offset_premium_days: number;
  offset_gold_days: number;
  offset_basic_days: number;
}

export type AccessDecision =
  | {
      allowed: true;
      reason: "free" | "tier_released";
      unlockedAt: Date;
    }
  | {
      allowed: false;
      reason: "unpublished";
    }
  | {
      allowed: false;
      reason: "scheduled_for_tier";
      availableAt: Date;
      daysRemaining: number;
      fasterTier: PaidTier | null;
      fasterTierAvailableNow: boolean;
    }
  | {
      allowed: false;
      reason: "subscription_required";
      recommendedTier: PaidTier;
      recommendedAvailableNow: boolean;
      earliestAvailableAt: Date;
    };

function addUtcDays(isoTimestamp: string, days: number): Date {
  const baseMs = Date.parse(isoTimestamp);
  return new Date(baseMs + days * MS_PER_DAY);
}

/**
 * Mirrors SQL `public.effective_tier(p_user_id, p_now)` using UTC timestamps.
 */
export function computeEffectiveTier(
  subscription: SubscriptionSnapshot | null | undefined,
  now: Date = new Date(),
  graceDays = 7
): Tier {
  if (!subscription) {
    return "none";
  }

  const nowMs = now.getTime();

  if (subscription.status === "active" || subscription.status === "trialing") {
    return subscription.tier;
  }

  if (subscription.status === "past_due") {
    if (!subscription.past_due_since) {
      return "none";
    }
    const graceCutoffMs =
      Date.parse(subscription.past_due_since) + graceDays * MS_PER_DAY;
    return nowMs < graceCutoffMs ? subscription.tier : "none";
  }

  if (subscription.status === "canceled") {
    if (!subscription.ends_at) {
      return "none";
    }
    const endsAtMs = Date.parse(subscription.ends_at);
    return nowMs < endsAtMs ? subscription.tier : "none";
  }

  return "none";
}

/**
 * Returns the monotonic release offset (in days) for a paid tier,
 * matching SQL `least(...)` in `public.can_access_for_tier`.
 */
export function getEffectiveOffsetDays(
  item: Pick<
    ContentScheduleInput,
    "offset_premium_days" | "offset_gold_days" | "offset_basic_days"
  >,
  tier: PaidTier
): number {
  if (tier === "premium") {
    return Math.min(
      item.offset_premium_days,
      item.offset_gold_days,
      item.offset_basic_days
    );
  }
  if (tier === "gold") {
    return Math.min(item.offset_gold_days, item.offset_basic_days);
  }
  return item.offset_basic_days;
}

export function getReleaseDateForTier(
  item: Pick<
    ContentScheduleInput,
    | "published_at"
    | "offset_premium_days"
    | "offset_gold_days"
    | "offset_basic_days"
  >,
  tier: PaidTier
): Date | null {
  if (!item.published_at) {
    return null;
  }
  return addUtcDays(item.published_at, getEffectiveOffsetDays(item, tier));
}

/**
 * Mirrors SQL `public.can_access_for_tier(p_tier, p_content_id, p_now)`.
 */
export function canAccessForTier(
  item: ContentScheduleInput,
  tier: Tier,
  now: Date = new Date()
): boolean {
  if (item.status !== "published" || !item.published_at) {
    return false;
  }

  const nowMs = now.getTime();
  const publishedMs = Date.parse(item.published_at);
  if (Number.isNaN(publishedMs) || publishedMs > nowMs) {
    return false;
  }

  if (item.is_free) {
    return true;
  }

  if (tier === "none") {
    return false;
  }

  const releaseDate = getReleaseDateForTier(item, tier);
  if (!releaseDate) {
    return false;
  }

  return nowMs >= releaseDate.getTime();
}

/**
 * Computes rich display status for library cards and item detail pages.
 * Always called on the server using the viewer's SQL-resolved effective tier.
 */
export function evaluateAccessDecision(
  item: ContentScheduleInput,
  tier: Tier,
  now: Date = new Date()
): AccessDecision {
  if (item.status !== "published" || !item.published_at) {
    return { allowed: false, reason: "unpublished" };
  }

  const nowMs = now.getTime();
  const publishedMs = Date.parse(item.published_at);
  if (Number.isNaN(publishedMs) || publishedMs > nowMs) {
    return { allowed: false, reason: "unpublished" };
  }

  if (item.is_free) {
    return {
      allowed: true,
      reason: "free",
      unlockedAt: new Date(publishedMs),
    };
  }

  if (tier !== "none") {
    const releaseDate = getReleaseDateForTier(item, tier)!;
    if (nowMs >= releaseDate.getTime()) {
      return {
        allowed: true,
        reason: "tier_released",
        unlockedAt: releaseDate,
      };
    }

    const daysRemaining = Math.max(
      1,
      Math.ceil((releaseDate.getTime() - nowMs) / MS_PER_DAY)
    );

    const higherTiers: PaidTier[] =
      tier === "basic" ? ["gold", "premium"] : tier === "gold" ? ["premium"] : [];

    let fasterTier: PaidTier | null = null;
    let fasterTierAvailableNow = false;

    for (const candidate of higherTiers) {
      const candidateRelease = getReleaseDateForTier(item, candidate)!;
      if (nowMs >= candidateRelease.getTime()) {
        fasterTier = candidate;
        fasterTierAvailableNow = true;
        break;
      }
      if (!fasterTier && candidateRelease.getTime() < releaseDate.getTime()) {
        fasterTier = candidate;
      }
    }

    return {
      allowed: false,
      reason: "scheduled_for_tier",
      availableAt: releaseDate,
      daysRemaining,
      fasterTier,
      fasterTierAvailableNow,
    };
  }

  // Anonymous / no active subscription
  const paidTiers: PaidTier[] = ["basic", "gold", "premium"];
  for (const candidate of paidTiers) {
    const candidateRelease = getReleaseDateForTier(item, candidate)!;
    if (nowMs >= candidateRelease.getTime()) {
      return {
        allowed: false,
        reason: "subscription_required",
        recommendedTier: candidate,
        recommendedAvailableNow: true,
        earliestAvailableAt: candidateRelease,
      };
    }
  }

  const premiumRelease = getReleaseDateForTier(item, "premium")!;
  return {
    allowed: false,
    reason: "subscription_required",
    recommendedTier: "premium",
    recommendedAvailableNow: false,
    earliestAvailableAt: premiumRelease,
  };
}

export function formatUtcDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

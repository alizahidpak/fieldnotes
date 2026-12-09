import { describe, expect, it } from "vitest";
import {
  canAccessForTier,
  computeEffectiveTier,
  evaluateAccessDecision,
  getReleaseDateForTier,
  type ContentScheduleInput,
  type SubscriptionSnapshot,
} from "@/lib/domain/access";

const BASE_ITEM: ContentScheduleInput = {
  status: "published",
  is_free: false,
  published_at: "2026-03-01T12:00:00.000Z",
  offset_premium_days: 0,
  offset_gold_days: 7,
  offset_basic_days: 30,
};

describe("computeEffectiveTier", () => {
  it("returns none when no subscription exists", () => {
    expect(computeEffectiveTier(null, new Date("2026-03-10T00:00:00Z"))).toBe(
      "none"
    );
  });

  it("returns plan tier for active and trialing subscriptions", () => {
    const active: SubscriptionSnapshot = {
      tier: "gold",
      status: "active",
      ends_at: null,
      past_due_since: null,
    };
    const trialing: SubscriptionSnapshot = {
      tier: "premium",
      status: "trialing",
      ends_at: null,
      past_due_since: null,
    };

    expect(computeEffectiveTier(active)).toBe("gold");
    expect(computeEffectiveTier(trialing)).toBe("premium");
  });

  it("preserves tier during past_due grace window and drops at exact cutoff", () => {
    const sub: SubscriptionSnapshot = {
      tier: "premium",
      status: "past_due",
      ends_at: null,
      past_due_since: "2026-03-01T12:00:00.000Z",
    };

    // 1 ms before 7-day grace cutoff -> still premium
    expect(
      computeEffectiveTier(sub, new Date("2026-03-08T11:59:59.999Z"), 7)
    ).toBe("premium");

    // Exact 7-day grace cutoff -> drops to none
    expect(
      computeEffectiveTier(sub, new Date("2026-03-08T12:00:00.000Z"), 7)
    ).toBe("none");

    // Supports custom grace window (e.g., 3 days)
    expect(
      computeEffectiveTier(sub, new Date("2026-03-04T12:00:00.000Z"), 3)
    ).toBe("none");
  });

  it("keeps tier for canceled subscriptions until ends_at, then drops to none", () => {
    const sub: SubscriptionSnapshot = {
      tier: "gold",
      status: "canceled",
      ends_at: "2026-03-20T00:00:00.000Z",
      past_due_since: null,
    };

    expect(
      computeEffectiveTier(sub, new Date("2026-03-19T23:59:59.999Z"))
    ).toBe("gold");
    expect(
      computeEffectiveTier(sub, new Date("2026-03-20T00:00:00.000Z"))
    ).toBe("none");
  });

  it("returns none for incomplete, unpaid, or missing dates", () => {
    expect(
      computeEffectiveTier({
        tier: "basic",
        status: "incomplete",
        ends_at: null,
        past_due_since: null,
      })
    ).toBe("none");

    expect(
      computeEffectiveTier({
        tier: "gold",
        status: "past_due",
        ends_at: null,
        past_due_since: null,
      })
    ).toBe("none");

    expect(
      computeEffectiveTier({
        tier: "gold",
        status: "canceled",
        ends_at: null,
        past_due_since: null,
      })
    ).toBe("none");
  });

  it("handles UTC intervals across US/EU DST transitions without 1-hour drift", () => {
    // 2026-03-08 is US DST spring-forward; 7 UTC days must still be exact 168 hours
    const sub: SubscriptionSnapshot = {
      tier: "gold",
      status: "past_due",
      ends_at: null,
      past_due_since: "2026-03-05T06:00:00.000Z",
    };

    expect(
      computeEffectiveTier(sub, new Date("2026-03-12T05:59:59.999Z"), 7)
    ).toBe("gold");
    expect(
      computeEffectiveTier(sub, new Date("2026-03-12T06:00:00.000Z"), 7)
    ).toBe("none");
  });
});

describe("canAccessForTier", () => {
  it("grants free published items to anonymous and all tiers", () => {
    const freeItem: ContentScheduleInput = { ...BASE_ITEM, is_free: true };
    const now = new Date("2026-03-01T12:00:00.000Z");

    expect(canAccessForTier(freeItem, "none", now)).toBe(true);
    expect(canAccessForTier(freeItem, "basic", now)).toBe(true);
  });

  it("blocks drafts, archived items, and future publish dates for all tiers", () => {
    const now = new Date("2026-04-15T00:00:00.000Z");
    expect(
      canAccessForTier({ ...BASE_ITEM, status: "draft" }, "premium", now)
    ).toBe(false);
    expect(
      canAccessForTier({ ...BASE_ITEM, status: "archived" }, "premium", now)
    ).toBe(false);
    expect(
      canAccessForTier(
        { ...BASE_ITEM, is_free: true, published_at: "2026-05-01T00:00:00Z" },
        "premium",
        now
      )
    ).toBe(false);
  });

  it("enforces exact tier release boundaries (+0 premium, +7 gold, +30 basic)", () => {
    // Day 0: only premium
    const day0 = new Date("2026-03-01T12:00:00.000Z");
    expect(canAccessForTier(BASE_ITEM, "none", day0)).toBe(false);
    expect(canAccessForTier(BASE_ITEM, "basic", day0)).toBe(false);
    expect(canAccessForTier(BASE_ITEM, "gold", day0)).toBe(false);
    expect(canAccessForTier(BASE_ITEM, "premium", day0)).toBe(true);

    // 1 ms before Gold unlock (+7d)
    const beforeGold = new Date("2026-03-08T11:59:59.999Z");
    expect(canAccessForTier(BASE_ITEM, "gold", beforeGold)).toBe(false);

    // Exact Gold unlock (+7d)
    const atGold = new Date("2026-03-08T12:00:00.000Z");
    expect(canAccessForTier(BASE_ITEM, "gold", atGold)).toBe(true);
    expect(canAccessForTier(BASE_ITEM, "basic", atGold)).toBe(false);

    // 1 ms before Basic unlock (+30d)
    const beforeBasic = new Date("2026-03-31T11:59:59.999Z");
    expect(canAccessForTier(BASE_ITEM, "basic", beforeBasic)).toBe(false);

    // Exact Basic unlock (+30d)
    const atBasic = new Date("2026-03-31T12:00:00.000Z");
    expect(canAccessForTier(BASE_ITEM, "basic", atBasic)).toBe(true);
    expect(canAccessForTier(BASE_ITEM, "none", atBasic)).toBe(false);
  });

  it("maintains tier monotonicity even if an admin sets inverted offsets", () => {
    const inverted: ContentScheduleInput = {
      ...BASE_ITEM,
      offset_premium_days: 10,
      offset_gold_days: 2,
      offset_basic_days: 15,
    };
    const day3 = new Date("2026-03-04T12:00:00.000Z");

    expect(canAccessForTier(inverted, "gold", day3)).toBe(true);
    expect(canAccessForTier(inverted, "premium", day3)).toBe(true);
    expect(getReleaseDateForTier(inverted, "premium")?.toISOString()).toBe(
      "2026-03-03T12:00:00.000Z"
    );
  });
});

describe("evaluateAccessDecision", () => {
  it("guides a basic user to upgrade to gold when gold already has access", () => {
    const day10 = new Date("2026-03-11T12:00:00.000Z");
    const decision = evaluateAccessDecision(BASE_ITEM, "basic", day10);

    expect(decision.allowed).toBe(false);
    if (!decision.allowed && decision.reason === "scheduled_for_tier") {
      expect(decision.daysRemaining).toBe(20);
      expect(decision.fasterTier).toBe("gold");
      expect(decision.fasterTierAvailableNow).toBe(true);
    }
  });

  it("guides a gold user to upgrade to premium on day 2", () => {
    const day2 = new Date("2026-03-03T12:00:00.000Z");
    const decision = evaluateAccessDecision(BASE_ITEM, "gold", day2);

    expect(decision.allowed).toBe(false);
    if (!decision.allowed && decision.reason === "scheduled_for_tier") {
      expect(decision.daysRemaining).toBe(5);
      expect(decision.fasterTier).toBe("premium");
      expect(decision.fasterTierAvailableNow).toBe(true);
    }
  });

  it("recommends the lowest tier with immediate access to anonymous visitors", () => {
    const day10 = new Date("2026-03-11T12:00:00.000Z");
    const decision = evaluateAccessDecision(BASE_ITEM, "none", day10);

    expect(decision.allowed).toBe(false);
    if (!decision.allowed && decision.reason === "subscription_required") {
      expect(decision.recommendedTier).toBe("gold");
      expect(decision.recommendedAvailableNow).toBe(true);
    }
  });
});

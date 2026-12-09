"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useScroll,
  useTransform,
} from "motion/react";
import {
  ArrowRight,
  Check,
  Database,
  FileLock2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DemoQuickRow } from "@/components/demo-quick-row";
import { HERO_COVER_PATH } from "@/lib/domain/covers";
import type { Tier } from "@/lib/domain/access";

const SIMULATOR_DOSSIERS = [
  {
    id: "grid",
    title: "High-voltage transformer backlogs & utility capex",
    topic: "Energy Grids",
    cover: "/covers/energy-grids.jpg",
    offsets: { premium: 0, gold: 7, basic: 30 },
    free: false,
  },
  {
    id: "ai",
    title: "Liquid-cooled rack density at 130kW: Frankfurt field film",
    topic: "AI Infrastructure",
    cover: "/covers/ai-infrastructure.jpg",
    offsets: { premium: 0, gold: 7, basic: 30 },
    free: false,
  },
  {
    id: "biotech",
    title: "Phase 2 immunology upfront multiples: desk tape",
    topic: "Biotech Capital",
    cover: "/covers/biotech-capital.jpg",
    offsets: { premium: 0, gold: 5, basic: 21 },
    customSchedule: true,
    free: false,
  },
];

const TIER_OPTIONS: { id: Tier; label: string; window: string }[] = [
  { id: "premium", label: "Premium", window: "+0 days" },
  { id: "gold", label: "Gold", window: "+7 days" },
  { id: "basic", label: "Basic", window: "+30 days" },
  { id: "none", label: "Anon", window: "Free" },
];

const PLANS = [
  {
    name: "Basic",
    price: "$19",
    cadence: "per month",
    delay: "Full archive at +30 days",
    description:
      "Complete access to every published report, desk brief, downloadable PDF, and analyst video thirty days after release.",
    highlights: [
      "Full research archive +30 days after publish",
      "Downloadable multi-page PDFs and analyst videos",
      "Cancel anytime with access through period end",
    ],
  },
  {
    name: "Gold",
    price: "$49",
    cadence: "per month",
    delay: "Early access at +7 days",
    featured: true,
    description:
      "Early-window intelligence for operators and portfolio analysts acting on infrastructure shifts inside the first week.",
    highlights: [
      "Early access +7 days after publication",
      "All Basic archive reports, PDFs, and field videos",
      "Instant upgrade if you move to Premium later",
    ],
  },
  {
    name: "Premium",
    price: "$129",
    cadence: "per month",
    delay: "Day-zero access (+0 days)",
    description:
      "Immediate desk access the moment an analyst publishes a report, dataset brief, or on-site field film.",
    highlights: [
      "Immediate day-zero access (+0 days) to every release",
      "Full written dossiers, PDFs, and analyst videos on publish day",
      "Direct billing portal for cards, invoices, and plan switches",
    ],
  },
];

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function HomeExperience() {
  const heroRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ["0%", "18%"]);
  const bgScale = useTransform(scrollYProgress, [0, 1], [1.04, 1.14]);

  const [simTier, setSimTier] = useState<Tier>("gold");
  const [simDay, setSimDay] = useState<number>(5);
  const [traceMode, setTraceMode] = useState<"basic" | "premium">("basic");

  function isDossierUnlocked(
    offsets: { premium: number; gold: number; basic: number },
    tier: Tier,
    day: number
  ): { unlocked: boolean; remaining: number } {
    if (tier === "none") {
      return { unlocked: false, remaining: -1 };
    }
    const target = offsets[tier];
    return {
      unlocked: day >= target,
      remaining: Math.max(0, target - day),
    };
  }

  return (
    <div className="flex flex-col">
      {/* FULL-BLEED ARCHITECTURAL HERO STAGE */}
      <section
        ref={heroRef}
        className="relative overflow-hidden bg-[#0c1112] text-[#f5f4ef]"
      >
        {/* Parallax Flow-generated architectural atrium background */}
        <motion.div
          style={{ y: bgY, scale: bgScale }}
          className="pointer-events-none absolute inset-0"
        >
          <img
            src={HERO_COVER_PATH}
            alt="Dark slate institutional research archive atrium"
            className="h-full w-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0c1112]/70 via-[#0c1112]/65 to-[#0c1112]" />
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(60% 50% at 50% 15%, rgba(28, 128, 94, 0.22) 0%, rgba(12, 17, 18, 0) 70%)",
            }}
          />
        </motion.div>

        {/* Subtle architectural hairline grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "72px 72px",
          }}
        />

        <div className="relative mx-auto flex w-full max-w-6xl flex-col items-center gap-12 px-6 pb-20 pt-20 sm:pt-28">
          <div className="flex max-w-4xl flex-col items-center gap-6 text-center">
            <div className="overflow-hidden">
              <motion.h1
                initial={{ y: 42, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.72, ease: EASE_OUT_EXPO }}
                className="font-heading text-5xl font-medium leading-[0.95] tracking-tight text-[#faf9f5] sm:text-7xl lg:text-[5.25rem]"
              >
                Research released on your membership timeline.
              </motion.h1>
            </div>

            <motion.p
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.65, delay: 0.14, ease: EASE_OUT_EXPO }}
              className="max-w-xl text-base leading-relaxed text-[#c6ccc8] sm:text-lg"
            >
              Fieldnotes publishes empirical sector reports, market briefs, and
              field films with access windows enforced inside PostgreSQL and
              private object storage.
            </motion.p>

            <motion.div
              initial={{ y: 16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.24, ease: EASE_OUT_EXPO }}
              className="pt-1"
            >
              <Button
                size="lg"
                render={<Link href="/library" />}
                nativeButton={false}
                className="bg-[#1b7a59] text-white hover:bg-[#166549]"
              >
                Explore the research library
                <ArrowRight data-icon="inline-end" />
              </Button>
            </motion.div>
          </div>

          {/* INTERACTIVE LIVE RELEASE-WINDOW SCRUBBER WORKBENCH */}
          <motion.div
            initial={{ y: 32, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.75, delay: 0.3, ease: EASE_OUT_EXPO }}
            className="w-full rounded-xl border border-white/12 bg-[#121819]/85 p-5 shadow-2xl backdrop-blur-md sm:p-7"
          >
            <div className="flex flex-col justify-between gap-5 border-b border-white/10 pb-5 lg:flex-row lg:items-center">
              <div className="flex flex-col gap-1">
                <span className="font-heading text-xl font-medium text-[#faf9f5]">
                  Live release clock simulator
                </span>
                <span className="text-sm text-[#9ea8a3]">
                  Scrub days since publication and switch tiers to watch
                  delayed access windows unlock.
                </span>
              </div>

              {/* Animated segmented tier switcher */}
              <div
                role="tablist"
                aria-label="Simulate membership tier"
                className="grid w-full grid-cols-2 gap-1 rounded-lg border border-white/10 bg-black/30 p-1 sm:inline-flex sm:w-fit sm:shrink-0 sm:flex-nowrap"
              >
                {TIER_OPTIONS.map((option) => {
                  const active = simTier === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSimTier(option.id)}
                      className={`relative shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "text-white"
                          : "text-[#9ea8a3] hover:text-white"
                      }`}
                    >
                      {active ? (
                        <motion.span
                          layoutId="hero-sim-tier-pill"
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 32,
                          }}
                          className="absolute inset-0 rounded-md bg-[#1b7a59]"
                        />
                      ) : null}
                      <span className="relative z-10 tabular-nums">
                        {option.label} ({option.window})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Day scrubber slider */}
            <div className="flex flex-col gap-3 py-5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#9ea8a3]">Elapsed time since publish</span>
                <span className="font-medium text-[#6ee7b7] tabular-nums">
                  Day +{simDay} UTC
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={35}
                value={simDay}
                onChange={(event) => setSimDay(Number(event.target.value))}
                aria-label="Days since publication"
                className="h-2 w-full cursor-pointer appearance-none rounded-full bg-white/12 accent-[#24a176]"
              />
              <div className="flex justify-between text-xs text-[#86918c] tabular-nums">
                <button
                  type="button"
                  onClick={() => setSimDay(0)}
                  className="transition-colors hover:text-white"
                >
                  Day 0 (Premium)
                </button>
                <button
                  type="button"
                  onClick={() => setSimDay(7)}
                  className="transition-colors hover:text-white"
                >
                  Day 7 (Gold)
                </button>
                <button
                  type="button"
                  onClick={() => setSimDay(21)}
                  className="transition-colors hover:text-white"
                >
                  Day 21 (Custom item)
                </button>
                <button
                  type="button"
                  onClick={() => setSimDay(30)}
                  className="transition-colors hover:text-white"
                >
                  Day 30 (Basic)
                </button>
              </div>
            </div>

            {/* 3 Animated live dossier previews */}
            <div className="grid gap-4 md:grid-cols-3">
              {SIMULATOR_DOSSIERS.map((dossier) => {
                const state = isDossierUnlocked(
                  dossier.offsets,
                  simTier,
                  simDay
                );
                return (
                  <motion.div
                    key={dossier.id}
                    layout
                    transition={{ type: "spring", stiffness: 320, damping: 28 }}
                    className={`group relative overflow-hidden rounded-lg border transition-colors ${
                      state.unlocked
                        ? "border-[#24a176]/55 bg-[#13201c]"
                        : "border-white/10 bg-[#151b1c]"
                    }`}
                  >
                    <div className="relative h-28 w-full overflow-hidden">
                      <img
                        src={dossier.cover}
                        alt={dossier.title}
                        className={`h-full w-full object-cover transition-transform duration-500 ${
                          state.unlocked
                            ? "scale-100 opacity-85"
                            : "scale-105 opacity-35 grayscale"
                        }`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#121819] via-transparent to-transparent" />
                    </div>

                    <div className="flex flex-col gap-3 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9ea8a3] tabular-nums">
                        <span>
                          {dossier.topic} · +{dossier.offsets.premium}/+
                          {dossier.offsets.gold}/+{dossier.offsets.basic} days
                        </span>
                        {"customSchedule" in dossier && dossier.customSchedule ? (
                          <span className="rounded border border-[#6ee7b7]/35 bg-[#1b7a59]/25 px-1.5 py-0.5 text-[11px] font-medium text-[#6ee7b7]">
                            Custom schedule
                          </span>
                        ) : null}
                      </div>
                      <p className="line-clamp-2 font-heading text-base font-medium leading-snug text-[#faf9f5]">
                        {dossier.title}
                      </p>

                      <AnimatePresence mode="wait" initial={false}>
                        {state.unlocked ? (
                          <motion.div
                            key="unlocked"
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.2 }}
                            className="flex items-center gap-2 text-xs font-medium text-[#6ee7b7]"
                          >
                            <Unlock className="size-3.5" />
                            <span>Unlocked (body + 60s signed PDF)</span>
                          </motion.div>
                        ) : (
                          <motion.div
                            key="locked"
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.2 }}
                            className="flex items-center gap-2 text-xs font-medium text-[#a3aca7] tabular-nums"
                          >
                            <Lock className="size-3.5" />
                            <span>
                              {simTier === "none"
                                ? "Teaser only (subscription required)"
                                : `Locked (${state.remaining} days remaining)`}
                            </span>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        </div>
      </section>

      {/* INTERACTIVE DATABASE & STORAGE ENFORCEMENT TRACE */}
      <section className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-24">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="flex max-w-2xl flex-col gap-3">
            <h2 className="text-3xl font-medium text-foreground sm:text-5xl">
              What stops a Basic user from opening a Premium URL?
            </h2>
            <p className="text-base text-muted-foreground">
              UI locks are cosmetic. Fieldnotes enforces every membership rule
              inside PostgreSQL Row Level Security and private storage policies.
            </p>
          </div>

          <div className="inline-flex w-fit gap-1 rounded-lg border border-border bg-secondary/70 p-1">
            <button
              type="button"
              onClick={() => setTraceMode("basic")}
              className={`relative rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                traceMode === "basic"
                  ? "text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {traceMode === "basic" ? (
                <motion.span
                  layoutId="trace-mode-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-md bg-destructive"
                />
              ) : null}
              <span className="relative z-10">Basic requests Premium URL</span>
            </button>
            <button
              type="button"
              onClick={() => setTraceMode("premium")}
              className={`relative rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                traceMode === "premium"
                  ? "text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {traceMode === "premium" ? (
                <motion.span
                  layoutId="trace-mode-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-md bg-primary"
                />
              ) : null}
              <span className="relative z-10">Premium requests same URL</span>
            </button>
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={traceMode}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
            className="grid gap-5 md:grid-cols-3"
          >
            <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-6">
              <Database className="size-5 text-primary" />
              <h3 className="text-xl font-medium text-foreground">
                SQL effective_tier(uid)
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {traceMode === "basic"
                  ? "Resolves subscriptions row in PostgreSQL -> returns 'basic'. Item published 1 day ago requires +30 days for basic."
                  : "Resolves subscriptions row in PostgreSQL -> returns 'premium'. Item offset for premium is +0 days -> eligible immediately."}
              </p>
              <div className="mt-auto rounded bg-secondary px-3 py-2 text-xs font-medium text-foreground tabular-nums">
                {traceMode === "basic"
                  ? "can_access(uid, item_id) -> false"
                  : "can_access(uid, item_id) -> true"}
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-6">
              {traceMode === "basic" ? (
                <ShieldAlert className="size-5 text-destructive" />
              ) : (
                <ShieldCheck className="size-5 text-primary" />
              )}
              <h3 className="text-xl font-medium text-foreground">
                Split teaser and body tables
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {traceMode === "basic"
                  ? "Direct Supabase REST query to content_bodies or content_items_full returns 0 rows. Teaser stays visible; body never leaves PostgreSQL."
                  : "PostgreSQL RLS allows selecting the row from content_bodies and content_media using the user's own JWT session."}
              </p>
              <div
                className={`mt-auto rounded px-3 py-2 text-xs font-medium tabular-nums ${
                  traceMode === "basic"
                    ? "bg-destructive/10 text-destructive"
                    : "bg-accent text-accent-foreground"
                }`}
              >
                {traceMode === "basic"
                  ? "SELECT * FROM content_bodies -> 0 rows"
                  : "SELECT * FROM content_bodies -> 1 row (body)"}
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-6">
              <FileLock2 className="size-5 text-primary" />
              <h3 className="text-xl font-medium text-foreground">
                Private bucket + 60s signed URL
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {traceMode === "basic"
                  ? "Calling /api/media/[id] returns HTTP 403 Forbidden. Direct storage.objects download is denied by bucket RLS."
                  : "Server checks can_access(), then signs a 60-second URL from the private content-media bucket. Expired links fail automatically."}
              </p>
              <div
                className={`mt-auto rounded px-3 py-2 text-xs font-medium tabular-nums ${
                  traceMode === "basic"
                    ? "bg-destructive/10 text-destructive"
                    : "bg-accent text-accent-foreground"
                }`}
              >
                {traceMode === "basic"
                  ? "GET /api/media/[id] -> 403 Forbidden"
                  : "GET /api/media/[id] -> 200 (expiresIn: 60s)"}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </section>

      {/* MEMBERSHIP TIERS */}
      <section className="border-y border-border bg-secondary/45">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-6 py-24">
          <motion.div
            initial={{ y: 18 }}
            whileInView={{ y: 0 }}
            viewport={{ once: true, amount: "some" }}
            transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
            className="flex max-w-2xl flex-col gap-3"
          >
            <h2 className="text-3xl font-medium text-foreground sm:text-5xl">
              Membership tiers
            </h2>
            <p className="text-base text-muted-foreground">
              Every plan unlocks the full Fieldnotes archive. Higher tiers move
              your access closer to publication day.
            </p>
          </motion.div>

          <div className="grid gap-6 md:grid-cols-3">
            {PLANS.map((plan, index) => (
              <motion.div
                key={plan.name}
                initial={{ y: 20 }}
                whileInView={{ y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{
                  duration: 0.5,
                  delay: index * 0.06,
                  ease: EASE_OUT_EXPO,
                }}
                whileHover={{ y: -4 }}
                className={`flex flex-col justify-between gap-8 rounded-xl border p-7 transition-shadow ${
                  plan.featured
                    ? "border-primary bg-[#0e1514] text-[#f5f4ef] shadow-xl"
                    : "border-border bg-card text-foreground hover:shadow-md"
                }`}
              >
                <div className="flex flex-col gap-5">
                  <div className="flex flex-col gap-1">
                    <h3
                      className={`text-2xl font-medium ${
                        plan.featured ? "text-[#faf9f5]" : "text-foreground"
                      }`}
                    >
                      {plan.name}
                    </h3>
                    <p
                      className={`text-sm font-medium ${
                        plan.featured ? "text-[#6ee7b7]" : "text-primary"
                      }`}
                    >
                      {plan.delay}
                    </p>
                  </div>

                  <div className="flex items-baseline gap-1.5 tabular-nums">
                    <span className="font-heading text-5xl font-medium">
                      {plan.price}
                    </span>{" "}
                    <span
                      className={`text-sm ${
                        plan.featured
                          ? "text-[#a3aca7]"
                          : "text-muted-foreground"
                      }`}
                    >
                      {plan.cadence}
                    </span>
                  </div>

                  <p
                    className={`text-sm leading-relaxed ${
                      plan.featured
                        ? "text-[#c6ccc8]"
                        : "text-muted-foreground"
                    }`}
                  >
                    {plan.description}
                  </p>

                  <ul className="flex flex-col gap-2.5 text-sm">
                    {plan.highlights.map((highlight) => (
                      <li key={highlight} className="flex items-start gap-2.5">
                        <Check
                          className={`mt-0.5 size-4 shrink-0 ${
                            plan.featured ? "text-[#6ee7b7]" : "text-primary"
                          }`}
                        />
                        <span>{highlight}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  variant={plan.featured ? "default" : "outline"}
                  render={<Link href="/pricing" />}
                  nativeButton={false}
                  className={
                    plan.featured
                      ? "w-full bg-[#1b7a59] text-white hover:bg-[#166549]"
                      : "w-full"
                  }
                >
                  Choose {plan.name}
                </Button>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ONE-CLICK DEMO ROLES */}
      <section className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-24">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex max-w-2xl flex-col gap-2">
            <h2 className="text-3xl font-medium text-foreground sm:text-4xl">
              Inspect every role live
            </h2>
            <p className="text-base text-muted-foreground">
              One click authenticates a real Supabase Auth user so PostgreSQL
              RLS and private storage run identically to production.
            </p>
          </div>
          <a
            href="https://github.com/alizahidpak/fieldnotes"
            target="_blank"
            rel="noreferrer"
            className="text-sm font-medium text-primary underline underline-offset-4 transition-opacity hover:opacity-80"
          >
            View source & security tests on GitHub
          </a>
        </div>

        <DemoQuickRow />
      </section>
    </div>
  );
}

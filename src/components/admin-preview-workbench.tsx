"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Lock, ShieldCheck, Unlock } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EditorialMarkdown } from "@/lib/markdown";
import { resolveCoverForItem } from "@/lib/domain/covers";
import {
  formatUtcDate,
  TIER_LABELS,
  type Tier,
} from "@/lib/domain/access";

interface PreviewItemOption {
  id: string;
  slug: string;
  title: string;
  status: string;
}

interface PreviewTarget {
  id: string;
  slug: string;
  title: string;
  summary: string;
  body: string;
  type: string;
  topic: string;
  coverPath: string | null;
  status: string;
  isFree: boolean;
  publishedAt: string | null;
  offsets: { premium: number; gold: number; basic: number };
  mediaCount: number;
}

interface AdminPreviewWorkbenchProps {
  items: PreviewItemOption[];
  selectedItem: PreviewTarget;
  asTier: Tier;
  sqlAllowed: boolean;
  decisionSummary: string;
}

const PREVIEW_TIERS: { value: Tier; label: string }[] = [
  { value: "none", label: "Anonymous" },
  { value: "basic", label: "Basic" },
  { value: "gold", label: "Gold" },
  { value: "premium", label: "Premium" },
];

export function AdminPreviewWorkbench({
  items,
  selectedItem,
  asTier,
  sqlAllowed,
  decisionSummary,
}: AdminPreviewWorkbenchProps) {
  const router = useRouter();

  const itemSelectOptions = items.map((item) => ({
    value: item.slug,
    label: `${item.title} (${item.status})`,
  }));

  function navigatePreview(nextSlug: string, nextTier: Tier) {
    router.push(
      `/admin/preview?slug=${encodeURIComponent(nextSlug)}&tier=${encodeURIComponent(nextTier)}`
    );
  }

  const cover = resolveCoverForItem(selectedItem.coverPath, selectedItem.topic);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-medium tracking-tight text-foreground">
          View-as tier preview
        </h1>
        <p className="text-base text-muted-foreground">
          Evaluates access by calling Postgres{" "}
          <code className="rounded bg-secondary px-1.5 py-0.5 text-xs">
            public.admin_preview_access(content_id, &apos;{asTier}&apos;)
          </code>{" "}
          (the exact same SQL function used by RLS).
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 lg:flex-row lg:items-center">
        <div className="flex flex-1 flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">
            Research item
          </span>
          <Select
            items={itemSelectOptions}
            value={selectedItem.slug}
            onValueChange={(value) => {
              if (value) navigatePreview(value, asTier);
            }}
          >
            <SelectTrigger className="w-full lg:max-w-lg">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {itemSelectOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">
            Simulate viewer tier
          </span>
          <div
            role="tablist"
            aria-label="Preview as tier"
            className="inline-flex flex-wrap gap-1 rounded-lg bg-secondary p-1"
          >
            {PREVIEW_TIERS.map((tierOption) => {
              const active = asTier === tierOption.value;
              return (
                <button
                  key={tierOption.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() =>
                    navigatePreview(selectedItem.slug, tierOption.value)
                  }
                  className={`relative rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {active ? (
                    <motion.span
                      layoutId="admin-preview-tier-pill"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-md bg-primary"
                    />
                  ) : null}
                  <span className="relative z-10">{tierOption.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live SQL Verdict Banner */}
      <div
        className={`flex flex-col justify-between gap-3 rounded-xl border p-5 sm:flex-row sm:items-center ${
          sqlAllowed
            ? "border-primary/40 bg-accent/60 text-foreground"
            : "border-border bg-[#0f1516] text-[#f5f4ef]"
        }`}
      >
        <div className="flex items-center gap-3">
          {sqlAllowed ? (
            <Unlock className="size-5 shrink-0 text-primary" />
          ) : (
            <Lock className="size-5 shrink-0 text-[#6ee7b7]" />
          )}
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium">
              Viewing as {TIER_LABELS[asTier]}:{" "}
              {sqlAllowed ? "Full access granted" : "Locked (teaser only)"}
            </span>
            <span
              className={`text-xs tabular-nums ${
                sqlAllowed ? "text-muted-foreground" : "text-[#a3aca7]"
              }`}
            >
              {decisionSummary}
            </span>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-md border border-current/15 px-3 py-1.5 text-xs font-medium tabular-nums">
          <ShieldCheck className="size-3.5" />
          <span>SQL RPC: {sqlAllowed ? "true" : "false"}</span>
        </div>
      </div>

      {/* Simulated Reader View */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${selectedItem.id}-${asTier}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden rounded-2xl border border-border bg-card"
        >
          <div className="relative aspect-[21/9] w-full overflow-hidden bg-[#121819]">
            <img
              src={cover.src}
              alt={cover.alt}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6 flex flex-col gap-1 text-white">
              <span className="text-xs text-white/80 tabular-nums">
                {selectedItem.type.toUpperCase()} · {selectedItem.topic} ·{" "}
                {selectedItem.publishedAt
                  ? formatUtcDate(new Date(selectedItem.publishedAt))
                  : "Unpublished"}
              </span>
              <h2 className="font-heading text-2xl font-medium sm:text-3xl">
                {selectedItem.title}
              </h2>
            </div>
          </div>

          <div className="flex flex-col gap-6 p-6 sm:p-8">
            <p className="max-w-[65ch] text-base leading-relaxed text-muted-foreground">
              {selectedItem.summary}
            </p>

            {sqlAllowed ? (
              <div className="flex flex-col gap-6 border-t border-border pt-6">
                <EditorialMarkdown content={selectedItem.body} />
                {selectedItem.mediaCount > 0 ? (
                  <div className="rounded-lg border border-primary/30 bg-accent/50 px-4 py-3 text-xs font-medium text-foreground">
                    {selectedItem.mediaCount} private media attachment(s) would
                    be signable (60s TTL) for {TIER_LABELS[asTier]}.
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-[#0e1415] p-6 text-[#f5f4ef]">
                <p className="font-heading text-xl font-medium">
                  Body and {selectedItem.mediaCount} private attachment(s)
                  withheld by RLS
                </p>
                <p className="mt-2 text-sm text-[#c6ccc8]">
                  For {TIER_LABELS[asTier]}, Postgres returns zero rows from{" "}
                  <code className="rounded bg-white/10 px-1 py-0.5 text-xs">
                    content_bodies
                  </code>{" "}
                  and{" "}
                  <code className="rounded bg-white/10 px-1 py-0.5 text-xs">
                    content_media
                  </code>
                  , and{" "}
                  <code className="rounded bg-white/10 px-1 py-0.5 text-xs">
                    /api/media/[id]
                  </code>{" "}
                  responds with HTTP 403.
                </p>
              </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

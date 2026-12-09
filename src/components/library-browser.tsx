"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Lock, Search, Unlock } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { resolveCoverForItem } from "@/lib/domain/covers";
import type { ContentType } from "@/lib/domain/access";

export interface LibraryCardItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  type: ContentType;
  topic: string;
  coverPath: string | null;
  publishedLabel: string;
  allowed: boolean;
  isFree: boolean;
  isCustomSchedule: boolean;
  statusText: string;
  offsetsLabel: string;
}

interface LibraryBrowserProps {
  items: LibraryCardItem[];
  topics: string[];
}

const TYPE_TABS: { value: "all" | ContentType; label: string }[] = [
  { value: "all", label: "All formats" },
  { value: "report", label: "Reports" },
  { value: "video", label: "Videos" },
  { value: "brief", label: "Briefs" },
];

const TYPE_LABELS: Record<ContentType, string> = {
  report: "Report",
  video: "Video",
  brief: "Brief",
};

const AVAILABILITY_OPTIONS = [
  { label: "All access states", value: "all" },
  { label: "Available to me now", value: "available" },
  { label: "Upcoming or locked", value: "locked" },
];

export function LibraryBrowser({ items, topics }: LibraryBrowserProps) {
  const [query, setQuery] = useState("");
  const [selectedType, setSelectedType] = useState<"all" | ContentType>("all");
  const [selectedTopic, setSelectedTopic] = useState<string>("all");
  const [availability, setAvailability] = useState<string>("all");

  const topicOptions = useMemo(
    () => [
      { label: "All topics", value: "all" },
      ...topics.map((topic) => ({ label: topic, value: topic })),
    ],
    [topics]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedType !== "all" && item.type !== selectedType) return false;
      if (selectedTopic !== "all" && item.topic !== selectedTopic) return false;
      if (availability === "available" && !item.allowed) return false;
      if (availability === "locked" && item.allowed) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.summary.toLowerCase().includes(q) &&
        !item.topic.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, query, selectedType, selectedTopic, availability]);

  return (
    <div className="flex flex-col gap-8">
      {/* Filter bar */}
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Filter by format"
          className="inline-flex w-fit flex-wrap gap-1 rounded-lg bg-secondary/80 p-1"
        >
          {TYPE_TABS.map((tab) => {
            const active = selectedType === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedType(tab.value)}
                className={`relative rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="library-type-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-md bg-card shadow-xs"
                  />
                ) : null}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-1 flex-col gap-3 sm:flex-row lg:max-w-2xl lg:justify-end">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search reports, topics..."
              aria-label="Search library"
              className="pl-9"
            />
          </div>

          <Select
            items={topicOptions}
            value={selectedTopic}
            onValueChange={(value) => setSelectedTopic(value ?? "all")}
          >
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {topicOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            items={AVAILABILITY_OPTIONS}
            value={availability}
            onValueChange={(value) => setAvailability(value ?? "all")}
          >
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {AVAILABILITY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground tabular-nums">
        <span>
          Showing {filtered.length} of {items.length} published items
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <p className="font-heading text-xl text-foreground">
            No matching research items
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Clear your search query or broaden the format and topic filters.
          </p>
        </div>
      ) : (
        <motion.div
          layout
          className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"
        >
          <AnimatePresence mode="popLayout">
            {filtered.map((item) => {
              const cover = resolveCoverForItem(item.coverPath, item.topic);
              return (
                <motion.article
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  whileHover={{ y: -4 }}
                  className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:border-primary/50 hover:shadow-lg"
                >
                  <Link
                    href={`/library/${item.slug}`}
                    className="flex flex-1 flex-col"
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#121819]">
                      <img
                        src={cover.src}
                        alt={cover.alt}
                        className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                          item.allowed ? "opacity-100" : "opacity-75"
                        }`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                      <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-white/90 tabular-nums">
                        <span className="font-medium">
                          {TYPE_LABELS[item.type]} · {item.topic}
                        </span>
                        <span>{item.publishedLabel}</span>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-5 p-6">
                      <div className="flex flex-col gap-2.5">
                        {item.isCustomSchedule ? (
                          <span className="w-fit rounded border border-primary/30 bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">
                            Custom schedule
                          </span>
                        ) : null}
                        <h2 className="font-heading text-xl font-medium leading-snug text-foreground transition-colors group-hover:text-primary">
                          {item.title}
                        </h2>
                        <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                          {item.summary}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-border pt-4 text-xs font-medium tabular-nums">
                        <span
                          className={`flex items-center gap-1.5 ${
                            item.allowed
                              ? "text-primary"
                              : "text-muted-foreground"
                          }`}
                        >
                          {item.allowed ? (
                            <Unlock className="size-3.5 shrink-0" />
                          ) : (
                            <Lock className="size-3.5 shrink-0" />
                          )}
                          <span>{item.statusText}</span>
                        </span>
                        <span className="sr-only"> · </span>
                        <span className="shrink-0 text-muted-foreground">
                          {item.offsetsLabel}
                        </span>
                      </div>
                    </div>
                  </Link>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}

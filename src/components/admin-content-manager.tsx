"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Eye, Lock, Pencil, Plus, Search, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  deleteContentItemAction,
  updateContentStatusAction,
} from "@/app/admin/content/actions";
import { formatUtcDate, type ContentStatus, type ContentType } from "@/lib/domain/access";

export interface AdminContentRow {
  id: string;
  slug: string;
  title: string;
  type: ContentType;
  topic: string;
  is_free: boolean;
  is_seeded: boolean;
  status: ContentStatus;
  published_at: string | null;
  offset_premium_days: number;
  offset_gold_days: number;
  offset_basic_days: number;
  updated_at: string;
  mediaCount: number;
}

const STATUS_FILTER_OPTIONS = [
  { label: "All statuses", value: "all" },
  { label: "Published", value: "published" },
  { label: "Draft", value: "draft" },
  { label: "Archived", value: "archived" },
];

const TYPE_FILTER_OPTIONS = [
  { label: "All formats", value: "all" },
  { label: "Report", value: "report" },
  { label: "Video", value: "video" },
  { label: "Brief", value: "brief" },
];

const SORT_OPTIONS = [
  { label: "Recently updated", value: "updated_desc" },
  { label: "Newest published", value: "published_desc" },
  { label: "Title (A-Z)", value: "title_asc" },
];

const INLINE_STATUS_OPTIONS: { label: string; value: ContentStatus }[] = [
  { label: "Draft", value: "draft" },
  { label: "Published", value: "published" },
  { label: "Archived", value: "archived" },
];

export function AdminContentManager({
  initialRows,
}: {
  initialRows: AdminContentRow[];
}) {
  const [rows, setRows] = useState<AdminContentRow[]>(initialRows);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("updated_desc");
  const [isPending, startTransition] = useTransition();

  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = rows.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (typeFilter !== "all" && row.type !== typeFilter) return false;
      if (
        q &&
        !row.title.toLowerCase().includes(q) &&
        !row.slug.toLowerCase().includes(q) &&
        !row.topic.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "title_asc") return a.title.localeCompare(b.title);
      if (sortBy === "published_desc") {
        const aTime = a.published_at ? Date.parse(a.published_at) : 0;
        const bTime = b.published_at ? Date.parse(b.published_at) : 0;
        return bTime - aTime;
      }
      return Date.parse(b.updated_at) - Date.parse(a.updated_at);
    });
  }, [rows, query, statusFilter, typeFilter, sortBy]);

  function handleInlineStatusChange(id: string, nextStatus: ContentStatus) {
    const prevRows = rows;
    setRows((current) =>
      current.map((row) =>
        row.id === id ? { ...row, status: nextStatus } : row
      )
    );

    startTransition(async () => {
      const result = await updateContentStatusAction(id, nextStatus);
      if (!result.ok) {
        setRows(prevRows);
        toast.error(result.error ?? "Failed updating status.");
      } else {
        toast.success(`Status updated to ${nextStatus}.`);
      }
    });
  }

  function handleDelete(row: AdminContentRow) {
    if (!window.confirm(`Delete "${row.title}" and its attached media?`)) {
      return;
    }

    const prevRows = rows;
    setRows((current) => current.filter((item) => item.id !== row.id));

    startTransition(async () => {
      const result = await deleteContentItemAction(row.id);
      if (!result.ok) {
        setRows(prevRows);
        toast.error(result.error ?? "Failed deleting item.");
      } else {
        toast.success("Content item deleted.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-4xl font-medium tracking-tight text-foreground">
            Editorial content
          </h1>
          <p className="text-base text-muted-foreground">
            Create, edit, attach private media, and tune per-tier release
            offsets.
          </p>
        </div>

        <Button
          render={<Link href="/admin/content/new" />}
          nativeButton={false}
        >
          <Plus data-icon="inline-start" />
          <span>New item</span>
        </Button>
      </div>

      <Alert>
        <ShieldCheck className="size-4" />
        <AlertTitle>Protected demo catalog (auto-resets daily at 04:00 UTC)</AlertTitle>
        <AlertDescription>
          The 24 seeded Fieldnotes dossiers are locked at the database trigger
          level so visitors cannot break the live demo. Click{" "}
          <strong>New item</strong> anytime to test full CRUD, tier offsets, and
          private storage uploads (up to 2 MB).
        </AlertDescription>
      </Alert>

      {/* Controls */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter by title, slug, or topic..."
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <Select
            items={STATUS_FILTER_OPTIONS}
            value={statusFilter}
            onValueChange={(value) => setStatusFilter(value ?? "all")}
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {STATUS_FILTER_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            items={TYPE_FILTER_OPTIONS}
            value={typeFilter}
            onValueChange={(value) => setTypeFilter(value ?? "all")}
          >
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {TYPE_FILTER_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            items={SORT_OPTIONS}
            value={sortBy}
            onValueChange={(value) => setSortBy(value ?? "updated_desc")}
          >
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {SORT_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Content table */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Format</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Offsets (P/G/B)</TableHead>
              <TableHead>Media</TableHead>
              <TableHead>Published</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleRows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-10 text-center text-muted-foreground"
                >
                  No matching content items.
                </TableCell>
              </TableRow>
            ) : (
              visibleRows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="max-w-xs">
                    <div className="flex flex-col">
                      <span className="truncate font-medium text-foreground">
                        {row.title}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {row.topic} · /{row.slug}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="capitalize text-sm">
                    {row.type}
                  </TableCell>
                  <TableCell>
                    <Select
                      items={INLINE_STATUS_OPTIONS}
                      value={row.status}
                      disabled={isPending || row.is_seeded}
                      onValueChange={(value) => {
                        if (value) {
                          handleInlineStatusChange(
                            row.id,
                            value as ContentStatus
                          );
                        }
                      }}
                    >
                      <SelectTrigger className="h-8 w-32 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent alignItemWithTrigger={false}>
                        <SelectGroup>
                          {INLINE_STATUS_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="tabular-nums text-xs text-muted-foreground">
                    {row.is_free
                      ? "Free"
                      : `+${row.offset_premium_days}d / +${row.offset_gold_days}d / +${row.offset_basic_days}d`}
                  </TableCell>
                  <TableCell className="tabular-nums text-xs text-muted-foreground">
                    {row.mediaCount}
                  </TableCell>
                  <TableCell className="tabular-nums text-xs text-muted-foreground">
                    {row.published_at
                      ? formatUtcDate(new Date(row.published_at))
                      : "Unpublished"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        render={<Link href={`/admin/preview?slug=${row.slug}`} />}
                        nativeButton={false}
                        aria-label={`Preview ${row.title}`}
                      >
                        <Eye />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        render={<Link href={`/admin/content/${row.id}/edit`} />}
                        nativeButton={false}
                        aria-label={`Edit ${row.title}`}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isPending || row.is_seeded}
                        onClick={() => handleDelete(row)}
                        aria-label={
                          row.is_seeded
                            ? `Protected demo item: ${row.title}`
                            : `Delete ${row.title}`
                        }
                        title={
                          row.is_seeded
                            ? "Seeded demo item (protected)"
                            : "Delete item"
                        }
                        className={
                          row.is_seeded
                            ? "text-muted-foreground"
                            : "text-destructive hover:text-destructive"
                        }
                      >
                        {row.is_seeded ? <Lock /> : <Trash2 />}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, FileText, Lock, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { saveContentItemAction } from "@/app/admin/content/actions";
import { EDITORIAL_COVERS } from "@/lib/domain/covers";
import { EditorialMarkdown } from "@/lib/markdown";
import type { ContentStatus, ContentType } from "@/lib/domain/access";

export interface ExistingMediaRow {
  id: string;
  filename: string;
  kind: string;
  mime_type: string;
  size_bytes: number;
}

export interface ContentEditorInitial {
  id?: string;
  title: string;
  slug: string;
  summary: string;
  body: string;
  type: ContentType;
  topic: string;
  cover_path: string | null;
  is_free: boolean;
  is_seeded?: boolean;
  status: ContentStatus;
  published_at: string | null;
  offset_premium_days: number;
  offset_gold_days: number;
  offset_basic_days: number;
  media: ExistingMediaRow[];
}

const TYPE_ITEMS = [
  { label: "Report", value: "report" },
  { label: "Video", value: "video" },
  { label: "Brief", value: "brief" },
];

const STATUS_ITEMS = [
  { label: "Draft", value: "draft" },
  { label: "Published", value: "published" },
  { label: "Archived", value: "archived" },
];

const COVER_ITEMS = [
  { label: "Auto-match by topic", value: "auto" },
  ...EDITORIAL_COVERS.map((c) => ({ label: c.label, value: c.path })),
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

function toLocalDatetimeValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 16);
}

export function AdminContentEditor({
  initial,
}: {
  initial: ContentEditorInitial;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState(initial.title);
  const [slug, setSlug] = useState(initial.slug);
  const [summary, setSummary] = useState(initial.summary);
  const [body, setBody] = useState(initial.body);
  const [type, setType] = useState<ContentType>(initial.type);
  const [topic, setTopic] = useState(initial.topic);
  const [coverPath, setCoverPath] = useState<string>(
    initial.cover_path ?? "auto"
  );
  const [isFree, setIsFree] = useState(initial.is_free);
  const [status, setStatus] = useState<ContentStatus>(initial.status);
  const [publishedAt, setPublishedAt] = useState(
    toLocalDatetimeValue(initial.published_at)
  );
  const [offsetPremium, setOffsetPremium] = useState(
    String(initial.offset_premium_days)
  );
  const [offsetGold, setOffsetGold] = useState(String(initial.offset_gold_days));
  const [offsetBasic, setOffsetBasic] = useState(
    String(initial.offset_basic_days)
  );

  const [mediaItems, setMediaItems] = useState<ExistingMediaRow[]>(
    initial.media
  );
  const [uploading, setUploading] = useState(false);

  function handleSave(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await saveContentItemAction({
        id: initial.id,
        title,
        slug,
        summary,
        body,
        type,
        topic,
        cover_path: coverPath === "auto" ? null : coverPath,
        is_free: isFree,
        status,
        published_at: publishedAt ? `${publishedAt}:00.000Z` : null,
        offset_premium_days: Number(offsetPremium),
        offset_gold_days: Number(offsetGold),
        offset_basic_days: Number(offsetBasic),
      });

      if (!result.ok) {
        toast.error(result.error ?? "Failed saving content item.");
        return;
      }

      toast.success(initial.id ? "Content updated." : "Content created.");
      if (!initial.id && result.id) {
        router.push(`/admin/content/${result.id}/edit`);
      } else {
        router.refresh();
      }
    });
  }

  async function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !initial.id) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("contentId", initial.id);
      formData.append("file", file);

      const response = await fetch("/api/admin/media", {
        method: "POST",
        body: formData,
      });
      const payload = await response.json();

      if (!response.ok) {
        toast.error(payload.error ?? "Upload failed.");
        return;
      }

      setMediaItems((prev) => [...prev, payload.media]);
      toast.success(`Uploaded ${file.name} to private storage.`);
    } catch {
      toast.error("Network error during media upload.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function handleDeleteMedia(mediaId: string) {
    const response = await fetch("/api/admin/media", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mediaId }),
    });
    if (!response.ok) {
      toast.error("Failed removing media attachment.");
      return;
    }
    setMediaItems((prev) => prev.filter((m) => m.id !== mediaId));
    toast.success("Attachment removed from private bucket.");
  }

  return (
    <form onSubmit={handleSave} className="flex flex-col gap-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-col gap-1">
          <Link
            href="/admin/content"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            <span>Back to content</span>
          </Link>
          <h1 className="text-3xl font-medium text-foreground">
            {initial.id ? "Edit content item" : "New content item"}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {initial.id ? (
            <Button
              variant="outline"
              render={<Link href={`/admin/preview?slug=${slug}`} />}
              nativeButton={false}
            >
              View as tier
            </Button>
          ) : null}
          <Button
            type="submit"
            disabled={isPending || Boolean(initial.is_seeded)}
          >
            {initial.is_seeded
              ? "Protected demo item"
              : isPending
                ? "Saving..."
                : "Save item"}
          </Button>
        </div>
      </div>

      {initial.is_seeded ? (
        <Alert>
          <Lock className="size-4" />
          <AlertTitle>Read-only seeded demo item</AlertTitle>
          <AlertDescription>
            Core Fieldnotes dossiers are locked in Postgres to keep the public
            portfolio catalog intact. Create a{" "}
            <Link href="/admin/content/new" className="font-medium underline">
              new item
            </Link>{" "}
            to test saving, publishing, media uploads, and deletion.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="flex flex-col gap-6 lg:col-span-8">
          <div className="rounded-xl border border-border bg-card p-6">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="title">Title</FieldLabel>
                <Input
                  id="title"
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    if (!initial.id && !slug) {
                      setSlug(slugify(event.target.value));
                    }
                  }}
                  required
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="slug">URL slug</FieldLabel>
                <div className="flex gap-2">
                  <Input
                    id="slug"
                    value={slug}
                    onChange={(event) => setSlug(event.target.value)}
                    required
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSlug(slugify(title))}
                  >
                    Generate
                  </Button>
                </div>
              </Field>

              <Field>
                <FieldLabel htmlFor="summary">
                  Public teaser summary
                </FieldLabel>
                <Textarea
                  id="summary"
                  rows={3}
                  value={summary}
                  onChange={(event) => setSummary(event.target.value)}
                  required
                />
                <FieldDescription>
                  Always visible in the library teaser view, including for
                  locked tiers.
                </FieldDescription>
              </Field>
            </FieldGroup>
          </div>

          {/* Markdown Body */}
          <div className="rounded-xl border border-border bg-card p-6">
            <Tabs defaultValue="write" className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">
                  Protected report body (Markdown)
                </span>
                <TabsList>
                  <TabsTrigger value="write">Write</TabsTrigger>
                  <TabsTrigger value="preview">Preview</TabsTrigger>
                </TabsList>
              </div>
              <TabsContent value="write">
                <Textarea
                  rows={16}
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  placeholder="## Executive thesis..."
                  required
                />
              </TabsContent>
              <TabsContent
                value="preview"
                className="min-h-64 rounded-lg border border-border bg-background p-6"
              >
                <EditorialMarkdown content={body} />
              </TabsContent>
            </Tabs>
          </div>

          {/* Private Media Attachments */}
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6">
            <div className="flex items-center justify-between">
              <div className="flex flex-col gap-0.5">
                <h2 className="text-lg font-medium text-foreground">
                  Private storage attachments
                </h2>
                <p className="text-xs text-muted-foreground">
                  Uploaded to the private content-media bucket (PDF, MP4, WebM,
                  PNG/JPG/WebP up to 2 MB in demo mode).
                </p>
              </div>

              {initial.id && !initial.is_seeded ? (
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-secondary px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-accent">
                  <Upload className="size-3.5" />
                  <span>{uploading ? "Uploading..." : "Upload file"}</span>
                  <input
                    type="file"
                    accept=".pdf,video/mp4,video/webm,image/png,image/jpeg,image/webp"
                    disabled={uploading}
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
              ) : (
                <span className="text-xs text-muted-foreground">
                  Save item first to attach media
                </span>
              )}
            </div>

            {mediaItems.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No private files attached yet.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {mediaItems.map((media) => (
                  <li
                    key={media.id}
                    className="flex items-center justify-between rounded-lg border border-border px-4 py-2.5 text-sm"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <FileText className="size-4 shrink-0 text-primary" />
                      <span className="truncate font-medium">
                        {media.filename}
                      </span>
                      <span className="text-xs text-muted-foreground uppercase">
                        ({media.kind})
                      </span>
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteMedia(media.id)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Right sidebar: schedule & metadata */}
        <div className="flex flex-col gap-6 lg:col-span-4">
          <div className="rounded-xl border border-border bg-card p-6">
            <FieldGroup>
              <Field>
                <FieldLabel>Status</FieldLabel>
                <Select
                  items={STATUS_ITEMS}
                  value={status}
                  onValueChange={(value) => {
                    if (value) setStatus(value as ContentStatus);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    <SelectGroup>
                      {STATUS_ITEMS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel>Format</FieldLabel>
                <Select
                  items={TYPE_ITEMS}
                  value={type}
                  onValueChange={(value) => {
                    if (value) setType(value as ContentType);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    <SelectGroup>
                      {TYPE_ITEMS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="topic">Topic</FieldLabel>
                <Input
                  id="topic"
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  required
                />
              </Field>

              <Field>
                <FieldLabel>Cover photography</FieldLabel>
                <Select
                  items={COVER_ITEMS}
                  value={coverPath}
                  onValueChange={(value) => setCoverPath(value ?? "auto")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    <SelectGroup>
                      {COVER_ITEMS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="published_at">
                  Publish time (UTC)
                </FieldLabel>
                <Input
                  id="published_at"
                  type="datetime-local"
                  value={publishedAt}
                  onChange={(event) => setPublishedAt(event.target.value)}
                />
              </Field>

              <div className="flex items-center justify-between rounded-lg border border-border px-3.5 py-3">
                <div className="flex flex-col">
                  <span className="text-sm font-medium text-foreground">
                    Free open access
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Readable by anonymous visitors
                  </span>
                </div>
                <Switch checked={isFree} onCheckedChange={setIsFree} />
              </div>
            </FieldGroup>
          </div>

          <div className="rounded-xl border border-border bg-card p-6">
            <div className="mb-4 flex flex-col gap-1">
              <h2 className="text-base font-medium text-foreground">
                Per-tier release offsets (days)
              </h2>
              <p className="text-xs text-muted-foreground">
                Days after publish_at before each tier unlocks this item.
              </p>
            </div>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="offset-premium">Premium (+days)</FieldLabel>
                <Input
                  id="offset-premium"
                  type="number"
                  min={0}
                  max={365}
                  value={offsetPremium}
                  onChange={(event) => setOffsetPremium(event.target.value)}
                  disabled={isFree}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="offset-gold">Gold (+days)</FieldLabel>
                <Input
                  id="offset-gold"
                  type="number"
                  min={0}
                  max={365}
                  value={offsetGold}
                  onChange={(event) => setOffsetGold(event.target.value)}
                  disabled={isFree}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="offset-basic">Basic (+days)</FieldLabel>
                <Input
                  id="offset-basic"
                  type="number"
                  min={0}
                  max={365}
                  value={offsetBasic}
                  onChange={(event) => setOffsetBasic(event.target.value)}
                  disabled={isFree}
                />
              </Field>
            </FieldGroup>
          </div>
        </div>
      </div>
    </form>
  );
}

"use client";

import { useEffect, useState } from "react";
import {
  Download,
  ExternalLink,
  FileText,
  Film,
  ImageIcon,
  LockKeyhole,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export interface MediaAttachmentMeta {
  id: string;
  filename: string;
  kind: "pdf" | "video" | "image";
  mimeType: string;
  sizeBytes: number;
}

interface SignedPayload {
  url: string;
  expiresIn: number;
  expiresAt: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MediaAttachmentCard({ media }: { media: MediaAttachmentMeta }) {
  const [signed, setSigned] = useState<SignedPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  useEffect(() => {
    if (!signed) return;
    const expiryMs = Date.parse(signed.expiresAt);
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((expiryMs - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) {
        setSigned(null);
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [signed]);

  async function requestSignedUrl(download = false) {
    setLoading(true);
    try {
      const query = download ? "?download=1" : "";
      const response = await fetch(`/api/media/${media.id}${query}`, {
        cache: "no-store",
      });
      const payload = await response.json();

      if (!response.ok) {
        toast.error(payload.error ?? "Unable to sign private media URL.");
        return;
      }

      if (download) {
        window.open(payload.url, "_blank", "noopener,noreferrer");
        toast.success("Opened short-lived download link (valid 60s).");
        return;
      }

      setSigned({
        url: payload.url,
        expiresIn: payload.expiresIn,
        expiresAt: payload.expiresAt,
      });
    } catch {
      toast.error("Network error while requesting signed media URL.");
    } finally {
      setLoading(false);
    }
  }

  const Icon =
    media.kind === "pdf"
      ? FileText
      : media.kind === "video"
        ? Film
        : ImageIcon;

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
            <Icon className="size-5" />
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-medium text-foreground">{media.filename}</span>
            <span className="text-xs text-muted-foreground tabular-nums">
              Private bucket · {media.kind.toUpperCase()} ·{" "}
              {formatBytes(media.sizeBytes)}
              {signed && secondsLeft > 0
                ? ` · Signed URL expires in ${secondsLeft}s`
                : " · Signed on demand (60s TTL)"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => requestSignedUrl(false)}
          >
            {signed ? (
              <RefreshCw data-icon="inline-start" />
            ) : (
              <LockKeyhole data-icon="inline-start" />
            )}
            <span>
              {loading
                ? "Signing..."
                : signed
                  ? "Refresh 60s link"
                  : `Preview ${media.kind.toUpperCase()}`}
            </span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={loading}
            onClick={() => requestSignedUrl(true)}
          >
            <Download data-icon="inline-start" />
            <span>Download</span>
          </Button>
        </div>
      </div>

      {signed ? (
        <div className="overflow-hidden rounded-lg border border-border bg-secondary/40">
          {media.kind === "video" ? (
            <video
              controls
              src={signed.url}
              className="aspect-video w-full bg-black"
            />
          ) : media.kind === "image" ? (
            <img
              src={signed.url}
              alt={media.filename}
              className="max-h-[480px] w-full object-contain"
            />
          ) : (
            <div className="flex flex-col">
              <iframe
                src={signed.url}
                title={media.filename}
                className="h-[540px] w-full bg-white"
              />
              <div className="flex items-center justify-between border-t border-border px-4 py-2 text-xs text-muted-foreground tabular-nums">
                <span>Short-lived signed URL active ({secondsLeft}s left)</span>
                <a
                  href={signed.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  <span>Open in new tab</span>
                  <ExternalLink className="size-3" />
                </a>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

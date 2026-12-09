"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-6 px-6 py-20 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="size-6" />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-medium text-foreground">
          Something went wrong
        </h1>
        <p className="text-sm text-muted-foreground">
          An unexpected error interrupted this page. Try reloading the view or
          return to the research library.
        </p>
      </div>
      <div className="flex items-center gap-3">
        <Button type="button" onClick={reset}>
          <RotateCcw data-icon="inline-start" />
          <span>Try again</span>
        </Button>
        <Button
          variant="outline"
          render={<Link href="/library" />}
          nativeButton={false}
        >
          Back to library
        </Button>
      </div>
    </div>
  );
}

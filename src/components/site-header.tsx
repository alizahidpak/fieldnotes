import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DemoSwitcher } from "@/components/demo-switcher";
import { getViewerContext } from "@/lib/auth/session";

async function HeaderSessionControls() {
  const viewer = await getViewerContext();

  return (
    <>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-6">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="font-heading text-2xl font-semibold tracking-tight text-foreground transition-opacity hover:opacity-80"
          >
            Fieldnotes
          </Link>
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 text-sm text-muted-foreground md:flex"
          >
            <Link
              href="/library"
              className="transition-colors hover:text-foreground"
            >
              Library
            </Link>
            <Link
              href="/pricing"
              className="transition-colors hover:text-foreground"
            >
              Pricing
            </Link>
            {viewer.userId ? (
              <Link
                href="/account"
                className="transition-colors hover:text-foreground"
              >
                Account
              </Link>
            ) : null}
            {viewer.isAdmin ? (
              <Link
                href="/admin/content"
                className="font-medium text-primary transition-colors hover:text-primary/80"
              >
                Admin
              </Link>
            ) : null}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {!viewer.userId ? (
            <Button
              variant="ghost"
              size="sm"
              render={<Link href="/login" />}
              nativeButton={false}
            >
              Sign in
            </Button>
          ) : null}
          <DemoSwitcher
            viewerEmail={viewer.profile?.email ?? null}
            effectiveTier={viewer.effectiveTier}
            isAdmin={viewer.isAdmin}
          />
        </div>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="flex items-center gap-5 overflow-x-auto border-t border-border/60 px-6 py-2 text-xs text-muted-foreground md:hidden"
      >
        <Link
          href="/library"
          className="shrink-0 transition-colors hover:text-foreground"
        >
          Library
        </Link>
        <Link
          href="/pricing"
          className="shrink-0 transition-colors hover:text-foreground"
        >
          Pricing
        </Link>
        {viewer.userId ? (
          <Link
            href="/account"
            className="shrink-0 transition-colors hover:text-foreground"
          >
            Account
          </Link>
        ) : null}
        {viewer.isAdmin ? (
          <Link
            href="/admin/content"
            className="shrink-0 font-medium text-primary"
          >
            Admin
          </Link>
        ) : null}
      </nav>
    </>
  );
}

function HeaderSessionFallback() {
  return (
    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-6">
      <div className="flex items-center gap-8">
        <Link
          href="/"
          className="font-heading text-2xl font-semibold tracking-tight text-foreground"
        >
          Fieldnotes
        </Link>
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-6 text-sm text-muted-foreground md:flex"
        >
          <Link
            href="/library"
            className="transition-colors hover:text-foreground"
          >
            Library
          </Link>
          <Link
            href="/pricing"
            className="transition-colors hover:text-foreground"
          >
            Pricing
          </Link>
        </nav>
      </div>
      <Skeleton className="h-8 w-28" />
    </div>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
      <Suspense fallback={<HeaderSessionFallback />}>
        <HeaderSessionControls />
      </Suspense>
    </header>
  );
}

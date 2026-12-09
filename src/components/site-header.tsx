import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DemoSwitcher } from "@/components/demo-switcher";
import { getViewerContext } from "@/lib/auth/session";

export async function SiteHeader() {
  const viewer = await getViewerContext();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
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
    </header>
  );
}

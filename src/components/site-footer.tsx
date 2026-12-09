import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-6 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center">
        <div className="flex flex-col gap-1">
          <span className="font-heading text-base font-medium text-foreground">
            Fieldnotes
          </span>
          <span>
            Fictional research desk demonstrating Tierline database-enforced
            subscription access.
          </span>
        </div>
        <div className="flex items-center gap-6">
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
          <a
            href="https://github.com/alizahidpak/tierline"
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-foreground"
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}

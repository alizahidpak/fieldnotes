import Link from "next/link";
import { ArrowRight, Check, Database, FileLock2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { DemoQuickRow } from "@/components/demo-quick-row";

const PLANS = [
  {
    name: "Basic",
    price: "$19",
    cadence: "per month",
    delay: "30 days after publish",
    description:
      "Full archive access to published briefings, reports, and videos once the 30-day subscriber window opens.",
    highlights: [
      "Complete library archive after +30 days",
      "Full text reports and downloadable PDFs",
      "Cancel anytime with access through period end",
    ],
  },
  {
    name: "Gold",
    price: "$49",
    cadence: "per month",
    delay: "7 days after publish",
    featured: true,
    description:
      "Early-window access for operators and portfolio analysts who act on sector shifts within the first week.",
    highlights: [
      "Early access +7 days after publication",
      "Private signed PDF and video streams",
      "Immediate upgrade effect via billing webhook",
    ],
  },
  {
    name: "Premium",
    price: "$129",
    cadence: "per month",
    delay: "Day-zero release",
    description:
      "Immediate access the moment an analyst desk publishes a report, dataset brief, or video walkthrough.",
    highlights: [
      "Day-zero access (+0 days) to every release",
      "Full report bodies and attached media",
      "Priority billing lifecycle management",
    ],
  },
];

export default function HomePage() {
  return (
    <div className="flex flex-col">
      <section className="mx-auto flex w-full max-w-6xl flex-col items-center gap-7 px-6 pb-20 pt-20 text-center sm:pt-28">
        <h1 className="max-w-4xl font-heading text-5xl font-medium leading-[0.98] tracking-tight text-foreground sm:text-7xl">
          Independent research, released on your membership timeline.
        </h1>
        <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          Fieldnotes publishes deep sector reports, analyst videos, and market
          briefs with release windows enforced in Postgres and private storage.
        </p>
        <div className="pt-2">
          <Button
            size="lg"
            render={<Link href="/library" />}
            nativeButton={false}
          >
            Explore the research library
            <ArrowRight data-icon="inline-end" />
          </Button>
        </div>
      </section>

      <Separator />

      <section className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-20">
        <div className="flex max-w-2xl flex-col gap-3">
          <h2 className="text-3xl font-medium text-foreground sm:text-4xl">
            How access is enforced
          </h2>
          <p className="text-base text-muted-foreground">
            Locking content in React components is theater. Fieldnotes enforces
            every tier rule inside PostgreSQL Row Level Security and private
            object storage.
          </p>
        </div>

        <div className="grid gap-10 md:grid-cols-3">
          <div className="flex flex-col gap-3 border-t border-border pt-6">
            <Database className="size-5 text-primary" />
            <h3 className="text-xl font-medium text-foreground">
              SQL-computed effective tier
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              A single SQL function resolves active, trialing, past-due grace,
              and canceled-until-period-end states directly from the
              subscriptions table.
            </p>
          </div>

          <div className="flex flex-col gap-3 border-t border-border pt-6">
            <ShieldCheck className="size-5 text-primary" />
            <h3 className="text-xl font-medium text-foreground">
              Split teaser and body isolation
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Public teaser views never join protected bodies. Direct Supabase
              REST queries from a Basic subscriber return zero rows for
              unreleased Premium items.
            </p>
          </div>

          <div className="flex flex-col gap-3 border-t border-border pt-6">
            <FileLock2 className="size-5 text-primary" />
            <h3 className="text-xl font-medium text-foreground">
              Short-lived signed media URLs
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              PDFs and analyst videos sit in a private bucket that blocks direct
              reads. Authorized requests receive a 60-second signed URL after a
              server-side access check.
            </p>
          </div>
        </div>
      </section>

      <Separator />

      <section className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-20">
        <div className="flex max-w-2xl flex-col gap-3">
          <h2 className="text-3xl font-medium text-foreground sm:text-4xl">
            Membership tiers
          </h2>
          <p className="text-base text-muted-foreground">
            Every tier unlocks the entire catalog. Higher tiers shorten the
            release window from publication day.
          </p>
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col justify-between gap-8 rounded-md border p-7 ${
                plan.featured
                  ? "border-primary bg-card"
                  : "border-border bg-card"
              }`}
            >
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-1">
                  <h3 className="text-2xl font-medium text-foreground">
                    {plan.name}
                  </h3>
                  <p className="text-sm font-medium text-primary">
                    {plan.delay}
                  </p>
                </div>

                <div className="flex items-baseline gap-1.5 tabular-nums">
                  <span className="font-heading text-4xl font-medium text-foreground">
                    {plan.price}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {plan.cadence}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-muted-foreground">
                  {plan.description}
                </p>

                <ul className="flex flex-col gap-2.5 text-sm text-foreground">
                  {plan.highlights.map((highlight) => (
                    <li key={highlight} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>{highlight}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Button
                variant={plan.featured ? "default" : "outline"}
                render={<Link href="/pricing" />}
                nativeButton={false}
                className="w-full"
              >
                Choose {plan.name}
              </Button>
            </div>
          ))}
        </div>
      </section>

      <Separator />

      <section className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-20">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex max-w-2xl flex-col gap-2">
            <h2 className="text-3xl font-medium text-foreground">
              Try every role with one click
            </h2>
            <p className="text-base text-muted-foreground">
              Each demo role signs into a seeded Supabase Auth user with real
              session cookies and live RLS enforcement.
            </p>
          </div>
          <a
            href="https://github.com/alizahidpak/tierline"
            target="_blank"
            rel="noreferrer"
            className="text-sm font-medium text-primary underline underline-offset-4 transition-opacity hover:opacity-80"
          >
            View source and security tests on GitHub
          </a>
        </div>

        <DemoQuickRow />
      </section>
    </div>
  );
}

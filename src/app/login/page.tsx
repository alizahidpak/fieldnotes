import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForms } from "@/components/login-forms";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Sign in",
};

async function LoginFormsWithParams({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; tab?: string }>;
}) {
  const { next, tab } = await searchParams;
  return (
    <LoginForms
      nextPath={next}
      defaultTab={tab === "signup" ? "signup" : "signin"}
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; tab?: string }>;
}) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-12">
      <div className="flex max-w-2xl flex-col gap-3">
        <h1 className="text-4xl font-medium tracking-tight text-foreground sm:text-5xl">
          Sign in to Fieldnotes
        </h1>
        <p className="text-base text-muted-foreground">
          Test tier-based access as a Basic, Gold, Premium, or Admin user, or
          sign in with your own reader credentials.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="grid gap-6 lg:grid-cols-12">
            <Skeleton className="h-80 lg:col-span-7" />
            <Skeleton className="h-80 lg:col-span-5" />
          </div>
        }
      >
        <LoginFormsWithParams searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

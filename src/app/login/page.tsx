import type { Metadata } from "next";
import { LoginForms } from "@/components/login-forms";

export const metadata: Metadata = {
  title: "Sign in",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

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

      <LoginForms nextPath={next} />
    </div>
  );
}

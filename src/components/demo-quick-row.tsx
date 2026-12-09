"use client";

import { useTransition } from "react";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DEMO_ACCOUNTS, type DemoRole } from "@/lib/auth/demo";
import { signInAsDemoAction } from "@/app/login/actions";

export function DemoQuickRow() {
  const [isPending, startTransition] = useTransition();

  function handleSignIn(role: DemoRole) {
    startTransition(async () => {
      const result = await signInAsDemoAction(role);
      if (result?.error) {
        toast.error(result.error);
      }
    });
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {DEMO_ACCOUNTS.map((account) => (
        <div
          key={account.key}
          className="flex flex-col justify-between gap-5 rounded-md border border-border bg-card p-5"
        >
          <div className="flex flex-col gap-1.5">
            <h3 className="text-lg font-medium text-foreground">
              {account.label}
            </h3>
            <p className="text-sm text-muted-foreground">{account.summary}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={() => handleSignIn(account.key)}
            className="w-full justify-between"
          >
            <span>Enter as {account.key}</span>
            <ArrowRight data-icon="inline-end" />
          </Button>
        </div>
      ))}
    </div>
  );
}

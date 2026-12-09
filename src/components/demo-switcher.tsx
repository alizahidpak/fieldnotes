"use client";

import { useTransition } from "react";
import { ChevronDown, LogOut, ShieldCheck, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DEMO_ACCOUNTS, type DemoRole } from "@/lib/auth/demo";
import { signInAsDemoAction, signOutAction } from "@/app/login/actions";
import { TIER_LABELS, type Tier } from "@/lib/domain/access";

interface DemoSwitcherProps {
  viewerEmail: string | null;
  effectiveTier: Tier;
  isAdmin: boolean;
}

export function DemoSwitcher({
  viewerEmail,
  effectiveTier,
  isAdmin,
}: DemoSwitcherProps) {
  const [isPending, startTransition] = useTransition();

  function handleSelectDemo(role: DemoRole) {
    startTransition(async () => {
      const result = await signInAsDemoAction(role);
      if (result?.error) {
        toast.error(result.error);
      }
    });
  }

  function handleSignOut() {
    startTransition(async () => {
      await signOutAction();
    });
  }

  const label = viewerEmail
    ? isAdmin
      ? "Admin (Premium)"
      : `${TIER_LABELS[effectiveTier]} member`
    : "Demo login";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant={viewerEmail ? "outline" : "default"}
            size="sm"
            disabled={isPending}
          />
        }
      >
        {isAdmin ? (
          <ShieldCheck data-icon="inline-start" />
        ) : (
          <UserCheck data-icon="inline-start" />
        )}
        <span>{isPending ? "Switching..." : label}</span>
        <ChevronDown data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Switch demo account</DropdownMenuLabel>
          {DEMO_ACCOUNTS.map((account) => {
            const active = viewerEmail === account.email;
            return (
              <DropdownMenuItem
                key={account.key}
                onClick={() => handleSelectDemo(account.key)}
                disabled={isPending}
                className="flex flex-col items-start gap-0.5 py-2"
              >
                <span className="font-medium text-foreground">
                  {account.label}
                  {active ? " (current)" : ""}
                </span>
                <span className="text-xs text-muted-foreground">
                  {account.summary}
                </span>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>
        {viewerEmail ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                onClick={handleSignOut}
                disabled={isPending}
                className="text-destructive focus:text-destructive"
              >
                <LogOut />
                <span>Sign out ({viewerEmail})</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

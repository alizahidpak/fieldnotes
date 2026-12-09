import type { PaidTier } from "@/lib/domain/access";

export type DemoRole = "basic" | "gold" | "premium" | "admin";

export interface DemoAccount {
  key: DemoRole;
  label: string;
  email: string;
  displayName: string;
  role: "user" | "admin";
  tier: PaidTier;
  summary: string;
}

// Deterministic demo password for portfolio demo logins (clearly fictional accounts).
export const DEMO_PASSWORD =
  process.env.DEMO_USER_PASSWORD ?? "Fieldnotes-Demo-2026!";

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    key: "basic",
    label: "Basic member",
    email: "basic@fieldnotes.demo",
    displayName: "Maya Lin",
    role: "user",
    tier: "basic",
    summary: "Archive access 30 days after release",
  },
  {
    key: "gold",
    label: "Gold member",
    email: "gold@fieldnotes.demo",
    displayName: "Jonas Berg",
    role: "user",
    tier: "gold",
    summary: "Early access 7 days after release",
  },
  {
    key: "premium",
    label: "Premium member",
    email: "premium@fieldnotes.demo",
    displayName: "Elena Vance",
    role: "user",
    tier: "premium",
    summary: "Day-zero access to every report and video",
  },
  {
    key: "admin",
    label: "Editorial admin",
    email: "admin@fieldnotes.demo",
    displayName: "Daniel Mercer",
    role: "admin",
    tier: "premium",
    summary: "Content publishing, View-as preview, and webhook logs",
  },
] as const;

export function getDemoAccount(key: DemoRole): DemoAccount {
  const account = DEMO_ACCOUNTS.find((entry) => entry.key === key);
  if (!account) {
    throw new Error(`Unknown demo role: ${key}`);
  }
  return account;
}

const SEEDED_DEMO_EMAILS = new Set(
  DEMO_ACCOUNTS.map((account) => account.email.toLowerCase())
);

export function isSeededDemoEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return SEEDED_DEMO_EMAILS.has(email.toLowerCase());
}

export function maskEmailForPublicAdmin(email: string): string {
  const lower = email.toLowerCase();
  if (lower.endsWith("@fieldnotes.demo")) {
    return email;
  }
  const [local, domain] = email.split("@");
  if (!local || !domain) return "masked@redacted";
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

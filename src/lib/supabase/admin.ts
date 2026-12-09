import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Service-role Supabase client that bypasses RLS.
 * Allowed ONLY in:
 * - Billing webhook handler (/api/billing/webhook)
 * - Admin-only media upload/signing utilities (after verifying session + can_access / admin)
 * - Seed scripts (scripts/seed.ts)
 *
 * Never import this in client code or expose it on a path reachable by non-admins without explicit checks.
 */
export function createServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY"
    );
  }

  return createClient<Database>(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

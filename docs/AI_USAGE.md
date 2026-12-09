# AI Usage Log — Fieldnotes

This document records transparently how an AI coding agent was used to design, implement, and verify Fieldnotes, what required human-level engineering review or correction, and how every claim was verified against live infrastructure rather than trusted blindly.

## 1. Architecture and code generated with AI assistance

- **Database schema & RLS migrations (`supabase/migrations/`):**
  - Initial table design (`profiles`, `subscriptions`, `content_items`, `content_bodies`, `content_media`, `billing_events`, `app_settings`), `security_invoker = true` views (`content_teasers`, `content_items_full`), private Storage bucket `content-media`, and SQL access functions (`effective_tier`, `can_access_for_tier`, `can_access`, `admin_preview_access`).
- **Domain logic & Next.js App Router application (`src/`):**
  - Pure UTC TypeScript mirror of SQL access rules (`src/lib/domain/access.ts`) and Vitest unit tests (`src/lib/domain/access.test.ts`).
  - `@supabase/ssr` client/server/proxy wiring for Next.js 16 (`src/proxy.ts`), one-click demo logins backed by real Supabase Auth users, server-side admin guards, and private 60-second signed URL media gate (`src/app/api/media/[mediaId]/route.ts`).
  - Payment provider interface (`src/lib/billing/provider.ts`), Polar sandbox adapter (`src/lib/billing/polar.ts`), and idempotent/out-of-order-safe webhook processor (`src/lib/billing/webhook-processor.ts`).
  - Editorial UI built with Tailwind CSS v4, shadcn/ui (Base UI), Framer Motion (`motion`), and custom architectural cover photography generated via Flow MCP (Nano Banana 3).
- **Seed & security test suites (`scripts/seed.ts`, `tests/security/`):**
  - Deterministic seed script creating 4 demo Auth users, 24 research items with relative UTC publish dates across all lock states, and 4 real PDF attachments in the private bucket.

## 2. Issues caught during verification and fixed via engineering review

AI-generated code was never accepted on faith; every layer was exercised against live Postgres, Storage, Polar Standard Webhooks, and Next.js production builds:

1. **Privilege-escalation vulnerability caught by live RLS tests (`20261209190925_harden_profiles_role_and_grants.sql`):**
   - The first run of `tests/security/content-rls.test.ts` caught a real bug: Supabase's default `public` schema grants gave `authenticated` table-level `UPDATE` on `profiles`, and `private.prevent_role_escalation()` was initially `SECURITY DEFINER`, which caused `current_user` inside the trigger to evaluate as `postgres` instead of `authenticated`.
   - **Fix:** Added a new migration (never editing the applied migration) to revoke table-level grants on `profiles`, `subscriptions`, `billing_events`, and `app_settings`, grant column-level `UPDATE (display_name)` only, and switch `private.prevent_role_escalation()` to `SECURITY INVOKER`.
2. **Anonymous access regression after grant hardening (`20261209191001_fix_effective_tier_anon_null.sql`):**
   - Once `SELECT` on `subscriptions` was revoked from `anon`, PostgreSQL's SQL-function inliner touched `public.subscriptions` inside `effective_tier(NULL)` before evaluating the null check.
   - **Fix:** Switched `effective_tier()` to `SECURITY INVOKER` PL/pgSQL with an immediate `IF p_user_id IS NULL THEN RETURN 'none'; END IF;` guard, preserving zero `subscriptions` grants for `anon` while letting anonymous readers access `is_free = true` bodies.
3. **Next.js 16 Cache Components prerender failures:**
   - Running `pnpm build` surfaced dynamic cookie and `usePathname()` reads outside `<Suspense>` boundaries. Wrapping session readers and `AdminNav` in `<Suspense>` restored full Partial Prerendering across all 22 routes.
4. **React 19 strict lint rules (`react-hooks/purity` and `react-hooks/immutability`):**
   - Replaced `Date.now()` in `AccountBillingPanel` render with a server-passed `nowIso` prop and replaced `window.location.href` mutations with `window.location.assign()` / `router.push()`.
5. **Visual & mobile layout review from rendered screenshots:**
   - Direct screenshot inspection of `home-full.png` and `home-mobile.png` caught a `whileInView` `opacity: 0` trap on non-scrolled full-page captures and a horizontal wrap on the 390px mobile simulator switcher. Both were fixed and re-verified visually.

## 3. Verification protocol

Every milestone required all checks below to pass with zero errors before commit:

- `pnpm typecheck` (`tsc --noEmit`, TypeScript `strict`)
- `pnpm lint` (ESLint + Next.js + React 19 rules)
- `pnpm test` (13 Vitest domain unit tests covering tier boundaries, grace periods, cancellations, monotonic offsets, and DST-safe UTC math)
- `pnpm test:security` (16 live integration tests hitting real Supabase Auth, Postgres RLS, Private Storage signed URL expiry, and Standard Webhooks HMAC signature verification)
- Supabase Security Advisor via MCP (`0` database findings)
- Browser verification across Anonymous, Basic, Gold, Premium, and Admin sessions on desktop (`1440x900`) and mobile (`390x844`) with zero console errors, plus live Polar Sandbox checkout & webhook verification on production (`https://fieldnotes-desk.vercel.app`).

# AGENTS.md — Tierline: subscription platform with tier-based delayed access (portfolio project #2)

## Purpose
Second portfolio project for an Upwork profile (Next.js + AI + full-stack).
It answers the questions real clients ask in subscription/membership job posts:
- "How do you enforce access at the database and media level, not just by hiding things in the UI?"
- "If a Basic subscriber finds the URL of a Premium video or report, what stops them?"
- "Can you handle the subscription lifecycle: upgrades, cancellations, failed payments, webhooks?"
- "Can my team manage content without a developer?"
It must look and behave like a small, real product. Hard time limit: 4 working days. Finished, deployed and tested beats feature-rich.

## Product
UI language: English. Demo brand: **"Fieldnotes"** — a premium research library (reports, PDFs and short videos) for a fictional analyst team. Keep the brand generic and clearly fictional.

### Tiers and the core rule
- Tiers: `basic`, `gold`, `premium` (ordered). Plus anonymous visitors (`none`).
- Every content item has a publish time and a **release offset per tier**, configurable per item by the admin. Defaults: premium +0 days, gold +7 days, basic +30 days.
- A user can access an item if: published, not archived, the user's **effective tier** ≥ the tier whose release time has passed.
- Effective tier comes from the subscription state (see lifecycle). No subscription → `none` → only items marked `free`.
- Teasers (title, summary, cover image, "available to you on <date>") are visible to everyone; the body and media are not.

### Pages
- `/` — landing: what Fieldnotes is, pricing table (3 tiers), "How access works" section, links to demo logins and GitHub.
- `/library` — list with filters (type, topic), each card shows a lock state per the viewer: Available / Available on <date> / Upgrade to Gold.
- `/library/[slug]` — item page. Body + media only if allowed; otherwise teaser + clear upgrade or release-date message.
- `/pricing`, `/account` — current plan, status, next billing date, upgrade/downgrade, cancel, "update payment method" (via the provider's customer portal or checkout).
- Demo logins: one-click sign in as Basic, Gold, Premium demo users and as Admin.

### Admin (role `admin`)
- `/admin/content` — table with search, filters, sort, inline status (draft/published/archived); create/edit items: title, slug, summary, body (rich text or markdown), type, topic, cover image, attached media (PDF/video), `is_free`, publish time, per-tier release offsets.
- `/admin/preview` — **"View as" Basic / Gold / Premium / Anonymous** for any item. Implemented by calling the same access function with an explicit tier (admin-only), never by bypassing checks.
- `/admin/subscribers` — list of users with tier, status, renewal date; read-only (billing changes go through the provider).
- `/admin/webhooks` — log of received billing webhook events (type, status, processed_at, error) for audit/debugging.

### Out of scope
Multi-currency pricing UI, coupons, teams/seats, mobile app, i18n, email marketing.

## Stack
- Next.js (App Router, current stable), TypeScript `strict`, Server Components + Server Actions / Route Handlers.
- Tailwind CSS + shadcn/ui. Calm editorial look; strong typography; responsive.
- **Supabase**: Postgres, Auth (email + password, plus demo logins), Storage (private bucket for media), Row Level Security.
- Schema changes via **Supabase CLI SQL migrations** committed to git (`supabase/migrations`). No dashboard-only changes.
- Data access from the app uses the **user's session** (`@supabase/ssr`) so RLS is always enforced. The service-role key is used ONLY in: the billing webhook handler, admin-only media upload/signing utilities, and seed scripts. Never in client code. Never in a path a non-admin user can reach.
- **Billing: Polar (polar.sh) in sandbox mode**, behind a provider interface (see below). Use the official `@polar-sh/sdk` and `@polar-sh/nextjs` adapter (Checkout route, Webhooks route, Customer Portal). Sandbox accepts Stripe test card numbers. Polar is the Merchant of Record.
- Validation: **Zod** at every boundary.
- Tests: **Vitest** for domain logic; **security tests that hit Supabase as real test users** (see Testing).
- Deploy: **Vercel**. Package manager: **pnpm**.

Check current docs before using any library API (Supabase, Polar, Next.js); do not rely on memory. Do not add dependencies outside this list without stating why in the commit message.

## Payment provider abstraction (important for clients who use Stripe)
- `lib/billing/provider.ts` defines an interface: `createCheckout(userId, tier, interval)`, `getPortalUrl(userId)`, `cancel(subscriptionId, atPeriodEnd)`, `changePlan(subscriptionId, tier)`, `verifyAndParseWebhook(request) -> NormalizedBillingEvent`.
- `lib/billing/polar.ts` implements it (map Polar's subscription and order webhook events to the normalized events). App code depends only on the interface and on `NormalizedBillingEvent` (e.g. `subscription.activated`, `subscription.updated`, `subscription.past_due`, `subscription.canceled`, `payment.failed`, `payment.succeeded`).
- README section "Swapping to Stripe": map each normalized event to its Stripe equivalent and list what changes (checkout session, billing portal, webhook signature verification). Do NOT implement Stripe.

## Subscription lifecycle (single source of truth: `subscriptions` table, written only by the webhook handler)
- `active` → effective tier = plan tier.
- `trialing` (optional) → plan tier.
- `past_due` → keep plan tier during a grace period (default 7 days from first failed payment, configurable), then drop to `none`; show a banner with a link to update the payment method.
- `canceled` with `ends_at` in the future → keep tier until `ends_at`, then `none`.
- Upgrade → takes effect immediately on the webhook. Downgrade → per provider behavior; reflect what the provider reports, don't guess.
- **Effective tier is computed in SQL** (`effective_tier(user_id, now)`), so RLS and the UI use the same logic.

## Webhooks (must be robust)
- Route: `POST /api/billing/webhook`. Verify the signature with the provider SDK (Polar webhooks follow the Standard Webhooks spec); reject invalid signatures with 401.
- **Idempotent**: store `event_id` in `billing_events` with a unique constraint; a repeated event is acknowledged and ignored.
- **Out-of-order safe**: only apply an event if its `occurred_at` is newer than the subscription's `last_event_at`.
- Log every event (payload hash, type, status, error) for `/admin/webhooks`.
- Return 2xx quickly; keep processing small and transactional.

## Data model (initial)
- `profiles` (id = auth user id, email, display_name, role `user|admin`, created_at)
- `subscriptions` (id, user_id unique, provider, provider_customer_id, provider_subscription_id, tier, status, current_period_end, ends_at, past_due_since, last_event_at, updated_at)
- `content_items` (id, slug unique, title, summary, body, type `report|video|brief`, topic, cover_path, is_free, status `draft|published|archived`, published_at, offset_premium_days, offset_gold_days, offset_basic_days, created_by, updated_at)
- `content_media` (id, content_id, storage_path, kind `pdf|video|image`, size_bytes)
- `billing_events` (id, provider, event_id unique, type, occurred_at, payload_hash, status, error, processed_at)

## Security rules (the heart of this project)
1. **RLS on every table.** Default deny. Policies:
   - `content_items`: anyone can select teaser columns through a **teaser view**; full rows (with `body`) are selectable only when `can_access(auth.uid(), id, now())` is true, or the user is admin.
   - Put teaser vs. full access in separate views/functions so the body column can never leak through a broad select.
   - `subscriptions`: user can read own row only; no user writes (webhook uses service role).
   - `billing_events`: admin read only.
2. **Media is never public.** Private Storage bucket. Media is served only via a server route that checks `can_access` for the current user, then returns a **short-lived signed URL** (e.g. 60 seconds). Storage policies also deny direct reads for non-admins.
3. **No trust in the client.** Tier, release dates and access decisions are never computed or passed from the browser.
4. **Admin checks server-side** on every admin action, plus RLS. "View as" is admin-only and read-only.
5. Secrets only in env vars; `.env.local` git-ignored; `.env.example` lists names.
6. Run Supabase security advisors (via MCP, read-only) before each deploy and fix findings.

## Testing (proof, not decoration)
- Vitest unit tests for `effective_tier` / release-date logic mirrored in TS helpers: tier boundaries, grace period, canceled-until-period-end, DST-irrelevant UTC handling.
- **Security test suite** (`tests/security/*.test.ts`) running against the Supabase project with real test users (basic, gold, premium, anon):
  - Basic user requests a premium-only item via the Supabase REST API directly → no body returned.
  - Basic user calls the media route for a premium item → 403; tries the storage object path directly → denied.
  - Expired signed URL → denied.
  - Non-admin calls admin endpoints → 403.
  - Replayed webhook (same event_id) → no double effect. Older event after newer → ignored. Bad signature → 401.
- Document these in README as a table: "Attack → Expected → Test name".

## Seed & demo
- `pnpm db:seed`: ~24 content items across types/topics with publish times relative to now, so every lock state is visible today (available, available in N days, upgrade required, free).
- Demo users: basic@, gold@, premium@, admin@ (fictional domain) with seeded active subscriptions (provider fields marked as seeded). One-click demo login per role.
- A real **sandbox checkout** must work end-to-end on the deployed site with a Stripe test card in Polar's sandbox, creating a real subscription via webhook.

## Environment variables
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `POLAR_ENVIRONMENT=sandbox`, `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`, `POLAR_PRODUCT_BASIC`, `POLAR_PRODUCT_GOLD`, `POLAR_PRODUCT_PREMIUM`, `NEXT_PUBLIC_APP_URL`, `PAST_DUE_GRACE_DAYS`.

## More rules
Plan, MCP usage, working rules and README requirements are in `.agents/rules/workflow.md`. Follow both files.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

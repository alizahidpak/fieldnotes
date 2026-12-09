# Fieldnotes — Subscription Research Platform with Tier-Based Delayed Access

**Fieldnotes** is a full-stack subscription research library built with **Next.js 16 (App Router)**, **Supabase (Postgres, Auth, Row Level Security, Private Storage)**, **Polar (Sandbox billing behind a provider abstraction)**, **Tailwind CSS v4 + shadcn/ui**, **Framer Motion**, **Zod**, and **Vitest**.

It directly answers the four architecture questions SaaS and membership clients ask before hiring:
1. *How do you enforce tier access at the database and media level instead of hiding components in React?*
2. *If a Basic subscriber copies the URL of a Premium report or PDF, what stops them?*
3. *How do you handle the real subscription lifecycle: upgrades, cancellations, past-due grace windows, duplicate webhooks, and out-of-order deliveries?*
4. *Can an editorial team publish, schedule tier release offsets, attach private PDFs/videos, and preview any tier without a developer?*

- **Live Demo:** https://fieldnotes-desk.vercel.app
- **Source Code:** https://github.com/alizahidpak/fieldnotes

### One-Click Demo Logins

Every demo login authenticates a real Supabase Auth user with real JWT cookies so PostgreSQL Row Level Security and private Storage policies run identically to production (or sign in manually on `/login` with password `Fieldnotes-Demo-2026!`):

| Role | Email | Effective Tier | What to inspect |
| --- | --- | --- | --- |
| **Anonymous** | *(sign out)* | `none` | Public teasers + 4 open-access briefings; paid items locked |
| **Basic** | `basic@fieldnotes.demo` | `basic` (`+30d`) | Archive reports unlocked; recent Gold/Premium dossiers locked (`403` on media) |
| **Gold** | `gold@fieldnotes.demo` | `gold` (`+7d`) | Early-window access (`+7d` and older); day-zero Premium reports locked |
| **Premium** | `premium@fieldnotes.demo` | `premium` (`+0d`) | Immediate day-zero access + 60-second signed PDF preview/download |
| **Admin** | `admin@fieldnotes.demo` | `premium` + `admin` | Editorial CRUD, private uploads, SQL `View-as` preview, subscribers, webhook audit log |

> **Live Polar Sandbox Checkout:** Sign in with any account (or create a reader account), visit `/pricing`, click **Subscribe (Sandbox)**, and pay with Stripe test card `4242 4242 4242 4242` (any future expiry & CVC). Polar delivers signed webhooks directly to `/api/billing/webhook` and updates your tier live.

---

## Screenshots

### Editorial Hero & Interactive Release Clock Simulator
![Landing hero and live release clock simulator](docs/screenshots/landing-hero.png)

### Research Library Lock States (Basic Member View)
![Research library lock states for Basic member](docs/screenshots/library-lock-states.png)

### Admin "View as" Tier Preview (Backed by SQL RPC `admin_preview_access`)
![Admin View-as preview](docs/screenshots/admin-view-as.png)

### Account Page (Live Polar Sandbox Subscription)
![Account page synced via Polar webhook](docs/screenshots/account-page.png)

### Admin Webhook Audit Log (Real Polar Sandbox Deliveries)
![Admin webhook audit log](docs/screenshots/webhook-log.png)

---

## How Access Is Enforced

**Direct answer to "what stops a Basic user from opening a Premium URL?":**

1. **No trust in the browser or UI.** Even if a Basic user opens `/library/substation-transformer-backlog-q4` directly, queries Supabase REST endpoints with their own JWT, or hits `/api/media/[mediaId]` with a leaked UUID, enforcement happens in **PostgreSQL** and **private object storage**.
2. **Split teaser vs. protected body isolation.** Public metadata (`title`, `summary`, `published_at`, offsets) lives in `content_items` and is exposed through the `content_teasers` view (`WITH (security_invoker = true)`). The full report `body` lives in a dedicated `content_bodies` table whose RLS `SELECT` policy requires `public.can_access(auth.uid(), content_id, now()) OR private.is_admin()`. A broad `SELECT *` on teasers physically cannot leak `body`; querying `content_bodies` or `content_items_full` directly returns **0 rows** for an unauthorized tier.
3. **Single SQL source of truth.** `public.effective_tier(user_id, now)` resolves active, trialing, past-due grace, and canceled-until-period-end states directly from `subscriptions`. `public.can_access_for_tier(tier, content_id, now)` checks publish status and monotonic tier offsets (`least(...)`). Both RLS policies and the admin-only `admin_preview_access` RPC call this exact function.
4. **Private Storage + 60-second signed URLs.** Attached PDFs and videos live in the private `content-media` bucket (`public = false`) whose `storage.objects` policies deny direct reads for non-admins. Requests to `GET /api/media/[mediaId]` authenticate the user via `@supabase/ssr`, verify RLS on `content_media` and `public.can_access(...)`, and only then sign a **60-second URL** via `service_role`.

```mermaid
flowchart LR
  Browser["Browser / Direct API Client"] -->|"Session Cookie (JWT)"| App["Next.js Server Component / Route Handler"]
  App -->|"@supabase/ssr (User JWT)"| PG["PostgreSQL + RLS"]
  PG -->|"effective_tier(auth.uid())"| Tier{"can_access(uid, id, now)?"}
  Tier -->|"False (e.g. Basic on +1d item)"| Deny["0 rows from content_bodies & content_media\nHTTP 403 on /api/media/[id]"]
  Tier -->|"True (e.g. Premium or +30d passed)"| Allow["Full body returned\nServer signs 60s URL from private bucket"]
  Allow --> Storage["Private Supabase Storage (content-media)"]
  Storage -->|"Expires after 60s"| Browser
```

---

## Security Test Suite (Proof, Not Decoration)

All 17 security tests in `tests/security/` run against the **real Supabase project** as real authenticated `basic`, `gold`, `premium`, `admin`, and `anon` clients, plus real Standard Webhooks HMAC verification:

| Attack / Scenario | Expected Result | Automated Test |
| --- | --- | --- |
| Basic user queries `content_bodies` & `content_items_full` for a Premium-only (`+1d`) item via Supabase REST | `0 rows` returned (no body leaked) | `tests/security/content-rls.test.ts` — `blocks Basic user from reading Premium-only body directly via Supabase REST API` |
| Basic user queries a Gold-only (`+10d`) item vs. Basic-eligible (`+35d`) item | `0 rows` for Gold item; full body for Basic item | `tests/security/content-rls.test.ts` — `blocks Basic user from reading Gold-only body (+10d)...` |
| Gold user queries Gold-eligible (`+10d`) vs. Premium-only (`+1d`) item | Full body for `+10d`; `0 rows` for `+1d` | `tests/security/content-rls.test.ts` — `allows Gold user to read Gold-eligible (+10d) body...` |
| Premium user queries `draft` or `archived` item bodies directly | `0 rows` returned | `tests/security/content-rls.test.ts` — `allows Premium user to read day-zero (+1d) body, while blocking draft and archived items` |
| Anonymous visitor queries `content_teasers`, paid items, and `is_free` items | Teasers have no `body`; `0 rows` for paid; body allowed for free | `tests/security/content-rls.test.ts` — `allows Anonymous visitor to read teasers and free bodies, but zero paid bodies` |
| Basic user reads other users' subscriptions or runs `UPDATE subscriptions SET tier = 'premium'` | Only own row visible; update affects `0 rows`, effective tier stays `basic` | `tests/security/content-rls.test.ts` — `prevents non-admins from reading other users' subscriptions or mutating their own subscription tier` |
| Basic user queries `billing_events` or attempts `UPDATE profiles SET role = 'admin'` | `0 rows` from `billing_events`; role update rejected with Postgres error | `tests/security/content-rls.test.ts` — `prevents non-admins from reading billing_events or escalating profiles.role to admin` |
| Non-admin invokes `admin_preview_access` RPC; Admin previews Premium item as Basic vs. Premium | Rejected for Basic (`42501`); Admin gets `false` as Basic and `true` as Premium | `tests/security/content-rls.test.ts` — `restricts admin_preview_access RPC to admins...` |
| Basic / Anonymous queries `content_media` or downloads directly from private `content-media` bucket | `0 rows` metadata; direct download and public bucket URL denied | `tests/security/media-access.test.ts` — `hides Premium content_media rows...` & `denies Basic and Anonymous direct download...` |
| Expired signed URL (`1s` TTL waited past expiry) | Supabase rejects expired signed URL (`400`/`403`) | `tests/security/media-access.test.ts` — `serves valid PDF bytes via short-lived signed URL and rejects expired signed URLs` |
| Webhook request with forged or missing Standard Webhooks signature | `HTTP 401`, zero rows written to `billing_events` | `tests/security/billing-webhooks.test.ts` — `rejects invalid and missing webhook signatures with HTTP 401` |
| Replayed webhook delivery with duplicate `webhook-id` | `HTTP 200` with `status: "ignored_duplicate"`, zero double effect | `tests/security/billing-webhooks.test.ts` — `applies signed subscription.active and ignores replayed duplicate event_id` |
| Out-of-order older event arriving after a newer `last_event_at` | `HTTP 200` with `status: "ignored_stale"`, newer subscription state preserved | `tests/security/billing-webhooks.test.ts` — `ignores out-of-order older webhook events...` |
| `past_due` grace window (`7d`) & `canceled` with future `ends_at` | SQL `effective_tier()` preserves tier before cutoff and drops to `none` at cutoff | `tests/security/billing-webhooks.test.ts` — `handles past_due grace window and canceled-until-period-end in SQL effective_tier()` |
| Public demo admin attempts to modify or delete a seeded dossier | Rejected by Postgres trigger (`42501`); creating & deleting new visitor drafts still works | `tests/security/content-rls.test.ts` — `protects seeded demo items from edits/deletions while allowing admin to create and delete new drafts` |

---

## Subscription Lifecycle

Single source of truth: `public.subscriptions`, written exclusively by `POST /api/billing/webhook` (and seed scripts) using the server-only `service_role` client.

| Normalized Event | `subscriptions.status` | Key Timestamp Fields | SQL `effective_tier(user_id, now)` |
| --- | --- | --- | --- |
| `subscription.activated` / `payment.succeeded` | `active` (or `trialing`) | `past_due_since = null`, `ends_at = null`, `current_period_end` updated | Plan tier (`basic` / `gold` / `premium`) |
| `subscription.updated` (upgrade / plan switch) | Provider status (`active`) | `tier` updated immediately on webhook | New plan tier immediately |
| `subscription.past_due` / `payment.failed` | `past_due` | `past_due_since` set once on first failure (retries never reset grace clock) | Plan tier while `now < past_due_since + 7 days`, then `none` + banner to update card |
| `subscription.canceled` (cancel at period end) | `canceled` | `ends_at = current_period_end` | Plan tier while `now < ends_at`, then `none` |
| `subscription.canceled` (immediate revoke) | `canceled` | `ends_at = occurred_at` (`<= now`) | `none` immediately |
| No subscription row / `incomplete` / `unpaid` | *(none)* | — | `none` (free items only) |

---

## Engineering Decisions & Trade-offs

1. **Split `content_items` + `content_bodies` instead of a `SECURITY DEFINER` teaser view:**
   Supabase Security Advisor rightly flags `SECURITY DEFINER` views because they bypass caller RLS. Splitting protected `body` text into a 1:1 `content_bodies` table gated by `can_access()` allows both `content_teasers` and `content_items_full` views to use `WITH (security_invoker = true)`, achieving **zero** database advisor warnings while guaranteeing `body` can never leak through a teaser query.
2. **Real security bug caught by live RLS tests (additive migrations only):**
   During Day 1 verification, our live security test revealed that Supabase's default `public` schema table grants allowed `authenticated` to `UPDATE profiles.role` and a `SECURITY DEFINER` trigger masked `current_user` as `postgres`. We fixed this cleanly with additive migrations (`20261209190925_harden_profiles_role_and_grants.sql` and `20261209191001_fix_effective_tier_anon_null.sql`) revoking table-level grants, restricting updates to `UPDATE (display_name)`, switching the trigger to `SECURITY INVOKER`, and short-circuiting `NULL` in `effective_tier()` so `anon` needs zero grants on `subscriptions`.
3. **Monotonic tier offsets in SQL (`least(...)`) and TypeScript:**
   Even if an admin accidentally enters inverted release offsets (e.g., Gold `+2d`, Premium `+10d`), `can_access_for_tier()` applies `least(...)` across lower tiers so Premium always has at least Gold's access and Gold always has at least Basic's access.
4. **Next.js 16 Cache Components + Partial Prerendering (`PPR`):**
   Dynamic cookie/session readers (`SiteHeader`, library feeds, account panels, `AdminNav`) are wrapped in `<Suspense>` boundaries so every route serves an instant prerendered shell and streams RLS-authorized user state without caching private data.
5. **Payment provider abstraction (`src/lib/billing/provider.ts`):**
   Application code depends only on `BillingProvider` and `NormalizedBillingEvent`, keeping Polar SDK specifics isolated in `src/lib/billing/polar.ts`.

---

## Swapping to Stripe

Fieldnotes ships with **Polar** (`src/lib/billing/polar.ts`) as Merchant of Record, behind `src/lib/billing/provider.ts`. To swap to Stripe for a client who already uses Stripe Billing, create `src/lib/billing/stripe.ts` implementing `BillingProvider` and swap the singleton in `src/lib/billing/index.ts`. Zero changes are needed in `/api/billing/*`, `webhook-processor.ts`, RLS policies, or UI components.

### Event Mapping

| Fieldnotes `NormalizedBillingEvent` | Polar Webhook Event (`2026-10`) | Stripe Webhook Event Equivalent |
| --- | --- | --- |
| `subscription.activated` | `subscription.active`, `subscription.uncanceled` | `checkout.session.completed` (mode `subscription`), `customer.subscription.created` |
| `subscription.updated` | `subscription.updated` | `customer.subscription.updated` (check `cancel_at_period_end` & `items.data[0].price.id`) |
| `subscription.past_due` | `subscription.past_due` | `customer.subscription.updated` (`status === "past_due"`) |
| `subscription.canceled` | `subscription.canceled`, `subscription.revoked` | `customer.subscription.deleted`, or `customer.subscription.updated` with `cancel_at_period_end: true` |
| `payment.failed` | *(mapped from `subscription.past_due`)* | `invoice.payment_failed` |
| `payment.succeeded` | `order.paid` | `invoice.paid` |

### What Changes in `stripe.ts`

1. **Checkout (`createCheckout`):** Replace `polar.checkouts.create(...)` with `stripe.checkout.sessions.create({ mode: "subscription", line_items: [{ price: priceId, quantity: 1 }], client_reference_id: userId, subscription_data: { metadata: { user_id: userId, tier } }, success_url, cancel_url })`.
2. **Customer Portal (`getPortalUrl`):** Replace `polar.customerSessions.create(...)` with `stripe.billingPortal.sessions.create({ customer: providerCustomerId, return_url })`.
3. **Plan changes & cancel (`changePlan`, `cancel`):** Use `stripe.subscriptions.update(subscriptionId, { items: [{ id: itemId, price: newPriceId }], proration_behavior: "always_invoice" })` and `stripe.subscriptions.update(subscriptionId, { cancel_at_period_end: true })` / `stripe.subscriptions.cancel(subscriptionId)`.
4. **Webhook verification (`verifyAndParseWebhook`):** Read raw text (`await request.text()`), verify `stripe-signature` with `stripe.webhooks.constructEvent(rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET!)`, map `event.id` → `eventId`, `new Date(event.created * 1000).toISOString()` → `occurredAt`, and throw `WebhookVerificationError` on signature failure (so the route still returns `401`).

---

## How AI Was Used

See [docs/AI_USAGE.md](docs/AI_USAGE.md) for a full breakdown of what was agent-generated, what real security and build issues were caught and corrected during verification, and the exact verification gates run before every commit.

---

## Local Setup (Under 5 Commands)

```bash
git clone https://github.com/alizahidpak/fieldnotes.git && cd fieldnotes
pnpm install
cp .env.example .env.local   # fill Supabase & Polar sandbox keys
pnpm db:seed                 # seeds 4 demo users, 24 items, and 4 private PDFs
pnpm dev                     # open http://localhost:3000
```

Run verification suites:
```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm test:security
```

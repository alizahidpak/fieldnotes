# Workflow rules for Tierline (continues AGENTS.md)

## MCP tools available (see .agents/mcp_config.json)
- **supabase** (read-only, project-scoped): inspect schema, run SELECT checks, read logs, run security/performance advisors. Schema changes ONLY via migrations in git.
- **Polar CLI** (not an MCP): forward sandbox webhooks to `pnpm dev` while developing (see Polar's Next.js guide). Create the 3 sandbox products (Basic, Gold, Premium monthly) in the Polar sandbox dashboard or via the SDK in a script; never touch production.
- **next-devtools**: runtime errors, routes, logs from `pnpm dev`.
- **chrome-devtools**: click through flows as each demo user, check console/network, mobile widths, Lighthouse.
- **shadcn**: add UI components.
- **vercel**: deployments and logs.

## Plan (4 days) — definition of done
**Day 1 — Foundation + security model.** Scaffold, Supabase project + CLI migrations (tables, RLS, `effective_tier`, `can_access`, teaser view), auth + demo logins, admin role, seed script, first deploy to Vercel. Security tests for content rows passing.
**Day 2 — Library + media.** Library and item pages with all lock states, private storage + signed-URL media route, admin content CRUD with per-tier offsets, "View as" preview. Media security tests passing.
**Day 3 — Billing.** Provider interface + Polar implementation, sandbox products, checkout, customer portal link, webhook handler (signature, idempotency, ordering, logging), lifecycle states incl. past_due grace and cancel-at-period-end, `/account`, `/admin/webhooks`. Webhook tests passing; one real sandbox checkout completed on the deployed site.
**Day 4 — Polish & proof.** Landing + pricing, empty/loading/error states, mobile check, Lighthouse, README (below), docs/AI_USAGE.md, screenshots, final deploy.

## Working rules for the agent
- Small steps. After each: `pnpm typecheck`, `pnpm lint`, `pnpm test` (and the security suite when data/auth/billing changed). Not done while anything fails.
- A feature is done only after it was clicked through in the browser as the relevant demo users with no console errors.
- Commit after each working step (Conventional Commits).
- Simpler option when unsure; record it in README "Engineering decisions".
- Never edit applied migrations; add new ones.
- Never weaken RLS or storage policies to make a test or a page pass. If something is blocked, fix the query or the policy design and explain the change in the commit.

## README must contain
1. Summary, live demo link, demo logins (by role), GitHub link.
2. Screenshots (library lock states, admin "View as", account page, webhook log).
3. **"How access is enforced"** — the direct answer to "what stops a Basic user from opening a Premium URL?", with a short diagram of request → RLS / signed URL → response.
4. Security test table (Attack → Expected → Test).
5. Subscription lifecycle table (event → state → effective tier).
6. Engineering decisions and trade-offs.
7. Swapping to Stripe.
8. How AI was used (link to docs/AI_USAGE.md): what the agent generated, what was reviewed or rewritten by hand, how it was verified.
9. Local setup in under 5 commands.

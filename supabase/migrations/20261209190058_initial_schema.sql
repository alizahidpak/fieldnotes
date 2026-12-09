-- Tierline (Fieldnotes) initial schema, SQL access functions, RLS policies, and private media bucket.
-- All authorization for content bodies, media metadata, subscriptions, and billing events is enforced in Postgres.

-- 1. Private helper schema (not exposed via PostgREST Data API)
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, anon, service_role;

-- 2. Application settings (single-row config for configurable grace period)
create table public.app_settings (
  id integer primary key default 1 check (id = 1),
  past_due_grace_days integer not null default 7 check (past_due_grace_days >= 0 and past_due_grace_days <= 90),
  updated_at timestamptz not null default now()
);

insert into public.app_settings (id, past_due_grace_days)
values (1, 7)
on conflict (id) do nothing;

alter table public.app_settings enable row level security;

-- 3. Profiles (linked 1:1 with auth.users)
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

create index profiles_role_idx on public.profiles (role);

alter table public.profiles enable row level security;

-- Helper: check if the current authenticated user has admin role.
-- SECURITY DEFINER in private schema so policies on profiles/other tables never recurse.
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
  );
$$;

revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated, service_role;

-- Prevent non-service roles from escalating profiles.role
create or replace function private.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    if current_user not in ('postgres', 'service_role', 'supabase_admin') then
      raise exception 'Role cannot be changed by user' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_prevent_role_escalation
  before update on public.profiles
  for each row
  execute function private.prevent_role_escalation();

-- Auto-create profile on auth.users signup (always defaults to role = 'user')
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(coalesce(new.email, 'member'), '@', 1)),
    'user'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_user();

-- 4. Subscriptions (single source of truth; written only by billing webhook / seed via service_role)
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  provider text not null default 'polar',
  provider_customer_id text,
  provider_subscription_id text unique,
  tier text not null check (tier in ('basic', 'gold', 'premium')),
  status text not null check (status in ('active', 'trialing', 'past_due', 'canceled', 'incomplete', 'unpaid')),
  current_period_end timestamptz,
  ends_at timestamptz,
  past_due_since timestamptz,
  last_event_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index subscriptions_status_idx on public.subscriptions (status);

alter table public.subscriptions enable row level security;

-- 5. Content items (metadata + teaser columns only; body lives in RLS-gated content_bodies)
create table public.content_items (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  summary text not null,
  type text not null check (type in ('report', 'video', 'brief')),
  topic text not null,
  cover_path text,
  is_free boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  offset_premium_days integer not null default 0 check (offset_premium_days >= 0),
  offset_gold_days integer not null default 7 check (offset_gold_days >= 0),
  offset_basic_days integer not null default 30 check (offset_basic_days >= 0),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index content_items_status_published_idx on public.content_items (status, published_at desc);
create index content_items_topic_idx on public.content_items (topic);
create index content_items_type_idx on public.content_items (type);
create index content_items_created_by_idx on public.content_items (created_by);

alter table public.content_items enable row level security;

-- 6. Content bodies (1:1 protected body storage — unreadable unless can_access() or admin)
create table public.content_bodies (
  content_id uuid primary key references public.content_items (id) on delete cascade,
  body text not null,
  updated_at timestamptz not null default now()
);

alter table public.content_bodies enable row level security;

-- 7. Content media (metadata for private storage objects — unreadable unless can_access() or admin)
create table public.content_media (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.content_items (id) on delete cascade,
  storage_path text not null unique,
  filename text not null,
  kind text not null check (kind in ('pdf', 'video', 'image')),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  created_at timestamptz not null default now()
);

create index content_media_content_id_idx on public.content_media (content_id);

alter table public.content_media enable row level security;

-- 8. Billing events (webhook idempotency & audit log — admin read-only)
create table public.billing_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null unique,
  type text not null,
  occurred_at timestamptz not null,
  payload_hash text not null,
  status text not null check (status in ('processed', 'ignored_duplicate', 'ignored_stale', 'failed')),
  error text,
  processed_at timestamptz not null default now()
);

create index billing_events_processed_at_idx on public.billing_events (processed_at desc);

alter table public.billing_events enable row level security;

-- 9. Core SQL access functions (single source of truth shared by RLS, API, and UI)

-- Compute effective tier for a user at p_now (UTC).
-- SECURITY INVOKER so non-admins can only ever resolve their own subscription row via RLS.
create or replace function public.effective_tier(
  p_user_id uuid,
  p_now timestamptz default now()
)
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  with cfg as (
    select coalesce((select past_due_grace_days from public.app_settings where id = 1), 7) as grace_days
  )
  select coalesce(
    (
      select case
        when s.status in ('active', 'trialing') then s.tier
        when s.status = 'past_due'
          and s.past_due_since is not null
          and p_now < s.past_due_since + make_interval(days => (select grace_days from cfg))
          then s.tier
        when s.status = 'canceled'
          and s.ends_at is not null
          and p_now < s.ends_at
          then s.tier
        else 'none'
      end
      from public.subscriptions s
      where s.user_id = p_user_id
    ),
    'none'
  );
$$;

-- Pure tier-based access check for a content item at p_now.
-- Used directly by can_access() AND by admin "View as" preview so there is zero logic divergence.
create or replace function public.can_access_for_tier(
  p_tier text,
  p_content_id uuid,
  p_now timestamptz default now()
)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.content_items ci
    where ci.id = p_content_id
      and ci.status = 'published'
      and ci.published_at is not null
      and ci.published_at <= p_now
      and (
        ci.is_free = true
        or (
          p_tier = 'premium'
          and p_now >= ci.published_at + make_interval(days => least(ci.offset_premium_days, ci.offset_gold_days, ci.offset_basic_days))
        )
        or (
          p_tier = 'gold'
          and p_now >= ci.published_at + make_interval(days => least(ci.offset_gold_days, ci.offset_basic_days))
        )
        or (
          p_tier = 'basic'
          and p_now >= ci.published_at + make_interval(days => ci.offset_basic_days)
        )
      )
  );
$$;

-- User-level access check combining effective_tier() + can_access_for_tier().
create or replace function public.can_access(
  p_user_id uuid,
  p_content_id uuid,
  p_now timestamptz default now()
)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select public.can_access_for_tier(
    public.effective_tier(p_user_id, p_now),
    p_content_id,
    p_now
  );
$$;

-- Admin-only "View as" preview RPC that evaluates can_access_for_tier() with an explicit tier.
create or replace function public.admin_preview_access(
  p_content_id uuid,
  p_as_tier text,
  p_now timestamptz default now()
)
returns boolean
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Admin privileges required' using errcode = '42501';
  end if;

  if p_as_tier not in ('none', 'basic', 'gold', 'premium') then
    raise exception 'Invalid tier: %', p_as_tier using errcode = '22023';
  end if;

  return public.can_access_for_tier(p_as_tier, p_content_id, p_now);
end;
$$;

-- 10. Views (security_invoker = true so Postgres always enforces caller's RLS)
create or replace view public.content_teasers
with (security_invoker = true) as
select
  ci.id,
  ci.slug,
  ci.title,
  ci.summary,
  ci.type,
  ci.topic,
  ci.cover_path,
  ci.is_free,
  ci.status,
  ci.published_at,
  ci.offset_premium_days,
  ci.offset_gold_days,
  ci.offset_basic_days,
  ci.updated_at
from public.content_items ci
where ci.status = 'published';

create or replace view public.content_items_full
with (security_invoker = true) as
select
  ci.id,
  ci.slug,
  ci.title,
  ci.summary,
  cb.body,
  ci.type,
  ci.topic,
  ci.cover_path,
  ci.is_free,
  ci.status,
  ci.published_at,
  ci.offset_premium_days,
  ci.offset_gold_days,
  ci.offset_basic_days,
  ci.created_by,
  ci.updated_at
from public.content_items ci
inner join public.content_bodies cb on cb.content_id = ci.id;

-- 11. Explicit grants
grant select on public.app_settings to anon, authenticated;
grant select, update (display_name) on public.profiles to authenticated;
grant select on public.subscriptions to authenticated;
grant select on public.content_items to anon, authenticated;
grant insert, update, delete on public.content_items to authenticated;
grant select on public.content_bodies to anon, authenticated;
grant insert, update, delete on public.content_bodies to authenticated;
grant select on public.content_media to anon, authenticated;
grant insert, update, delete on public.content_media to authenticated;
grant select on public.billing_events to authenticated;
grant select on public.content_teasers to anon, authenticated;
grant select on public.content_items_full to anon, authenticated;

-- 12. RLS Policies (default deny; explicit per-role and per-command policies)

-- app_settings: readable by all (needed by effective_tier), editable only by admin
create policy "app_settings_select_all"
  on public.app_settings for select
  to anon, authenticated
  using (true);

create policy "app_settings_update_admin"
  on public.app_settings for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- profiles: users read/update own profile; admins read all profiles
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id or (select private.is_admin()));

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- subscriptions: users read own subscription; admins read all; NO user writes
create policy "subscriptions_select_own_or_admin"
  on public.subscriptions for select
  to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()));

-- content_items (metadata/teaser only): published readable by all; drafts/archived & writes admin-only
create policy "content_items_select_published_or_admin"
  on public.content_items for select
  to anon, authenticated
  using (status = 'published' or (select private.is_admin()));

create policy "content_items_insert_admin"
  on public.content_items for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "content_items_update_admin"
  on public.content_items for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "content_items_delete_admin"
  on public.content_items for delete
  to authenticated
  using ((select private.is_admin()));

-- content_bodies: strictly gated by can_access() or admin
create policy "content_bodies_select_allowed_or_admin"
  on public.content_bodies for select
  to anon, authenticated
  using (
    public.can_access((select auth.uid()), content_id, now())
    or (select private.is_admin())
  );

create policy "content_bodies_insert_admin"
  on public.content_bodies for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "content_bodies_update_admin"
  on public.content_bodies for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "content_bodies_delete_admin"
  on public.content_bodies for delete
  to authenticated
  using ((select private.is_admin()));

-- content_media: strictly gated by can_access() or admin
create policy "content_media_select_allowed_or_admin"
  on public.content_media for select
  to anon, authenticated
  using (
    public.can_access((select auth.uid()), content_id, now())
    or (select private.is_admin())
  );

create policy "content_media_insert_admin"
  on public.content_media for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "content_media_update_admin"
  on public.content_media for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "content_media_delete_admin"
  on public.content_media for delete
  to authenticated
  using ((select private.is_admin()));

-- billing_events: admin read-only; no client writes
create policy "billing_events_select_admin"
  on public.billing_events for select
  to authenticated
  using ((select private.is_admin()));

-- 13. Private Storage bucket for protected media (PDFs, videos, report images)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'content-media',
  'content-media',
  false,
  52428800,
  array['application/pdf', 'video/mp4', 'video/webm', 'image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage policies: deny direct reads/writes for non-admins; subscribers only access via short-lived signed URLs from /api/media/[id]
create policy "content_media_storage_admin_select"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'content-media' and (select private.is_admin()));

create policy "content_media_storage_admin_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'content-media' and (select private.is_admin()));

create policy "content_media_storage_admin_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'content-media' and (select private.is_admin()))
  with check (bucket_id = 'content-media' and (select private.is_admin()));

create policy "content_media_storage_admin_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'content-media' and (select private.is_admin()));

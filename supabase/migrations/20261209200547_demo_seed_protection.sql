-- Protected Demo Mode: flag seeded portfolio content and PDFs so public demo admins
-- can inspect everything, run View-as previews, and create/edit/delete their own test items,
-- while core seeded dossiers remain intact until the automated daily reset.

alter table public.content_items
  add column if not exists is_seeded boolean not null default false;

alter table public.content_media
  add column if not exists is_seeded boolean not null default false;

-- Mark existing seeded catalog & media as protected
update public.content_items
set is_seeded = true
where slug in (
  'fieldnotes-methodology-release-windows',
  'global-grid-interconnection-primer',
  'maritime-chokepoints-open-briefing',
  'packaging-yields-free-glossary',
  'substation-transformer-backlog-q4',
  'inference-cluster-power-density-video',
  'hbm-packaging-yield-tracker',
  'european-sovereign-refinancing-wall',
  'port-automation-labor-economics',
  'biotech-phase2-licensing-multiples',
  'custom-silicon-tco-benchmark',
  'nordic-hydro-reservoir-dispatch',
  'wafer-fab-water-recycling-video',
  'lng-carrier-orderbook-glut',
  'glp1-oral-manufacturing-capacity',
  'japan-jgb-insurer-repatriation',
  'enterprise-rag-latency-audit',
  'battery-storage-ancillary-saturation',
  'lithography-pellicle-throughput-video',
  'nearshoring-rail-border-congestion',
  'adc-linker-chemistry-patent-cliff',
  'em-local-currency-reserve-buffers',
  'upcoming-draft-nuclear-smr-financing',
  'archived-2024-cobalt-supply-note'
);

update public.content_media
set is_seeded = true
where storage_path like 'seeded/%';

-- Protect seeded content_items from non-service mutations/deletions
create or replace function private.protect_seeded_content_item()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.is_seeded = true and current_user not in ('postgres', 'service_role', 'supabase_admin') then
    raise exception 'Seeded demo items are protected. Create a new item to test editing or deletion.' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger content_items_protect_seeded
  before update or delete on public.content_items
  for each row
  execute function private.protect_seeded_content_item();

-- Protect seeded content_bodies from non-service mutations/deletions
create or replace function private.protect_seeded_content_body()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_seeded boolean;
begin
  if current_user in ('postgres', 'service_role', 'supabase_admin') then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  select ci.is_seeded into v_seeded
  from public.content_items ci
  where ci.id = old.content_id;

  if coalesce(v_seeded, false) then
    raise exception 'Seeded demo item bodies are protected. Create a new item to test editing.' using errcode = '42501';
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger content_bodies_protect_seeded
  before update or delete on public.content_bodies
  for each row
  execute function private.protect_seeded_content_body();

-- Protect seeded content_media from non-service mutations/deletions
create or replace function private.protect_seeded_content_media()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.is_seeded = true and current_user not in ('postgres', 'service_role', 'supabase_admin') then
    raise exception 'Seeded demo media attachments are protected.' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger content_media_protect_seeded
  before update or delete on public.content_media
  for each row
  execute function private.protect_seeded_content_media();

-- Prevent authenticated users from setting is_seeded = true on new items
create or replace function private.enforce_unseeded_on_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.is_seeded = true and current_user not in ('postgres', 'service_role', 'supabase_admin') then
    new.is_seeded := false;
  end if;
  return new;
end;
$$;

create trigger content_items_enforce_unseeded_insert
  before insert on public.content_items
  for each row
  execute function private.enforce_unseeded_on_insert();

create trigger content_media_enforce_unseeded_insert
  before insert on public.content_media
  for each row
  execute function private.enforce_unseeded_on_insert();

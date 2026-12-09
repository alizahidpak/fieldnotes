-- Ensure public demo admin visitors can test creating, editing, previewing, and deleting
-- new content items without being able to publish arbitrary content to the public /library.
-- Service-role (seed script and daily reset) remains unrestricted.

create or replace function private.enforce_demo_visitor_draft_only()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user not in ('postgres', 'service_role', 'supabase_admin') then
    if new.is_seeded = false and new.status <> 'draft' then
      raise exception 'In protected demo mode, new visitor items stay in draft status (use View-as preview to inspect them).' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger content_items_demo_visitor_draft_only
  before insert or update on public.content_items
  for each row
  execute function private.enforce_demo_visitor_draft_only();

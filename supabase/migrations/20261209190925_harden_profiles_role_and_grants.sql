-- Defense-in-depth hardening for profiles.role escalation prevention and explicit table/column grants.
-- Fixes two issues caught by live Supabase security tests:
-- 1. Supabase default schema privileges granted table-level UPDATE on public.profiles to authenticated;
--    revoke table-level privileges first and grant only SELECT + UPDATE(display_name).
-- 2. private.prevent_role_escalation() must be SECURITY INVOKER so current_user reflects the calling role
--    (authenticated vs service_role/postgres) rather than the function owner.

revoke all on public.app_settings from anon, authenticated;
grant select on public.app_settings to anon, authenticated;
grant update (past_due_grace_days, updated_at) on public.app_settings to authenticated;

revoke all on public.profiles from anon, authenticated;
grant select, update (display_name) on public.profiles to authenticated;

revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;

revoke all on public.billing_events from anon, authenticated;
grant select on public.billing_events to authenticated;

create or replace function private.prevent_role_escalation()
returns trigger
language plpgsql
security invoker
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

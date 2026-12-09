-- Short-circuit NULL p_user_id in effective_tier() before touching public.subscriptions
-- so anon callers can read free content_bodies without needing any SELECT grant on subscriptions.
create or replace function public.effective_tier(
  p_user_id uuid,
  p_now timestamptz default now()
)
returns text
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_grace_days integer;
  v_tier text;
begin
  if p_user_id is null then
    return 'none';
  end if;

  select coalesce((select past_due_grace_days from public.app_settings where id = 1), 7)
  into v_grace_days;

  select case
    when s.status in ('active', 'trialing') then s.tier
    when s.status = 'past_due'
      and s.past_due_since is not null
      and p_now < s.past_due_since + make_interval(days => v_grace_days)
      then s.tier
    when s.status = 'canceled'
      and s.ends_at is not null
      and p_now < s.ends_at
      then s.tier
    else 'none'
  end
  into v_tier
  from public.subscriptions s
  where s.user_id = p_user_id;

  return coalesce(v_tier, 'none');
end;
$$;

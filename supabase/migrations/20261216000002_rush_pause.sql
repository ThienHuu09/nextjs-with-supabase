-- =====================================================================
-- MIGRATION: Admin 1-click Pause Rush Orders (Quá tải / Lịch đơn gấp)
-- =====================================================================

alter table public.studio_admin_stats
  add column if not exists rush_orders_paused boolean not null default false,
  add column if not exists rush_paused_message text;

create or replace function public.get_rush_status()
returns table (
  rush_orders_paused boolean,
  rush_paused_message text
)
language sql
security definer
set search_path = public
as $$
  select
    coalesce(s.rush_orders_paused, false) as rush_orders_paused,
    s.rush_paused_message
  from public.studio_admin_stats s
  where s.id = 1
  limit 1;
$$;

grant execute on function public.get_rush_status() to anon, authenticated;

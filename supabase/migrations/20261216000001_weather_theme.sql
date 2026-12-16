-- =====================================================================
-- MIGRATION: Admin-controlled Weather & Festival Theme Override
-- =====================================================================

alter table public.studio_admin_stats
  add column if not exists weather_theme text not null default 'auto';

create or replace function public.get_weather_theme()
returns text
language sql
security definer
set search_path = public
as $$
  select coalesce(
    (select s.weather_theme from public.studio_admin_stats s where s.id = 1 limit 1),
    'auto'
  );
$$;

grant execute on function public.get_weather_theme() to anon, authenticated;

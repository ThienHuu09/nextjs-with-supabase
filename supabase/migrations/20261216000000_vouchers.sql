-- =====================================================================
-- MIGRATION: Admin-managed % Discount Vouchers
-- =====================================================================

create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(btrim(code)) and char_length(code) between 2 and 32),
  discount_percent integer not null check (discount_percent between 1 and 100),
  description text,
  max_uses integer check (max_uses is null or max_uses > 0),
  used_count integer not null default 0 check (used_count >= 0),
  expires_at timestamptz,
  is_active boolean not null default true,
  created_by text,
  created_at timestamptz not null default now()
);

alter table public.vouchers enable row level security;

revoke all on table public.vouchers from anon, authenticated;
grant all on table public.vouchers to service_role;
grant select, insert, update, delete on table public.vouchers to authenticated;

drop policy if exists "Studio admins can manage vouchers" on public.vouchers;
create policy "Studio admins can manage vouchers"
  on public.vouchers
  for all
  to authenticated
  using (public.is_studio_admin())
  with check (public.is_studio_admin());

-- Track applied voucher on cart_orders
alter table public.cart_orders
  add column if not exists voucher_code text,
  add column if not exists discount_percent integer not null default 0,
  add column if not exists discount_vnd integer not null default 0;

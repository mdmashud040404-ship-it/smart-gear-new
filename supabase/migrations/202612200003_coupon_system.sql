-- SMART GEAR coupon system
create table if not exists public.coupons (
 id uuid primary key default gen_random_uuid(),
 code text not null unique check (code = upper(code) and code ~ '^[A-Z0-9_-]{3,30}$'),
 discount_type text not null check (discount_type in ('percent','fixed')),
 discount_value numeric(10,2) not null check (discount_value > 0),
 min_order numeric(10,2) not null default 0 check (min_order >= 0),
 usage_limit integer null check (usage_limit is null or usage_limit > 0),
 used_count integer not null default 0 check (used_count >= 0),
 expires_at timestamptz null,
 is_active boolean not null default true,
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now()
);
alter table public.coupons enable row level security;
drop policy if exists sg_coupon_owner_all on public.coupons;
create policy sg_coupon_owner_all on public.coupons for all to authenticated
using (exists (select 1 from public.profiles p where p.id=auth.uid() and p.role='owner'))
with check (exists (select 1 from public.profiles p where p.id=auth.uid() and p.role='owner'));
drop policy if exists sg_coupon_customer_read on public.coupons;
create policy sg_coupon_customer_read on public.coupons for select to authenticated using (is_active = true);
grant select, insert, update, delete on public.coupons to authenticated;
alter table public.orders add column if not exists coupon_code text;
alter table public.orders add column if not exists coupon_discount numeric(10,2) not null default 0;

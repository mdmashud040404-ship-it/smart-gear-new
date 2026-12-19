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

-- Safely record coupon use only against the signed-in customer's own order.
create or replace function public.sg_use_coupon(p_coupon_id uuid, p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.coupons%rowtype;
begin
  if not exists (
    select 1 from public.orders o
    where o.id = p_order_id
      and o.customer_id = auth.uid()
      and o.coupon_code = (select code from public.coupons where id = p_coupon_id)
  ) then
    raise exception 'Coupon order could not be verified';
  end if;
  select * into c from public.coupons where id = p_coupon_id for update;
  if not found or not c.is_active
     or (c.expires_at is not null and c.expires_at <= now())
     or (c.usage_limit is not null and c.used_count >= c.usage_limit) then
    raise exception 'Coupon is no longer available';
  end if;
  update public.coupons set used_count = used_count + 1 where id = p_coupon_id;
end;
$$;
revoke all on function public.sg_use_coupon(uuid,uuid) from public, anon;
grant execute on function public.sg_use_coupon(uuid,uuid) to authenticated;

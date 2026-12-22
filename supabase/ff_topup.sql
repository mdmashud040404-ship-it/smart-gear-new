-- SMART GEAR: Free Fire-only manual diamond top-up.
create table if not exists public.ff_topup_packages (
 id uuid primary key default gen_random_uuid(),
 title text not null default 'Free Fire Diamond',
 diamonds integer not null check (diamonds > 0),
 price numeric(12,2) not null check (price >= 0),
 sort_order integer not null default 0,
 is_active boolean not null default true,
 created_at timestamptz not null default now()
);
create table if not exists public.ff_topup_orders (
 id uuid primary key default gen_random_uuid(),
 customer_id uuid not null references auth.users(id) on delete cascade,
 ff_uid text not null check (ff_uid ~ '^[0-9]{5,20}$'),
 package_id uuid references public.ff_topup_packages(id) on delete set null,
 package_title text not null,
 diamonds integer not null check (diamonds > 0),
 amount numeric(12,2) not null check (amount >= 0),
 payment_method text not null check (payment_method in ('bkash','nagad')),
 payment_sender_phone text not null,
 transaction_id text not null unique,
 payment_status text not null default 'pending' check (payment_status in ('pending','verified','rejected')),
 status text not null default 'pending' check (status in ('pending','processing','completed','cancelled')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.ff_topup_packages enable row level security;
alter table public.ff_topup_orders enable row level security;
drop policy if exists "public read active ff packages" on public.ff_topup_packages;
create policy "public read active ff packages" on public.ff_topup_packages for select to anon, authenticated using (is_active=true or public.is_staff());
drop policy if exists "owner manage ff packages" on public.ff_topup_packages;
create policy "owner manage ff packages" on public.ff_topup_packages for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "customer create own ff orders" on public.ff_topup_orders;
create policy "customer create own ff orders" on public.ff_topup_orders for insert to authenticated with check (customer_id=auth.uid());
drop policy if exists "customer read own ff orders" on public.ff_topup_orders;
create policy "customer read own ff orders" on public.ff_topup_orders for select to authenticated using (customer_id=auth.uid() or public.is_staff());
drop policy if exists "owner update ff orders" on public.ff_topup_orders;
create policy "owner update ff orders" on public.ff_topup_orders for update to authenticated using (public.is_staff()) with check (public.is_staff());
create index if not exists ff_topup_orders_created_idx on public.ff_topup_orders(created_at desc);

-- Enforce package price/diamond snapshot and prevent customer-supplied approval states.
create or replace function public.sg_prepare_ff_topup_order()
returns trigger language plpgsql set search_path=public as $$
declare p public.ff_topup_packages%rowtype;
begin
 select * into p from public.ff_topup_packages where id=new.package_id and is_active=true;
 if not found then raise exception 'Selected Free Fire package is unavailable'; end if;
 new.package_title := p.title;
 new.diamonds := p.diamonds;
 new.amount := p.price;
 new.payment_status := 'pending';
 new.status := 'pending';
 new.updated_at := now();
 return new;
end;
$$;
drop trigger if exists sg_prepare_ff_topup_order on public.ff_topup_orders;
create trigger sg_prepare_ff_topup_order before insert on public.ff_topup_orders
for each row execute function public.sg_prepare_ff_topup_order();
grant select on public.ff_topup_packages to anon, authenticated;
grant insert, select, update, delete on public.ff_topup_packages to authenticated;
grant insert, select, update on public.ff_topup_orders to authenticated;

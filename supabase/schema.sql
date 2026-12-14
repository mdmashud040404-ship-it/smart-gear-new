-- Run in a NEW Supabase project's SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 email text unique not null,
 role text not null default 'customer' check (role in ('customer','admin','owner')),
 created_at timestamptz not null default now()
);
create table if not exists public.products (
 id uuid primary key default gen_random_uuid(),
 name text not null,
 description text,
 price numeric(12,2) not null default 0 check (price >= 0),
 category text not null default 'Gadgets',
 is_active boolean not null default true,
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now()
);
create table if not exists public.orders (
 id uuid primary key default gen_random_uuid(),
 customer_id uuid references auth.users(id),
 customer_name text not null,
 phone text not null,
 address text not null,
 items jsonb not null,
 total numeric(12,2) not null check(total >= 0),
 payment_method text not null check(payment_method in ('bkash_manual','nagad_manual','cod')),
 status text not null default 'pending' check(status in ('pending','confirmed','processing','shipped','delivered','cancelled')),
 created_at timestamptz not null default now()
);
create table if not exists public.admin_audit_log (
 id bigint generated always as identity primary key,
 actor_id uuid references auth.users(id),
 action text not null,
 target text,
 created_at timestamptz not null default now()
);
create or replace function public.current_role() returns text language sql stable security definer set search_path=public as $$
 select role from public.profiles where id=auth.uid()
$$;
create or replace function public.is_staff() returns boolean language sql stable security definer set search_path=public as $$
 select coalesce(public.current_role() in ('admin','owner'),false)
$$;
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.admin_audit_log enable row level security;
drop policy if exists "profile read self or owner" on public.profiles;
create policy "profile read self or owner" on public.profiles for select to authenticated using (id=auth.uid() or public.current_role()='owner');
drop policy if exists "public active products" on public.products;
create policy "public active products" on public.products for select to anon,authenticated using (is_active=true or public.is_staff());
drop policy if exists "staff manage products" on public.products;
create policy "staff manage products" on public.products for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "customer create own orders" on public.orders;
create policy "customer create own orders" on public.orders for insert to authenticated with check (customer_id=auth.uid());
drop policy if exists "customer read own or staff all" on public.orders;
create policy "customer read own or staff all" on public.orders for select to authenticated using (customer_id=auth.uid() or public.is_staff());
drop policy if exists "staff update orders" on public.orders;
create policy "staff update orders" on public.orders for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "owner read audit" on public.admin_audit_log;
create policy "owner read audit" on public.admin_audit_log for select to authenticated using (public.current_role()='owner');
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into public.profiles(id,email,role) values(new.id,new.email,'customer'); return new; end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
-- Promote your own account once after signup:
-- update public.profiles set role='owner' where email='YOUR_EMAIL';
-- Never allow browser users to edit their own role. Keep service-role key server-side only.

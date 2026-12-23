-- SMART GEAR special service inbox and guest Free Fire top-up support
create table if not exists public.sg_service_requests (
 id uuid primary key default gen_random_uuid(),
 service_type text not null check (char_length(service_type) between 2 and 80),
 full_name text not null check (char_length(full_name) between 2 and 100),
 mobile_number text not null check (mobile_number ~ '^01[3-9][0-9]{8}$'),
 details text not null check (char_length(details) between 2 and 1500),
 status text not null default 'pending' check (status in ('pending','contacted','completed','rejected')),
 created_at timestamptz not null default now(),
 updated_at timestamptz
);
create table if not exists public.sg_complaints (
 id uuid primary key default gen_random_uuid(),
 full_name text not null check (char_length(full_name) between 2 and 100),
 mobile_number text not null check (mobile_number ~ '^01[3-9][0-9]{8}$'),
 topic text not null check (char_length(topic) between 2 and 80),
 details text not null check (char_length(details) between 2 and 2000),
 status text not null default 'pending' check (status in ('pending','reviewing','resolved','rejected')),
 admin_reply text,
 created_at timestamptz not null default now(),
 updated_at timestamptz
);
alter table public.sg_service_requests enable row level security;
alter table public.sg_complaints enable row level security;
drop policy if exists "owner read service requests" on public.sg_service_requests;
create policy "owner read service requests" on public.sg_service_requests for select to authenticated using (public.is_staff());
drop policy if exists "owner update service requests" on public.sg_service_requests;
create policy "owner update service requests" on public.sg_service_requests for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "owner read complaints" on public.sg_complaints;
create policy "owner read complaints" on public.sg_complaints for select to authenticated using (public.is_staff());
drop policy if exists "owner update complaints" on public.sg_complaints;
create policy "owner update complaints" on public.sg_complaints for update to authenticated using (public.is_staff()) with check (public.is_staff());
alter table public.ff_topup_orders alter column customer_id drop not null;
drop policy if exists "owner upload product images" on storage.objects;
create policy "owner upload product images" on storage.objects for insert to authenticated with check (bucket_id='product-images' and public.is_staff());
drop policy if exists "owner update product images" on storage.objects;
create policy "owner update product images" on storage.objects for update to authenticated using (bucket_id='product-images' and public.is_staff()) with check (bucket_id='product-images' and public.is_staff());
drop policy if exists "owner delete product images" on storage.objects;
create policy "owner delete product images" on storage.objects for delete to authenticated using (bucket_id='product-images' and public.is_staff());

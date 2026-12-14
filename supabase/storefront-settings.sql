-- SMART GEAR: bank payment toggle + offer posters
create table if not exists public.store_settings(key text primary key,value jsonb not null default '{}'::jsonb,updated_by uuid references auth.users(id),updated_at timestamptz not null default now());
alter table public.store_settings enable row level security;
drop policy if exists "public read bank setting" on public.store_settings;
create policy "public read bank setting" on public.store_settings for select to anon,authenticated using (key='bank_payment');
drop policy if exists "staff manage settings" on public.store_settings;
create policy "staff manage settings" on public.store_settings for all to authenticated using (public.is_staff()) with check (public.is_staff());
insert into public.store_settings(key,value) values('bank_payment','{"enabled":false}'::jsonb) on conflict(key) do nothing;
create table if not exists public.offers(id uuid primary key default gen_random_uuid(),title text not null,description text,image_url text not null,is_active boolean not null default true,created_by uuid references auth.users(id),created_at timestamptz not null default now());
alter table public.offers enable row level security;
drop policy if exists "public read active offers" on public.offers;
create policy "public read active offers" on public.offers for select to anon,authenticated using (is_active=true or public.is_staff());
drop policy if exists "staff manage offers" on public.offers;
create policy "staff manage offers" on public.offers for all to authenticated using (public.is_staff()) with check (public.is_staff());
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('offer-posters','offer-posters',true,5242880,array['image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
drop policy if exists "public view offer posters" on storage.objects;
create policy "public view offer posters" on storage.objects for select to public using (bucket_id='offer-posters');
drop policy if exists "staff upload offer posters" on storage.objects;
create policy "staff upload offer posters" on storage.objects for insert to authenticated with check (bucket_id='offer-posters' and public.is_staff());
drop policy if exists "staff delete offer posters" on storage.objects;
create policy "staff delete offer posters" on storage.objects for delete to authenticated using (bucket_id='offer-posters' and public.is_staff());
-- Permit bank transfer as an order payment method when enabled by the owner.
alter table public.orders drop constraint if exists orders_payment_method_check;
alter table public.orders add constraint orders_payment_method_check check(payment_method in ('bkash_manual','nagad_manual','bank_manual','cod'));

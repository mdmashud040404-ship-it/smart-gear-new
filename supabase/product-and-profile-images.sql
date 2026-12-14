-- SMART GEAR product and owner profile images
alter table public.products add column if not exists image_url text;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values
 ('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp']),
 ('owner-profile','owner-profile',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
drop policy if exists "public view product images" on storage.objects;
create policy "public view product images" on storage.objects for select to public using (bucket_id in ('product-images','owner-profile'));
drop policy if exists "owner upload product images" on storage.objects;
create policy "owner upload product images" on storage.objects for insert to authenticated
with check (bucket_id='product-images' and (storage.foldername(name))[1]=auth.uid()::text and public.is_staff());
drop policy if exists "owner update product images" on storage.objects;
create policy "owner update product images" on storage.objects for update to authenticated
using (bucket_id='product-images' and (storage.foldername(name))[1]=auth.uid()::text and public.is_staff())
with check (bucket_id='product-images' and (storage.foldername(name))[1]=auth.uid()::text and public.is_staff());
drop policy if exists "owner upload profile photo" on storage.objects;
create policy "owner upload profile photo" on storage.objects for insert to authenticated
with check (bucket_id='owner-profile' and (storage.foldername(name))[1]=auth.uid()::text and public.is_staff());
drop policy if exists "owner update profile photo" on storage.objects;
create policy "owner update profile photo" on storage.objects for update to authenticated
using (bucket_id='owner-profile' and (storage.foldername(name))[1]=auth.uid()::text and public.is_staff())
with check (bucket_id='owner-profile' and (storage.foldername(name))[1]=auth.uid()::text and public.is_staff());

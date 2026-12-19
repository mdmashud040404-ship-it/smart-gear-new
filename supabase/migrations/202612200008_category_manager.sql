-- SMART GEAR category manager
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

alter table public.categories enable row level security;
grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;

create policy categories_public_read
on public.categories for select
using (true);

create policy categories_owner_manage
on public.categories for all
to authenticated
using (
  exists (
    select 1 from public.profiles
    where profiles.id = auth.uid()
      and profiles.role = 'owner'
  )
)
with check (
  exists (
    select 1 from public.profiles
    where profiles.id = auth.uid()
      and profiles.role = 'owner'
  )
);

insert into public.categories (name)
select distinct trim(category)
from public.products
where category is not null and trim(category) <> ''
on conflict (name) do nothing;

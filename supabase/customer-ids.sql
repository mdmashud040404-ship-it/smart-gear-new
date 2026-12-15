-- SMART GEAR: one permanent customer ID per Supabase Auth user.
-- Run this file once in Supabase Dashboard -> SQL Editor.
create sequence if not exists public.customer_id_seq start with 100001;

create table if not exists public.customer_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  customer_id text not null unique,
  created_at timestamptz not null default now()
);

alter table public.customer_profiles enable row level security;
revoke all on public.customer_profiles from anon, public;
grant select on public.customer_profiles to authenticated;

drop policy if exists "Customers can view their own profile" on public.customer_profiles;
create policy "Customers can view their own profile"
on public.customer_profiles for select
to authenticated
using (auth.uid() = user_id);

create or replace function public.create_customer_profile()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.customer_profiles (user_id, customer_id)
  values (new.id, 'SG-' || lpad(nextval('public.customer_id_seq')::text, 6, '0'))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_customer_profile on auth.users;
create trigger on_auth_user_created_customer_profile
after insert on auth.users
for each row execute procedure public.create_customer_profile();

-- Give existing customers an ID too; never replace an ID already assigned.
insert into public.customer_profiles (user_id, customer_id)
select u.id, 'SG-' || lpad(nextval('public.customer_id_seq')::text, 6, '0')
from auth.users u
left join public.customer_profiles p on p.user_id = u.id
where p.user_id is null;

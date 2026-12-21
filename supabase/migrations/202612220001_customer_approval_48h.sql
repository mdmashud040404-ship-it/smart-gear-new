-- SMART GEAR customer approval workflow
-- Existing accounts remain approved; newly created accounts start pending.
alter table public.profiles
  add column if not exists approval_status text not null default 'approved',
  add column if not exists approved_at timestamptz,
  add column if not exists rejected_at timestamptz;

alter table public.profiles drop constraint if exists profiles_approval_status_check;
alter table public.profiles add constraint profiles_approval_status_check
  check (approval_status in ('pending','approved','rejected'));

-- Preserve all existing customer IDs and treat existing accounts as approved.
update public.profiles set approval_status='approved'
where created_at < now() and approval_status='pending';

-- Ensure the permanent-ID store exists even if the older optional SQL was never run.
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
on public.customer_profiles for select to authenticated
using (auth.uid()=user_id);

-- Backfill IDs for existing approved customers only; never replace an existing ID.
insert into public.customer_profiles(user_id,customer_id)
select p.id,'SG-'||lpad(nextval('public.customer_id_seq')::text,6,'0')
from public.profiles p
left join public.customer_profiles cp on cp.user_id=p.id
where p.role='customer' and p.approval_status='approved' and cp.user_id is null;

-- Stop assigning a customer ID automatically at signup.
drop trigger if exists on_auth_user_created_customer_profile on auth.users;

-- Newly registered customers are pending by default.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public, auth as $$
begin
  insert into public.profiles(id,email,role,approval_status)
  values(new.id,new.email,'customer','pending')
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Snapshot whether an order was placed by a temporarily pending customer.
alter table public.orders
  add column if not exists customer_approval_status text not null default 'approved';
alter table public.orders drop constraint if exists orders_customer_approval_status_check;
alter table public.orders add constraint orders_customer_approval_status_check
  check (customer_approval_status in ('pending','approved'));

create or replace function public.sg_set_order_customer_approval()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_status text;
begin
  select approval_status into v_status
  from public.profiles where id=new.customer_id;
  if v_status is null then
    raise exception 'গ্রাহকের অ্যাকাউন্ট পাওয়া যায়নি।';
  end if;
  if v_status='rejected' then
    raise exception 'আপনার অ্যাকাউন্ট অনুমোদিত নয়।';
  end if;
  if v_status='pending' and now() > (
    select created_at + interval '48 hours' from public.profiles where id=new.customer_id
  ) then
    raise exception 'আপনার ৪৮ ঘণ্টার অস্থায়ী অর্ডার সময় শেষ। Admin অনুমোদনের অপেক্ষা করুন।';
  end if;
  new.customer_approval_status := case when v_status='approved' then 'approved' else 'pending' end;
  return new;
end;
$$;

drop trigger if exists sg_order_customer_approval_snapshot on public.orders;
create trigger sg_order_customer_approval_snapshot
before insert on public.orders
for each row execute function public.sg_set_order_customer_approval();

-- Enforce the 48-hour order window using database time, not the browser clock.
drop policy if exists "customer create own orders" on public.orders;
create policy "customer create own orders"
on public.orders for insert to authenticated
with check (
  customer_id=auth.uid()
  and exists (
    select 1 from public.profiles p
    where p.id=auth.uid()
      and (
        p.approval_status='approved'
        or (p.approval_status='pending' and now() <= p.created_at + interval '48 hours')
      )
  )
);

-- Only an Owner can approve or reject. Approval assigns the permanent ID once.
create or replace function public.sg_review_customer(p_user_id uuid, p_decision text)
returns text
language plpgsql security definer set search_path=public, pg_temp as $$
declare v_status text; v_customer_id text;
begin
  if auth.uid() is null or public.current_role() <> 'owner' then
    raise exception 'শুধু Owner এই কাজ করতে পারবেন।';
  end if;
  if p_decision not in ('approve','reject') then
    raise exception 'সিদ্ধান্ত সঠিক নয়।';
  end if;
  select approval_status into v_status
  from public.profiles where id=p_user_id and role='customer'
  for update;
  if not found then raise exception 'কাস্টমার অ্যাকাউন্ট পাওয়া যায়নি।'; end if;
  if v_status='approved' and p_decision='approve' then
    select customer_id into v_customer_id from public.customer_profiles where user_id=p_user_id;
    return v_customer_id;
  end if;
  if v_status='rejected' and p_decision='reject' then return null; end if;
  if p_decision='approve' then
    update public.profiles set approval_status='approved',approved_at=coalesce(approved_at,now()),rejected_at=null
    where id=p_user_id;
    insert into public.customer_profiles(user_id,customer_id)
    values(p_user_id,'SG-'||lpad(nextval('public.customer_id_seq')::text,6,'0'))
    on conflict(user_id) do nothing;
    select customer_id into v_customer_id from public.customer_profiles where user_id=p_user_id;
    return v_customer_id;
  else
    update public.profiles set approval_status='rejected',rejected_at=now()
    where id=p_user_id;
    return null;
  end if;
end;
$$;
revoke all on function public.sg_review_customer(uuid,text) from public, anon;
grant execute on function public.sg_review_customer(uuid,text) to authenticated;

-- Owners may read all customer ID rows in the admin panel; customers still see only their own.
drop policy if exists "Owner can read all customer profiles" on public.customer_profiles;
create policy "Owner can read all customer profiles"
on public.customer_profiles for select to authenticated
using (public.current_role()='owner');


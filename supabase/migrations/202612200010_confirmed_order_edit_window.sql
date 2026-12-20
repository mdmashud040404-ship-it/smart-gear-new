-- Track when an order first enters the confirmed state and allow customer edits for 24 hours.
alter table public.orders
  add column if not exists confirmed_at timestamptz;

create or replace function public.sg_set_order_confirmed_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status = 'confirmed' and old.status is distinct from 'confirmed' then
    new.confirmed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists sg_orders_set_confirmed_at on public.orders;
create trigger sg_orders_set_confirmed_at
before update of status on public.orders
for each row
execute function public.sg_set_order_confirmed_at();

create or replace function public.sg_edit_my_pending_order(
  p_order_id uuid,
  p_customer_name text,
  p_phone text,
  p_address text
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_confirmed_at timestamptz;
begin
  if auth.uid() is null then
    raise exception 'লগইন করে আবার চেষ্টা করুন।';
  end if;
  if length(trim(coalesce(p_customer_name,''))) < 2 then
    raise exception 'সঠিক নাম লিখুন।';
  end if;
  if trim(coalesce(p_phone,'')) !~ '^01[0-9]{9}$' then
    raise exception 'সঠিক ১১ ডিজিটের মোবাইল নম্বর লিখুন।';
  end if;
  if length(trim(coalesce(p_address,''))) < 4 then
    raise exception 'সম্পূর্ণ ঠিকানা লিখুন।';
  end if;

  select status, confirmed_at
    into v_status, v_confirmed_at
    from public.orders
   where id = p_order_id
     and customer_id = auth.uid()
   for update;

  if not found then
    raise exception 'অর্ডারটি পাওয়া যায়নি।';
  end if;

  if v_status = 'pending' then
    null;
  elsif v_status = 'confirmed'
        and v_confirmed_at is not null
        and v_confirmed_at <= now()
        and v_confirmed_at > now() - interval '24 hours' then
    null;
  else
    raise exception 'অর্ডার কনফার্ম হওয়ার ২৪ ঘণ্টা পার হয়েছে অথবা অর্ডারটি আর সম্পাদনাযোগ্য নয়।';
  end if;

  update public.orders
     set customer_name = trim(p_customer_name),
         phone = trim(p_phone),
         address = trim(p_address)
   where id = p_order_id
     and customer_id = auth.uid();
end;
$$;

revoke all on function public.sg_edit_my_pending_order(uuid,text,text,text) from public;
grant execute on function public.sg_edit_my_pending_order(uuid,text,text,text) to authenticated;

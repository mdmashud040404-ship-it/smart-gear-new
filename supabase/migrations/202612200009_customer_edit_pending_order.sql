-- Allow customers to safely correct only their own pending-order contact and address details.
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

  update public.orders
     set customer_name = trim(p_customer_name),
         phone = trim(p_phone),
         address = trim(p_address)
   where id = p_order_id
     and customer_id = auth.uid()
     and status = 'pending';

  if not found then
    raise exception 'অর্ডারটি পাওয়া যায়নি অথবা আর সম্পাদনা করা যাবে না।';
  end if;
end;
$$;

revoke all on function public.sg_edit_my_pending_order(uuid,text,text,text) from public;
grant execute on function public.sg_edit_my_pending_order(uuid,text,text,text) to authenticated;

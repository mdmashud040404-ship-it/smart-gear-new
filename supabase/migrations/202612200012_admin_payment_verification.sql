-- Owner-only manual verification: both transaction ID and sender phone must match.
create or replace function public.sg_verify_order_payment(
  p_transaction_id text,
  p_sender_phone text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_count integer;
  v_phone text;
begin
  if auth.uid() is null then
    raise exception 'লগইন প্রয়োজন।';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'owner'
  ) then
    raise exception 'শুধু Owner Admin পেমেন্ট যাচাই করতে পারবেন।';
  end if;

  if coalesce(trim(p_transaction_id), '') = '' then
    raise exception 'Transaction ID (TrxID) লিখুন।';
  end if;

  v_phone := regexp_replace(coalesce(p_sender_phone, ''), '[^0-9]', '', 'g');
  if v_phone !~ '^01[0-9]{9}$' then
    raise exception 'সঠিক ১১ সংখ্যার মোবাইল নম্বর লিখুন।';
  end if;

  select count(*) into v_count
  from public.orders
  where lower(trim(coalesce(transaction_id, ''))) = lower(trim(p_transaction_id))
    and payment_method in ('bkash_manual','nagad_manual','bank_manual')
    and status <> 'cancelled';

  if v_count = 0 then
    return jsonb_build_object('verified', false, 'message', 'এই TrxID দিয়ে কোনো সক্রিয় অর্ডার পাওয়া যায়নি।');
  end if;

  if v_count > 1 then
    return jsonb_build_object('verified', false, 'message', 'একই TrxID একাধিক অর্ডারে পাওয়া গেছে। ম্যানুয়ালি যাচাই করুন।');
  end if;

  select * into v_order
  from public.orders
  where lower(trim(coalesce(transaction_id, ''))) = lower(trim(p_transaction_id))
    and payment_method in ('bkash_manual','nagad_manual','bank_manual')
    and status <> 'cancelled'
  limit 1
  for update;

  if regexp_replace(coalesce(v_order.payment_sender_phone, ''), '[^0-9]', '', 'g') <> v_phone then
    update public.orders
    set payment_status = 'verification_failed'
    where id = v_order.id;
    return jsonb_build_object('verified', false, 'order_code', 'SG-' || lpad(coalesce(v_order.order_number::text, ''), 8, '0'), 'message', 'TrxID পাওয়া গেছে, কিন্তু প্রেরকের মোবাইল নম্বর মেলেনি। পেমেন্ট ভুল হিসেবে চিহ্নিত হয়েছে।');
  end if;

  update public.orders
  set payment_status = 'paid',
      paid_at = now()
  where id = v_order.id;

  return jsonb_build_object('verified', true, 'order_code', 'SG-' || lpad(coalesce(v_order.order_number::text, ''), 8, '0'));
end;
$$;

revoke all on function public.sg_verify_order_payment(text,text) from public;
grant execute on function public.sg_verify_order_payment(text,text) to authenticated;

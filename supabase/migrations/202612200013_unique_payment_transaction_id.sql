-- Prevent a transaction ID from being attached to more than one order.
-- Comparison ignores leading/trailing spaces and letter case.
do $$
begin
  if exists (
    select lower(btrim(transaction_id))
    from public.orders
    where nullif(btrim(transaction_id), '') is not null
    group by lower(btrim(transaction_id))
    having count(*) > 1
  ) then
    raise exception 'আগের অর্ডারগুলোতে একই TrxID একাধিকবার আছে। আগে ডুপ্লিকেটগুলো যাচাই করে ঠিক করুন, তারপর এই migration চালান।';
  end if;
end $$;

create unique index if not exists orders_transaction_id_unique_ci
on public.orders (lower(btrim(transaction_id)))
where nullif(btrim(transaction_id), '') is not null;

create or replace function public.sg_submit_payment_details(
  p_order_id uuid,
  p_method text,
  p_amount numeric,
  p_sender_phone text,
  p_transaction_id text
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trx text := btrim(coalesce(p_transaction_id, ''));
begin
  if auth.uid() is null then
    raise exception 'লগইন করুন।';
  end if;
  if v_trx = '' then
    raise exception 'Transaction ID (TrxID) আবশ্যক।';
  end if;
  if p_method not in ('bKash','Nagad','Bank') then
    raise exception 'পেমেন্ট মাধ্যম সঠিক নয়।';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'টাকার পরিমাণ সঠিক নয়।';
  end if;
  if p_sender_phone !~ '^01[0-9]{9}$' then
    raise exception 'প্রেরকের মোবাইল নম্বর সঠিক নয়।';
  end if;

  if exists (
    select 1 from public.orders
    where lower(btrim(transaction_id)) = lower(v_trx)
      and id <> p_order_id
  ) then
    raise exception 'এই Transaction ID দিয়ে আগে একটি অর্ডার করা হয়েছে। নতুন TrxID দিন।';
  end if;

  update public.orders
  set transaction_id = v_trx,
      payment_sender_phone = p_sender_phone,
      payment_status = 'pending_verification',
      payment_submitted_at = now()
  where id = p_order_id
    and customer_id = auth.uid()
    and payment_method = case p_method when 'bKash' then 'bkash_manual' when 'Nagad' then 'nagad_manual' when 'Bank' then 'bank_manual' end
    and round(total::numeric,2) = round(p_amount,2)
    and status <> 'cancelled';

  if not found then
    raise exception 'অর্ডার পাওয়া যায়নি অথবা পেমেন্ট তথ্য জমা দেওয়ার অনুমতি নেই।';
  end if;
exception
  when unique_violation then
    raise exception 'এই Transaction ID দিয়ে আগে একটি অর্ডার করা হয়েছে। নতুন TrxID দিন.';
end;
$$;

revoke all on function public.sg_submit_payment_details(uuid,text,numeric,text,text) from public;
grant execute on function public.sg_submit_payment_details(uuid,text,numeric,text,text) to authenticated;

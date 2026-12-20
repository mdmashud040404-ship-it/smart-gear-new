-- Track manual payment submissions without marking them paid automatically.
alter table public.orders
  add column if not exists transaction_id text,
  add column if not exists payment_sender_phone text,
  add column if not exists payment_status text not null default 'unpaid',
  add column if not exists payment_submitted_at timestamptz,
  add column if not exists paid_at timestamptz;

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
begin
  if auth.uid() is null then
    raise exception 'লগইন করুন।';
  end if;
  if coalesce(trim(p_transaction_id), '') = '' then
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

  update public.orders
  set transaction_id = trim(p_transaction_id),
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
end;
$$;

revoke all on function public.sg_submit_payment_details(uuid,text,numeric,text,text) from public;
grant execute on function public.sg_submit_payment_details(uuid,text,numeric,text,text) to authenticated;

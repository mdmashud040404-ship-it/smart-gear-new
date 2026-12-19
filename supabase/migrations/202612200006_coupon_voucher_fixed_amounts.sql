-- Separate fixed-value coupon and offer voucher types for SMART GEAR
alter table public.coupons
  add column if not exists promo_kind text not null default 'coupon'
    check (promo_kind in ('coupon','voucher'));

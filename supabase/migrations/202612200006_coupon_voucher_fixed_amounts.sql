-- SMART GEAR fixed-value coupon/voucher and optional delivery discount fields
alter table public.coupons
  drop constraint if exists coupons_discount_value_check;
alter table public.coupons
  drop constraint if exists coupons_discount_value_nonnegative;
alter table public.coupons
  add constraint coupons_discount_value_nonnegative check (discount_value >= 0);
alter table public.coupons
  add column if not exists promo_kind text not null default 'coupon'
    check (promo_kind in ('coupon','voucher')),
  add column if not exists delivery_discount_type text not null default 'none'
    check (delivery_discount_type in ('none','percent','fixed','free')),
  add column if not exists delivery_discount_value numeric(10,2) not null default 0
    check (delivery_discount_value >= 0);
alter table public.orders
  add column if not exists delivery_discount numeric(10,2) not null default 0
    check (delivery_discount >= 0);

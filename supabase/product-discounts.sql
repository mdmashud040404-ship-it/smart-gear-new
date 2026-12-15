-- Run this once in Supabase SQL Editor to enable product discounts.
alter table public.products
  add column if not exists discount_percent integer not null default 0
  check (discount_percent >= 0 and discount_percent <= 99);

-- SMART GEAR: product-level free delivery
alter table public.products add column if not exists free_delivery boolean not null default false;
comment on column public.products.free_delivery is 'When true, this product qualifies for free delivery.';

-- SMART GEAR: product-level free delivery
alter table public.products add column if not exists free_delivery boolean not null default false;
comment on column public.products.free_delivery is 'When true, this product qualifies for free delivery.';

alter table public.orders add column if not exists delivery_charge numeric(10,2) not null default 0;
comment on column public.orders.delivery_charge is 'Delivery charge calculated at checkout for this order.';

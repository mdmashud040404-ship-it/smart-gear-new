create sequence if not exists public.sg_customer_id_seq start 1;
alter table public.customer_profiles
  alter column customer_id set default ('SGC-' || lpad(nextval('public.sg_customer_id_seq')::text, 6, '0'));
alter table public.orders
  add column if not exists customer_email text,
  add column if not exists guest_request_id uuid references public.customer_access_requests(id) on delete set null;
create index if not exists orders_guest_request_id_idx on public.orders(guest_request_id);
create index if not exists orders_customer_email_idx on public.orders(lower(customer_email));

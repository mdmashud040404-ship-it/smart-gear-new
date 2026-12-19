-- SMART GEAR per-product Buy X Get Y free offers
alter table public.products
  add column if not exists bogo_offer text not null default 'none'
    check (bogo_offer in ('none','buy1get1','buy2get1'));

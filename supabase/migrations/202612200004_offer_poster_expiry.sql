-- SMART GEAR: Offer poster expiry timestamp
alter table public.offers add column if not exists expires_at timestamptz;
create index if not exists offers_active_expiry_idx on public.offers (is_active, expires_at);

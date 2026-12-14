-- SMART GEAR: enforce a single owner account as the only administrator.
-- Run this once in Supabase SQL Editor after confirming your own account has role='owner'.
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path=public as $$
 select coalesce(public.current_role() = 'owner', false)
$$;

-- SMART GEAR: promote the account you control to owner.
-- 1) Sign up with your own email and complete email confirmation first.
-- 2) Replace the placeholder below with that exact email address.
-- 3) Run this once in Supabase SQL Editor for your project.
-- Do not share your password, OTP, or service_role key.
update public.profiles
set role = 'owner'
where lower(email) = lower('REPLACE_WITH_YOUR_EMAIL');

-- Check the result:
select email, role
from public.profiles
where lower(email) = lower('REPLACE_WITH_YOUR_EMAIL');

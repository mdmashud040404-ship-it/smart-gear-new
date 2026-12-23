-- SMART GEAR customer access workflow.
-- The customer_access_requests table and its RLS policies already exist in production.
-- This migration adds the intermediate states used for one-time-code verification
-- and final owner approval. It does not delete customer or order data.

alter table public.customer_access_requests
  drop constraint if exists customer_access_requests_status_check;

alter table public.customer_access_requests
  add constraint customer_access_requests_status_check
  check (status = any (array[
    'pending'::text,
    'code_sent'::text,
    'code_verified'::text,
    'approved'::text,
    'completed'::text,
    'rejected'::text
  ]));

-- Access to customer_access_requests remains server-mediated through the
-- customer-access Edge Function. The service-role key must never be exposed
-- in browser code.

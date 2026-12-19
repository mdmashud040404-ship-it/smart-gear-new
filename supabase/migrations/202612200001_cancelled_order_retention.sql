-- SMART GEAR: retain cancelled orders for 7 days, then auto-delete.
-- Run this migration once in the Supabase SQL Editor.

alter table public.orders
  add column if not exists cancelled_at timestamptz;

create or replace function public.sg_set_order_cancelled_at()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'cancelled' then
      new.cancelled_at := now();
    end if;
  else
    if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
      new.cancelled_at := now();
    elsif new.status is distinct from 'cancelled' then
      new.cancelled_at := null;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists sg_orders_cancelled_at on public.orders;
create trigger sg_orders_cancelled_at
before insert or update of status on public.orders
for each row execute function public.sg_set_order_cancelled_at();

create or replace function public.sg_delete_old_cancelled_orders()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Browser calls must come from an authenticated Owner; cron runs as the database owner.
  if auth.uid() is not null and not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'owner'
  ) then
    raise exception 'Owner permission required';
  end if;

  delete from public.orders
  where status = 'cancelled'
    and cancelled_at is not null
    and cancelled_at <= now() - interval '7 days';
end;
$$;

revoke all on function public.sg_delete_old_cancelled_orders() from public, anon;
grant execute on function public.sg_delete_old_cancelled_orders() to authenticated;

-- Allow Owner accounts to manually delete cancelled orders from the Admin Panel.
drop policy if exists sg_owner_delete_cancelled_orders on public.orders;
create policy sg_owner_delete_cancelled_orders
  on public.orders
  for delete
  to authenticated
  using (
    status = 'cancelled'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'owner'
    )
  );

-- Run the automatic cleanup hourly. Replace an existing job with the same name safely.
create extension if not exists pg_cron with schema pg_catalog;
do $$
declare
  existing_job_id bigint;
begin
  select jobid into existing_job_id
  from cron.job
  where jobname = 'smart-gear-delete-old-cancelled-orders'
  limit 1;

  if existing_job_id is not null then
    perform cron.unschedule(existing_job_id);
  end if;

  perform cron.schedule(
    'smart-gear-delete-old-cancelled-orders',
    '0 * * * *',
    'select public.sg_delete_old_cancelled_orders();'
  );
end;
$$;

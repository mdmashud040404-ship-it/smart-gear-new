-- SMART GEAR: retain cancelled orders for 7 days, then auto-delete.
alter table public.orders
  add column if not exists cancelled_at timestamptz;

create or replace function public.sg_set_order_cancelled_at()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'cancelled' then new.cancelled_at := now(); end if;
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
as $
begin
  -- Browser calls must come from an authenticated Owner; scheduled cron runs as the database owner.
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
$;

revoke all on function public.sg_delete_old_cancelled_orders() from public, anon;
grant execute on function public.sg_delete_old_cancelled_orders() to authenticated;

-- Allow only Owner accounts to manually delete orders from the Admin Panel.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'orders'
      and policyname = 'sg_owner_delete_cancelled_orders'
  ) then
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
  end if;
end
$$;

-- Supabase projects support pg_cron when the extension is enabled.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule(
  'smart-gear-delete-old-cancelled-orders',
  '0 * * * *',
  $$select public.sg_delete_old_cancelled_orders();$$
);

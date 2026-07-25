-- Convert the active development catalog once from its original USD sample
-- values to PKR at the agreed fixed factor of 280. Historical order snapshots
-- retain their original currency and amounts.

update public.product_variants
set
  price = price * 280,
  compare_at_price = case
    when compare_at_price is null then null
    else compare_at_price * 280
  end;

alter table public.orders
  alter column currency set default 'PKR';

create function private.set_new_order_currency()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.currency = 'PKR';
  return new;
end;
$$;

create trigger orders_set_current_store_currency
before insert on public.orders
for each row execute function private.set_new_order_currency();

comment on function private.set_new_order_currency() is
  'Snapshots the current PKR store currency on new orders without modifying historical orders.';

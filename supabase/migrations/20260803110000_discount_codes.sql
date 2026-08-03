-- Managed discount codes with atomic checkout redemption.

create table public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9][A-Z0-9_-]{2,31}$'),
  description text not null default '' check (char_length(description) <= 500),
  discount_type text not null check (discount_type in ('percentage', 'fixed')),
  discount_value numeric(12, 2) not null check (discount_value > 0),
  minimum_subtotal numeric(12, 2) not null default 0 check (minimum_subtotal >= 0),
  maximum_discount numeric(12, 2) check (maximum_discount is null or maximum_discount > 0),
  usage_limit integer check (usage_limit is null or usage_limit > 0),
  usage_count integer not null default 0 check (usage_count >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount_type <> 'percentage' or discount_value <= 100),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create table public.discount_redemptions (
  id uuid primary key default gen_random_uuid(),
  discount_id uuid not null references public.discount_codes(id) on delete restrict,
  order_id uuid not null unique references public.orders(id) on delete restrict,
  customer_email text not null,
  discount_amount numeric(12, 2) not null check (discount_amount > 0),
  created_at timestamptz not null default now()
);

create trigger discount_codes_set_updated_at before update on public.discount_codes
for each row execute function private.set_updated_at();

alter table public.discount_codes enable row level security;
alter table public.discount_redemptions enable row level security;

grant select, insert, update on public.discount_codes to service_role;
grant select, insert on public.discount_redemptions to service_role;

create or replace function public.create_checkout_order(
  p_user_id uuid,
  p_customer_email text,
  p_items jsonb,
  p_shipping_address jsonb,
  p_notes text,
  p_payment_method text,
  p_checkout_attempt_id uuid,
  p_discount_code text
)
returns table (
  order_id uuid, order_number text, subtotal numeric, discount_total numeric,
  grand_total numeric, payment_method text, payment_status public.payment_status,
  discount_code text
)
language plpgsql security definer set search_path = '' as $$
declare
  created record;
  current_order public.orders%rowtype;
  discount public.discount_codes%rowtype;
  calculated_discount numeric(12, 2);
begin
  select * into created from public.create_checkout_order(
    p_user_id, p_customer_email, p_items, p_shipping_address, p_notes,
    p_payment_method, p_checkout_attempt_id
  );

  select * into current_order from public.orders where id = created.order_id for update;

  if nullif(upper(trim(p_discount_code)), '') is not null
    and not exists (select 1 from public.discount_redemptions where order_id = current_order.id) then
    select * into discount from public.discount_codes
    where code = upper(trim(p_discount_code)) for update;

    if discount.id is null or not discount.is_active then raise exception 'This discount code is not available'; end if;
    if discount.starts_at is not null and now() < discount.starts_at then raise exception 'This discount code is not active yet'; end if;
    if discount.ends_at is not null and now() >= discount.ends_at then raise exception 'This discount code has expired'; end if;
    if discount.usage_limit is not null and discount.usage_count >= discount.usage_limit then raise exception 'This discount code has reached its usage limit'; end if;
    if current_order.subtotal < discount.minimum_subtotal then
      raise exception 'This order does not meet the discount minimum of PKR %', discount.minimum_subtotal;
    end if;

    calculated_discount := case
      when discount.discount_type = 'percentage' then round(current_order.subtotal * discount.discount_value / 100, 2)
      else discount.discount_value
    end;
    if discount.maximum_discount is not null then calculated_discount := least(calculated_discount, discount.maximum_discount); end if;
    calculated_discount := least(calculated_discount, current_order.subtotal);

    update public.orders set discount_total = calculated_discount,
      grand_total = subtotal - calculated_discount + shipping_total + tax_total
    where id = current_order.id returning * into current_order;
    insert into public.discount_redemptions(discount_id, order_id, customer_email, discount_amount)
    values(discount.id, current_order.id, lower(trim(p_customer_email)), calculated_discount);
    update public.discount_codes set usage_count = usage_count + 1 where id = discount.id;
    insert into public.audit_logs(action, entity_type, entity_id, new_values, metadata)
    values('order.discount_applied', 'order', current_order.id::text,
      jsonb_build_object('code', discount.code, 'discount_total', calculated_discount),
      jsonb_build_object('source', 'checkout'));
  end if;

  return query select current_order.id, current_order.order_number, current_order.subtotal,
    current_order.discount_total, current_order.grand_total, current_order.payment_method,
    current_order.payment_status,
    (select dc.code from public.discount_redemptions dr join public.discount_codes dc on dc.id = dr.discount_id where dr.order_id = current_order.id);
end;
$$;

revoke all on function public.create_checkout_order(uuid,text,jsonb,jsonb,text,text,uuid,text)
from public, anon, authenticated;
grant execute on function public.create_checkout_order(uuid,text,jsonb,jsonb,text,text,uuid,text)
to service_role;

-- Introduce an explicit payment method and idempotent checkout entry point.
-- Only cash on delivery is enabled until an online gateway and verified
-- webhook flow are configured.

alter table public.orders
  add column payment_method text not null default 'cash_on_delivery'
    check (payment_method in ('cash_on_delivery')),
  add column checkout_attempt_id uuid unique;

create function public.create_checkout_order(
  p_user_id uuid,
  p_customer_email text,
  p_items jsonb,
  p_shipping_address jsonb,
  p_notes text,
  p_payment_method text,
  p_checkout_attempt_id uuid
)
returns table (
  order_id uuid,
  order_number text,
  subtotal numeric,
  grand_total numeric,
  payment_method text,
  payment_status public.payment_status
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  created_order record;
  existing_order public.orders%rowtype;
begin
  if p_checkout_attempt_id is null then
    raise exception 'A checkout attempt identifier is required';
  end if;

  if p_payment_method <> 'cash_on_delivery' then
    raise exception 'The selected payment method is not available';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(p_checkout_attempt_id::text, 0)
  );

  select *
  into existing_order
  from public.orders
  where orders.checkout_attempt_id = p_checkout_attempt_id;

  if found then
    if existing_order.customer_email <> lower(trim(p_customer_email))
      or existing_order.user_id is distinct from p_user_id then
      raise exception 'This checkout attempt does not match the customer';
    end if;

    return query
    select
      existing_order.id,
      existing_order.order_number,
      existing_order.subtotal,
      existing_order.grand_total,
      existing_order.payment_method,
      existing_order.payment_status;
    return;
  end if;

  if p_user_id is not null and not exists (
    select 1 from public.profiles where profiles.id = p_user_id
  ) then
    raise exception 'A valid customer profile is required';
  end if;

  select *
  into created_order
  from public.create_guest_order(
    p_customer_email,
    p_items,
    p_shipping_address,
    p_notes
  );

  update public.orders
  set
    user_id = p_user_id,
    payment_method = p_payment_method,
    checkout_attempt_id = p_checkout_attempt_id
  where orders.id = created_order.order_id
  returning * into existing_order;

  update public.audit_logs
  set metadata = metadata || jsonb_strip_nulls(jsonb_build_object(
    'source', case
      when p_user_id is null then 'guest_checkout'
      else 'customer_checkout'
    end,
    'customer_id', p_user_id,
    'payment_method', p_payment_method,
    'checkout_attempt_id', p_checkout_attempt_id
  ))
  where entity_type = 'order'
    and entity_id = created_order.order_id::text
    and action = 'order.created';

  return query
  select
    existing_order.id,
    existing_order.order_number,
    existing_order.subtotal,
    existing_order.grand_total,
    existing_order.payment_method,
    existing_order.payment_status;
end;
$$;

revoke all on function public.create_checkout_order(
  uuid, text, jsonb, jsonb, text, text, uuid
) from public, anon, authenticated;
grant execute on function public.create_checkout_order(
  uuid, text, jsonb, jsonb, text, text, uuid
) to service_role;

comment on column public.orders.payment_method is
  'Customer-selected collection method. Online methods require a verified gateway integration.';
comment on column public.orders.checkout_attempt_id is
  'Server-enforced idempotency identifier for checkout retries.';
comment on function public.create_checkout_order(uuid, text, jsonb, jsonb, text, text, uuid)
  is 'Creates guest or authenticated orders idempotently through the trusted inventory reservation path.';

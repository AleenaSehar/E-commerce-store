-- Audit history is immutable. Record payment selection as a new event instead
-- of enriching the original order.created event.

create or replace function public.create_checkout_order(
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

  insert into public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    new_values,
    metadata
  )
  values (
    p_user_id,
    'order.payment_method_selected',
    'order',
    created_order.order_id::text,
    jsonb_build_object(
      'payment_method', p_payment_method,
      'payment_status', existing_order.payment_status
    ),
    jsonb_strip_nulls(jsonb_build_object(
      'source', case
        when p_user_id is null then 'guest_checkout'
        else 'customer_checkout'
      end,
      'customer_id', p_user_id,
      'checkout_attempt_id', p_checkout_attempt_id
    ))
  );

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

comment on function public.create_checkout_order(uuid, text, jsonb, jsonb, text, text, uuid)
  is 'Creates guest or authenticated orders idempotently and appends immutable payment audit history.';

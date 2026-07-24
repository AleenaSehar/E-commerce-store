-- Create a guest order from server-validated input without trusting browser prices.
-- Inventory reservation, order snapshots, movements, and audit history commit together.

create function public.create_guest_order(
  p_customer_email text,
  p_items jsonb,
  p_shipping_address jsonb,
  p_notes text default null
)
returns table (
  order_id uuid,
  order_number text,
  subtotal numeric,
  grand_total numeric
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  item jsonb;
  item_variant_id uuid;
  item_quantity integer;
  variant_record record;
  calculated_subtotal numeric(12, 2) := 0;
  created_order_id uuid;
  created_order_number text;
begin
  if p_customer_email is null
    or p_customer_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'A valid customer email is required';
  end if;

  if jsonb_typeof(p_items) <> 'array'
    or jsonb_array_length(p_items) < 1
    or jsonb_array_length(p_items) > 25 then
    raise exception 'An order must contain between 1 and 25 items';
  end if;

  if jsonb_typeof(p_shipping_address) <> 'object' then
    raise exception 'A shipping address is required';
  end if;

  -- Lock in a stable order to avoid deadlocks and calculate trusted totals.
  for item in
    select value
    from jsonb_array_elements(p_items)
    order by value ->> 'variant_id'
  loop
    item_variant_id := (item ->> 'variant_id')::uuid;
    item_quantity := (item ->> 'quantity')::integer;

    if item_quantity < 1 or item_quantity > 20 then
      raise exception 'Each item quantity must be between 1 and 20';
    end if;

    select
      product_variants.id as variant_id,
      product_variants.product_id,
      product_variants.sku,
      product_variants.name as variant_name,
      product_variants.price,
      products.name as product_name,
      inventory_levels.quantity_on_hand,
      inventory_levels.quantity_reserved,
      inventory_levels.available_quantity
    into variant_record
    from public.product_variants
    join public.products on products.id = product_variants.product_id
    join public.inventory_levels on inventory_levels.variant_id = product_variants.id
    where product_variants.id = item_variant_id
      and product_variants.is_active
      and products.status = 'active'
    for update of inventory_levels;

    if not found then
      raise exception 'An item is no longer available';
    end if;

    if variant_record.available_quantity < item_quantity then
      raise exception 'Not enough stock is available for %', variant_record.product_name;
    end if;

    calculated_subtotal := calculated_subtotal + (variant_record.price * item_quantity);
  end loop;

  insert into public.orders (
    order_number,
    customer_email,
    status,
    payment_status,
    currency,
    subtotal,
    grand_total,
    shipping_address,
    notes,
    placed_at
  )
  values (
    null,
    lower(trim(p_customer_email)),
    'pending',
    'pending',
    'USD',
    calculated_subtotal,
    calculated_subtotal,
    p_shipping_address,
    nullif(trim(p_notes), ''),
    now()
  )
  returning id, orders.order_number into created_order_id, created_order_number;

  for item in select value from jsonb_array_elements(p_items)
  loop
    item_variant_id := (item ->> 'variant_id')::uuid;
    item_quantity := (item ->> 'quantity')::integer;

    select
      product_variants.id as variant_id,
      product_variants.product_id,
      product_variants.sku,
      product_variants.name as variant_name,
      product_variants.price,
      products.name as product_name,
      inventory_levels.quantity_on_hand,
      inventory_levels.quantity_reserved
    into variant_record
    from public.product_variants
    join public.products on products.id = product_variants.product_id
    join public.inventory_levels on inventory_levels.variant_id = product_variants.id
    where product_variants.id = item_variant_id;

    insert into public.order_items (
      order_id,
      product_id,
      variant_id,
      product_name,
      variant_name,
      sku,
      quantity,
      unit_price
    )
    values (
      created_order_id,
      variant_record.product_id,
      variant_record.variant_id,
      variant_record.product_name,
      variant_record.variant_name,
      variant_record.sku,
      item_quantity,
      variant_record.price
    );

    update public.inventory_levels
    set quantity_reserved = quantity_reserved + item_quantity
    where inventory_levels.variant_id = item_variant_id;

    insert into public.stock_movements (
      variant_id,
      movement_type,
      quantity_change,
      quantity_after,
      reference_type,
      reference_id,
      notes
    )
    values (
      item_variant_id,
      'reservation',
      -item_quantity,
      variant_record.quantity_on_hand - variant_record.quantity_reserved - item_quantity,
      'order',
      created_order_id,
      'Reserved for order ' || created_order_number
    );
  end loop;

  insert into public.audit_logs (
    action,
    entity_type,
    entity_id,
    new_values,
    metadata
  )
  values (
    'order.created',
    'order',
    created_order_id::text,
    jsonb_build_object(
      'order_number', created_order_number,
      'subtotal', calculated_subtotal,
      'status', 'pending',
      'payment_status', 'pending'
    ),
    jsonb_build_object('source', 'guest_checkout')
  );

  return query
  select created_order_id, created_order_number, calculated_subtotal, calculated_subtotal;
end;
$$;

revoke all on function public.create_guest_order(text, jsonb, jsonb, text)
  from public, anon, authenticated;
grant execute on function public.create_guest_order(text, jsonb, jsonb, text)
  to service_role;

comment on function public.create_guest_order(text, jsonb, jsonb, text)
  is 'Creates a pending guest order and reserves inventory atomically. Trusted server use only.';

comment on column public.stock_movements.quantity_after is
  'Resulting on-hand quantity for physical movements; resulting sellable availability for reservation and release movements.';

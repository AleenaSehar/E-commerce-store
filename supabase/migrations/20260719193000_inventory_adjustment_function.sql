-- Keep inventory quantities, movement history, and audit history in one transaction.
-- Only the server-side service role may execute this function.

create function public.adjust_inventory(
  p_variant_id uuid,
  p_quantity_change integer,
  p_movement_type public.stock_movement_type,
  p_notes text,
  p_actor_id uuid
)
returns table (
  variant_id uuid,
  quantity_on_hand integer,
  quantity_reserved integer,
  available_quantity integer,
  low_stock_threshold integer,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_inventory public.inventory_levels%rowtype;
  next_quantity integer;
begin
  if p_quantity_change = 0 then
    raise exception 'Quantity change cannot be zero';
  end if;

  if p_movement_type not in ('purchase', 'return', 'adjustment', 'damage') then
    raise exception 'Movement type is not available for manual adjustments';
  end if;

  if p_notes is null or char_length(trim(p_notes)) < 3 then
    raise exception 'A short reason is required for inventory adjustments';
  end if;

  select *
  into current_inventory
  from public.inventory_levels
  where inventory_levels.variant_id = p_variant_id
  for update;

  if not found then
    raise exception 'Inventory record was not found';
  end if;

  next_quantity := current_inventory.quantity_on_hand + p_quantity_change;

  if next_quantity < current_inventory.quantity_reserved then
    raise exception 'Adjustment would reduce stock below the reserved quantity';
  end if;

  update public.inventory_levels
  set quantity_on_hand = next_quantity
  where inventory_levels.variant_id = p_variant_id;

  insert into public.stock_movements (
    variant_id,
    movement_type,
    quantity_change,
    quantity_after,
    notes,
    created_by
  )
  values (
    p_variant_id,
    p_movement_type,
    p_quantity_change,
    next_quantity,
    trim(p_notes),
    p_actor_id
  );

  insert into public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    old_values,
    new_values
  )
  values (
    p_actor_id,
    'inventory.adjusted',
    'product_variant',
    p_variant_id::text,
    jsonb_build_object('quantity_on_hand', current_inventory.quantity_on_hand),
    jsonb_build_object(
      'quantity_on_hand', next_quantity,
      'quantity_change', p_quantity_change,
      'movement_type', p_movement_type,
      'notes', trim(p_notes)
    )
  );

  return query
  select
    inventory_levels.variant_id,
    inventory_levels.quantity_on_hand,
    inventory_levels.quantity_reserved,
    inventory_levels.available_quantity,
    inventory_levels.low_stock_threshold,
    inventory_levels.updated_at
  from public.inventory_levels
  where inventory_levels.variant_id = p_variant_id;
end;
$$;

revoke all on function public.adjust_inventory(uuid, integer, public.stock_movement_type, text, uuid)
  from public, anon, authenticated;
grant execute on function public.adjust_inventory(uuid, integer, public.stock_movement_type, text, uuid)
  to service_role;

comment on function public.adjust_inventory(uuid, integer, public.stock_movement_type, text, uuid)
  is 'Atomically adjusts stock and appends movement and audit records. Server use only.';

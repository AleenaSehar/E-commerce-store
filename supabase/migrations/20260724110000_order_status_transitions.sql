-- Enforce the operational order lifecycle and keep reservations synchronized.

create function public.transition_order_status(
  p_order_id uuid,
  p_next_status public.order_status,
  p_actor_id uuid
)
returns table (
  order_id uuid,
  order_number text,
  status public.order_status,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_order public.orders%rowtype;
  order_item record;
  inventory_record public.inventory_levels%rowtype;
begin
  select * into current_order
  from public.orders
  where orders.id = p_order_id
  for update;

  if not found then
    raise exception 'Order not found';
  end if;

  if p_next_status = current_order.status then
    raise exception 'Order is already %', p_next_status;
  end if;

  if not (
    (current_order.status = 'pending' and p_next_status in ('confirmed', 'cancelled'))
    or (current_order.status = 'confirmed' and p_next_status in ('processing', 'cancelled'))
    or (current_order.status = 'processing' and p_next_status in ('shipped', 'cancelled'))
    or (current_order.status = 'shipped' and p_next_status = 'delivered')
  ) then
    raise exception 'Order cannot move from % to %', current_order.status, p_next_status;
  end if;

  if p_next_status in ('cancelled', 'shipped') then
    for order_item in
      select variant_id, quantity
      from public.order_items
      where order_items.order_id = p_order_id
        and variant_id is not null
      order by variant_id
    loop
      select * into inventory_record
      from public.inventory_levels
      where inventory_levels.variant_id = order_item.variant_id
      for update;

      if not found or inventory_record.quantity_reserved < order_item.quantity then
        raise exception 'Inventory reservation is inconsistent for this order';
      end if;

      if p_next_status = 'cancelled' then
        update public.inventory_levels
        set quantity_reserved = quantity_reserved - order_item.quantity
        where inventory_levels.variant_id = order_item.variant_id;

        insert into public.stock_movements (
          variant_id,
          movement_type,
          quantity_change,
          quantity_after,
          reference_type,
          reference_id,
          notes,
          created_by
        )
        values (
          order_item.variant_id,
          'release',
          order_item.quantity,
          inventory_record.available_quantity + order_item.quantity,
          'order',
          p_order_id,
          'Reservation released for cancelled order ' || current_order.order_number,
          p_actor_id
        );
      else
        if inventory_record.quantity_on_hand < order_item.quantity then
          raise exception 'Physical stock is inconsistent for this order';
        end if;

        update public.inventory_levels
        set
          quantity_on_hand = quantity_on_hand - order_item.quantity,
          quantity_reserved = quantity_reserved - order_item.quantity
        where inventory_levels.variant_id = order_item.variant_id;

        insert into public.stock_movements (
          variant_id,
          movement_type,
          quantity_change,
          quantity_after,
          reference_type,
          reference_id,
          notes,
          created_by
        )
        values (
          order_item.variant_id,
          'sale',
          -order_item.quantity,
          inventory_record.quantity_on_hand - order_item.quantity,
          'order',
          p_order_id,
          'Stock fulfilled for shipped order ' || current_order.order_number,
          p_actor_id
        );
      end if;
    end loop;
  end if;

  update public.orders
  set status = p_next_status
  where orders.id = p_order_id;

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
    'order.status_changed',
    'order',
    p_order_id::text,
    jsonb_build_object('status', current_order.status),
    jsonb_build_object('status', p_next_status)
  );

  return query
  select orders.id, orders.order_number, orders.status, orders.updated_at
  from public.orders
  where orders.id = p_order_id;
end;
$$;

revoke all on function public.transition_order_status(uuid, public.order_status, uuid)
  from public, anon, authenticated;
grant execute on function public.transition_order_status(uuid, public.order_status, uuid)
  to service_role;

grant select on public.order_items to service_role;

comment on function public.transition_order_status(uuid, public.order_status, uuid)
  is 'Enforces order status transitions and atomically releases or fulfills inventory reservations.';

-- Keep guest checkout intact while atomically attaching authenticated orders
-- to their verified Supabase profile.

create function public.create_customer_order(
  p_user_id uuid,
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
  created_order record;
begin
  if not exists (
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
  set user_id = p_user_id
  where orders.id = created_order.order_id;

  update public.audit_logs
  set metadata = metadata || jsonb_build_object(
    'source', 'customer_checkout',
    'customer_id', p_user_id
  )
  where entity_type = 'order'
    and entity_id = created_order.order_id::text
    and action = 'order.created';

  return query
  select
    created_order.order_id,
    created_order.order_number,
    created_order.subtotal,
    created_order.grand_total;
end;
$$;

revoke all on function public.create_customer_order(uuid, text, jsonb, jsonb, text)
  from public, anon, authenticated;
grant execute on function public.create_customer_order(uuid, text, jsonb, jsonb, text)
  to service_role;

comment on function public.create_customer_order(uuid, text, jsonb, jsonb, text)
  is 'Creates an order through the trusted checkout path and atomically assigns customer ownership.';

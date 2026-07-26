-- Create a catalog product, its first variant, inventory level, opening stock
-- movement, and audit history in one transaction.

create function public.create_catalog_product(
  p_actor_id uuid,
  p_category_id uuid,
  p_slug text,
  p_name text,
  p_description text,
  p_status public.product_status,
  p_is_featured boolean,
  p_sku text,
  p_variant_name text,
  p_price numeric,
  p_initial_stock integer,
  p_low_stock_threshold integer,
  p_icon text
)
returns table (
  product_id uuid,
  variant_id uuid
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  created_product_id uuid;
  created_variant_id uuid;
begin
  if not exists (
    select 1
    from public.profiles
    where profiles.id = p_actor_id
      and profiles.role in ('manager', 'admin')
  ) then
    raise exception 'Manager or administrator access is required';
  end if;

  if not exists (
    select 1 from public.categories
    where categories.id = p_category_id
      and categories.is_active
  ) then
    raise exception 'An active category is required';
  end if;

  insert into public.products (
    category_id, slug, name, description, status, is_featured
  )
  values (
    p_category_id,
    lower(trim(p_slug)),
    trim(p_name),
    trim(coalesce(p_description, '')),
    p_status,
    p_is_featured
  )
  returning id into created_product_id;

  insert into public.product_variants (
    product_id, sku, name, price, attributes, is_active
  )
  values (
    created_product_id,
    upper(trim(p_sku)),
    trim(p_variant_name),
    p_price,
    jsonb_build_object('icon', coalesce(nullif(trim(p_icon), ''), '✦')),
    true
  )
  returning id into created_variant_id;

  insert into public.inventory_levels (
    variant_id, quantity_on_hand, low_stock_threshold
  )
  values (
    created_variant_id, p_initial_stock, p_low_stock_threshold
  );

  if p_initial_stock > 0 then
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
      created_variant_id,
      'purchase',
      p_initial_stock,
      p_initial_stock,
      'product',
      created_product_id,
      'Opening stock for newly created product',
      p_actor_id
    );
  end if;

  insert into public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    new_values,
    metadata
  )
  values (
    p_actor_id,
    'product.created',
    'product',
    created_product_id::text,
    jsonb_build_object(
      'name', trim(p_name),
      'slug', lower(trim(p_slug)),
      'status', p_status,
      'variant_id', created_variant_id,
      'sku', upper(trim(p_sku)),
      'price', p_price,
      'currency', 'PKR',
      'initial_stock', p_initial_stock
    ),
    jsonb_build_object('source', 'admin_portal')
  );

  return query select created_product_id, created_variant_id;
end;
$$;

revoke all on function public.create_catalog_product(
  uuid, uuid, text, text, text, public.product_status, boolean,
  text, text, numeric, integer, integer, text
) from public, anon, authenticated;
grant execute on function public.create_catalog_product(
  uuid, uuid, text, text, text, public.product_status, boolean,
  text, text, numeric, integer, integer, text
) to service_role;

comment on function public.create_catalog_product(
  uuid, uuid, text, text, text, public.product_status, boolean,
  text, text, numeric, integer, integer, text
) is 'Atomically creates a product, initial variant, inventory, opening ledger entry, and audit event.';

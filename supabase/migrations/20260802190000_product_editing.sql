-- Atomic catalog editing and additional variant creation for manager/admin workflows.

create function public.update_catalog_product_variant(
  p_actor_id uuid,
  p_product_id uuid,
  p_variant_id uuid,
  p_category_id uuid,
  p_slug text,
  p_name text,
  p_description text,
  p_status public.product_status,
  p_is_featured boolean,
  p_sku text,
  p_variant_name text,
  p_price numeric,
  p_compare_at_price numeric,
  p_is_active boolean,
  p_low_stock_threshold integer,
  p_icon text
)
returns table (product_id uuid, variant_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_product jsonb;
  old_variant jsonb;
begin
  if not exists (
    select 1 from public.profiles
    where id = p_actor_id and role in ('manager', 'admin')
  ) then raise exception 'Manager or administrator access is required'; end if;

  if not exists (
    select 1 from public.categories where id = p_category_id and is_active
  ) then raise exception 'An active category is required'; end if;

  select to_jsonb(products.*) into old_product
  from public.products where id = p_product_id for update;
  if old_product is null then raise exception 'Product not found'; end if;

  select to_jsonb(product_variants.*) into old_variant
  from public.product_variants
  where id = p_variant_id and product_id = p_product_id for update;
  if old_variant is null then raise exception 'Variant not found for this product'; end if;

  update public.products set
    category_id = p_category_id,
    slug = lower(trim(p_slug)),
    name = trim(p_name),
    description = trim(coalesce(p_description, '')),
    status = p_status,
    is_featured = p_is_featured
  where id = p_product_id;

  update public.product_variants set
    sku = upper(trim(p_sku)),
    name = trim(p_variant_name),
    price = p_price,
    compare_at_price = p_compare_at_price,
    is_active = p_is_active,
    attributes = jsonb_set(attributes, '{icon}', to_jsonb(coalesce(nullif(trim(p_icon), ''), '✦')))
  where id = p_variant_id;

  update public.inventory_levels
  set low_stock_threshold = p_low_stock_threshold
  where variant_id = p_variant_id;

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, old_values, new_values, metadata
  ) values (
    p_actor_id, 'product.variant_updated', 'product', p_product_id::text,
    jsonb_build_object('product', old_product, 'variant', old_variant),
    jsonb_build_object(
      'name', trim(p_name), 'slug', lower(trim(p_slug)), 'status', p_status,
      'variant_id', p_variant_id, 'sku', upper(trim(p_sku)), 'price', p_price,
      'low_stock_threshold', p_low_stock_threshold
    ), jsonb_build_object('source', 'admin_portal')
  );

  return query select p_product_id, p_variant_id;
end;
$$;

create function public.create_product_variant(
  p_actor_id uuid,
  p_product_id uuid,
  p_sku text,
  p_variant_name text,
  p_price numeric,
  p_compare_at_price numeric,
  p_initial_stock integer,
  p_low_stock_threshold integer,
  p_icon text
)
returns table (variant_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare created_variant_id uuid;
begin
  if not exists (
    select 1 from public.profiles
    where id = p_actor_id and role in ('manager', 'admin')
  ) then raise exception 'Manager or administrator access is required'; end if;
  if not exists (select 1 from public.products where id = p_product_id) then
    raise exception 'Product not found';
  end if;

  insert into public.product_variants (
    product_id, sku, name, price, compare_at_price, attributes, is_active
  ) values (
    p_product_id, upper(trim(p_sku)), trim(p_variant_name), p_price,
    p_compare_at_price,
    jsonb_build_object('icon', coalesce(nullif(trim(p_icon), ''), '✦')), true
  ) returning id into created_variant_id;

  insert into public.inventory_levels (variant_id, quantity_on_hand, low_stock_threshold)
  values (created_variant_id, p_initial_stock, p_low_stock_threshold);

  if p_initial_stock > 0 then
    insert into public.stock_movements (
      variant_id, movement_type, quantity_change, quantity_after,
      reference_type, reference_id, notes, created_by
    ) values (
      created_variant_id, 'purchase', p_initial_stock, p_initial_stock,
      'product', p_product_id, 'Opening stock for newly created variant', p_actor_id
    );
  end if;

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, new_values, metadata
  ) values (
    p_actor_id, 'product.variant_created', 'product', p_product_id::text,
    jsonb_build_object(
      'variant_id', created_variant_id, 'sku', upper(trim(p_sku)),
      'name', trim(p_variant_name), 'price', p_price, 'initial_stock', p_initial_stock
    ), jsonb_build_object('source', 'admin_portal')
  );

  return query select created_variant_id;
end;
$$;

revoke all on function public.update_catalog_product_variant(
  uuid, uuid, uuid, uuid, text, text, text, public.product_status, boolean,
  text, text, numeric, numeric, boolean, integer, text
) from public, anon, authenticated;
grant execute on function public.update_catalog_product_variant(
  uuid, uuid, uuid, uuid, text, text, text, public.product_status, boolean,
  text, text, numeric, numeric, boolean, integer, text
) to service_role;

revoke all on function public.create_product_variant(
  uuid, uuid, text, text, numeric, numeric, integer, integer, text
) from public, anon, authenticated;
grant execute on function public.create_product_variant(
  uuid, uuid, text, text, numeric, numeric, integer, integer, text
) to service_role;

grant delete on public.product_images to service_role;

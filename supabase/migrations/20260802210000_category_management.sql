-- Protected, audited top-level category management.

create function public.create_catalog_category(
  p_actor_id uuid,
  p_slug text,
  p_name text,
  p_description text,
  p_sort_order integer
)
returns table (category_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare created_id uuid;
begin
  if not exists (
    select 1 from public.profiles where id = p_actor_id and role in ('manager', 'admin')
  ) then raise exception 'Manager or administrator access is required'; end if;

  insert into public.categories (slug, name, description, sort_order, is_active)
  values (lower(trim(p_slug)), trim(p_name), nullif(trim(p_description), ''), p_sort_order, true)
  returning id into created_id;

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, new_values, metadata
  ) values (
    p_actor_id, 'category.created', 'category', created_id::text,
    jsonb_build_object(
      'slug', lower(trim(p_slug)), 'name', trim(p_name),
      'description', nullif(trim(p_description), ''), 'sort_order', p_sort_order,
      'is_active', true
    ), jsonb_build_object('source', 'admin_portal')
  );

  return query select created_id;
end;
$$;

create function public.update_catalog_category(
  p_actor_id uuid,
  p_category_id uuid,
  p_slug text,
  p_name text,
  p_description text,
  p_sort_order integer,
  p_is_active boolean
)
returns table (category_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare old_category jsonb;
begin
  if not exists (
    select 1 from public.profiles where id = p_actor_id and role in ('manager', 'admin')
  ) then raise exception 'Manager or administrator access is required'; end if;

  select to_jsonb(categories.*) into old_category
  from public.categories where id = p_category_id and parent_id is null for update;
  if old_category is null then raise exception 'Top-level category not found'; end if;

  if not p_is_active and exists (
    select 1 from public.products
    where category_id = p_category_id and status = 'active'
  ) then
    raise exception 'Archive or move the active products in this category first';
  end if;

  update public.categories set
    slug = lower(trim(p_slug)),
    name = trim(p_name),
    description = nullif(trim(p_description), ''),
    sort_order = p_sort_order,
    is_active = p_is_active
  where id = p_category_id;

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, old_values, new_values, metadata
  ) values (
    p_actor_id, 'category.updated', 'category', p_category_id::text,
    old_category,
    jsonb_build_object(
      'slug', lower(trim(p_slug)), 'name', trim(p_name),
      'description', nullif(trim(p_description), ''), 'sort_order', p_sort_order,
      'is_active', p_is_active
    ), jsonb_build_object('source', 'admin_portal')
  );

  return query select p_category_id;
end;
$$;

revoke all on function public.create_catalog_category(uuid, text, text, text, integer)
  from public, anon, authenticated;
grant execute on function public.create_catalog_category(uuid, text, text, text, integer)
  to service_role;

revoke all on function public.update_catalog_category(uuid, uuid, text, text, text, integer, boolean)
  from public, anon, authenticated;
grant execute on function public.update_catalog_category(uuid, uuid, text, text, text, integer, boolean)
  to service_role;

grant insert, update on public.categories to service_role;

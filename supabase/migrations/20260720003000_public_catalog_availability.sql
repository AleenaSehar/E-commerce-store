-- The public catalog may show sellable availability for active variants only.
-- Exact on-hand, reserved, thresholds, and inactive inventory remain private.

grant select (variant_id, available_quantity) on public.inventory_levels
  to anon, authenticated;

create policy "Public can read active variant availability"
on public.inventory_levels for select
to anon, authenticated
using (
  exists (
    select 1
    from public.product_variants
    join public.products on products.id = product_variants.product_id
    where product_variants.id = inventory_levels.variant_id
      and product_variants.is_active
      and products.status = 'active'
  )
);

comment on column public.inventory_levels.available_quantity is
  'Sellable quantity exposed by the public catalog only for active product variants.';

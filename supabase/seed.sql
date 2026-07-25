-- Reproducible development catalog. Schema changes belong in migrations.

insert into public.categories (id, slug, name, description, sort_order)
values
  ('10000000-0000-4000-8000-000000000001', 'shoes', 'Shoes', 'Everyday comfort and statement styles for every step.', 10),
  ('10000000-0000-4000-8000-000000000002', 'clothes', 'Clothes', 'Versatile wardrobe pieces designed for daily life.', 20),
  ('10000000-0000-4000-8000-000000000003', 'beauty', 'Beauty', 'Simple essentials for a thoughtful self-care routine.', 30)
on conflict (id) do update set
  name = excluded.name,
  description = excluded.description,
  sort_order = excluded.sort_order,
  is_active = true;

insert into public.products (id, category_id, slug, name, description, status)
values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'everyday-runner', 'Everyday Runner', 'A lightweight sneaker made for busy days and long walks.', 'active'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'street-high-top', 'Street High-Top', 'A comfortable high-top with a clean, versatile silhouette.', 'active'),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'essential-tee', 'Essential Tee', 'A soft everyday T-shirt with a relaxed, easy fit.', 'active'),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 'classic-jacket', 'Classic Jacket', 'A lightweight layer designed for changing weather.', 'active'),
  ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000003', 'daily-glow-serum', 'Daily Glow Serum', 'A lightweight serum for a fresh, hydrated finish.', 'active'),
  ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000003', 'soft-tint-balm', 'Soft Tint Balm', 'A moisturizing balm with a subtle, buildable tint.', 'active')
on conflict (id) do update set
  category_id = excluded.category_id,
  name = excluded.name,
  description = excluded.description,
  status = excluded.status;

insert into public.product_variants (id, product_id, sku, name, price, attributes)
values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'SHO-RUN-BASE', 'Standard', 14000.00, '{"icon":"👟"}'),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'SHO-HIT-BASE', 'Standard', 19600.00, '{"icon":"👞"}'),
  ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003', 'CLO-TEE-BASE', 'Standard', 8400.00, '{"icon":"👕"}'),
  ('30000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000004', 'CLO-JKT-BASE', 'Standard', 11200.00, '{"icon":"🧥"}'),
  ('30000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000005', 'BEA-SER-BASE', 'Standard', 5600.00, '{"icon":"🧴"}'),
  ('30000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000006', 'BEA-BLM-BASE', 'Standard', 7000.00, '{"icon":"💄"}')
on conflict (id) do update set
  product_id = excluded.product_id,
  sku = excluded.sku,
  name = excluded.name,
  price = excluded.price,
  attributes = excluded.attributes,
  is_active = true;

insert into public.inventory_levels (variant_id, quantity_on_hand, low_stock_threshold)
values
  ('30000000-0000-4000-8000-000000000001', 20, 5),
  ('30000000-0000-4000-8000-000000000002', 15, 5),
  ('30000000-0000-4000-8000-000000000003', 30, 8),
  ('30000000-0000-4000-8000-000000000004', 18, 5),
  ('30000000-0000-4000-8000-000000000005', 25, 6),
  ('30000000-0000-4000-8000-000000000006', 25, 6)
on conflict (variant_id) do update set
  quantity_on_hand = excluded.quantity_on_hand,
  low_stock_threshold = excluded.low_stock_threshold;

insert into public.stock_movements (
  variant_id,
  movement_type,
  quantity_change,
  quantity_after,
  notes
)
select
  inventory.variant_id,
  'initial'::public.stock_movement_type,
  inventory.quantity_on_hand,
  inventory.quantity_on_hand,
  'Development seed inventory'
from public.inventory_levels as inventory
where not exists (
  select 1
  from public.stock_movements as movement
  where movement.variant_id = inventory.variant_id
    and movement.movement_type = 'initial'
);

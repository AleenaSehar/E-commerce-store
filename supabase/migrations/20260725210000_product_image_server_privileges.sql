-- The trusted API requires explicit privileges because automatic grants for
-- newly exposed tables are disabled in this project.

grant select, insert, update on public.product_images to service_role;

comment on table public.product_images is
  'Product image metadata; browser reads follow RLS and writes are performed only by the trusted API.';

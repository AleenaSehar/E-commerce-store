-- Projects created with "Automatically expose new tables" disabled do not
-- grant table privileges automatically. Give only the trusted server role the
-- operations required by the current admin API. RLS remains unchanged for
-- browser roles, and the secret key must never leave the API environment.

grant select on public.profiles, public.categories, public.products,
  public.product_variants, public.inventory_levels, public.stock_movements,
  public.orders, public.audit_logs
  to service_role;

grant update on public.products to service_role;
grant insert on public.audit_logs to service_role;

comment on table public.audit_logs is
  'Append-only privileged operation history. Direct inserts are restricted to the trusted server role.';

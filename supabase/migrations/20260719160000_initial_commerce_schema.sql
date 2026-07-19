-- Soleil & Sage initial commerce schema.
-- All exposed tables use Row Level Security. Elevated writes are performed by
-- the server API with a Supabase secret key after application authorization.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create type public.app_role as enum (
  'customer',
  'inventory_staff',
  'manager',
  'admin'
);

create type public.product_status as enum (
  'draft',
  'active',
  'archived'
);

create type public.stock_movement_type as enum (
  'initial',
  'purchase',
  'sale',
  'return',
  'adjustment',
  'damage',
  'reservation',
  'release'
);

create type public.order_status as enum (
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'refunded'
);

create type public.payment_status as enum (
  'pending',
  'authorized',
  'paid',
  'failed',
  'refunded',
  'partially_refunded'
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (char_length(full_name) between 1 and 120),
  phone text check (phone is null or char_length(phone) between 7 and 30),
  avatar_path text,
  role public.app_role not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  label text not null default 'Home' check (char_length(label) between 1 and 40),
  recipient_name text not null check (char_length(recipient_name) between 1 and 120),
  phone text not null check (char_length(phone) between 7 and 30),
  line_1 text not null check (char_length(line_1) between 1 and 160),
  line_2 text,
  city text not null check (char_length(city) between 1 and 100),
  region text,
  postal_code text,
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index customer_addresses_one_default_per_user
  on public.customer_addresses (user_id)
  where is_default;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories (id) on delete set null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 80),
  description text,
  is_active boolean not null default true,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (parent_id is null or parent_id <> id)
);

create index categories_parent_id_idx on public.categories (parent_id);
create index categories_active_sort_idx on public.categories (is_active, sort_order);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 160),
  description text not null default '',
  status public.product_status not null default 'draft',
  is_featured boolean not null default false,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index products_category_id_idx on public.products (category_id);
create index products_status_idx on public.products (status);
create index products_featured_idx on public.products (is_featured) where is_featured;

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  sku text not null unique check (char_length(sku) between 2 and 64),
  name text not null check (char_length(name) between 1 and 120),
  price numeric(12, 2) not null check (price >= 0),
  compare_at_price numeric(12, 2),
  attributes jsonb not null default '{}'::jsonb check (jsonb_typeof(attributes) = 'object'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (compare_at_price is null or compare_at_price > price),
  unique (product_id, id)
);

create index product_variants_product_id_idx on public.product_variants (product_id);
create index product_variants_active_idx on public.product_variants (is_active) where is_active;

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  variant_id uuid,
  storage_path text not null check (char_length(storage_path) between 1 and 500),
  alt_text text not null default '' check (char_length(alt_text) <= 180),
  sort_order integer not null default 0 check (sort_order >= 0),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (product_id, variant_id)
    references public.product_variants (product_id, id)
    on delete cascade
);

create index product_images_product_id_idx on public.product_images (product_id, sort_order);
create index product_images_variant_id_idx on public.product_images (variant_id) where variant_id is not null;
create unique index product_images_one_primary_per_product
  on public.product_images (product_id)
  where is_primary and variant_id is null;
create unique index product_images_one_primary_per_variant
  on public.product_images (variant_id)
  where is_primary and variant_id is not null;

create table public.inventory_levels (
  variant_id uuid primary key references public.product_variants (id) on delete cascade,
  quantity_on_hand integer not null default 0 check (quantity_on_hand >= 0),
  quantity_reserved integer not null default 0 check (quantity_reserved >= 0),
  low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0),
  available_quantity integer generated always as (quantity_on_hand - quantity_reserved) stored,
  updated_at timestamptz not null default now(),
  check (quantity_reserved <= quantity_on_hand)
);

create index inventory_levels_low_stock_idx
  on public.inventory_levels (available_quantity, low_stock_threshold);

create table public.stock_movements (
  id bigint primary key generated always as identity,
  variant_id uuid not null references public.product_variants (id) on delete restrict,
  movement_type public.stock_movement_type not null,
  quantity_change integer not null check (quantity_change <> 0),
  quantity_after integer not null check (quantity_after >= 0),
  reference_type text,
  reference_id uuid,
  notes text check (notes is null or char_length(notes) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index stock_movements_variant_created_idx
  on public.stock_movements (variant_id, created_at desc);
create index stock_movements_created_by_idx
  on public.stock_movements (created_by) where created_by is not null;

create sequence public.order_number_sequence start with 1000;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid references public.profiles (id) on delete set null,
  customer_email text not null check (customer_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  status public.order_status not null default 'pending',
  payment_status public.payment_status not null default 'pending',
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  subtotal numeric(12, 2) not null check (subtotal >= 0),
  discount_total numeric(12, 2) not null default 0 check (discount_total >= 0),
  shipping_total numeric(12, 2) not null default 0 check (shipping_total >= 0),
  tax_total numeric(12, 2) not null default 0 check (tax_total >= 0),
  grand_total numeric(12, 2) not null check (grand_total >= 0),
  shipping_address jsonb not null check (jsonb_typeof(shipping_address) = 'object'),
  billing_address jsonb check (billing_address is null or jsonb_typeof(billing_address) = 'object'),
  notes text check (notes is null or char_length(notes) <= 1000),
  placed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (grand_total = subtotal - discount_total + shipping_total + tax_total)
);

create index orders_user_created_idx on public.orders (user_id, created_at desc);
create index orders_status_created_idx on public.orders (status, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  variant_id uuid references public.product_variants (id) on delete set null,
  product_name text not null,
  variant_name text not null,
  sku text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  line_total numeric(12, 2) generated always as (quantity * unit_price) stored,
  created_at timestamptz not null default now()
);

create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_variant_id_idx on public.order_items (variant_id) where variant_id is not null;

create table public.audit_logs (
  id bigint primary key generated always as identity,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (char_length(action) between 1 and 100),
  entity_type text not null check (char_length(entity_type) between 1 and 100),
  entity_id text not null check (char_length(entity_id) between 1 and 160),
  old_values jsonb check (old_values is null or jsonb_typeof(old_values) = 'object'),
  new_values jsonb check (new_values is null or jsonb_typeof(new_values) = 'object'),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);

create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id, created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc) where actor_id is not null;

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create function private.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '')
  );
  return new;
end;
$$;

create function private.has_role(allowed_roles public.app_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = any(allowed_roles)
  );
$$;

create function private.assign_order_number()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.order_number is null or trim(new.order_number) = '' then
    new.order_number = 'SS-' || to_char(now(), 'YYYYMMDD') || '-' ||
      lpad(nextval('public.order_number_sequence')::text, 6, '0');
  end if;
  return new;
end;
$$;

create function private.prevent_immutable_record_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% records are append-only', tg_table_name;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function private.set_updated_at();

create trigger customer_addresses_set_updated_at
before update on public.customer_addresses
for each row execute function private.set_updated_at();

create trigger categories_set_updated_at
before update on public.categories
for each row execute function private.set_updated_at();

create trigger products_set_updated_at
before update on public.products
for each row execute function private.set_updated_at();

create trigger product_variants_set_updated_at
before update on public.product_variants
for each row execute function private.set_updated_at();

create trigger inventory_levels_set_updated_at
before update on public.inventory_levels
for each row execute function private.set_updated_at();

create trigger orders_set_updated_at
before update on public.orders
for each row execute function private.set_updated_at();

create trigger orders_assign_number
before insert on public.orders
for each row execute function private.assign_order_number();

create trigger stock_movements_are_immutable
before update or delete on public.stock_movements
for each row execute function private.prevent_immutable_record_changes();

create trigger audit_logs_are_immutable
before update or delete on public.audit_logs
for each row execute function private.prevent_immutable_record_changes();

create trigger create_profile_after_signup
after insert on auth.users
for each row execute function private.create_profile_for_new_user();

grant usage on schema public to anon, authenticated;
grant usage on schema private to anon, authenticated;
grant execute on function private.has_role(public.app_role[]) to anon, authenticated;

grant select on public.categories, public.products, public.product_variants, public.product_images
  to anon, authenticated;
grant select on public.profiles, public.customer_addresses, public.inventory_levels,
  public.stock_movements, public.orders, public.order_items, public.audit_logs
  to authenticated;
grant insert, update, delete on public.customer_addresses to authenticated;
grant update (full_name, phone, avatar_path) on public.profiles to authenticated;

alter table public.profiles enable row level security;
alter table public.customer_addresses enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.inventory_levels enable row level security;
alter table public.stock_movements enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.audit_logs enable row level security;

create policy "Users can read their own profile"
on public.profiles for select
to authenticated
using (
  id = (select auth.uid())
  or (select private.has_role(array['inventory_staff', 'manager', 'admin']::public.app_role[]))
);

create policy "Users can update their own profile"
on public.profiles for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "Users manage their own addresses"
on public.customer_addresses for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "Staff can read customer addresses"
on public.customer_addresses for select
to authenticated
using ((select private.has_role(array['manager', 'admin']::public.app_role[])));

create policy "Public can read active categories"
on public.categories for select
to anon, authenticated
using (
  is_active
  or (select private.has_role(array['inventory_staff', 'manager', 'admin']::public.app_role[]))
);

create policy "Public can read active products"
on public.products for select
to anon, authenticated
using (
  status = 'active'
  or (select private.has_role(array['inventory_staff', 'manager', 'admin']::public.app_role[]))
);

create policy "Public can read variants of active products"
on public.product_variants for select
to anon, authenticated
using (
  (
    is_active
    and exists (
      select 1 from public.products
      where products.id = product_variants.product_id
        and products.status = 'active'
    )
  )
  or (select private.has_role(array['inventory_staff', 'manager', 'admin']::public.app_role[]))
);

create policy "Public can read images of active products"
on public.product_images for select
to anon, authenticated
using (
  exists (
    select 1 from public.products
    where products.id = product_images.product_id
      and products.status = 'active'
  )
  or (select private.has_role(array['inventory_staff', 'manager', 'admin']::public.app_role[]))
);

create policy "Staff can read inventory"
on public.inventory_levels for select
to authenticated
using ((select private.has_role(array['inventory_staff', 'manager', 'admin']::public.app_role[])));

create policy "Staff can read stock history"
on public.stock_movements for select
to authenticated
using ((select private.has_role(array['inventory_staff', 'manager', 'admin']::public.app_role[])));

create policy "Customers can read their own orders"
on public.orders for select
to authenticated
using (
  user_id = (select auth.uid())
  or (select private.has_role(array['inventory_staff', 'manager', 'admin']::public.app_role[]))
);

create policy "Customers can read their own order items"
on public.order_items for select
to authenticated
using (
  exists (
    select 1 from public.orders
    where orders.id = order_items.order_id
      and orders.user_id = (select auth.uid())
  )
  or (select private.has_role(array['inventory_staff', 'manager', 'admin']::public.app_role[]))
);

create policy "Managers can read audit logs"
on public.audit_logs for select
to authenticated
using ((select private.has_role(array['manager', 'admin']::public.app_role[])));

comment on schema private is 'Internal functions excluded from the generated data API.';
comment on table public.stock_movements is 'Append-only inventory ledger. Corrections use compensating movements.';
comment on table public.audit_logs is 'Append-only record of privileged commerce operations.';
comment on column public.products.metadata is 'Non-critical extensible product metadata; validated domain fields belong in columns.';

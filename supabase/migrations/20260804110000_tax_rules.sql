-- Configurable regional tax rules with immutable order snapshots. The default is 0%.

create table public.tax_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  region text check (region is null or char_length(region) between 1 and 100),
  rate_percent numeric(5, 2) not null check (rate_percent between 0 and 100),
  includes_shipping boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index tax_rules_one_active_region
on public.tax_rules (lower(coalesce(region, '__nationwide__'))) where is_active;

create table public.order_tax_applications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete restrict,
  tax_rule_id uuid not null references public.tax_rules(id) on delete restrict,
  rule_name text not null,
  region text,
  rate_percent numeric(5, 2) not null,
  includes_shipping boolean not null,
  taxable_amount numeric(12, 2) not null check (taxable_amount >= 0),
  tax_amount numeric(12, 2) not null check (tax_amount >= 0),
  created_at timestamptz not null default now()
);

create trigger tax_rules_set_updated_at before update on public.tax_rules
for each row execute function private.set_updated_at();
alter table public.tax_rules enable row level security;
alter table public.order_tax_applications enable row level security;
grant select, insert, update on public.tax_rules to service_role;
grant select, insert on public.order_tax_applications to service_role;

insert into public.tax_rules(name, region, rate_percent, includes_shipping)
values ('Pakistan default tax', null, 0, false);

drop function public.create_checkout_order(uuid, text, jsonb, jsonb, text, text, uuid, text);

create function public.create_checkout_order(
  p_user_id uuid, p_customer_email text, p_items jsonb, p_shipping_address jsonb,
  p_notes text, p_payment_method text, p_checkout_attempt_id uuid, p_discount_code text
)
returns table (
  order_id uuid, order_number text, subtotal numeric, discount_total numeric,
  shipping_total numeric, tax_total numeric, grand_total numeric, payment_method text,
  payment_status public.payment_status, discount_code text, shipping_rule text, tax_rule text
)
language plpgsql security definer set search_path = '' as $$
declare
  created record;
  current_order public.orders%rowtype;
  discount public.discount_codes%rowtype;
  shipping public.shipping_rules%rowtype;
  tax public.tax_rules%rowtype;
  calculated_discount numeric(12, 2);
  calculated_shipping numeric(12, 2);
  calculated_tax numeric(12, 2);
  taxable_base numeric(12, 2);
begin
  select * into created from public.create_checkout_order(
    p_user_id, p_customer_email, p_items, p_shipping_address, p_notes,
    p_payment_method, p_checkout_attempt_id
  );
  select * into current_order from public.orders where id = created.order_id for update;

  if not exists (select 1 from public.order_shipping_applications where order_id = current_order.id) then
    select * into shipping from public.shipping_rules
    where is_active and lower(region) = lower(trim(p_shipping_address ->> 'region')) limit 1;
    if shipping.id is null then select * into shipping from public.shipping_rules where is_active and region is null limit 1; end if;
    if shipping.id is null then raise exception 'Shipping is not configured for this region'; end if;
    calculated_shipping := case when shipping.free_shipping_threshold is not null
      and current_order.subtotal >= shipping.free_shipping_threshold then 0 else shipping.shipping_fee end;
    update public.orders set shipping_total = calculated_shipping,
      grand_total = subtotal - discount_total + calculated_shipping + tax_total
    where id = current_order.id returning * into current_order;
    insert into public.order_shipping_applications(order_id, shipping_rule_id, rule_name, region, shipping_fee, free_shipping_threshold)
    values(current_order.id, shipping.id, shipping.name, shipping.region, calculated_shipping, shipping.free_shipping_threshold);
    insert into public.audit_logs(action, entity_type, entity_id, new_values, metadata)
    values('order.shipping_applied', 'order', current_order.id::text,
      jsonb_build_object('rule', shipping.name, 'region', shipping.region, 'shipping_total', calculated_shipping), jsonb_build_object('source', 'checkout'));
  end if;

  if nullif(upper(trim(p_discount_code)), '') is not null
    and not exists (select 1 from public.discount_redemptions where order_id = current_order.id) then
    select * into discount from public.discount_codes where code = upper(trim(p_discount_code)) for update;
    if discount.id is null or not discount.is_active then raise exception 'This discount code is not available'; end if;
    if discount.starts_at is not null and now() < discount.starts_at then raise exception 'This discount code is not active yet'; end if;
    if discount.ends_at is not null and now() >= discount.ends_at then raise exception 'This discount code has expired'; end if;
    if discount.usage_limit is not null and discount.usage_count >= discount.usage_limit then raise exception 'This discount code has reached its usage limit'; end if;
    if current_order.subtotal < discount.minimum_subtotal then raise exception 'This order does not meet the discount minimum of PKR %', discount.minimum_subtotal; end if;
    calculated_discount := case when discount.discount_type = 'percentage'
      then round(current_order.subtotal * discount.discount_value / 100, 2) else discount.discount_value end;
    if discount.maximum_discount is not null then calculated_discount := least(calculated_discount, discount.maximum_discount); end if;
    calculated_discount := least(calculated_discount, current_order.subtotal);
    update public.orders set discount_total = calculated_discount,
      grand_total = subtotal - calculated_discount + shipping_total + tax_total
    where id = current_order.id returning * into current_order;
    insert into public.discount_redemptions(discount_id, order_id, customer_email, discount_amount)
    values(discount.id, current_order.id, lower(trim(p_customer_email)), calculated_discount);
    update public.discount_codes set usage_count = usage_count + 1 where id = discount.id;
    insert into public.audit_logs(action, entity_type, entity_id, new_values, metadata)
    values('order.discount_applied', 'order', current_order.id::text,
      jsonb_build_object('code', discount.code, 'discount_total', calculated_discount), jsonb_build_object('source', 'checkout'));
  end if;

  select * into current_order from public.orders where id = current_order.id;
  if not exists (select 1 from public.order_tax_applications where order_id = current_order.id) then
    select * into tax from public.tax_rules
    where is_active and lower(region) = lower(trim(p_shipping_address ->> 'region')) limit 1;
    if tax.id is null then select * into tax from public.tax_rules where is_active and region is null limit 1; end if;
    if tax.id is not null then
      taxable_base := current_order.subtotal - current_order.discount_total
        + case when tax.includes_shipping then current_order.shipping_total else 0 end;
      calculated_tax := round(taxable_base * tax.rate_percent / 100, 2);
      update public.orders set tax_total = calculated_tax,
        grand_total = subtotal - discount_total + shipping_total + calculated_tax
      where id = current_order.id returning * into current_order;
      insert into public.order_tax_applications(order_id, tax_rule_id, rule_name, region, rate_percent, includes_shipping, taxable_amount, tax_amount)
      values(current_order.id, tax.id, tax.name, tax.region, tax.rate_percent, tax.includes_shipping, taxable_base, calculated_tax);
      insert into public.audit_logs(action, entity_type, entity_id, new_values, metadata)
      values('order.tax_applied', 'order', current_order.id::text,
        jsonb_build_object('rule', tax.name, 'rate_percent', tax.rate_percent, 'taxable_amount', taxable_base, 'tax_total', calculated_tax), jsonb_build_object('source', 'checkout'));
    end if;
  end if;

  select * into current_order from public.orders where id = current_order.id;
  return query select current_order.id, current_order.order_number, current_order.subtotal,
    current_order.discount_total, current_order.shipping_total, current_order.tax_total,
    current_order.grand_total, current_order.payment_method, current_order.payment_status,
    (select dc.code from public.discount_redemptions dr join public.discount_codes dc on dc.id = dr.discount_id where dr.order_id = current_order.id),
    (select osa.rule_name from public.order_shipping_applications osa where osa.order_id = current_order.id),
    (select ota.rule_name from public.order_tax_applications ota where ota.order_id = current_order.id);
end;
$$;

revoke all on function public.create_checkout_order(uuid,text,jsonb,jsonb,text,text,uuid,text)
from public, anon, authenticated;
grant execute on function public.create_checkout_order(uuid,text,jsonb,jsonb,text,text,uuid,text)
to service_role;

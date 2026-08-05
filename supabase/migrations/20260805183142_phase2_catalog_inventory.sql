-- Phase 2: catalog, vehicles, inventory

-- ---------------------------------------------------------------------------
-- 1. Reference / catalog tables
-- ---------------------------------------------------------------------------

create table public.units_of_measure (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  name        text not null unique,
  description text,
  is_active   boolean not null default true,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger set_units_of_measure_updated_at
  before update on public.units_of_measure
  for each row execute function public.set_updated_at();

create table public.brands (
  id             uuid primary key default gen_random_uuid(),
  name           text not null unique,
  slug           text not null unique,
  logo_url       text,
  country_origin char(2),
  is_active      boolean not null default true,
  deleted_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create trigger set_brands_updated_at
  before update on public.brands
  for each row execute function public.set_updated_at();

create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  parent_id   uuid references public.categories(id) on delete restrict,
  name        text not null unique,
  slug        text not null unique,
  description text,
  sort_order  smallint not null default 0,
  is_active   boolean not null default true,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger set_categories_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

create table public.tax_rates (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  name        text not null,
  rate        numeric(8,4) not null default 0,
  treatment   text not null check (treatment in ('standard', 'zero_rated', 'exempt')),
  is_active   boolean not null default true,
  is_default  boolean not null default false,
  version     int not null default 1,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint chk_tax_rate_range check (rate >= 0 and rate <= 100),
  constraint chk_tax_treatment_rate check (
    (treatment = 'standard' and rate > 0) or
    (treatment in ('zero_rated', 'exempt') and rate = 0)
  )
);

create unique index uq_active_default_tax_rate on public.tax_rates (is_default)
  where is_default = true and is_active = true and deleted_at is null;

create trigger set_tax_rates_updated_at
  before update on public.tax_rates
  for each row execute function public.set_updated_at();

create table public.products (
  id            uuid primary key default gen_random_uuid(),
  category_id   uuid not null references public.categories(id) on delete restrict,
  brand_id      uuid references public.brands(id) on delete set null,
  uom_id        uuid not null references public.units_of_measure(id) on delete restrict,
  tax_rate_id   uuid not null references public.tax_rates(id) on delete restrict,
  sku           text not null unique,
  name          text not null,
  description   text,
  part_number   text,
  cost_price    numeric(12,4) not null default 0,
  selling_price numeric(12,4) not null default 0,
  is_serialized boolean not null default false,
  is_active     boolean not null default true,
  deleted_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index idx_products_name on public.products (name);
create index idx_products_sku on public.products (sku) where deleted_at is null;
create index idx_products_part_number on public.products (part_number) where part_number is not null;
create index idx_products_active on public.products (is_active, deleted_at) where deleted_at is null;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_trgm') then
    execute 'create index idx_products_name_trgm on public.products using gin (name gin_trgm_ops)';
  end if;
end;
$$;

create trigger set_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

create table public.product_variants (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references public.products(id) on delete cascade,
  variant_sku   text not null unique,
  variant_name  text,
  attributes    jsonb,
  cost_price    numeric(12,4),
  selling_price numeric(12,4),
  is_active     boolean not null default true,
  deleted_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index idx_pv_product_active on public.product_variants (product_id, deleted_at, is_active);
create index idx_pv_attributes_gin on public.product_variants using gin (attributes);

create trigger set_product_variants_updated_at
  before update on public.product_variants
  for each row execute function public.set_updated_at();

create table public.product_barcodes (
  id                 uuid primary key default gen_random_uuid(),
  product_variant_id uuid not null references public.product_variants(id) on delete cascade,
  barcode            text not null unique,
  is_primary         boolean not null default false,
  is_active          boolean not null default true,
  deleted_at         timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index idx_product_barcodes_lookup on public.product_barcodes (barcode)
  where is_active = true and deleted_at is null;

create trigger set_product_barcodes_updated_at
  before update on public.product_barcodes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. Vehicles
-- ---------------------------------------------------------------------------

create table public.vehicle_makes (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  slug       text not null unique,
  is_active  boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_vehicle_makes_updated_at
  before update on public.vehicle_makes
  for each row execute function public.set_updated_at();

create table public.vehicle_models (
  id         uuid primary key default gen_random_uuid(),
  make_id    uuid not null references public.vehicle_makes(id) on delete restrict,
  name       text not null,
  slug       text not null,
  is_active  boolean not null default true,
  deleted_at timestamptz,
  constraint uq_vehicle_model_make_name unique (make_id, name),
  constraint uq_vehicle_model_make_slug unique (make_id, slug)
);

create table public.product_vehicle_fitments (
  id               uuid primary key default gen_random_uuid(),
  product_id       uuid not null references public.products(id) on delete cascade,
  vehicle_model_id uuid references public.vehicle_models(id) on delete restrict,
  year_range       text,
  fitment_notes    text,
  is_active        boolean not null default true,
  deleted_at       timestamptz,
  constraint uq_product_vehicle_fitment unique (product_id, vehicle_model_id, year_range)
);

create index idx_fitment_model_product on public.product_vehicle_fitments (vehicle_model_id, product_id);

-- ---------------------------------------------------------------------------
-- 3. Inventory
-- ---------------------------------------------------------------------------

create table public.warehouses (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique,
  name            text not null,
  address         text,
  city            text,
  is_pos_location boolean not null default true,
  is_active       boolean not null default true,
  is_default      boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create unique index uq_default_pos_warehouse on public.warehouses (is_default)
  where is_default = true and is_active = true and is_pos_location = true;

create trigger set_warehouses_updated_at
  before update on public.warehouses
  for each row execute function public.set_updated_at();

create table public.inventory_stock (
  id                 uuid primary key default gen_random_uuid(),
  product_variant_id uuid not null references public.product_variants(id) on delete restrict,
  warehouse_id       uuid not null references public.warehouses(id) on delete restrict,
  qty_on_hand        numeric(12,4) not null default 0,
  qty_reserved       numeric(12,4) not null default 0,
  reorder_point      numeric(12,4) not null default 0,
  reorder_qty        numeric(12,4) not null default 0,
  max_stock_level    numeric(12,4),
  avg_cost           numeric(14,6) not null default 0,
  last_counted_at    timestamptz,
  updated_at         timestamptz not null default now(),
  constraint uq_inventory_stock_variant_warehouse unique (product_variant_id, warehouse_id),
  constraint chk_stock_qty_non_negative check (qty_on_hand >= 0 and qty_reserved >= 0)
);

create index idx_inventory_stock_variant_wh on public.inventory_stock (product_variant_id, warehouse_id);
create index idx_inventory_low_stock on public.inventory_stock (qty_on_hand)
  where qty_on_hand <= reorder_point;

create table public.stock_movements (
  id                 uuid primary key default gen_random_uuid(),
  product_variant_id uuid not null references public.product_variants(id) on delete restrict,
  warehouse_id       uuid not null references public.warehouses(id) on delete restrict,
  movement_type      text not null,
  reference_type     text not null,
  reference_id       uuid,
  qty_before         numeric(12,4) not null,
  qty_change         numeric(12,4) not null,
  qty_after          numeric(12,4) not null,
  unit_cost          numeric(14,6),
  notes              text,
  performed_by_id    uuid references public.profiles(id) on delete restrict,
  created_at         timestamptz not null default now()
);

create index idx_stk_mov_prod_date on public.stock_movements (product_variant_id, warehouse_id, created_at desc);
create index idx_stock_movements_ref on public.stock_movements (reference_type, reference_id);
create index idx_stock_movements_type on public.stock_movements (movement_type);

create table public.stock_adjustments (
  id                 uuid primary key default gen_random_uuid(),
  product_variant_id uuid not null references public.product_variants(id) on delete restrict,
  warehouse_id       uuid not null references public.warehouses(id) on delete restrict,
  adjustment_type    text not null check (adjustment_type in ('add', 'subtract')),
  quantity           numeric(12,4) not null check (quantity > 0),
  reason             text not null,
  notes              text,
  performed_by_id    uuid not null references public.profiles(id) on delete restrict,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create trigger set_stock_adjustments_updated_at
  before update on public.stock_adjustments
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Cost visibility views
-- ---------------------------------------------------------------------------

create or replace function public.jwt_can_see_cost()
returns boolean
language sql
stable
as $$
  select
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:cost' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(
            auth.jwt()->'app_metadata'->'permissions',
            auth.jwt()->'permissions',
            '[]'::jsonb
          )
        )
      )
    );
$$;

create view public.products_with_cost_guard
with (security_invoker = true)
as
select
  p.id,
  p.category_id,
  p.brand_id,
  p.uom_id,
  p.tax_rate_id,
  p.sku,
  p.name,
  p.description,
  p.part_number,
  case when public.jwt_can_see_cost() then p.cost_price else null end as cost_price,
  p.selling_price,
  p.is_serialized,
  p.is_active,
  p.deleted_at,
  p.created_at,
  p.updated_at
from public.products p;

create view public.inventory_stock_list
with (security_invoker = true)
as
select
  s.id,
  s.product_variant_id,
  s.warehouse_id,
  s.qty_on_hand,
  s.qty_reserved,
  s.reorder_point,
  s.reorder_qty,
  s.max_stock_level,
  case when public.jwt_can_see_cost() then s.avg_cost else null end as avg_cost,
  s.last_counted_at,
  s.updated_at
from public.inventory_stock s;

-- ---------------------------------------------------------------------------
-- 5. Functions / triggers
-- ---------------------------------------------------------------------------

create or replace function public.create_stock_on_variant_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _warehouse_id uuid;
begin
  select id into _warehouse_id
  from public.warehouses
  where is_default = true
    and is_active = true
    and is_pos_location = true
  limit 1;

  if _warehouse_id is not null then
    insert into public.inventory_stock (product_variant_id, warehouse_id)
    values (new.id, _warehouse_id)
    on conflict (product_variant_id, warehouse_id) do nothing;
  end if;

  return new;
end;
$$;

revoke all on function public.create_stock_on_variant_insert() from public;

create trigger trg_create_stock_on_variant_insert
  after insert on public.product_variants
  for each row execute function public.create_stock_on_variant_insert();

create or replace function public.adjust_stock(
  _variant_id uuid,
  _warehouse_id uuid,
  _qty_change numeric,
  _reason text,
  _performed_by uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  _stock          public.inventory_stock%rowtype;
  _new_qty        numeric(12,4);
  _adj_type       text;
  _adj_qty        numeric(12,4);
  _adjustment_id  uuid;
begin
  if _qty_change = 0 then
    raise exception 'qty_change_must_not_be_zero';
  end if;

  select * into _stock
  from public.inventory_stock
  where product_variant_id = _variant_id
    and warehouse_id = _warehouse_id
  for update;

  if not found then
    raise exception 'stock_row_not_found';
  end if;

  _new_qty := _stock.qty_on_hand + _qty_change;

  if _new_qty < 0 then
    raise exception 'insufficient_stock';
  end if;

  update public.inventory_stock
  set qty_on_hand = _new_qty,
      updated_at = now()
  where id = _stock.id;

  if _qty_change > 0 then
    _adj_type := 'add';
    _adj_qty := _qty_change;
  else
    _adj_type := 'subtract';
    _adj_qty := abs(_qty_change);
  end if;

  insert into public.stock_adjustments (
    product_variant_id,
    warehouse_id,
    adjustment_type,
    quantity,
    reason,
    performed_by_id
  )
  values (
    _variant_id,
    _warehouse_id,
    _adj_type,
    _adj_qty,
    _reason,
    _performed_by
  )
  returning id into _adjustment_id;

  insert into public.stock_movements (
    product_variant_id,
    warehouse_id,
    movement_type,
    reference_type,
    reference_id,
    qty_before,
    qty_change,
    qty_after,
    unit_cost,
    performed_by_id
  )
  values (
    _variant_id,
    _warehouse_id,
    'ADJUSTMENT',
    'stock_adjustment',
    _adjustment_id,
    _stock.qty_on_hand,
    _qty_change,
    _new_qty,
    _stock.avg_cost,
    _performed_by
  );

  return jsonb_build_object(
    'qty_on_hand', _new_qty,
    'qty_change', _qty_change
  );
end;
$$;

revoke all on function public.adjust_stock(uuid, uuid, numeric, text, uuid) from public;
revoke all on function public.adjust_stock(uuid, uuid, numeric, text, uuid) from anon;
revoke all on function public.adjust_stock(uuid, uuid, numeric, text, uuid) from authenticated;
grant execute on function public.adjust_stock(uuid, uuid, numeric, text, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 6. Row Level Security
-- ---------------------------------------------------------------------------

alter table public.units_of_measure enable row level security;
alter table public.brands enable row level security;
alter table public.categories enable row level security;
alter table public.tax_rates enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_barcodes enable row level security;
alter table public.vehicle_makes enable row level security;
alter table public.vehicle_models enable row level security;
alter table public.product_vehicle_fitments enable row level security;
alter table public.warehouses enable row level security;
alter table public.inventory_stock enable row level security;
alter table public.stock_movements enable row level security;
alter table public.stock_adjustments enable row level security;

-- units_of_measure
create policy "units_of_measure_select"
  on public.units_of_measure
  for select
  to authenticated
  using (
    deleted_at is null
    and (
      coalesce(
        auth.jwt()->>'user_role',
        auth.jwt()->'app_metadata'->>'user_role',
        ''
      ) in ('admin', 'superadmin')
      or 'products:read' = any (
        array(
          select jsonb_array_elements_text(
            coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
          )
        )
      )
    )
  );

create policy "units_of_measure_write"
  on public.units_of_measure
  for all
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  )
  with check (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  );

-- brands
create policy "brands_select"
  on public.brands
  for select
  to authenticated
  using (
    deleted_at is null
    and (
      coalesce(
        auth.jwt()->>'user_role',
        auth.jwt()->'app_metadata'->>'user_role',
        ''
      ) in ('admin', 'superadmin')
      or 'products:read' = any (
        array(
          select jsonb_array_elements_text(
            coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
          )
        )
      )
    )
  );

create policy "brands_write"
  on public.brands
  for all
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  )
  with check (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  );

-- categories
create policy "categories_select"
  on public.categories
  for select
  to authenticated
  using (
    deleted_at is null
    and (
      coalesce(
        auth.jwt()->>'user_role',
        auth.jwt()->'app_metadata'->>'user_role',
        ''
      ) in ('admin', 'superadmin')
      or 'products:read' = any (
        array(
          select jsonb_array_elements_text(
            coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
          )
        )
      )
    )
  );

create policy "categories_write"
  on public.categories
  for all
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  )
  with check (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  );

-- tax_rates
create policy "tax_rates_select"
  on public.tax_rates
  for select
  to authenticated
  using (
    deleted_at is null
    and (
      coalesce(
        auth.jwt()->>'user_role',
        auth.jwt()->'app_metadata'->>'user_role',
        ''
      ) in ('admin', 'superadmin')
      or 'tax_rates:read' = any (
        array(
          select jsonb_array_elements_text(
            coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
          )
        )
      )
    )
  );

create policy "tax_rates_write"
  on public.tax_rates
  for all
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'tax_rates:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  )
  with check (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'tax_rates:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  );

-- products
create policy "products_select"
  on public.products
  for select
  to authenticated
  using (
    deleted_at is null
    and (
      coalesce(
        auth.jwt()->>'user_role',
        auth.jwt()->'app_metadata'->>'user_role',
        ''
      ) in ('admin', 'superadmin')
      or 'products:read' = any (
        array(
          select jsonb_array_elements_text(
            coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
          )
        )
      )
    )
  );

create policy "products_write"
  on public.products
  for all
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  )
  with check (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  );

-- product_variants
create policy "product_variants_select"
  on public.product_variants
  for select
  to authenticated
  using (
    deleted_at is null
    and (
      coalesce(
        auth.jwt()->>'user_role',
        auth.jwt()->'app_metadata'->>'user_role',
        ''
      ) in ('admin', 'superadmin')
      or 'products:read' = any (
        array(
          select jsonb_array_elements_text(
            coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
          )
        )
      )
    )
  );

create policy "product_variants_write"
  on public.product_variants
  for all
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  )
  with check (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  );

-- product_barcodes
create policy "product_barcodes_select"
  on public.product_barcodes
  for select
  to authenticated
  using (
    deleted_at is null
    and (
      coalesce(
        auth.jwt()->>'user_role',
        auth.jwt()->'app_metadata'->>'user_role',
        ''
      ) in ('admin', 'superadmin')
      or 'products:read' = any (
        array(
          select jsonb_array_elements_text(
            coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
          )
        )
      )
    )
  );

create policy "product_barcodes_write"
  on public.product_barcodes
  for all
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  )
  with check (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  );

-- vehicle_makes
create policy "vehicle_makes_select"
  on public.vehicle_makes
  for select
  to authenticated
  using (
    deleted_at is null
    and (
      coalesce(
        auth.jwt()->>'user_role',
        auth.jwt()->'app_metadata'->>'user_role',
        ''
      ) in ('admin', 'superadmin')
      or 'products:read' = any (
        array(
          select jsonb_array_elements_text(
            coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
          )
        )
      )
    )
  );

create policy "vehicle_makes_write"
  on public.vehicle_makes
  for all
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  )
  with check (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  );

-- vehicle_models
create policy "vehicle_models_select"
  on public.vehicle_models
  for select
  to authenticated
  using (
    deleted_at is null
    and (
      coalesce(
        auth.jwt()->>'user_role',
        auth.jwt()->'app_metadata'->>'user_role',
        ''
      ) in ('admin', 'superadmin')
      or 'products:read' = any (
        array(
          select jsonb_array_elements_text(
            coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
          )
        )
      )
    )
  );

create policy "vehicle_models_write"
  on public.vehicle_models
  for all
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  )
  with check (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  );

-- product_vehicle_fitments
create policy "product_vehicle_fitments_select"
  on public.product_vehicle_fitments
  for select
  to authenticated
  using (
    deleted_at is null
    and (
      coalesce(
        auth.jwt()->>'user_role',
        auth.jwt()->'app_metadata'->>'user_role',
        ''
      ) in ('admin', 'superadmin')
      or 'products:read' = any (
        array(
          select jsonb_array_elements_text(
            coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
          )
        )
      )
    )
  );

create policy "product_vehicle_fitments_write"
  on public.product_vehicle_fitments
  for all
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  )
  with check (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'products:write' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  );

-- warehouses
create policy "warehouses_select"
  on public.warehouses
  for select
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'inventory:read' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
    or 'products:read' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  );

create policy "warehouses_write"
  on public.warehouses
  for all
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
  )
  with check (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
  );

-- inventory_stock
create policy "inventory_stock_select"
  on public.inventory_stock
  for select
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'inventory:read' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  );

-- stock_movements (read only for authenticated)
create policy "stock_movements_select"
  on public.stock_movements
  for select
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'inventory:read' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  );

-- stock_adjustments (read only for authenticated; writes via RPC)
create policy "stock_adjustments_select"
  on public.stock_adjustments
  for select
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'inventory:read' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 7. GRANTS
-- ---------------------------------------------------------------------------

grant select, insert, update, delete on table public.units_of_measure to authenticated;
grant select, insert, update, delete on table public.brands to authenticated;
grant select, insert, update, delete on table public.categories to authenticated;
grant select, insert, update, delete on table public.tax_rates to authenticated;
grant select, insert, update, delete on table public.products to authenticated;
grant select, insert, update, delete on table public.product_variants to authenticated;
grant select, insert, update, delete on table public.product_barcodes to authenticated;
grant select, insert, update, delete on table public.vehicle_makes to authenticated;
grant select, insert, update, delete on table public.vehicle_models to authenticated;
grant select, insert, update, delete on table public.product_vehicle_fitments to authenticated;
grant select, insert, update, delete on table public.warehouses to authenticated;
grant select on table public.inventory_stock to authenticated;
grant select on table public.stock_movements to authenticated;
grant select on table public.stock_adjustments to authenticated;

grant select on public.products_with_cost_guard to authenticated;
grant select on public.inventory_stock_list to authenticated;

grant all on table public.units_of_measure to service_role;
grant all on table public.brands to service_role;
grant all on table public.categories to service_role;
grant all on table public.tax_rates to service_role;
grant all on table public.products to service_role;
grant all on table public.product_variants to service_role;
grant all on table public.product_barcodes to service_role;
grant all on table public.vehicle_makes to service_role;
grant all on table public.vehicle_models to service_role;
grant all on table public.product_vehicle_fitments to service_role;
grant all on table public.warehouses to service_role;
grant all on table public.inventory_stock to service_role;
grant all on table public.stock_movements to service_role;
grant all on table public.stock_adjustments to service_role;

-- ---------------------------------------------------------------------------
-- 8. Seed bootstrap data
-- ---------------------------------------------------------------------------

insert into public.units_of_measure (code, name, description) values
  ('PCS', 'Piece', 'Single unit'),
  ('SET', 'Set', 'Kit or set of parts'),
  ('BOX', 'Box', 'Boxed quantity'),
  ('LTR', 'Liter', 'Liquid volume liter');

insert into public.tax_rates (code, name, rate, treatment, is_default) values
  ('NO_TAX', 'No Tax', 0, 'exempt', true),
  ('VAT_12', 'VAT 12%', 12, 'standard', false);

insert into public.warehouses (code, name, is_pos_location, is_active, is_default) values
  ('MAIN', 'Main Warehouse', true, true, true);

insert into public.categories (name, slug, description, sort_order) values
  ('Oils', 'oils', 'Engine and gear oils', 1),
  ('Brakes', 'brakes', 'Brake pads, discs, and fluids', 2),
  ('Filters', 'filters', 'Oil, air, and fuel filters', 3);

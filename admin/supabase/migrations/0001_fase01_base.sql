-- NV Coffe Admin · Fase 01 · Esquema base para Supabase (PostgreSQL 15+)
-- Cubre: usuarios y roles, productos, recetas, inventario (kardex), ventas/POS y caja.
-- Pensado como SaaS: todas las tablas llevan business_id (multi-negocio) y branch_id cuando aplica.
-- Las operaciones sensibles (registrar venta, anular, cerrar caja) se hacen con funciones en el
-- servidor para que el stock y los montos no dependan del navegador.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- tipos
create type app_role as enum ('superadmin','propietario','gerente','cajero','barista','cocinero','mesero','almacenista','contador','marketing','repartidor');
create type unit_kind as enum ('g','ml','ud');
create type movement_kind as enum ('entrada','venta','ajuste','merma','anulacion','transferencia');
create type payment_method as enum ('efectivo','tarjeta','yape','plin','transferencia');
create type order_kind as enum ('local','llevar','delivery');
create type doc_kind as enum ('ticket','boleta','factura');
create type sale_status as enum ('completada','anulada');
create type cash_status as enum ('abierta','cerrada');

-- ---------------------------------------------------------------- negocio y personas
create table businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  ruc text,
  currency char(3) not null default 'PEN',
  created_at timestamptz not null default now()
);

create table branches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null,
  address text,
  created_at timestamptz not null default now()
);

-- Un perfil por usuario de Supabase Auth
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  business_id uuid not null references businesses(id) on delete cascade,
  branch_id uuid references branches(id),
  full_name text not null,
  role app_role not null default 'cajero',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- catálogo
create table categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null,
  parent_id uuid references categories(id),
  sort int not null default 0
);

create table ingredients (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null,
  unit unit_kind not null,
  category text,
  cost_per_unit numeric(12,6) not null default 0 check (cost_per_unit >= 0), -- costo promedio ponderado por g/ml/ud
  min_stock numeric(14,3) not null default 0,
  created_at timestamptz not null default now()
);

-- Stock por sucursal / ubicación
create table stock (
  ingredient_id uuid not null references ingredients(id) on delete cascade,
  branch_id uuid not null references branches(id) on delete cascade,
  location text not null default 'Almacén principal',
  qty numeric(14,3) not null default 0,
  primary key (ingredient_id, branch_id, location)
);

create table lots (
  id uuid primary key default gen_random_uuid(),
  ingredient_id uuid not null references ingredients(id) on delete cascade,
  branch_id uuid not null references branches(id),
  code text,
  qty numeric(14,3) not null,
  expires_at date,
  received_at timestamptz not null default now()
);

create table products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  category_id uuid references categories(id),
  name text not null,
  description text,
  image_url text,
  price numeric(10,2) not null check (price >= 0),
  other_cost numeric(10,2) not null default 0,
  allergens text[] not null default '{}',
  active boolean not null default true,
  online boolean not null default false,
  available_from time,
  available_to time,
  created_at timestamptz not null default now()
);

create table product_sizes (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  name text not null,
  price_delta numeric(10,2) not null default 0,
  factor numeric(6,3) not null default 1 check (factor > 0),
  sort int not null default 0
);

create table extras (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null,
  price numeric(10,2) not null default 0
);

create table product_extras (
  product_id uuid references products(id) on delete cascade,
  extra_id uuid references extras(id) on delete cascade,
  primary key (product_id, extra_id)
);

-- Receta base (tamaño factor 1). g y ml se escalan por tamaño; ud no.
create table recipe_lines (
  product_id uuid not null references products(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id),
  qty numeric(12,3) not null check (qty > 0),
  primary key (product_id, ingredient_id)
);

create table extra_recipe_lines (
  extra_id uuid not null references extras(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id),
  qty numeric(12,3) not null check (qty > 0),
  primary key (extra_id, ingredient_id)
);

create table coupons (
  code text not null,
  business_id uuid not null references businesses(id) on delete cascade,
  kind text not null check (kind in ('percent','amount')),
  value numeric(10,2) not null,
  valid_from timestamptz,
  valid_to timestamptz,
  active boolean not null default true,
  primary key (business_id, code)
);

-- ---------------------------------------------------------------- caja
create table cash_sessions (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id),
  opened_by uuid not null references profiles(id),
  opened_at timestamptz not null default now(),
  opening_amount numeric(10,2) not null check (opening_amount >= 0),
  closed_by uuid references profiles(id),
  closed_at timestamptz,
  expected_cash numeric(10,2),
  counted_cash numeric(10,2),
  difference numeric(10,2),
  note text,
  status cash_status not null default 'abierta'
);
-- Solo una caja abierta por sucursal
create unique index one_open_cash_per_branch on cash_sessions(branch_id) where status = 'abierta';

create table cash_movements (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references cash_sessions(id) on delete cascade,
  kind text not null check (kind in ('ingreso','egreso')),
  amount numeric(10,2) not null check (amount > 0),
  reason text not null,
  user_id uuid not null references profiles(id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- ventas
create table sales (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id),
  number bigint generated always as identity,
  session_id uuid references cash_sessions(id),
  cashier_id uuid not null references profiles(id),
  order_type order_kind not null,
  table_label text,
  customer text,
  doc_type doc_kind not null,
  doc_number text,
  subtotal numeric(10,2) not null,
  discount numeric(10,2) not null default 0,
  coupon text,
  total numeric(10,2) not null,
  cost numeric(10,2) not null,
  change_given numeric(10,2) not null default 0,
  status sale_status not null default 'completada',
  void_reason text,
  voided_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create index sales_branch_date on sales(branch_id, created_at desc);

create table sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references sales(id) on delete cascade,
  product_id uuid not null references products(id),
  size_id uuid references product_sizes(id),
  extra_ids uuid[] not null default '{}',
  name text not null,
  qty int not null check (qty > 0),
  unit_price numeric(10,2) not null,
  unit_cost numeric(10,2) not null,
  note text
);

-- Nunca se guardan datos de tarjeta: solo el método y, si aplica, la referencia del POS/billetera.
create table sale_payments (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references sales(id) on delete cascade,
  method payment_method not null,
  amount numeric(10,2) not null check (amount > 0),
  reference text
);

-- ---------------------------------------------------------------- kardex
create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id),
  ingredient_id uuid not null references ingredients(id),
  kind movement_kind not null,
  qty numeric(14,3) not null,            -- + entra, − sale
  unit_cost numeric(12,6) not null,
  balance numeric(14,3) not null,
  ref text,
  note text,
  user_id uuid references profiles(id),
  created_at timestamptz not null default now()
);
create index stock_movements_ing_date on stock_movements(ingredient_id, created_at desc);

-- ---------------------------------------------------------------- auditoría
create table audit_log (
  id bigint generated always as identity primary key,
  business_id uuid not null,
  user_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  data jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- helpers de seguridad
create or replace function my_business() returns uuid language sql stable security definer set search_path = public as $$
  select business_id from profiles where id = auth.uid() and active
$$;

create or replace function my_role() returns app_role language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and active
$$;

create or replace function has_role(variadic roles app_role[]) returns boolean language sql stable as $$
  select my_role() = 'superadmin' or my_role() = any(roles)
$$;

-- ---------------------------------------------------------------- RLS
alter table businesses enable row level security;
alter table branches enable row level security;
alter table profiles enable row level security;
alter table categories enable row level security;
alter table ingredients enable row level security;
alter table stock enable row level security;
alter table lots enable row level security;
alter table products enable row level security;
alter table product_sizes enable row level security;
alter table extras enable row level security;
alter table product_extras enable row level security;
alter table recipe_lines enable row level security;
alter table extra_recipe_lines enable row level security;
alter table coupons enable row level security;
alter table cash_sessions enable row level security;
alter table cash_movements enable row level security;
alter table sales enable row level security;
alter table sale_items enable row level security;
alter table sale_payments enable row level security;
alter table stock_movements enable row level security;
alter table audit_log enable row level security;

-- Lectura: cualquier empleado activo ve los datos de su negocio
create policy read_business on businesses for select using (id = my_business());
create policy read_branches on branches for select using (business_id = my_business());
create policy read_profiles on profiles for select using (business_id = my_business());
create policy read_categories on categories for select using (business_id = my_business());
create policy read_ingredients on ingredients for select using (business_id = my_business());
create policy read_products on products for select using (business_id = my_business());
create policy read_extras on extras for select using (business_id = my_business());
create policy read_coupons on coupons for select using (business_id = my_business());
create policy read_sizes on product_sizes for select using (exists (select 1 from products p where p.id = product_id and p.business_id = my_business()));
create policy read_pextras on product_extras for select using (exists (select 1 from products p where p.id = product_id and p.business_id = my_business()));
create policy read_recipes on recipe_lines for select using (exists (select 1 from products p where p.id = product_id and p.business_id = my_business()));
create policy read_xrecipes on extra_recipe_lines for select using (exists (select 1 from extras x where x.id = extra_id and x.business_id = my_business()));
create policy read_stock on stock for select using (exists (select 1 from branches b where b.id = branch_id and b.business_id = my_business()));
create policy read_lots on lots for select using (exists (select 1 from branches b where b.id = branch_id and b.business_id = my_business()));
create policy read_movements on stock_movements for select using (exists (select 1 from branches b where b.id = branch_id and b.business_id = my_business()));
create policy read_cash on cash_sessions for select using (exists (select 1 from branches b where b.id = branch_id and b.business_id = my_business()) and has_role('propietario','gerente','cajero','contador'));
create policy read_cash_mv on cash_movements for select using (exists (select 1 from cash_sessions c join branches b on b.id = c.branch_id where c.id = session_id and b.business_id = my_business()) and has_role('propietario','gerente','cajero','contador'));
create policy read_sales on sales for select using (exists (select 1 from branches b where b.id = branch_id and b.business_id = my_business()));
create policy read_sale_items on sale_items for select using (exists (select 1 from sales s join branches b on b.id = s.branch_id where s.id = sale_id and b.business_id = my_business()));
create policy read_sale_pay on sale_payments for select using (exists (select 1 from sales s join branches b on b.id = s.branch_id where s.id = sale_id and b.business_id = my_business()));
create policy read_audit on audit_log for select using (business_id = my_business() and has_role('propietario'));

-- Escritura directa solo para catálogo e insumos (por rol). Ventas, kardex y caja: solo vía funciones.
create policy write_products on products for all using (business_id = my_business() and has_role('propietario','gerente')) with check (business_id = my_business());
create policy write_sizes on product_sizes for all using (exists (select 1 from products p where p.id = product_id and p.business_id = my_business()) and has_role('propietario','gerente'));
create policy write_pextras on product_extras for all using (exists (select 1 from products p where p.id = product_id and p.business_id = my_business()) and has_role('propietario','gerente'));
create policy write_recipes on recipe_lines for all using (exists (select 1 from products p where p.id = product_id and p.business_id = my_business()) and has_role('propietario','gerente'));
create policy write_categories on categories for all using (business_id = my_business() and has_role('propietario','gerente')) with check (business_id = my_business());
create policy write_ingredients on ingredients for all using (business_id = my_business() and has_role('propietario','gerente','almacenista')) with check (business_id = my_business());
create policy write_coupons on coupons for all using (business_id = my_business() and has_role('propietario','gerente','marketing')) with check (business_id = my_business());

-- ---------------------------------------------------------------- registrar venta (atómico)
-- p_items: [{product_id, size_id, extra_ids:[], qty, note}]
-- p_payments: [{method, amount, reference}]
-- Los precios y costos se recalculan en el servidor: el navegador no decide cuánto cuesta nada.
create or replace function register_sale(
  p_branch uuid,
  p_items jsonb,
  p_payments jsonb,
  p_order_type order_kind,
  p_doc_type doc_kind,
  p_coupon text default null,
  p_manual_discount_pct numeric default 0,
  p_table text default null,
  p_customer text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_session uuid;
  v_sale uuid;
  v_item jsonb;
  v_price numeric; v_cost numeric; v_factor numeric;
  v_subtotal numeric := 0; v_total_cost numeric := 0; v_discount numeric := 0;
  v_paid numeric; v_noncash numeric; v_total numeric;
  r record;
begin
  if not has_role('propietario','gerente','cajero') then raise exception 'Sin permiso para vender'; end if;
  if not exists (select 1 from branches where id = p_branch and business_id = my_business()) then raise exception 'Sucursal inválida'; end if;
  select id into v_session from cash_sessions where branch_id = p_branch and status = 'abierta';
  if v_session is null then raise exception 'La caja está cerrada'; end if;
  if p_manual_discount_pct > 0 and not has_role('propietario','gerente') then raise exception 'Descuento manual requiere autorización'; end if;

  insert into sales(branch_id, session_id, cashier_id, order_type, table_label, customer, doc_type, subtotal, total, cost)
  values (p_branch, v_session, v_user, p_order_type, p_table, p_customer, p_doc_type, 0, 0, 0)
  returning id into v_sale;

  for v_item in select * from jsonb_array_elements(p_items) loop
    select p.price + coalesce(s.price_delta, 0) + coalesce((select sum(x.price) from extras x where x.id = any(array(select jsonb_array_elements_text(v_item->'extra_ids'))::uuid[])), 0),
           coalesce(s.factor, 1)
      into v_price, v_factor
      from products p left join product_sizes s on s.id = (v_item->>'size_id')::uuid and s.product_id = p.id
     where p.id = (v_item->>'product_id')::uuid and p.business_id = my_business() and p.active;
    if v_price is null then raise exception 'Producto no disponible'; end if;

    -- costo y descuento de stock
    v_cost := (select coalesce(other_cost, 0) from products where id = (v_item->>'product_id')::uuid);
    for r in
      select rl.ingredient_id, case when i.unit = 'ud' then rl.qty else rl.qty * v_factor end as q, i.cost_per_unit
        from recipe_lines rl join ingredients i on i.id = rl.ingredient_id
       where rl.product_id = (v_item->>'product_id')::uuid
      union all
      select xl.ingredient_id, xl.qty, i.cost_per_unit
        from extra_recipe_lines xl join ingredients i on i.id = xl.ingredient_id
       where xl.extra_id = any(array(select jsonb_array_elements_text(v_item->'extra_ids'))::uuid[])
    loop
      v_cost := v_cost + r.q * r.cost_per_unit;
      update stock set qty = qty - r.q * (v_item->>'qty')::int
        where ingredient_id = r.ingredient_id and branch_id = p_branch and location = 'Almacén principal';
      insert into stock_movements(branch_id, ingredient_id, kind, qty, unit_cost, balance, ref, user_id)
      select p_branch, r.ingredient_id, 'venta', -(r.q * (v_item->>'qty')::int), r.cost_per_unit,
             (select sum(qty) from stock where ingredient_id = r.ingredient_id and branch_id = p_branch), 'Venta ' || v_sale, v_user;
    end loop;

    insert into sale_items(sale_id, product_id, size_id, extra_ids, name, qty, unit_price, unit_cost, note)
    select v_sale, p.id, (v_item->>'size_id')::uuid,
           coalesce(array(select jsonb_array_elements_text(v_item->'extra_ids'))::uuid[], '{}'),
           p.name, (v_item->>'qty')::int, round(v_price, 2), round(v_cost, 2), v_item->>'note'
      from products p where p.id = (v_item->>'product_id')::uuid;

    v_subtotal := v_subtotal + v_price * (v_item->>'qty')::int;
    v_total_cost := v_total_cost + v_cost * (v_item->>'qty')::int;
  end loop;

  if p_coupon is not null then
    select case when kind = 'percent' then v_subtotal * value / 100 else value end into v_discount
      from coupons where business_id = my_business() and code = upper(p_coupon) and active
       and (valid_from is null or valid_from <= now()) and (valid_to is null or valid_to >= now());
    if v_discount is null then raise exception 'Cupón no válido'; end if;
  end if;
  v_discount := least(v_subtotal, coalesce(v_discount, 0) + v_subtotal * p_manual_discount_pct / 100);
  v_total := round(v_subtotal - v_discount, 2);

  select coalesce(sum((x->>'amount')::numeric), 0),
         coalesce(sum((x->>'amount')::numeric) filter (where x->>'method' <> 'efectivo'), 0)
    into v_paid, v_noncash from jsonb_array_elements(p_payments) x;
  if v_paid < v_total then raise exception 'Pago insuficiente'; end if;
  if v_noncash > v_total then raise exception 'Los pagos no en efectivo superan el total'; end if;

  insert into sale_payments(sale_id, method, amount, reference)
  select v_sale, (x->>'method')::payment_method, (x->>'amount')::numeric, x->>'reference' from jsonb_array_elements(p_payments) x;

  update sales set subtotal = round(v_subtotal, 2), discount = round(v_discount, 2), coupon = upper(p_coupon),
         total = v_total, cost = round(v_total_cost, 2), change_given = round(v_paid - v_total, 2)
   where id = v_sale;

  insert into audit_log(business_id, user_id, action, entity, entity_id, data)
  values (my_business(), v_user, 'venta', 'sales', v_sale, jsonb_build_object('total', v_total));
  return v_sale;
end $$;

-- Anulaciones, cierre de caja y entradas de inventario siguen el mismo patrón
-- (void_sale, close_cash_session, register_stock_entry) y se agregan en la fase 02.

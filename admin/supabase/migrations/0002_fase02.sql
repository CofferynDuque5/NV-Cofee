-- NV Coffe Admin · Fase 02 · Empleados, proveedores y compras, clientes y fidelización,
-- finanzas, mesas y reservas, cocina (KDS).
-- Requiere 0001_fase01_base.sql. Mismo criterio: todo filtrado por negocio con RLS y las
-- operaciones que mueven stock o dinero pasan por funciones del servidor.

-- ---------------------------------------------------------------- tipos
create type pay_kind as enum ('mensual','hora');
create type purchase_status as enum ('borrador','enviada','recibida','anulada');
create type expense_category as enum ('Alquiler','Planilla','Servicios','Insumos','Marketing','Mantenimiento','Impuestos','Otros');
create type table_status as enum ('libre','ocupada','reservada','limpieza');
create type reservation_status as enum ('pendiente','confirmada','sentada','cancelada','no asistió');
create type ticket_status as enum ('pendiente','preparando','listo','entregado');
create type kitchen_station as enum ('barra','cocina');

-- ---------------------------------------------------------------- empleados
create table employees (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  branch_id uuid references branches(id),
  profile_id uuid references profiles(id),       -- si tiene acceso al sistema
  full_name text not null,
  role app_role not null,
  dni char(8) not null check (dni ~ '^\d{8}$'),
  phone text,
  email text,
  pay_type pay_kind not null default 'mensual',
  salary numeric(10,2) not null default 0 check (salary >= 0),  -- mensual o por hora
  hire_date date not null default current_date,
  active boolean not null default true,
  color text,
  unique (business_id, dni)
);

create table shifts (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  day date not null,
  starts time not null,
  ends time not null check (ends > starts),
  unique (employee_id, day)
);

create table attendance (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  day date not null default current_date,
  clock_in timestamptz not null default now(),
  clock_out timestamptz check (clock_out is null or clock_out >= clock_in),
  late_min int not null default 0,
  tips numeric(10,2) not null default 0 check (tips >= 0)
);
-- una sola marcación abierta por empleado
create unique index one_open_attendance on attendance(employee_id) where clock_out is null;

-- ---------------------------------------------------------------- proveedores y compras
create table suppliers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null,
  ruc char(11) not null check (ruc ~ '^(10|20)\d{9}$'),
  contact text,
  phone text,
  email text,
  category text,
  credit_days int not null default 0 check (credit_days >= 0),
  rating smallint not null default 3 check (rating between 1 and 5),
  active boolean not null default true,
  unique (business_id, ruc)
);

-- precio de lista por insumo (por g/ml/ud) y tamaño de presentación
create table supplier_prices (
  supplier_id uuid not null references suppliers(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id) on delete cascade,
  unit_cost numeric(12,6) not null check (unit_cost >= 0),
  pack_qty numeric(14,3) not null default 1,
  updated_at timestamptz not null default now(),
  primary key (supplier_id, ingredient_id)
);

create table purchase_orders (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id),
  number bigint generated always as identity,
  supplier_id uuid not null references suppliers(id),
  status purchase_status not null default 'borrador',
  expected_at date,
  received_at timestamptz,
  invoice text,
  due_date date,
  paid_at timestamptz,
  total numeric(12,2) not null default 0,
  note text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create table purchase_lines (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references purchase_orders(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id),
  qty numeric(14,3) not null check (qty > 0),
  unit_cost numeric(12,6) not null check (unit_cost >= 0),
  received_qty numeric(14,3)
);

-- ---------------------------------------------------------------- clientes
create table customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  full_name text not null,
  phone text not null,
  email text,
  birthday date,
  points int not null default 0 check (points >= 0),
  spent numeric(12,2) not null default 0,
  visits int not null default 0,
  last_visit timestamptz,
  favorite text,
  consent boolean not null default false,       -- Ley 29733: consentimiento de comunicaciones
  consent_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  unique (business_id, phone)
);

create table loyalty_ledger (
  id bigint generated always as identity primary key,
  customer_id uuid not null references customers(id) on delete cascade,
  sale_id uuid references sales(id),
  points int not null,                           -- + gana, − canjea
  reason text not null,
  created_at timestamptz not null default now()
);

create table feedback (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  customer_id uuid references customers(id) on delete set null,
  kind text not null check (kind in ('encuesta','reclamo')),
  rating smallint not null check (rating between 1 and 5),
  comment text not null,
  status text not null default 'abierto' check (status in ('abierto','resuelto')),
  created_at timestamptz not null default now()
);

alter table sales add column customer_id uuid references customers(id);
alter table sales add column points_earned int not null default 0;

-- ---------------------------------------------------------------- finanzas
create table expenses (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id),
  day date not null default current_date,
  category expense_category not null,
  description text not null,
  amount numeric(12,2) not null check (amount > 0),
  is_fixed boolean not null default false,
  method payment_method not null default 'transferencia',
  ref text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create index expenses_branch_day on expenses(branch_id, day desc);

create table budgets (
  branch_id uuid not null references branches(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  category expense_category not null,
  amount numeric(12,2) not null check (amount >= 0),
  primary key (branch_id, month, category)
);

-- ---------------------------------------------------------------- mesas y reservas
create table dining_tables (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id) on delete cascade,
  name text not null,
  zone text not null default 'Salón',
  seats smallint not null check (seats > 0),
  status table_status not null default 'libre',
  since timestamptz,
  guests smallint,
  qr_token uuid not null default gen_random_uuid(),   -- para el menú / pedido por QR
  unique (branch_id, name)
);

create table reservations (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id) on delete cascade,
  full_name text not null,
  phone text not null,
  at timestamptz not null,
  people smallint not null check (people > 0),
  table_id uuid references dining_tables(id) on delete set null,
  status reservation_status not null default 'pendiente',
  source text not null default 'teléfono',
  note text,
  created_at timestamptz not null default now()
);
create index reservations_branch_at on reservations(branch_id, at);

-- ---------------------------------------------------------------- cocina (KDS)
create table kitchen_tickets (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id),
  sale_id uuid references sales(id) on delete cascade,
  station kitchen_station not null,
  status ticket_status not null default 'pendiente',
  priority boolean not null default false,
  assignee_id uuid references employees(id),
  items jsonb not null,                       -- [{name, qty, detail, note, done}]
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ready_at timestamptz,
  delivered_at timestamptz
);
create index kitchen_open on kitchen_tickets(branch_id, status) where status <> 'entregado';

-- ---------------------------------------------------------------- RLS
alter table employees enable row level security;
alter table shifts enable row level security;
alter table attendance enable row level security;
alter table suppliers enable row level security;
alter table supplier_prices enable row level security;
alter table purchase_orders enable row level security;
alter table purchase_lines enable row level security;
alter table customers enable row level security;
alter table loyalty_ledger enable row level security;
alter table feedback enable row level security;
alter table expenses enable row level security;
alter table budgets enable row level security;
alter table dining_tables enable row level security;
alter table reservations enable row level security;
alter table kitchen_tickets enable row level security;

create or replace function in_my_branch(p_branch uuid) returns boolean language sql stable as $$
  select exists (select 1 from branches b where b.id = p_branch and b.business_id = my_business())
$$;

-- Empleados: datos de sueldo solo para administración; el resto ve su propio registro.
create policy emp_admin on employees for all
  using (business_id = my_business() and has_role('propietario','gerente'))
  with check (business_id = my_business());
create policy emp_self on employees for select using (profile_id = auth.uid());
create policy shifts_read on shifts for select
  using (exists (select 1 from employees e where e.id = employee_id and e.business_id = my_business()));
create policy shifts_admin on shifts for all
  using (exists (select 1 from employees e where e.id = employee_id and e.business_id = my_business()) and has_role('propietario','gerente'));
create policy att_admin on attendance for all
  using (exists (select 1 from employees e where e.id = employee_id and e.business_id = my_business()) and has_role('propietario','gerente'));
create policy att_self on attendance for select
  using (exists (select 1 from employees e where e.id = employee_id and e.profile_id = auth.uid()));

-- Proveedores y compras: administración y almacén. Recepción solo vía receive_purchase().
create policy sup_rw on suppliers for all
  using (business_id = my_business() and has_role('propietario','gerente','almacenista','contador'))
  with check (business_id = my_business());
create policy supp_prices_rw on supplier_prices for all
  using (exists (select 1 from suppliers s where s.id = supplier_id and s.business_id = my_business()) and has_role('propietario','gerente','almacenista'));
create policy po_read on purchase_orders for select
  using (in_my_branch(branch_id) and has_role('propietario','gerente','almacenista','contador'));
create policy po_write on purchase_orders for insert
  with check (in_my_branch(branch_id) and status in ('borrador','enviada') and has_role('propietario','gerente','almacenista'));
create policy po_update on purchase_orders for update
  using (in_my_branch(branch_id) and status in ('borrador','enviada') and has_role('propietario','gerente','almacenista'))
  with check (status in ('borrador','enviada','anulada'));
create policy pl_rw on purchase_lines for all
  using (exists (select 1 from purchase_orders o where o.id = order_id and in_my_branch(o.branch_id) and o.status = 'borrador') and has_role('propietario','gerente','almacenista'));
create policy pl_read on purchase_lines for select
  using (exists (select 1 from purchase_orders o where o.id = order_id and in_my_branch(o.branch_id)));

-- Clientes: caja y administración. Los puntos solo cambian vía register_sale / redeem_points.
create policy cust_read on customers for select using (business_id = my_business());
create policy cust_insert on customers for insert
  with check (business_id = my_business() and points = 0 and has_role('propietario','gerente','cajero','marketing'));
create policy cust_update on customers for update
  using (business_id = my_business() and has_role('propietario','gerente','cajero','marketing'));
create policy ledger_read on loyalty_ledger for select
  using (exists (select 1 from customers c where c.id = customer_id and c.business_id = my_business()));
create policy fb_rw on feedback for all using (business_id = my_business()) with check (business_id = my_business());

-- Finanzas: propietario, gerente y contador.
create policy exp_rw on expenses for all
  using (in_my_branch(branch_id) and has_role('propietario','gerente','contador'))
  with check (in_my_branch(branch_id));
create policy budget_rw on budgets for all
  using (in_my_branch(branch_id) and has_role('propietario','gerente','contador'))
  with check (in_my_branch(branch_id));

-- Mesas, reservas y cocina: todo el personal de la sucursal.
create policy tables_rw on dining_tables for all using (in_my_branch(branch_id)) with check (in_my_branch(branch_id));
create policy res_rw on reservations for all using (in_my_branch(branch_id)) with check (in_my_branch(branch_id));
create policy kds_read on kitchen_tickets for select using (in_my_branch(branch_id));
create policy kds_update on kitchen_tickets for update
  using (in_my_branch(branch_id) and has_role('propietario','gerente','barista','cocinero','mesero','cajero'));

-- ---------------------------------------------------------------- funciones
-- Recepción de una orden de compra: entra al stock con costo promedio ponderado,
-- queda en el kardex y genera la cuenta por pagar según los días de crédito.
-- p_lines: [{ingredient_id, qty, unit_cost}]
create or replace function receive_purchase(p_order uuid, p_lines jsonb, p_invoice text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  o record; l jsonb; v_prev numeric; v_qty numeric; v_cost numeric; v_total numeric := 0; v_credit int;
begin
  if not has_role('propietario','gerente','almacenista') then raise exception 'Sin permiso para recibir compras'; end if;
  select * into o from purchase_orders where id = p_order for update;
  if o is null or not in_my_branch(o.branch_id) then raise exception 'Orden no encontrada'; end if;
  if o.status <> 'enviada' then raise exception 'La orden no está pendiente de recepción'; end if;

  for l in select * from jsonb_array_elements(p_lines) loop
    v_qty := (l->>'qty')::numeric;
    v_cost := (l->>'unit_cost')::numeric;
    continue when v_qty is null or v_qty <= 0;
    if v_cost < 0 then raise exception 'Costo inválido'; end if;
    if not exists (select 1 from purchase_lines where order_id = p_order and ingredient_id = (l->>'ingredient_id')::uuid) then
      raise exception 'El insumo no está en la orden';
    end if;

    select coalesce(sum(qty), 0) into v_prev from stock where ingredient_id = (l->>'ingredient_id')::uuid and branch_id = o.branch_id;
    update ingredients
       set cost_per_unit = (greatest(v_prev, 0) * cost_per_unit + v_qty * v_cost) / (greatest(v_prev, 0) + v_qty)
     where id = (l->>'ingredient_id')::uuid;
    insert into stock(ingredient_id, branch_id, qty) values ((l->>'ingredient_id')::uuid, o.branch_id, v_qty)
      on conflict (ingredient_id, branch_id, location) do update set qty = stock.qty + excluded.qty;
    insert into stock_movements(branch_id, ingredient_id, kind, qty, unit_cost, balance, ref, note, user_id)
    values (o.branch_id, (l->>'ingredient_id')::uuid, 'entrada', v_qty, v_cost, v_prev + v_qty, 'OC-' || o.number, p_invoice, v_user);
    update purchase_lines set received_qty = v_qty, unit_cost = v_cost
     where order_id = p_order and ingredient_id = (l->>'ingredient_id')::uuid;
    v_total := v_total + v_qty * v_cost;
  end loop;

  select credit_days into v_credit from suppliers where id = o.supplier_id;
  update purchase_orders
     set status = 'recibida', received_at = now(), invoice = p_invoice, total = round(v_total, 2),
         due_date = current_date + coalesce(v_credit, 0),
         paid_at = case when coalesce(v_credit, 0) = 0 then now() end
   where id = p_order;

  insert into audit_log(business_id, user_id, action, entity, entity_id, data)
  values (my_business(), v_user, 'recepcion_compra', 'purchase_orders', p_order, jsonb_build_object('total', round(v_total, 2)));
end $$;

-- Anulación de venta: devuelve el stock, revierte puntos y queda auditada. Solo administración.
create or replace function void_sale(p_sale uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_user uuid := auth.uid(); s record; m record;
begin
  if not has_role('propietario','gerente') then raise exception 'Anular requiere autorización'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Indica el motivo'; end if;
  select * into s from sales where id = p_sale for update;
  if s is null or not in_my_branch(s.branch_id) then raise exception 'Venta no encontrada'; end if;
  if s.status = 'anulada' then return; end if;

  for m in select * from stock_movements where ref = 'Venta ' || p_sale and kind = 'venta' loop
    update stock set qty = qty - m.qty where ingredient_id = m.ingredient_id and branch_id = s.branch_id and location = 'Almacén principal';
    insert into stock_movements(branch_id, ingredient_id, kind, qty, unit_cost, balance, ref, user_id)
    select s.branch_id, m.ingredient_id, 'anulacion', -m.qty, m.unit_cost,
           (select sum(qty) from stock where ingredient_id = m.ingredient_id and branch_id = s.branch_id), 'Anulación ' || p_sale, v_user;
  end loop;

  if s.customer_id is not null and s.points_earned > 0 then
    update customers set points = greatest(0, points - s.points_earned), spent = greatest(0, spent - s.total), visits = greatest(0, visits - 1)
     where id = s.customer_id;
    insert into loyalty_ledger(customer_id, sale_id, points, reason) values (s.customer_id, p_sale, -s.points_earned, 'Anulación');
  end if;
  update kitchen_tickets set status = 'entregado', delivered_at = now() where sale_id = p_sale and status <> 'entregado';
  update sales set status = 'anulada', void_reason = p_reason, voided_by = v_user where id = p_sale;
  insert into audit_log(business_id, user_id, action, entity, entity_id, data)
  values (my_business(), v_user, 'anulacion', 'sales', p_sale, jsonb_build_object('motivo', p_reason, 'total', s.total));
end $$;

-- Puntos de una venta: se llama después de register_sale cuando hay cliente (1 punto por S/ 1).
create or replace function award_points(p_sale uuid, p_customer uuid)
returns int language plpgsql security definer set search_path = public as $$
declare s record; v_pts int;
begin
  if not has_role('propietario','gerente','cajero') then raise exception 'Sin permiso'; end if;
  select * into s from sales where id = p_sale and status = 'completada' for update;
  if s is null or not in_my_branch(s.branch_id) or s.customer_id is not null then raise exception 'Venta no válida'; end if;
  if not exists (select 1 from customers where id = p_customer and business_id = my_business()) then raise exception 'Cliente no válido'; end if;
  v_pts := floor(s.total)::int;
  update sales set customer_id = p_customer, points_earned = v_pts where id = p_sale;
  update customers set points = points + v_pts, spent = spent + s.total, visits = visits + 1, last_visit = now() where id = p_customer;
  insert into loyalty_ledger(customer_id, sale_id, points, reason) values (p_customer, p_sale, v_pts, 'Compra');
  return v_pts;
end $$;

-- Canje de puntos (100 pts = S/ 5).
create or replace function redeem_points(p_customer uuid, p_points int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not has_role('propietario','gerente','cajero') then raise exception 'Sin permiso'; end if;
  if p_points <= 0 or p_points % 100 <> 0 then raise exception 'Se canjea en múltiplos de 100'; end if;
  update customers set points = points - p_points
   where id = p_customer and business_id = my_business() and points >= p_points;
  if not found then raise exception 'Puntos insuficientes'; end if;
  insert into loyalty_ledger(customer_id, points, reason) values (p_customer, -p_points, 'Canje');
end $$;

-- Cierre de caja: el esperado se calcula en el servidor.
create or replace function close_cash_session(p_session uuid, p_counted numeric, p_note text default null)
returns numeric language plpgsql security definer set search_path = public as $$
declare v_user uuid := auth.uid(); c record; v_expected numeric;
begin
  if not has_role('propietario','gerente','cajero') then raise exception 'Sin permiso'; end if;
  select * into c from cash_sessions where id = p_session and status = 'abierta' for update;
  if c is null or not in_my_branch(c.branch_id) then raise exception 'Caja no encontrada o ya cerrada'; end if;
  select c.opening_amount
       + coalesce((select sum(p.amount) from sale_payments p join sales s on s.id = p.sale_id
                    where s.session_id = p_session and s.status = 'completada' and p.method = 'efectivo'), 0)
       - coalesce((select sum(change_given) from sales where session_id = p_session and status = 'completada'), 0)
       + coalesce((select sum(case when kind = 'ingreso' then amount else -amount end) from cash_movements where session_id = p_session), 0)
    into v_expected;
  update cash_sessions
     set status = 'cerrada', closed_at = now(), closed_by = v_user, expected_cash = round(v_expected, 2),
         counted_cash = round(p_counted, 2), difference = round(p_counted - v_expected, 2), note = p_note
   where id = p_session;
  insert into audit_log(business_id, user_id, action, entity, entity_id, data)
  values (my_business(), v_user, 'cierre_caja', 'cash_sessions', p_session, jsonb_build_object('diferencia', round(p_counted - v_expected, 2)));
  return round(p_counted - v_expected, 2);
end $$;

-- Las comandas se crean desde el servidor al registrar la venta (bebidas → barra, resto → cocina).
create or replace function create_kitchen_tickets() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into kitchen_tickets(branch_id, sale_id, station, items)
  select x.branch_id, x.sale_id, x.station, jsonb_agg(jsonb_build_object('name', x.name, 'qty', x.qty, 'note', x.note))
    from (
      select s.branch_id, s.id as sale_id, i.name, i.qty, i.note,
             case when c.name ilike 'bebidas%' then 'barra'::kitchen_station else 'cocina'::kitchen_station end as station
        from sales s
        join sale_items i on i.sale_id = s.id
        join products p on p.id = i.product_id
        left join categories c on c.id = p.category_id
       where s.id = new.id
    ) x
   group by x.branch_id, x.sale_id, x.station;
  return new;
end $$;
-- register_sale inserta la venta y luego actualiza el total: disparamos al pasar el total de 0 a su valor final.
create trigger sales_kitchen after update of total on sales
  for each row when (old.total = 0 and new.total > 0 and new.status = 'completada')
  execute function create_kitchen_tickets();

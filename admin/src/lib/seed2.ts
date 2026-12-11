/**
 * DATOS DE DEMOSTRACIÓN · FASE 2
 * Empleados, proveedores, compras, clientes, gastos, mesas, reservas y
 * comandas ficticios. Se reemplazan por Supabase cuando se conecte el backend
 * (ver supabase/migrations/0002_fase02.sql).
 */
import type {
  Attendance,
  Customer,
  DiningTable,
  Employee,
  Expense,
  Feedback,
  KitchenTicket,
  PurchaseOrder,
  Reservation,
  Shift,
  Supplier,
} from "./types";
import { dayKey, round2 } from "./format";

const daysAgo = (d: number, h = 9, m = 0) => {
  const x = new Date();
  x.setDate(x.getDate() - d);
  x.setHours(h, m, 0, 0);
  return x;
};
const iso = (d: number, h = 9, m = 0) => daysAgo(d, h, m).toISOString();
const day = (d: number) => dayKey(daysAgo(d));

/** Lunes de la semana actual */
export const weekStart = (ref = new Date()) => {
  const x = new Date(ref);
  const dow = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - dow);
  x.setHours(0, 0, 0, 0);
  return x;
};

export const seedEmployees = (): Employee[] => [
  { id: "e_admin", name: "Valeria Núñez", role: "propietario", dni: "45120933", phone: "987 120 330", email: "admin@nvcoffe.pe", userId: "u_admin", payType: "mensual", salary: 0, hireDate: "2023-02-01", active: true, color: "#6f4e37" },
  { id: "e_gerente", name: "Martín Rojas", role: "gerente", dni: "47255810", phone: "986 440 120", email: "gerente@nvcoffe.pe", userId: "u_gerente", payType: "mensual", salary: 2600, hireDate: "2023-05-15", active: true, color: "#66753a" },
  { id: "e_lucia", name: "Lucía Paredes", role: "cajero", dni: "72110458", phone: "955 310 772", email: "caja@nvcoffe.pe", userId: "u_caja", payType: "mensual", salary: 1300, hireDate: "2024-01-08", active: true, color: "#c08a4b" },
  { id: "e_diego", name: "Diego Salazar", role: "barista", dni: "70988123", phone: "944 802 115", email: "barista@nvcoffe.pe", userId: "u_barista", payType: "mensual", salary: 1500, hireDate: "2023-09-20", active: true, color: "#a3826a" },
  { id: "e_rosa", name: "Rosa Quispe", role: "almacenista", dni: "46002871", phone: "963 228 540", email: "almacen@nvcoffe.pe", userId: "u_almacen", payType: "mensual", salary: 1250, hireDate: "2024-03-01", active: true, color: "#8a6a4f" },
  { id: "e_camila", name: "Camila Torres", role: "barista", dni: "73450092", phone: "912 664 018", payType: "hora", salary: 9.5, hireDate: "2025-06-10", active: true, color: "#7d8b4a" },
  { id: "e_jorge", name: "Jorge Huamán", role: "cajero", dni: "74881236", phone: "951 007 349", payType: "hora", salary: 8.5, hireDate: "2025-11-02", active: true, color: "#b98a5a" },
];

export function seedShifts(): Shift[] {
  const plan: Record<string, ([string, string] | null)[]> = {
    e_gerente: [["08:00", "17:00"], ["08:00", "17:00"], ["08:00", "17:00"], ["08:00", "17:00"], ["08:00", "17:00"], ["09:00", "14:00"], null],
    e_lucia: [["07:00", "15:00"], ["07:00", "15:00"], null, ["07:00", "15:00"], ["07:00", "15:00"], ["07:00", "15:00"], ["08:00", "16:00"]],
    e_jorge: [["14:00", "22:00"], ["14:00", "22:00"], ["14:00", "22:00"], null, ["14:00", "22:00"], ["14:00", "22:00"], ["14:00", "22:00"]],
    e_diego: [["06:45", "14:45"], ["06:45", "14:45"], ["06:45", "14:45"], ["06:45", "14:45"], null, ["06:45", "14:45"], ["07:30", "15:30"]],
    e_camila: [["14:00", "22:00"], null, ["14:00", "22:00"], ["14:00", "22:00"], ["14:00", "22:00"], ["12:00", "22:00"], ["12:00", "20:00"]],
    e_rosa: [["08:00", "16:00"], ["08:00", "16:00"], ["08:00", "16:00"], ["08:00", "16:00"], ["08:00", "16:00"], null, null],
  };
  const out: Shift[] = [];
  // semana pasada y semana actual
  for (const offset of [-7, 0]) {
    const mon = weekStart();
    mon.setDate(mon.getDate() + offset);
    for (const [employeeId, days] of Object.entries(plan)) {
      days.forEach((slot, i) => {
        if (!slot) return;
        const d = new Date(mon);
        d.setDate(mon.getDate() + i);
        out.push({ id: `sh_${employeeId}_${dayKey(d)}`, employeeId, date: dayKey(d), start: slot[0], end: slot[1] });
      });
    }
  }
  return out;
}

/** Asistencia de los últimos 7 días según los turnos programados (y hoy, solo entradas). */
export function seedAttendance(shifts: Shift[]): Attendance[] {
  const today = dayKey(new Date());
  const now = new Date();
  const from = day(7);
  let k = 7;
  const out: Attendance[] = [];
  for (const s of shifts) {
    if (s.date < from || s.date > today) continue;
    k = (k * 31 + 7) % 97;
    const late = k % 9 === 0 ? 12 : k % 5 === 0 ? 4 : 0;
    const [sh, sm] = s.start.split(":").map(Number);
    const [eh, em] = s.end.split(":").map(Number);
    const inAt = new Date(`${s.date}T00:00:00`);
    inAt.setHours(sh, sm + late - 3, 0, 0);
    if (inAt > now) continue;
    const outAt = new Date(`${s.date}T00:00:00`);
    outAt.setHours(eh, em + (k % 4) * 5, 0, 0);
    out.push({
      id: `at_${s.id}`,
      employeeId: s.employeeId,
      date: s.date,
      clockIn: inAt.toISOString(),
      clockOut: outAt <= now ? outAt.toISOString() : undefined,
      lateMin: Math.max(0, late),
      tips: round2(s.employeeId === "e_diego" || s.employeeId === "e_camila" ? 18 + (k % 7) * 3.5 : s.employeeId === "e_lucia" || s.employeeId === "e_jorge" ? 6 + (k % 5) * 2 : 0),
    });
  }
  return out;
}

export const seedSuppliers = (): Supplier[] => [
  {
    id: "sp_tostaduria", name: "Tostaduría Valle Alto SAC", ruc: "20601234561", contact: "Andrea Ccori", phone: "984 552 001", email: "ventas@vallealto.pe",
    category: "Café", creditDays: 15, rating: 5, active: true,
    prices: [{ ingredientId: "i_cafe", unitCost: 0.0667, packQty: 1000 }],
  },
  {
    id: "sp_cafeandino", name: "Café Andino Import EIRL", ruc: "20555890012", contact: "Luis Mamani", phone: "976 330 812", email: "pedidos@cafeandino.pe",
    category: "Café", creditDays: 30, rating: 4, active: true,
    prices: [{ ingredientId: "i_cafe", unitCost: 0.0625, packQty: 1000 }, { ingredientId: "i_choco", unitCost: 0.042, packQty: 1000 }],
  },
  {
    id: "sp_lacteos", name: "Lácteos del Sur SA", ruc: "20100458876", contact: "Carmen Vela", phone: "958 120 447", email: "distribucion@lacteosdelsur.pe",
    category: "Lácteos", creditDays: 7, rating: 4, active: true,
    prices: [
      { ingredientId: "i_leche", unitCost: 0.006, packQty: 1000 },
      { ingredientId: "i_crema", unitCost: 0.03, packQty: 1000 },
      { ingredientId: "i_queso", unitCost: 0.035, packQty: 1000 },
      { ingredientId: "i_avena", unitCost: 0.0125, packQty: 1000 },
    ],
  },
  {
    id: "sp_panaderia", name: "Panadería La Espiga", ruc: "10427788120", contact: "Ernesto Villa", phone: "941 009 552", email: "laespiga@gmail.com",
    category: "Panadería", creditDays: 0, rating: 5, active: true,
    prices: [
      { ingredientId: "i_croissant", unitCost: 1.8, packQty: 1 },
      { ingredientId: "i_pan", unitCost: 0.8, packQty: 1 },
      { ingredientId: "i_muffin", unitCost: 1.9, packQty: 1 },
      { ingredientId: "i_brownie", unitCost: 2.1, packQty: 1 },
      { ingredientId: "i_galleta", unitCost: 0.9, packQty: 1 },
    ],
  },
  {
    id: "sp_insumos", name: "Distribuidora Insumos Lima", ruc: "20508812349", contact: "Patricia Gómez", phone: "999 401 223", email: "ventas@insumoslima.pe",
    category: "Descartables y jarabes", creditDays: 30, rating: 3, active: true,
    prices: [
      { ingredientId: "i_vaso", unitCost: 0.6, packQty: 50 },
      { ingredientId: "i_vaso_frio", unitCost: 0.75, packQty: 50 },
      { ingredientId: "i_vainilla", unitCost: 0.05, packQty: 750 },
      { ingredientId: "i_caramelo", unitCost: 0.05, packQty: 750 },
      { ingredientId: "i_azucar", unitCost: 0.02, packQty: 1000 },
      { ingredientId: "i_choco", unitCost: 0.047, packQty: 1000 },
    ],
  },
];

export const seedPurchases = (): PurchaseOrder[] => {
  const po = (
    number: number, supplierId: string, ago: number, status: PurchaseOrder["status"], lines: PurchaseOrder["lines"],
    extra: Partial<PurchaseOrder> = {},
  ): PurchaseOrder => ({
    id: `demo_po_${number}`, number, supplierId, createdAt: iso(ago, 10), status, lines,
    total: round2(lines.reduce((a, l) => a + l.qty * l.unitCost, 0)), demo: true, ...extra,
  });
  return [
    po(201, "sp_tostaduria", 12, "recibida", [{ ingredientId: "i_cafe", qty: 10000, unitCost: 0.0667, receivedQty: 10000 }], { receivedAt: iso(11, 9), invoice: "F001-00981", dueDate: day(-4), paidAt: iso(2, 11) }),
    po(202, "sp_lacteos", 9, "recibida", [
      { ingredientId: "i_leche", qty: 40000, unitCost: 0.006, receivedQty: 40000 },
      { ingredientId: "i_crema", qty: 5000, unitCost: 0.03, receivedQty: 5000 },
      { ingredientId: "i_queso", qty: 3000, unitCost: 0.035, receivedQty: 3000 },
    ], { receivedAt: iso(9, 8), invoice: "F003-12044", dueDate: day(2) }),
    po(203, "sp_insumos", 6, "recibida", [
      { ingredientId: "i_vaso", qty: 1000, unitCost: 0.6, receivedQty: 1000 },
      { ingredientId: "i_vaso_frio", qty: 500, unitCost: 0.75, receivedQty: 500 },
      { ingredientId: "i_vainilla", qty: 1500, unitCost: 0.05, receivedQty: 1500 },
    ], { receivedAt: iso(5, 15), invoice: "F001-30871", dueDate: day(-24) }),
    po(204, "sp_panaderia", 1, "recibida", [
      { ingredientId: "i_croissant", qty: 40, unitCost: 1.8, receivedQty: 40 },
      { ingredientId: "i_pan", qty: 30, unitCost: 0.8, receivedQty: 30 },
    ], { receivedAt: iso(1, 7), invoice: "B001-2210", paidAt: iso(1, 7) }),
    po(205, "sp_cafeandino", 0, "enviada", [
      { ingredientId: "i_cafe", qty: 5000, unitCost: 0.0625 },
      { ingredientId: "i_choco", qty: 2000, unitCost: 0.042 },
    ], { expectedAt: day(-2), note: "Entregar antes de las 10:00" }),
    po(206, "sp_lacteos", 0, "borrador", [{ ingredientId: "i_avena", qty: 6000, unitCost: 0.0125 }]),
  ];
};

const CUSTOMER_ROWS: [string, string, string | undefined, string | undefined, number, number, number, string, boolean][] = [
  // nombre, teléfono, email, cumpleaños (MM-DD), puntos, gastado, visitas, favorito, consentimiento
  ["Andrea Salas", "987 554 120", "andrea.salas@gmail.com", "12-14", 420, 1185.5, 96, "Cappuccino", true],
  ["Bruno Cárdenas", "956 300 812", "bruno.c@outlook.com", "03-02", 85, 312, 24, "Americano", true],
  ["Carla Mendoza", "944 120 776", undefined, "12-20", 260, 742, 51, "Latte vainilla", true],
  ["Daniel Prado", "912 340 556", "dprado@empresa.pe", "07-18", 30, 96, 7, "Espresso", false],
  ["Elena Rivas", "963 778 001", "elena.rivas@gmail.com", "12-12", 610, 1630, 132, "Mocha", true],
  ["Fernando Ugarte", "981 220 349", undefined, "09-09", 145, 402.5, 33, "Frappuccino caramelo", true],
  ["Gabriela Lozano", "955 668 230", "gaby.lozano@gmail.com", "05-27", 72, 188, 15, "Infusión", true],
  ["Hugo Benavides", "947 001 662", undefined, undefined, 12, 41, 3, "Croissant", false],
  ["Isabel Chávez", "999 812 440", "isa.chavez@yahoo.com", "01-15", 350, 905, 70, "Cappuccino avena", true],
  ["Jaime Ortiz", "972 456 128", "jaime.ortiz@gmail.com", "12-28", 190, 506, 38, "Combo Desayuno NV", true],
  ["Karina Flores", "910 233 897", undefined, "10-03", 55, 140, 11, "Limonada frozen", true],
  ["Luis Ventura", "986 341 205", "lventura@gmail.com", "04-21", 0, 0, 1, "Americano", false],
];

export const seedCustomers = (): Customer[] =>
  CUSTOMER_ROWS.map(([name, phone, email, bday, points, spent, visits, favorite, consent], i) => ({
    id: `c_${i + 1}`,
    name,
    phone,
    email,
    birthday: bday ? `1990-${bday}` : undefined,
    points,
    spent,
    visits,
    favorite,
    consent,
    lastVisit: iso((i * 3) % 19, 8 + (i % 9), 15),
    createdAt: iso(60 + i * 23, 12),
  }));

export const seedFeedback = (): Feedback[] => [
  { id: "fb_1", customerId: "c_1", date: iso(0, 9, 40), rating: 5, comment: "El cappuccino de siempre, perfecto. ¡Gracias Diego!", kind: "encuesta", status: "resuelto" },
  { id: "fb_2", customerId: "c_6", date: iso(1, 17, 5), rating: 3, comment: "Demoró 15 minutos el frappuccino en hora punta.", kind: "encuesta", status: "resuelto" },
  { id: "fb_3", customerId: "c_4", date: iso(2, 11, 12), rating: 2, comment: "Me cobraron dos veces el shot extra.", kind: "reclamo", status: "abierto" },
  { id: "fb_4", customerId: "c_9", date: iso(3, 8, 30), rating: 5, comment: "Me encanta que tengan leche de avena.", kind: "encuesta", status: "resuelto" },
  { id: "fb_5", date: iso(4, 19, 2), rating: 4, comment: "Buena música, faltan enchufes en la terraza.", kind: "encuesta", status: "resuelto" },
];

/** Gastos del mes actual y el anterior (montos ficticios). */
export function seedExpenses(): Expense[] {
  const out: Expense[] = [];
  const now = new Date();
  const add = (monthOffset: number, d: number, category: Expense["category"], description: string, amount: number, kind: Expense["kind"], method: Expense["method"] = "transferencia") => {
    const dt = new Date(now.getFullYear(), now.getMonth() + monthOffset, d, 10, 0, 0, 0);
    if (dt > now) return;
    out.push({ id: `demo_ex_${monthOffset}_${out.length}`, date: dt.toISOString(), category, description, amount, kind, method, demo: true });
  };
  for (const m of [-1, 0]) {
    add(m, 1, "Alquiler", "Alquiler del local", 3800, "fijo");
    add(m, 5, "Servicios", "Internet y telefonía", 189, "fijo");
    add(m, 8, "Servicios", "Luz (Luz del Sur)", m === 0 ? 742.3 : 698.4, "variable");
    add(m, 8, "Servicios", "Agua (Sedapal)", m === 0 ? 211.8 : 198.6, "variable");
    add(m, 10, "Mantenimiento", "Mantenimiento de la máquina de espresso", 280, "fijo");
    add(m, 12, "Marketing", "Publicidad en Instagram", m === 0 ? 350 : 300, "variable", "tarjeta");
    add(m, 15, "Planilla", "Quincena del personal", 4100, "fijo");
    add(m, 20, "Impuestos", "Pago a cuenta SUNAT", m === 0 ? 920 : 870, "variable");
    add(m, 28, "Planilla", "Fin de mes del personal", 4100, "fijo");
    add(m, 3, "Otros", "Artículos de limpieza", 96.5, "variable", "efectivo");
    add(m, 17, "Otros", "Software de facturación", 79, "fijo", "tarjeta");
  }
  return out;
}

export function seedTables(): DiningTable[] {
  const zones: [DiningTable["zone"], number][] = [["Salón", 6], ["Terraza", 4], ["Barra", 2]];
  const out: DiningTable[] = [];
  let n = 1;
  for (const [zone, count] of zones) {
    for (let i = 0; i < count; i++) {
      out.push({ id: `t_${n}`, name: `Mesa ${String(n).padStart(2, "0")}`, zone, seats: zone === "Barra" ? 2 : n % 3 === 0 ? 6 : n % 2 === 0 ? 4 : 2, status: "libre" });
      n++;
    }
  }
  const busy: Record<string, [DiningTable["status"], number, number?]> = {
    t_2: ["ocupada", 35, 3], t_5: ["ocupada", 12, 2], t_7: ["ocupada", 50, 4], t_11: ["ocupada", 8, 1],
    t_3: ["limpieza", 2], t_9: ["reservada", 0],
  };
  return out.map((t) => {
    const b = busy[t.id];
    if (!b) return t;
    return { ...t, status: b[0], since: new Date(Date.now() - b[1] * 60000).toISOString(), guests: b[2] };
  });
}

export function seedReservations(): Reservation[] {
  const at = (d: number, h: number, m = 0) => {
    const x = daysAgo(-d, h, m);
    return x.toISOString();
  };
  const nowH = new Date().getHours();
  const soon = Math.min(21, nowH + 1);
  return [
    { id: "rs_1", name: "Familia Gutiérrez", phone: "987 221 004", at: at(0, soon, 0), people: 6, tableId: "t_9", status: "confirmada", source: "WhatsApp", note: "Cumpleaños: llevan torta" },
    { id: "rs_2", name: "Reunión Estudio Lex", phone: "944 552 870", at: at(0, Math.min(22, soon + 2), 30), people: 4, status: "pendiente", source: "teléfono" },
    { id: "rs_3", name: "Andrea Salas", phone: "987 554 120", at: at(1, 9, 0), people: 2, tableId: "t_1", status: "confirmada", source: "web" },
    { id: "rs_4", name: "Club de lectura", phone: "955 004 113", at: at(2, 17, 0), people: 8, status: "confirmada", source: "presencial", note: "Unir mesas 07 y 08" },
    { id: "rs_5", name: "Pedro Llanos", phone: "912 778 556", at: at(-1, 10, 0), people: 2, status: "no asistió", source: "web" },
  ];
}

export function seedTickets(): KitchenTicket[] {
  const ago = (m: number) => new Date(Date.now() - m * 60000).toISOString();
  return [
    { id: "kt_1", saleNumber: 9001, createdAt: ago(14), orderType: "local", table: "Mesa 07", station: "cocina", status: "preparando", priority: false, assigneeId: "e_diego", startedAt: ago(9),
      items: [{ name: "Sándwich jamón y queso", qty: 2, done: true }, { name: "Combo Desayuno NV", qty: 1, note: "Croissant tibio" }] },
    { id: "kt_2", saleNumber: 9002, createdAt: ago(9), orderType: "llevar", customer: "Elena Rivas", station: "barra", status: "preparando", priority: true, assigneeId: "e_camila", startedAt: ago(6),
      items: [{ name: "Mocha", qty: 1, detail: "Grande 16 oz · Crema batida" }, { name: "Latte", qty: 1, detail: "Mediano 12 oz · Cambiar a leche de avena" }] },
    { id: "kt_3", saleNumber: 9003, createdAt: ago(6), orderType: "local", table: "Mesa 02", station: "barra", status: "pendiente", priority: false,
      items: [{ name: "Cappuccino", qty: 2, detail: "Mediano 12 oz" }, { name: "Espresso", qty: 1 }] },
    { id: "kt_4", saleNumber: 9004, createdAt: ago(4), orderType: "delivery", customer: "Jaime Ortiz · Av. Larco 345", station: "barra", status: "pendiente", priority: false,
      items: [{ name: "Frappuccino caramelo", qty: 2, detail: "Grande 20 oz", note: "Sin crema en uno" }] },
    { id: "kt_5", saleNumber: 9005, createdAt: ago(2), orderType: "local", table: "Mesa 11", station: "barra", status: "pendiente", priority: false,
      items: [{ name: "Americano", qty: 1, detail: "Chico 8 oz" }] },
    { id: "kt_6", saleNumber: 9000, createdAt: ago(18), orderType: "local", table: "Mesa 05", station: "barra", status: "listo", priority: false, assigneeId: "e_diego", startedAt: ago(15), readyAt: ago(3),
      items: [{ name: "Latte", qty: 1, detail: "Mediano 12 oz · Jarabe de vainilla" }, { name: "Café helado", qty: 1 }] },
  ];
}

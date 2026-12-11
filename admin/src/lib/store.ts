"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type {
  CashMovement,
  CashSession,
  DocType,
  Extra,
  Ingredient,
  MovementType,
  OrderType,
  Payment,
  Product,
  Sale,
  SaleItem,
  StockMovement,
  User,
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
  TableStatus,
} from "./types";
import {
  seedAttendance,
  seedCustomers,
  seedEmployees,
  seedExpenses,
  seedFeedback,
  seedPurchases,
  seedReservations,
  seedShifts,
  seedSuppliers,
  seedTables,
  seedTickets,
} from "./seed2";
import {
  CATEGORIES,
  DEMO_USERS,
  seedExtras,
  seedHistory,
  seedIngredients,
  seedProducts,
} from "./seed";
import { dayKey as dayKeyLocal, round2, uid } from "./format";
import { scaledQty } from "./costing";

export interface CheckoutInput {
  items: SaleItem[];
  discount: number;
  coupon?: string;
  payments: Payment[];
  orderType: OrderType;
  table?: string;
  customer?: string;
  customerId?: string;
  docType: DocType;
  ruc?: string;
}

interface Data {
  version: number;
  products: Product[];
  ingredients: Ingredient[];
  extras: Extra[];
  sales: Sale[];
  movements: StockMovement[];
  sessions: CashSession[];
  cashMovements: CashMovement[];
  nextNumber: number;
  docSeq: { boleta: number; factura: number; ticket: number };
  // Fase 2
  employees: Employee[];
  shifts: Shift[];
  attendance: Attendance[];
  suppliers: Supplier[];
  purchases: PurchaseOrder[];
  nextPurchase: number;
  customers: Customer[];
  feedback: Feedback[];
  expenses: Expense[];
  tables: DiningTable[];
  reservations: Reservation[];
  tickets: KitchenTicket[];
}

export interface ReceiveLine {
  ingredientId: string;
  qty: number;
  unitCost: number;
}

interface State extends Data {
  userId: string | null;
  login: (email: string, pin: string) => User | null;
  logout: () => void;
  resetDemo: () => void;

  checkout: (input: CheckoutInput) => Sale;
  voidSale: (saleId: string, reason: string) => void;

  saveProduct: (p: Product) => void;
  deleteProduct: (id: string) => void;
  saveIngredient: (i: Ingredient) => void;
  registerMovement: (input: {
    ingredientId: string;
    type: Extract<MovementType, "entrada" | "ajuste" | "merma">;
    qty: number;
    unitCost?: number;
    note?: string;
  }) => void;

  openSession: (amount: number) => void;
  addCashMovement: (type: "ingreso" | "egreso", amount: number, reason: string) => void;
  closeSession: (counted: number, note?: string) => void;

  // Empleados
  saveEmployee: (e: Employee) => void;
  saveShift: (s: Shift) => void;
  deleteShift: (id: string) => void;
  clockIn: (employeeId: string) => void;
  clockOut: (employeeId: string, tips: number) => void;

  // Proveedores y compras
  saveSupplier: (s: Supplier) => void;
  savePurchase: (po: Omit<PurchaseOrder, "number" | "total"> & { number?: number }) => PurchaseOrder;
  setPurchaseStatus: (id: string, status: "enviada" | "anulada") => void;
  receivePurchase: (id: string, lines: ReceiveLine[], invoice: string) => void;
  payPurchase: (id: string) => void;

  // Clientes
  saveCustomer: (c: Customer) => void;
  redeemPoints: (id: string, points: number) => void;
  addFeedback: (f: Omit<Feedback, "id" | "date" | "status">) => void;
  resolveFeedback: (id: string) => void;

  // Finanzas
  saveExpense: (e: Expense) => void;
  deleteExpense: (id: string) => void;

  // Mesas y reservas
  setTableStatus: (id: string, status: TableStatus, guests?: number) => void;
  saveTable: (t: DiningTable) => void;
  saveReservation: (r: Reservation) => void;
  setReservationStatus: (id: string, status: Reservation["status"]) => void;

  // Cocina
  advanceTicket: (id: string) => void;
  toggleTicketItem: (id: string, index: number) => void;
  assignTicket: (id: string, employeeId: string | undefined) => void;
  togglePriority: (id: string) => void;
}

export const DATA_VERSION = 2;

/** 1 punto por cada S/ 1 pagado. 100 puntos = S/ 5 de descuento. */
export const POINTS_PER_SOL = 1;
export const POINT_VALUE = 0.05;
export const tierOf = (spent: number) => (spent >= 1000 ? "Oro" : spent >= 400 ? "Plata" : "Bronce");

const BAR_CATEGORIES = new Set(["cat_hot", "cat_cold"]);

function phase2Seed() {
  const shifts = seedShifts();
  return {
    employees: seedEmployees(),
    shifts,
    attendance: seedAttendance(shifts),
    suppliers: seedSuppliers(),
    purchases: seedPurchases(),
    nextPurchase: 207,
    customers: seedCustomers(),
    feedback: seedFeedback(),
    expenses: seedExpenses(),
    tables: seedTables(),
    reservations: seedReservations(),
    tickets: seedTickets(),
  };
}

function buildSeed(): Data {
  const ingredients = seedIngredients();
  const products = seedProducts();
  const extras = seedExtras();
  const hist = seedHistory(products, ingredients, extras);
  return {
    version: DATA_VERSION,
    products,
    ingredients,
    extras,
    sales: hist.sales,
    movements: hist.movements,
    sessions: hist.sessions,
    cashMovements: [],
    nextNumber: hist.nextNumber,
    docSeq: { boleta: 3210, factura: 418, ticket: 1 },
    ...phase2Seed(),
  };
}

const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

export const categories = CATEGORIES;

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...buildSeed(),
      userId: null,

      login: (email, pin) => {
        const u = DEMO_USERS.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.pin === pin);
        if (u) set({ userId: u.id });
        return u ?? null;
      },
      logout: () => set({ userId: null }),
      resetDemo: () => set({ ...buildSeed() }),

      checkout: (input) => {
        const s = get();
        const ingMap = new Map(s.ingredients.map((i) => [i.id, { ...i }]));
        const productMap = new Map(s.products.map((p) => [p.id, p]));
        const extrasMap = new Map(s.extras.map((e) => [e.id, e]));
        const now = new Date().toISOString();
        const number = s.nextNumber;
        const subtotal = round2(input.items.reduce((a, i) => a + i.unitPrice * i.qty, 0));
        const total = round2(Math.max(0, subtotal - input.discount));
        const paid = round2(input.payments.reduce((a, p) => a + p.amount, 0));
        const session = s.sessions.find((x) => x.status === "abierta");
        const seqKey = input.docType;
        const seq = s.docSeq[seqKey];
        const docNumber =
          input.docType === "factura" ? `F001-${String(seq).padStart(6, "0")}` : input.docType === "boleta" ? `B001-${String(seq).padStart(6, "0")}` : `T-${String(seq).padStart(6, "0")}`;

        // Descuento automático de ingredientes por cada venta
        const newMovs: StockMovement[] = [];
        const usage = new Map<string, number>();
        for (const item of input.items) {
          const prod = productMap.get(item.productId);
          if (!prod) continue;
          const size = prod.sizes.find((z) => z.id === item.sizeId);
          for (const line of prod.recipe) {
            const q = scaledQty(line, ingMap.get(line.ingredientId), size) * item.qty;
            usage.set(line.ingredientId, (usage.get(line.ingredientId) ?? 0) + q);
          }
          for (const exId of item.extraIds) {
            for (const line of extrasMap.get(exId)?.recipe ?? []) {
              usage.set(line.ingredientId, (usage.get(line.ingredientId) ?? 0) + line.qty * item.qty);
            }
          }
        }
        for (const [ingId, q] of usage) {
          const ing = ingMap.get(ingId);
          if (!ing) continue;
          ing.stock = round2(ing.stock - q);
          newMovs.push({
            id: uid("mv"),
            date: now,
            ingredientId: ingId,
            type: "venta",
            qty: -round2(q),
            unitCost: ing.costPerUnit,
            balance: ing.stock,
            ref: `Venta #${number}`,
            userId: s.userId ?? undefined,
          });
        }

        // Puntos de fidelización
        const customer = input.customerId ? s.customers.find((c) => c.id === input.customerId) : undefined;
        const pointsEarned = customer ? Math.floor(total * POINTS_PER_SOL) : 0;

        // Comandas para barra y cocina
        const byStation = new Map<"barra" | "cocina", KitchenTicket["items"]>();
        for (const item of input.items) {
          const prod = productMap.get(item.productId);
          const station = prod && BAR_CATEGORIES.has(prod.categoryId) ? "barra" : "cocina";
          const detail = [item.sizeName, ...item.extraNames].filter(Boolean).join(" · ") || undefined;
          const list = byStation.get(station) ?? [];
          list.push({ name: item.name, qty: item.qty, detail, note: item.note });
          byStation.set(station, list);
        }
        const newTickets: KitchenTicket[] = [...byStation].map(([station, items]) => ({
          id: uid("kt"),
          saleNumber: number,
          createdAt: now,
          orderType: input.orderType,
          table: input.table,
          customer: customer?.name ?? input.customer,
          station,
          items,
          status: "pendiente",
          priority: false,
        }));

        const sale: Sale = {
          id: uid("sale"),
          number,
          createdAt: now,
          items: input.items,
          subtotal,
          discount: round2(input.discount),
          coupon: input.coupon,
          total,
          cost: round2(input.items.reduce((a, i) => a + i.unitCost * i.qty, 0)),
          payments: input.payments,
          change: round2(Math.max(0, paid - total)),
          orderType: input.orderType,
          table: input.table,
          customer: input.ruc ? `${input.customer ?? ""} · RUC ${input.ruc}`.trim() : input.customer,
          docType: input.docType,
          docNumber,
          status: "completada",
          cashierId: s.userId ?? "u_caja",
          sessionId: session?.id,
          customerId: customer?.id,
          pointsEarned: pointsEarned || undefined,
        };
        set({
          tickets: [...s.tickets, ...newTickets],
          customers: customer
            ? s.customers.map((c) =>
                c.id === customer.id
                  ? { ...c, points: c.points + pointsEarned, spent: round2(c.spent + total), visits: c.visits + 1, lastVisit: now }
                  : c,
              )
            : s.customers,
          tables:
            input.orderType === "local" && input.table
              ? s.tables.map((t) => (t.name === input.table && t.status !== "ocupada" ? { ...t, status: "ocupada", since: now } : t))
              : s.tables,
          sales: [...s.sales, sale],
          ingredients: s.ingredients.map((i) => ingMap.get(i.id) ?? i),
          movements: [...s.movements, ...newMovs],
          nextNumber: number + 1,
          docSeq: { ...s.docSeq, [seqKey]: seq + 1 },
        });
        return sale;
      },

      voidSale: (saleId, reason) => {
        const s = get();
        const sale = s.sales.find((x) => x.id === saleId);
        if (!sale || sale.status === "anulada") return;
        const now = new Date().toISOString();
        // Devuelve al stock lo que se descontó en esa venta
        const back = s.movements.filter((m) => m.type === "venta" && m.ref === `Venta #${sale.number}`);
        const ingMap = new Map(s.ingredients.map((i) => [i.id, { ...i }]));
        const movs: StockMovement[] = back.map((m) => {
          const ing = ingMap.get(m.ingredientId)!;
          ing.stock = round2(ing.stock - m.qty);
          return {
            id: uid("mv"),
            date: now,
            ingredientId: m.ingredientId,
            type: "anulación",
            qty: -m.qty,
            unitCost: m.unitCost,
            balance: ing.stock,
            ref: `Anulación #${sale.number}`,
            userId: s.userId ?? undefined,
          };
        });
        set({
          customers: sale.customerId
            ? s.customers.map((c) =>
                c.id === sale.customerId
                  ? { ...c, points: Math.max(0, c.points - (sale.pointsEarned ?? 0)), spent: round2(Math.max(0, c.spent - sale.total)), visits: Math.max(0, c.visits - 1) }
                  : c,
              )
            : s.customers,
          tickets: s.tickets.filter((t) => !(t.saleNumber === sale.number && t.status !== "entregado")),
          sales: s.sales.map((x) => (x.id === saleId ? { ...x, status: "anulada", voidReason: reason } : x)),
          ingredients: s.ingredients.map((i) => ingMap.get(i.id) ?? i),
          movements: [...s.movements, ...movs],
        });
      },

      saveProduct: (p) =>
        set((s) => ({
          products: s.products.some((x) => x.id === p.id) ? s.products.map((x) => (x.id === p.id ? p : x)) : [...s.products, p],
        })),
      deleteProduct: (id) => set((s) => ({ products: s.products.filter((x) => x.id !== id) })),
      saveIngredient: (i) =>
        set((s) => ({
          ingredients: s.ingredients.some((x) => x.id === i.id) ? s.ingredients.map((x) => (x.id === i.id ? i : x)) : [...s.ingredients, i],
        })),

      registerMovement: ({ ingredientId, type, qty, unitCost, note }) => {
        const s = get();
        const ing = s.ingredients.find((i) => i.id === ingredientId);
        if (!ing) return;
        const signed = type === "entrada" ? Math.abs(qty) : type === "merma" ? -Math.abs(qty) : qty;
        const newStock = round2(ing.stock + signed);
        let cost = ing.costPerUnit;
        // Costo promedio ponderado al recibir mercadería
        if (type === "entrada" && unitCost && unitCost > 0) {
          const prevQty = Math.max(0, ing.stock);
          cost = (prevQty * ing.costPerUnit + Math.abs(qty) * unitCost) / (prevQty + Math.abs(qty));
        }
        const mv: StockMovement = {
          id: uid("mv"),
          date: new Date().toISOString(),
          ingredientId,
          type,
          qty: signed,
          unitCost: type === "entrada" && unitCost ? unitCost : ing.costPerUnit,
          balance: newStock,
          note,
          userId: s.userId ?? undefined,
        };
        set({
          ingredients: s.ingredients.map((i) => (i.id === ingredientId ? { ...i, stock: newStock, costPerUnit: cost } : i)),
          movements: [...s.movements, mv],
        });
      },

      openSession: (amount) => {
        const s = get();
        if (s.sessions.some((x) => x.status === "abierta")) return;
        set({
          sessions: [
            ...s.sessions,
            { id: uid("cs"), openedAt: new Date().toISOString(), openedBy: s.userId ?? "u_caja", openingAmount: round2(amount), status: "abierta" },
          ],
        });
      },
      addCashMovement: (type, amount, reason) => {
        const s = get();
        const session = s.sessions.find((x) => x.status === "abierta");
        if (!session) return;
        set({
          cashMovements: [
            ...s.cashMovements,
            { id: uid("cm"), sessionId: session.id, date: new Date().toISOString(), type, amount: round2(amount), reason, userId: s.userId ?? "u_caja" },
          ],
        });
      },
      closeSession: (counted, note) => {
        const s = get();
        const session = s.sessions.find((x) => x.status === "abierta");
        if (!session) return;
        const expected = expectedCash(session, s.sales, s.cashMovements);
        set({
          sessions: s.sessions.map((x) =>
            x.id === session.id
              ? {
                  ...x,
                  status: "cerrada",
                  closedAt: new Date().toISOString(),
                  closedBy: s.userId ?? "u_caja",
                  expectedCash: expected,
                  countedCash: round2(counted),
                  difference: round2(counted - expected),
                  note,
                }
              : x,
          ),
        });
      },

      /* ---------------- Fase 2 ---------------- */

      saveEmployee: (e) => set((s) => ({ employees: upsert(s.employees, e) })),
      saveShift: (sh) => set((s) => ({ shifts: upsert(s.shifts, sh) })),
      deleteShift: (id) => set((s) => ({ shifts: s.shifts.filter((x) => x.id !== id) })),
      clockIn: (employeeId) => {
        const s = get();
        const now = new Date();
        const date = dayKeyLocal(now);
        if (s.attendance.some((a) => a.employeeId === employeeId && !a.clockOut)) return;
        const shift = s.shifts.find((x) => x.employeeId === employeeId && x.date === date);
        let lateMin = 0;
        if (shift) {
          const [h, m] = shift.start.split(":").map(Number);
          const start = new Date(now);
          start.setHours(h, m, 0, 0);
          const [eh, em] = shift.end.split(":").map(Number);
          const end = new Date(now);
          end.setHours(eh, em, 0, 0);
          // tolerancia de 5 minutos; si marca después de que terminó el turno no cuenta como tardanza
          lateMin = now > end ? 0 : Math.max(0, Math.round((now.getTime() - start.getTime()) / 60000) - 5);
        }
        set({ attendance: [...s.attendance, { id: uid("at"), employeeId, date, clockIn: now.toISOString(), lateMin, tips: 0 }] });
      },
      clockOut: (employeeId, tips) =>
        set((s) => ({
          attendance: s.attendance.map((a) =>
            a.employeeId === employeeId && !a.clockOut ? { ...a, clockOut: new Date().toISOString(), tips: round2(a.tips + tips) } : a,
          ),
        })),

      saveSupplier: (sp) => set((s) => ({ suppliers: upsert(s.suppliers, sp) })),
      savePurchase: (input) => {
        const s = get();
        const existing = s.purchases.find((x) => x.id === input.id);
        const po: PurchaseOrder = {
          ...input,
          number: existing?.number ?? input.number ?? s.nextPurchase,
          total: round2(input.lines.reduce((a, l) => a + l.qty * l.unitCost, 0)),
        };
        set({ purchases: upsert(s.purchases, po), nextPurchase: existing ? s.nextPurchase : s.nextPurchase + 1 });
        return po;
      },
      setPurchaseStatus: (id, status) => set((s) => ({ purchases: s.purchases.map((p) => (p.id === id ? { ...p, status } : p)) })),
      receivePurchase: (id, lines, invoice) => {
        const s = get();
        const po = s.purchases.find((p) => p.id === id);
        if (!po || po.status === "recibida" || po.status === "anulada") return;
        // Cada línea recibida entra al inventario con costo promedio ponderado
        for (const l of lines) {
          if (l.qty <= 0) continue;
          get().registerMovement({ ingredientId: l.ingredientId, type: "entrada", qty: l.qty, unitCost: l.unitCost, note: `Recepción OC-${po.number}` });
        }
        const sup = s.suppliers.find((x) => x.id === po.supplierId);
        const now = new Date();
        const due = new Date(now);
        due.setDate(now.getDate() + (sup?.creditDays ?? 0));
        const received = lines.filter((l) => l.qty > 0);
        set((st) => ({
          movements: st.movements.map((m) => (m.note === `Recepción OC-${po.number}` && !m.ref ? { ...m, ref: `OC-${po.number}` } : m)),
          purchases: st.purchases.map((p) =>
            p.id === id
              ? {
                  ...p,
                  status: "recibida",
                  receivedAt: now.toISOString(),
                  invoice: invoice || undefined,
                  dueDate: dayKeyLocal(due),
                  paidAt: sup && sup.creditDays === 0 ? now.toISOString() : undefined,
                  lines: p.lines.map((pl) => {
                    const r = received.find((x) => x.ingredientId === pl.ingredientId);
                    return { ...pl, receivedQty: r?.qty ?? 0, unitCost: r?.unitCost ?? pl.unitCost };
                  }),
                  total: round2(received.reduce((a, l) => a + l.qty * l.unitCost, 0)),
                }
              : p,
          ),
        }));
      },
      payPurchase: (id) => set((s) => ({ purchases: s.purchases.map((p) => (p.id === id ? { ...p, paidAt: new Date().toISOString() } : p)) })),

      saveCustomer: (c) => set((s) => ({ customers: upsert(s.customers, c) })),
      redeemPoints: (id, points) =>
        set((s) => ({ customers: s.customers.map((c) => (c.id === id ? { ...c, points: Math.max(0, c.points - points) } : c)) })),
      addFeedback: (f) =>
        set((s) => ({ feedback: [...s.feedback, { ...f, id: uid("fb"), date: new Date().toISOString(), status: f.kind === "reclamo" ? "abierto" : "resuelto" }] })),
      resolveFeedback: (id) => set((s) => ({ feedback: s.feedback.map((f) => (f.id === id ? { ...f, status: "resuelto" } : f)) })),

      saveExpense: (e) => set((s) => ({ expenses: upsert(s.expenses, e) })),
      deleteExpense: (id) => set((s) => ({ expenses: s.expenses.filter((x) => x.id !== id) })),

      setTableStatus: (id, status, guests) =>
        set((s) => ({
          tables: s.tables.map((t) =>
            t.id === id ? { ...t, status, since: status === "libre" ? undefined : new Date().toISOString(), guests: status === "ocupada" ? guests ?? t.guests : undefined } : t,
          ),
        })),
      saveTable: (t) => set((s) => ({ tables: upsert(s.tables, t) })),
      saveReservation: (r) => set((s) => ({ reservations: upsert(s.reservations, r) })),
      setReservationStatus: (id, status) =>
        set((s) => {
          const r = s.reservations.find((x) => x.id === id);
          const now = new Date().toISOString();
          return {
            reservations: s.reservations.map((x) => (x.id === id ? { ...x, status } : x)),
            tables:
              r?.tableId && status === "sentada"
                ? s.tables.map((t) => (t.id === r.tableId ? { ...t, status: "ocupada", since: now, guests: r.people } : t))
                : r?.tableId && (status === "cancelada" || status === "no asistió")
                  ? s.tables.map((t) => (t.id === r.tableId && t.status === "reservada" ? { ...t, status: "libre", since: undefined } : t))
                  : s.tables,
          };
        }),

      advanceTicket: (id) =>
        set((s) => {
          const now = new Date().toISOString();
          return {
            tickets: s.tickets.map((t) => {
              if (t.id !== id) return t;
              if (t.status === "pendiente") return { ...t, status: "preparando", startedAt: now, assigneeId: t.assigneeId ?? s.employees.find((e) => e.userId === s.userId)?.id };
              if (t.status === "preparando") return { ...t, status: "listo", readyAt: now, items: t.items.map((i) => ({ ...i, done: true })) };
              if (t.status === "listo") return { ...t, status: "entregado", deliveredAt: now };
              return t;
            }),
          };
        }),
      toggleTicketItem: (id, index) =>
        set((s) => ({
          tickets: s.tickets.map((t) => (t.id === id ? { ...t, items: t.items.map((it, i) => (i === index ? { ...it, done: !it.done } : it)) } : t)),
        })),
      assignTicket: (id, employeeId) => set((s) => ({ tickets: s.tickets.map((t) => (t.id === id ? { ...t, assigneeId: employeeId } : t)) })),
      togglePriority: (id) => set((s) => ({ tickets: s.tickets.map((t) => (t.id === id ? { ...t, priority: !t.priority } : t)) })),
    }),
    {
      name: "nv-coffe-admin",
      version: DATA_VERSION,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      // Quien ya usaba la fase 1 conserva sus datos y recibe los datos demo nuevos.
      migrate: (persisted, version) => {
        const st = (persisted ?? {}) as Partial<Data>;
        if (version < 2) return { ...st, ...phase2Seed(), version: DATA_VERSION } as never;
        return st as never;
      },
    },
  ),
);

export function sessionTotals(session: CashSession, sales: Sale[], movements: CashMovement[]) {
  const ss = sales.filter((x) => x.sessionId === session.id && x.status === "completada");
  const byMethod: Record<string, number> = { efectivo: 0, tarjeta: 0, yape: 0, plin: 0, transferencia: 0 };
  let change = 0;
  for (const sale of ss) {
    for (const p of sale.payments) byMethod[p.method] = round2((byMethod[p.method] ?? 0) + p.amount);
    change += sale.change;
  }
  const mv = movements.filter((m) => m.sessionId === session.id);
  const ingresos = round2(mv.filter((m) => m.type === "ingreso").reduce((a, m) => a + m.amount, 0));
  const egresos = round2(mv.filter((m) => m.type === "egreso").reduce((a, m) => a + m.amount, 0));
  const cashIn = round2(byMethod.efectivo - change);
  return {
    count: ss.length,
    total: round2(ss.reduce((a, x) => a + x.total, 0)),
    byMethod,
    cashIn,
    ingresos,
    egresos,
    expected: round2(session.openingAmount + cashIn + ingresos - egresos),
  };
}

export const expectedCash = (session: CashSession, sales: Sale[], movements: CashMovement[]) =>
  sessionTotals(session, sales, movements).expected;

export const useCurrentUser = () => {
  const id = useStore((s) => s.userId);
  return DEMO_USERS.find((u) => u.id === id) ?? null;
};

export { DEMO_USERS };

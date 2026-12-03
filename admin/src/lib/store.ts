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
} from "./types";
import {
  CATEGORIES,
  DEMO_USERS,
  seedExtras,
  seedHistory,
  seedIngredients,
  seedProducts,
} from "./seed";
import { round2, uid } from "./format";
import { scaledQty } from "./costing";

export interface CheckoutInput {
  items: SaleItem[];
  discount: number;
  coupon?: string;
  payments: Payment[];
  orderType: OrderType;
  table?: string;
  customer?: string;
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
}

export const DATA_VERSION = 1;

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
  };
}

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
        };
        set({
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
    }),
    {
      name: "nv-coffe-admin",
      version: DATA_VERSION,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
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

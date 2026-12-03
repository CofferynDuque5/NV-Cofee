/**
 * DATOS DE DEMOSTRACIÓN
 * Todo lo que está en este archivo es ficticio y sirve solo para mostrar el
 * funcionamiento del panel. Se reemplaza por la base de datos (Supabase /
 * PostgreSQL) cuando se conecte el backend. Ver supabase/migrations.
 */
import type {
  CashSession,
  Category,
  Coupon,
  Extra,
  Ingredient,
  PaymentMethod,
  Product,
  Sale,
  SaleItem,
  StockMovement,
  User,
  OrderType,
} from "./types";
import { dayKey, round2 } from "./format";
import { unitCostOf } from "./costing";

export const DEMO_USERS: User[] = [
  { id: "u_admin", name: "Admin NV", email: "admin@nvcoffe.pe", role: "propietario", pin: "1234" },
  { id: "u_gerente", name: "Gerencia Centro", email: "gerente@nvcoffe.pe", role: "gerente", pin: "4444" },
  { id: "u_caja", name: "Lucía (Caja)", email: "caja@nvcoffe.pe", role: "cajero", pin: "1111" },
  { id: "u_barista", name: "Diego (Barista)", email: "barista@nvcoffe.pe", role: "barista", pin: "2222" },
  { id: "u_almacen", name: "Rosa (Almacén)", email: "almacen@nvcoffe.pe", role: "almacenista", pin: "3333" },
];

export const CATEGORIES: Category[] = [
  { id: "cat_hot", name: "Bebidas calientes", emoji: "☕" },
  { id: "cat_cold", name: "Bebidas frías", emoji: "🧋" },
  { id: "cat_bakery", name: "Postres y panadería", emoji: "🥐" },
  { id: "cat_food", name: "Comidas y combos", emoji: "🥪" },
];

const ing = (
  id: string,
  name: string,
  unit: Ingredient["unit"],
  costPerUnit: number,
  stock: number,
  minStock: number,
  category: Ingredient["category"],
  extra: Partial<Ingredient> = {},
): Ingredient => ({ id, name, unit, costPerUnit, stock, minStock, category, location: "Almacén principal", ...extra });

const inDays = (d: number) => {
  const x = new Date();
  x.setDate(x.getDate() + d);
  return dayKey(x);
};

export const seedIngredients = (): Ingredient[] => [
  ing("i_cafe", "Café en grano (tostado medio)", "g", 0.0667, 4200, 2000, "Café", { lot: "L-2611-07", expiresAt: inDays(70) }),
  ing("i_leche", "Leche entera", "ml", 0.006, 18000, 10000, "Lácteos", { location: "Refrigerador 1", expiresAt: inDays(5), lot: "L-1202" }),
  ing("i_avena", "Leche de avena", "ml", 0.012, 2400, 4000, "Lácteos", { location: "Refrigerador 1", expiresAt: inDays(40) }),
  ing("i_azucar", "Azúcar", "g", 0.02, 5200, 1500, "Endulzantes"),
  ing("i_choco", "Chocolate en polvo", "g", 0.045, 850, 1000, "Endulzantes", { expiresAt: inDays(120) }),
  ing("i_vainilla", "Jarabe de vainilla", "ml", 0.05, 1400, 500, "Endulzantes"),
  ing("i_caramelo", "Jarabe de caramelo", "ml", 0.05, 1100, 500, "Endulzantes"),
  ing("i_crema", "Crema batida", "ml", 0.03, 2600, 1000, "Lácteos", { location: "Refrigerador 1", expiresAt: inDays(3) }),
  ing("i_hielo", "Hielo", "g", 0.001, 15000, 5000, "Otros", { location: "Congelador" }),
  ing("i_te", "Infusión en sobre", "ud", 0.35, 140, 50, "Otros"),
  ing("i_limon", "Limón", "ud", 0.25, 90, 40, "Otros", { expiresAt: inDays(6) }),
  ing("i_croissant", "Croissant (proveedor)", "ud", 1.8, 22, 12, "Panadería", { expiresAt: inDays(1) }),
  ing("i_brownie", "Brownie (porción)", "ud", 2.1, 6, 10, "Panadería", { expiresAt: inDays(2) }),
  ing("i_muffin", "Muffin de arándanos", "ud", 1.9, 16, 8, "Panadería", { expiresAt: inDays(2) }),
  ing("i_cheesecake", "Cheesecake (porción)", "ud", 3.5, 12, 6, "Panadería", { location: "Refrigerador 2", expiresAt: inDays(3) }),
  ing("i_galleta", "Galleta artesanal", "ud", 0.9, 40, 15, "Panadería", { expiresAt: inDays(8) }),
  ing("i_pan", "Pan para sándwich", "ud", 0.8, 30, 15, "Panadería", { expiresAt: inDays(2) }),
  ing("i_jamon", "Jamón ahumado", "g", 0.04, 2200, 800, "Otros", { location: "Refrigerador 2", expiresAt: inDays(9) }),
  ing("i_queso", "Queso andino", "g", 0.035, 1800, 700, "Lácteos", { location: "Refrigerador 2", expiresAt: inDays(12) }),
  ing("i_vaso", "Vaso caliente 12 oz + tapa", "ud", 0.6, 640, 300, "Descartables"),
  ing("i_vaso_frio", "Vaso frío 16 oz + domo", "ud", 0.75, 380, 200, "Descartables"),
];

const HOT_SIZES = [
  { id: "s_ch", name: "Chico 8 oz", priceDelta: -1.5, factor: 0.75 },
  { id: "s_md", name: "Mediano 12 oz", priceDelta: 0, factor: 1 },
  { id: "s_gr", name: "Grande 16 oz", priceDelta: 2.5, factor: 1.3 },
];
const COLD_SIZES = [
  { id: "s_md", name: "Mediano 16 oz", priceDelta: 0, factor: 1 },
  { id: "s_gr", name: "Grande 20 oz", priceDelta: 3, factor: 1.25 },
];

export const seedExtras = (): Extra[] => [
  { id: "x_shot", name: "Shot extra de espresso", price: 2.5, recipe: [{ ingredientId: "i_cafe", qty: 9 }] },
  { id: "x_avena", name: "Cambiar a leche de avena", price: 2, recipe: [{ ingredientId: "i_avena", qty: 150 }] },
  { id: "x_vainilla", name: "Jarabe de vainilla", price: 1.5, recipe: [{ ingredientId: "i_vainilla", qty: 15 }] },
  { id: "x_caramelo", name: "Jarabe de caramelo", price: 1.5, recipe: [{ ingredientId: "i_caramelo", qty: 15 }] },
  { id: "x_crema", name: "Crema batida", price: 2, recipe: [{ ingredientId: "i_crema", qty: 30 }] },
  { id: "x_canela", name: "Canela", price: 0.5, recipe: [] },
];

const HOT_EXTRAS = ["x_shot", "x_avena", "x_vainilla", "x_caramelo", "x_crema", "x_canela"];
const COLD_EXTRAS = ["x_shot", "x_avena", "x_vainilla", "x_caramelo", "x_crema"];

const p = (
  id: string,
  name: string,
  categoryId: string,
  price: number,
  emoji: string,
  description: string,
  recipe: Product["recipe"],
  opts: Partial<Product> = {},
): Product => ({
  id,
  name,
  description,
  categoryId,
  price,
  emoji,
  active: true,
  online: true,
  sizes: [],
  extraIds: [],
  recipe,
  otherCost: 0.2,
  allergens: [],
  ...opts,
});

export const seedProducts = (): Product[] => [
  p("p_espresso", "Espresso", "cat_hot", 6, "☕", "Shot doble de nuestro blend de la casa.", [{ ingredientId: "i_cafe", qty: 18 }], { extraIds: ["x_shot"], otherCost: 0.15 }),
  p("p_americano", "Americano", "cat_hot", 8, "☕", "Espresso con agua caliente.", [{ ingredientId: "i_cafe", qty: 18 }, { ingredientId: "i_vaso", qty: 1 }], { sizes: HOT_SIZES, extraIds: HOT_EXTRAS }),
  p("p_cappuccino", "Cappuccino", "cat_hot", 12, "☕", "Espresso, leche texturizada y espuma.", [
    { ingredientId: "i_cafe", qty: 18 },
    { ingredientId: "i_leche", qty: 150 },
    { ingredientId: "i_azucar", qty: 5 },
    { ingredientId: "i_vaso", qty: 1 },
  ], { sizes: HOT_SIZES, extraIds: HOT_EXTRAS, otherCost: 0.4, allergens: ["Lácteos"] }),
  p("p_latte", "Latte", "cat_hot", 12.5, "🥛", "Espresso con abundante leche vaporizada.", [
    { ingredientId: "i_cafe", qty: 18 },
    { ingredientId: "i_leche", qty: 200 },
    { ingredientId: "i_vaso", qty: 1 },
  ], { sizes: HOT_SIZES, extraIds: HOT_EXTRAS, otherCost: 0.4, allergens: ["Lácteos"] }),
  p("p_mocha", "Mocha", "cat_hot", 14, "🍫", "Espresso, chocolate, leche y crema batida.", [
    { ingredientId: "i_cafe", qty: 18 },
    { ingredientId: "i_leche", qty: 180 },
    { ingredientId: "i_choco", qty: 20 },
    { ingredientId: "i_crema", qty: 20 },
    { ingredientId: "i_vaso", qty: 1 },
  ], { sizes: HOT_SIZES, extraIds: HOT_EXTRAS, otherCost: 0.4, allergens: ["Lácteos"] }),
  p("p_choco", "Chocolate caliente", "cat_hot", 11, "🍫", "Chocolate espeso con leche.", [
    { ingredientId: "i_choco", qty: 30 },
    { ingredientId: "i_leche", qty: 220 },
    { ingredientId: "i_vaso", qty: 1 },
  ], { sizes: HOT_SIZES, extraIds: ["x_crema", "x_canela", "x_avena"], allergens: ["Lácteos"] }),
  p("p_infusion", "Infusión", "cat_hot", 7, "🍵", "Manzanilla, menta o hierba luisa.", [
    { ingredientId: "i_te", qty: 1 },
    { ingredientId: "i_vaso", qty: 1 },
  ]),
  p("p_frappe", "Frappuccino caramelo", "cat_cold", 16, "🧋", "Café, leche, hielo, caramelo y crema.", [
    { ingredientId: "i_cafe", qty: 18 },
    { ingredientId: "i_leche", qty: 150 },
    { ingredientId: "i_hielo", qty: 200 },
    { ingredientId: "i_crema", qty: 30 },
    { ingredientId: "i_caramelo", qty: 20 },
    { ingredientId: "i_vaso_frio", qty: 1 },
  ], { sizes: COLD_SIZES, extraIds: COLD_EXTRAS, otherCost: 0.4, allergens: ["Lácteos"] }),
  p("p_iced", "Café helado", "cat_cold", 11, "🧊", "Espresso sobre hielo.", [
    { ingredientId: "i_cafe", qty: 18 },
    { ingredientId: "i_hielo", qty: 180 },
    { ingredientId: "i_vaso_frio", qty: 1 },
  ], { sizes: COLD_SIZES, extraIds: COLD_EXTRAS }),
  p("p_limonada", "Limonada frozen", "cat_cold", 9, "🍋", "Limón, azúcar y hielo.", [
    { ingredientId: "i_limon", qty: 2 },
    { ingredientId: "i_azucar", qty: 25 },
    { ingredientId: "i_hielo", qty: 220 },
    { ingredientId: "i_vaso_frio", qty: 1 },
  ], { sizes: COLD_SIZES }),
  p("p_croissant", "Croissant", "cat_bakery", 8, "🥐", "Croissant de mantequilla.", [{ ingredientId: "i_croissant", qty: 1 }], { allergens: ["Gluten", "Lácteos"] }),
  p("p_brownie", "Brownie", "cat_bakery", 9, "🍫", "Brownie de chocolate con nueces.", [{ ingredientId: "i_brownie", qty: 1 }], { allergens: ["Gluten", "Frutos secos"] }),
  p("p_muffin", "Muffin", "cat_bakery", 8.5, "🧁", "Muffin de arándanos.", [{ ingredientId: "i_muffin", qty: 1 }], { allergens: ["Gluten", "Huevo"] }),
  p("p_cheesecake", "Cheesecake", "cat_bakery", 7.5, "🍰", "Cheesecake de maracuyá.", [{ ingredientId: "i_cheesecake", qty: 1 }], { allergens: ["Lácteos", "Gluten"] }),
  p("p_galleta", "Galleta", "cat_bakery", 5, "🍪", "Galleta de avena y chispas.", [{ ingredientId: "i_galleta", qty: 1 }], { allergens: ["Gluten"] }),
  p("p_sandwich", "Sándwich jamón y queso", "cat_food", 13, "🥪", "Pan artesanal, jamón ahumado y queso andino.", [
    { ingredientId: "i_pan", qty: 1 },
    { ingredientId: "i_jamon", qty: 60 },
    { ingredientId: "i_queso", qty: 40 },
  ], { otherCost: 0.5, allergens: ["Gluten", "Lácteos"] }),
  p("p_combo", "Combo Desayuno NV", "cat_food", 13.5, "🍳", "Cappuccino mediano + croissant.", [
    { ingredientId: "i_cafe", qty: 18 },
    { ingredientId: "i_leche", qty: 150 },
    { ingredientId: "i_vaso", qty: 1 },
    { ingredientId: "i_croissant", qty: 1 },
  ], { otherCost: 0.5, allergens: ["Gluten", "Lácteos"] }),
];

export const COUPONS: Coupon[] = [
  { code: "CAFE10", type: "percent", value: 10, description: "10% de descuento" },
  { code: "HAPPYHOUR", type: "percent", value: 15, description: "Happy hour 15%" },
  { code: "BIENVENIDA", type: "amount", value: 5, description: "S/ 5 de descuento" },
];

/* ---------- Generador de historial de ventas (determinista) ---------- */

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const POPULARITY: [string, number][] = [
  ["p_cappuccino", 22],
  ["p_latte", 16],
  ["p_croissant", 12],
  ["p_frappe", 11],
  ["p_americano", 10],
  ["p_espresso", 6],
  ["p_mocha", 6],
  ["p_brownie", 5],
  ["p_iced", 5],
  ["p_sandwich", 5],
  ["p_muffin", 4],
  ["p_cheesecake", 4],
  ["p_combo", 4],
  ["p_choco", 3],
  ["p_galleta", 3],
  ["p_limonada", 3],
  ["p_infusion", 2],
];
const HOUR_WEIGHT = [0, 0, 0, 0, 0, 0, 0, 6, 10, 9, 6, 5, 7, 8, 6, 5, 7, 9, 8, 6, 4, 2, 0, 0];
const DAY_FACTOR = [1.25, 0.8, 0.85, 0.9, 0.95, 1.1, 1.35]; // dom..sáb

export interface SeedResult {
  sales: Sale[];
  movements: StockMovement[];
  sessions: CashSession[];
  nextNumber: number;
}

export function seedHistory(products: Product[], ingredients: Ingredient[], extras: { id: string; name: string; price: number; recipe: Product["recipe"] }[]): SeedResult {
  const rand = rng(20261203);
  const pick = () => {
    const total = POPULARITY.reduce((a, [, w]) => a + w, 0);
    let r = rand() * total;
    for (const [id, w] of POPULARITY) {
      if ((r -= w) <= 0) return id;
    }
    return POPULARITY[0][0];
  };
  const byId = new Map(products.map((x) => [x.id, x]));
  const ingMap = new Map(ingredients.map((x) => [x.id, x]));
  const sales: Sale[] = [];
  const consumption = new Map<string, Map<string, number>>(); // day -> ing -> qty
  const sessions: CashSession[] = [];
  const now = new Date();
  let number = 1000;

  for (let d = 7; d >= 0; d--) {
    const day = new Date(now);
    day.setDate(now.getDate() - d);
    const key = dayKey(day);
    const dayCount = Math.round(118 * DAY_FACTOR[day.getDay()] * (0.9 + rand() * 0.2));
    const hourTotal = HOUR_WEIGHT.reduce((a, b) => a + b, 0);
    let cashSales = 0;
    for (let h = 0; h < 24; h++) {
      const n = Math.round((dayCount * HOUR_WEIGHT[h]) / hourTotal);
      for (let k = 0; k < n; k++) {
        const t = new Date(day);
        t.setHours(h, Math.floor(rand() * 60), Math.floor(rand() * 60), 0);
        if (t > now) continue;
        const lines = 1 + (rand() < 0.45 ? 1 : 0) + (rand() < 0.12 ? 1 : 0);
        const items: SaleItem[] = [];
        for (let l = 0; l < lines; l++) {
          const prod = byId.get(pick())!;
          const size = prod.sizes.length ? prod.sizes[Math.floor(rand() * prod.sizes.length)] : undefined;
          const ex = prod.extraIds.length && rand() < 0.18 ? [prod.extraIds[Math.floor(rand() * prod.extraIds.length)]] : [];
          const exObjs = ex.map((id) => extras.find((e) => e.id === id)!).filter(Boolean);
          const qty = rand() < 0.15 ? 2 : 1;
          const unitPrice = round2(prod.price + (size?.priceDelta ?? 0) + exObjs.reduce((a, e) => a + e.price, 0));
          const unitCost = round2(unitCostOf(prod, ingMap, size, exObjs));
          items.push({
            productId: prod.id,
            name: prod.name,
            sizeId: size?.id,
            sizeName: size?.name,
            extraIds: ex,
            extraNames: exObjs.map((e) => e.name),
            qty,
            unitPrice,
            unitCost,
          });
          // consumo
          const m = consumption.get(key) ?? new Map<string, number>();
          for (const line of prod.recipe) {
            const f = ingMap.get(line.ingredientId)?.unit === "ud" ? 1 : size?.factor ?? 1;
            m.set(line.ingredientId, (m.get(line.ingredientId) ?? 0) + line.qty * f * qty);
          }
          for (const e of exObjs) for (const line of e.recipe) m.set(line.ingredientId, (m.get(line.ingredientId) ?? 0) + line.qty * qty);
          consumption.set(key, m);
        }
        const subtotal = round2(items.reduce((a, i) => a + i.unitPrice * i.qty, 0));
        const discount = rand() < 0.06 ? round2(subtotal * 0.1) : 0;
        const total = round2(subtotal - discount);
        const r = rand();
        const method: PaymentMethod = r < 0.34 ? "efectivo" : r < 0.62 ? "yape" : r < 0.85 ? "tarjeta" : r < 0.95 ? "plin" : "transferencia";
        if (method === "efectivo") cashSales += total;
        const ot = rand();
        const orderType: OrderType = ot < 0.58 ? "local" : ot < 0.88 ? "llevar" : "delivery";
        number++;
        sales.push({
          id: `demo_${number}`,
          number,
          createdAt: t.toISOString(),
          items,
          subtotal,
          discount,
          coupon: discount ? "CAFE10" : undefined,
          total,
          cost: round2(items.reduce((a, i) => a + i.unitCost * i.qty, 0)),
          payments: [{ method, amount: total }],
          change: 0,
          orderType,
          table: orderType === "local" ? `Mesa ${String(1 + Math.floor(rand() * 12)).padStart(2, "0")}` : undefined,
          docType: rand() < 0.12 ? "factura" : "boleta",
          status: rand() < 0.01 ? "anulada" : "completada",
          cashierId: rand() < 0.7 ? "u_caja" : "u_admin",
          demo: true,
        });
      }
    }
    if (d > 0) {
      const opened = new Date(day);
      opened.setHours(6, 50, 0, 0);
      const closed = new Date(day);
      closed.setHours(21, 40, 0, 0);
      const expected = round2(200 + cashSales);
      const diff = [0, 0, 0, -2.5, 0, 1, 0, -0.5][d] ?? 0;
      sessions.push({
        id: `demo_cs_${key}`,
        openedAt: opened.toISOString(),
        openedBy: "u_caja",
        openingAmount: 200,
        closedAt: closed.toISOString(),
        closedBy: "u_caja",
        expectedCash: expected,
        countedCash: round2(expected + diff),
        difference: diff,
        status: "cerrada",
      });
    }
  }

  // Kardex resumido: una entrada de compra hace 8 días y el consumo diario por ventas.
  const movements: StockMovement[] = [];
  const balances = new Map<string, number>();
  // reconstruimos el saldo hacia atrás para que el kardex cuadre con el stock actual
  const totalUsed = new Map<string, number>();
  for (const m of consumption.values()) for (const [k, v] of m) totalUsed.set(k, (totalUsed.get(k) ?? 0) + v);
  const start = new Date(now);
  start.setDate(now.getDate() - 8);
  start.setHours(8, 0, 0, 0);
  for (const i of ingredients) {
    const used = totalUsed.get(i.id) ?? 0;
    // Al inicio: stock actual + todo lo consumido (las compras se registran juntas)
    const opening = Math.round(i.stock + used);
    balances.set(i.id, opening);
    movements.push({
      id: `demo_mv_in_${i.id}`,
      date: start.toISOString(),
      ingredientId: i.id,
      type: "entrada",
      qty: opening,
      unitCost: i.costPerUnit,
      balance: opening,
      note: "Inventario inicial (demo)",
      ref: "OC-DEMO",
    });
  }
  const days = [...consumption.keys()].sort();
  for (const k of days) {
    const m = consumption.get(k)!;
    const at = new Date(`${k}T22:00:00`);
    if (at > now) at.setTime(now.getTime());
    for (const [ingId, q] of m) {
      const bal = (balances.get(ingId) ?? 0) - q;
      balances.set(ingId, bal);
      movements.push({
        id: `demo_mv_${k}_${ingId}`,
        date: at.toISOString(),
        ingredientId: ingId,
        type: "venta",
        qty: -round2(q),
        unitCost: ingMap.get(ingId)!.costPerUnit,
        balance: round2(bal),
        note: `Consumo por ventas del ${k}`,
      });
    }
  }
  // ajusta el stock final para que coincida exactamente con el kardex
  for (const i of ingredients) i.stock = round2(balances.get(i.id) ?? i.stock);

  return { sales, movements, sessions, nextNumber: number + 1 };
}

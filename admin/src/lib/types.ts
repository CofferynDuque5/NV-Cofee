export type Unit = "g" | "ml" | "ud";

export type RoleId =
  | "superadmin"
  | "propietario"
  | "gerente"
  | "cajero"
  | "barista"
  | "almacenista";

export interface User {
  id: string;
  name: string;
  email: string;
  role: RoleId;
  pin: string;
}

export interface Ingredient {
  id: string;
  name: string;
  unit: Unit;
  /** costo por unidad base (por g, ml o ud) */
  costPerUnit: number;
  stock: number;
  minStock: number;
  category: "Café" | "Lácteos" | "Endulzantes" | "Panadería" | "Descartables" | "Otros";
  location: string;
  expiresAt?: string;
  lot?: string;
}

export interface RecipeLine {
  ingredientId: string;
  qty: number;
}

export interface Size {
  id: string;
  name: string;
  priceDelta: number;
  /** multiplica las cantidades de la receta base */
  factor: number;
}

export interface Extra {
  id: string;
  name: string;
  price: number;
  recipe: RecipeLine[];
}

export interface Category {
  id: string;
  name: string;
  emoji: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  price: number;
  emoji: string;
  active: boolean;
  online: boolean;
  sizes: Size[];
  extraIds: string[];
  recipe: RecipeLine[];
  /** otros costos directos por unidad (gas, servilleta, etc.) */
  otherCost: number;
  allergens: string[];
}

export type PaymentMethod = "efectivo" | "tarjeta" | "yape" | "plin" | "transferencia";
export type OrderType = "local" | "llevar" | "delivery";
export type DocType = "ticket" | "boleta" | "factura";

export interface SaleItem {
  productId: string;
  name: string;
  sizeId?: string;
  sizeName?: string;
  extraIds: string[];
  extraNames: string[];
  qty: number;
  unitPrice: number;
  unitCost: number;
  note?: string;
}

export interface Payment {
  method: PaymentMethod;
  amount: number;
}

export interface Sale {
  id: string;
  number: number;
  createdAt: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  coupon?: string;
  total: number;
  cost: number;
  payments: Payment[];
  change: number;
  orderType: OrderType;
  table?: string;
  customer?: string;
  docType: DocType;
  docNumber?: string;
  status: "completada" | "anulada";
  voidReason?: string;
  cashierId: string;
  sessionId?: string;
  demo?: boolean;
}

export type MovementType = "entrada" | "venta" | "ajuste" | "merma" | "anulación";

export interface StockMovement {
  id: string;
  date: string;
  ingredientId: string;
  type: MovementType;
  /** positivo entra, negativo sale */
  qty: number;
  unitCost: number;
  balance: number;
  note?: string;
  ref?: string;
  userId?: string;
}

export interface CashSession {
  id: string;
  openedAt: string;
  openedBy: string;
  openingAmount: number;
  closedAt?: string;
  closedBy?: string;
  expectedCash?: number;
  countedCash?: number;
  difference?: number;
  note?: string;
  status: "abierta" | "cerrada";
}

export interface CashMovement {
  id: string;
  sessionId: string;
  date: string;
  type: "ingreso" | "egreso";
  amount: number;
  reason: string;
  userId: string;
}

export interface Coupon {
  code: string;
  type: "percent" | "amount";
  value: number;
  description: string;
}

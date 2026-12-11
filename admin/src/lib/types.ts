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
  customerId?: string;
  pointsEarned?: number;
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

/* ---------------------------- Fase 2 ---------------------------- */

export interface Employee {
  id: string;
  name: string;
  role: RoleId;
  dni: string;
  phone: string;
  email?: string;
  /** usuario del sistema vinculado (para ventas por cajero) */
  userId?: string;
  payType: "mensual" | "hora";
  /** sueldo mensual o tarifa por hora, según payType */
  salary: number;
  hireDate: string;
  active: boolean;
  color: string;
}

export interface Shift {
  id: string;
  employeeId: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM */
  start: string;
  end: string;
}

export interface Attendance {
  id: string;
  employeeId: string;
  date: string;
  clockIn: string;
  clockOut?: string;
  /** minutos de tardanza frente al turno programado */
  lateMin: number;
  tips: number;
}

export interface Supplier {
  id: string;
  name: string;
  ruc: string;
  contact: string;
  phone: string;
  email: string;
  category: string;
  /** días de crédito */
  creditDays: number;
  rating: number;
  /** precios de lista por insumo (costo por unidad base) */
  prices: { ingredientId: string; unitCost: number; packQty: number }[];
  active: boolean;
}

export type PurchaseStatus = "borrador" | "enviada" | "recibida" | "anulada";

export interface PurchaseLine {
  ingredientId: string;
  /** en unidad base del insumo (g, ml, ud) */
  qty: number;
  unitCost: number;
  receivedQty?: number;
}

export interface PurchaseOrder {
  id: string;
  number: number;
  supplierId: string;
  createdAt: string;
  expectedAt?: string;
  receivedAt?: string;
  status: PurchaseStatus;
  lines: PurchaseLine[];
  total: number;
  invoice?: string;
  dueDate?: string;
  paidAt?: string;
  note?: string;
  demo?: boolean;
}

export type CustomerTier = "Bronce" | "Plata" | "Oro";

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  birthday?: string;
  points: number;
  /** total gastado acumulado (S/) */
  spent: number;
  visits: number;
  lastVisit?: string;
  favorite?: string;
  consent: boolean;
  notes?: string;
  createdAt: string;
}

export interface Feedback {
  id: string;
  customerId?: string;
  date: string;
  rating: number;
  comment: string;
  kind: "encuesta" | "reclamo";
  status: "abierto" | "resuelto";
}

export type ExpenseCategory =
  | "Alquiler"
  | "Planilla"
  | "Servicios"
  | "Insumos"
  | "Marketing"
  | "Mantenimiento"
  | "Impuestos"
  | "Otros";

export interface Expense {
  id: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  kind: "fijo" | "variable";
  method: PaymentMethod;
  ref?: string;
  demo?: boolean;
}

export type TableStatus = "libre" | "ocupada" | "reservada" | "limpieza";

export interface DiningTable {
  id: string;
  name: string;
  zone: "Salón" | "Terraza" | "Barra";
  seats: number;
  status: TableStatus;
  since?: string;
  guests?: number;
}

export interface Reservation {
  id: string;
  name: string;
  phone: string;
  /** ISO fecha y hora */
  at: string;
  people: number;
  tableId?: string;
  status: "pendiente" | "confirmada" | "sentada" | "cancelada" | "no asistió";
  source: "teléfono" | "web" | "WhatsApp" | "presencial";
  note?: string;
}

export type TicketStatus = "pendiente" | "preparando" | "listo" | "entregado";

export interface KitchenTicket {
  id: string;
  saleNumber: number;
  createdAt: string;
  orderType: OrderType;
  table?: string;
  customer?: string;
  station: "barra" | "cocina";
  items: { name: string; qty: number; detail?: string; note?: string; done?: boolean }[];
  status: TicketStatus;
  priority: boolean;
  assigneeId?: string;
  startedAt?: string;
  readyAt?: string;
  deliveredAt?: string;
}

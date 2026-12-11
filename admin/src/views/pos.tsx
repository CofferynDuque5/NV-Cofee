"use client";

import * as React from "react";
import Link from "next/link";
import {
  Banknote,
  CreditCard,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Smartphone,
  Tag,
  Trash2,
  Ban,
  ArrowLeftRight,
  Receipt as ReceiptIcon,
  StickyNote,
} from "lucide-react";
import { Badge, Button, Card, Dialog, Empty, Field, Input, PageHeader, Select, Table, Tabs, Td, Th, useToast } from "@/components/ui";
import { categories, DEMO_USERS, tierOf, useCurrentUser, useStore } from "@/lib/store";
import { COUPONS } from "@/lib/seed";
import { unitCostOf } from "@/lib/costing";
import { dayKey, money, round2, time, dateTime } from "@/lib/format";
import type { Customer, DocType, OrderType, Payment, PaymentMethod, Product, Sale, SaleItem } from "@/lib/types";
import { cn } from "@/lib/cn";

const METHODS: { id: PaymentMethod; label: string; icon: React.ReactNode }[] = [
  { id: "efectivo", label: "Efectivo", icon: <Banknote className="h-4 w-4" /> },
  { id: "tarjeta", label: "Tarjeta", icon: <CreditCard className="h-4 w-4" /> },
  { id: "yape", label: "Yape", icon: <Smartphone className="h-4 w-4" /> },
  { id: "plin", label: "Plin", icon: <Smartphone className="h-4 w-4" /> },
  { id: "transferencia", label: "Transferencia", icon: <ArrowLeftRight className="h-4 w-4" /> },
];
const METHOD_LABEL = Object.fromEntries(METHODS.map((m) => [m.id, m.label])) as Record<PaymentMethod, string>;
const ORDER_LABEL: Record<OrderType, string> = { local: "Consumo en local", llevar: "Para llevar", delivery: "Delivery" };
const IGV = 0.18;

interface CartLine extends SaleItem {
  key: string;
}

/** Busca un cliente registrado por nombre exacto o teléfono para sumarle puntos. */
function matchCustomer(customers: Customer[], text: string) {
  const t = text.trim().toLowerCase();
  if (!t) return undefined;
  const digits = t.replace(/\D/g, "");
  return customers.find((c) => c.name.toLowerCase() === t || (digits.length >= 9 && c.phone.replace(/\D/g, "") === digits));
}

export function PosView() {
  const [tab, setTab] = React.useState<"venta" | "historial">("venta");
  React.useEffect(() => {
    if (window.location.href.includes("tab=historial")) setTab("historial");
  }, []);
  return (
    <div>
      <PageHeader
        title="Punto de venta"
        subtitle="Registra ventas en mostrador; cada venta descuenta ingredientes del inventario."
        actions={
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { value: "venta", label: "Nueva venta" },
              { value: "historial", label: "Historial" },
            ]}
          />
        }
      />
      {tab === "venta" ? <NewSale /> : <History />}
    </div>
  );
}

/* ------------------------------ Nueva venta ------------------------------ */

function NewSale() {
  const customers = useStore((s) => s.customers);
  const products = useStore((s) => s.products);
  const ingredients = useStore((s) => s.ingredients);
  const extras = useStore((s) => s.extras);
  const [cat, setCat] = React.useState<string>("all");
  const [q, setQ] = React.useState("");
  const [cart, setCart] = React.useState<CartLine[]>([]);
  const [customizing, setCustomizing] = React.useState<Product | null>(null);
  const [orderType, setOrderType] = React.useState<OrderType>("local");
  const [table, setTable] = React.useState("");
  const [customer, setCustomer] = React.useState("");
  const [coupon, setCoupon] = React.useState("");
  const [couponApplied, setCouponApplied] = React.useState<(typeof COUPONS)[number] | null>(null);
  const [manualPct, setManualPct] = React.useState(0);
  const [checkout, setCheckout] = React.useState(false);
  const [receipt, setReceipt] = React.useState<Sale | null>(null);
  const [mobileCart, setMobileCart] = React.useState(false);
  const { toast, toastNode } = useToast();
  const ingMap = React.useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);

  // Disponibilidad: si falta algún ingrediente para 1 unidad, se marca como agotado
  const available = (p: Product) =>
    p.recipe.every((l) => {
      const ing = ingMap.get(l.ingredientId);
      return ing ? ing.stock >= l.qty : true;
    });

  const list = products.filter(
    (p) => p.active && (cat === "all" || p.categoryId === cat) && (!q || p.name.toLowerCase().includes(q.toLowerCase())),
  );

  const addLine = (p: Product, sizeId?: string, extraIds: string[] = [], qty = 1, note?: string) => {
    const size = p.sizes.find((z) => z.id === sizeId);
    const exObjs = extras.filter((e) => extraIds.includes(e.id));
    const unitPrice = round2(p.price + (size?.priceDelta ?? 0) + exObjs.reduce((a, e) => a + e.price, 0));
    const unitCost = round2(unitCostOf(p, ingMap, size, exObjs));
    const key = [p.id, sizeId ?? "", [...extraIds].sort().join("+"), note ?? ""].join("|");
    setCart((c) => {
      const found = c.find((l) => l.key === key);
      if (found) return c.map((l) => (l.key === key ? { ...l, qty: l.qty + qty } : l));
      return [
        ...c,
        { key, productId: p.id, name: p.name, sizeId, sizeName: size?.name, extraIds, extraNames: exObjs.map((e) => e.name), qty, unitPrice, unitCost, note },
      ];
    });
  };

  const onPick = (p: Product) => {
    if (p.sizes.length || p.extraIds.length) setCustomizing(p);
    else {
      addLine(p);
      toast(`${p.name} agregado`);
    }
  };

  const subtotal = round2(cart.reduce((a, l) => a + l.unitPrice * l.qty, 0));
  const couponDiscount = couponApplied ? (couponApplied.type === "percent" ? (subtotal * couponApplied.value) / 100 : couponApplied.value) : 0;
  const discount = round2(Math.min(subtotal, couponDiscount + (subtotal * manualPct) / 100));
  const total = round2(subtotal - discount);
  const count = cart.reduce((a, l) => a + l.qty, 0);

  const applyCoupon = () => {
    const c = COUPONS.find((x) => x.code === coupon.trim().toUpperCase());
    if (!c) {
      toast("Cupón no válido");
      return;
    }
    setCouponApplied(c);
    toast(`Cupón ${c.code} aplicado: ${c.description}`);
  };

  const reset = () => {
    setCart([]);
    setCoupon("");
    setCouponApplied(null);
    setManualPct(0);
    setTable("");
    setCustomer("");
    setMobileCart(false);
  };

  const cartPanel = (
    <CartPanel
      cart={cart}
      setCart={setCart}
      orderType={orderType}
      setOrderType={setOrderType}
      table={table}
      setTable={setTable}
      customer={customer}
      setCustomer={setCustomer}
      coupon={coupon}
      setCoupon={setCoupon}
      couponApplied={couponApplied}
      clearCoupon={() => setCouponApplied(null)}
      applyCoupon={applyCoupon}
      manualPct={manualPct}
      setManualPct={setManualPct}
      subtotal={subtotal}
      discount={discount}
      total={total}
      onCheckout={() => setCheckout(true)}
    />
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <div className="min-w-0">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar producto…" className="h-11 pl-9" />
          </div>
        </div>
        <div className="scroll-thin mt-3 flex gap-2 overflow-x-auto pb-1">
          {[{ id: "all", name: "Todo", emoji: "✨" }, ...categories].map((c) => (
            <button
              key={c.id}
              onClick={() => setCat(c.id)}
              className={cn(
                "flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition-colors",
                cat === c.id ? "border-primary bg-primary text-primary-ink" : "border-line bg-surface hover:bg-surface-2",
              )}
            >
              <span>{c.emoji}</span>
              {c.name}
            </button>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {list.map((p) => {
            const ok = available(p);
            return (
              <button
                key={p.id}
                onClick={() => ok && onPick(p)}
                disabled={!ok}
                className="group flex flex-col rounded-2xl border border-line bg-surface p-3 text-left transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md disabled:opacity-50 disabled:hover:translate-y-0"
              >
                <div className="grid aspect-[4/3] place-items-center rounded-xl bg-surface-2 text-4xl">{p.emoji}</div>
                <div className="mt-2.5 line-clamp-2 text-sm font-medium leading-snug">{p.name}</div>
                <div className="mt-auto flex items-center justify-between pt-1.5">
                  <span className="tabular font-semibold text-primary">{money(p.price)}</span>
                  {!ok ? <Badge tone="danger">Agotado</Badge> : p.sizes.length > 0 && <span className="text-[11px] text-muted">{p.sizes.length} tamaños</span>}
                </div>
              </button>
            );
          })}
          {!list.length && (
            <div className="col-span-full">
              <Empty title="Sin resultados">Prueba con otra búsqueda o categoría.</Empty>
            </div>
          )}
        </div>
      </div>

      <div className="hidden lg:block">
        <div className="sticky top-20">{cartPanel}</div>
      </div>

      {/* Carrito móvil / tablet */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 p-3 backdrop-blur lg:hidden">
        <Button size="lg" className="w-full" onClick={() => setMobileCart(true)}>
          <ShoppingCart className="h-4 w-4" /> Ver pedido ({count}) · {money(total)}
        </Button>
      </div>
      <div className="h-20 lg:hidden" />
      <Dialog open={mobileCart} onClose={() => setMobileCart(false)} title="Pedido actual">
        {cartPanel}
      </Dialog>

      {customizing && (
        <CustomizeDialog
          product={customizing}
          onClose={() => setCustomizing(null)}
          onAdd={(sizeId, extraIds, qty, note) => {
            addLine(customizing, sizeId, extraIds, qty, note);
            toast(`${customizing.name} agregado`);
            setCustomizing(null);
          }}
        />
      )}
      {checkout && (
        <CheckoutDialog
          total={total}
          onClose={() => setCheckout(false)}
          build={(docType, payments, ruc) => ({
            items: cart.map(({ key: _k, ...l }) => l),
            discount,
            coupon: couponApplied?.code,
            payments,
            orderType,
            table: orderType === "local" ? table || undefined : undefined,
            customer: customer || undefined,
            customerId: matchCustomer(customers, customer)?.id,
            docType,
            ruc,
          })}
          onDone={(sale) => {
            setCheckout(false);
            setReceipt(sale);
            reset();
          }}
        />
      )}
      {receipt && <ReceiptDialog sale={receipt} onClose={() => setReceipt(null)} />}
      {toastNode}
    </div>
  );
}

function CartPanel(props: {
  cart: CartLine[];
  setCart: React.Dispatch<React.SetStateAction<CartLine[]>>;
  orderType: OrderType;
  setOrderType: (v: OrderType) => void;
  table: string;
  setTable: (v: string) => void;
  customer: string;
  setCustomer: (v: string) => void;
  coupon: string;
  setCoupon: (v: string) => void;
  couponApplied: (typeof COUPONS)[number] | null;
  clearCoupon: () => void;
  applyCoupon: () => void;
  manualPct: number;
  setManualPct: (v: number) => void;
  subtotal: number;
  discount: number;
  total: number;
  onCheckout: () => void;
}) {
  const { cart, setCart } = props;
  const user = useCurrentUser();
  const tables = useStore((s) => s.tables);
  const customers = useStore((s) => s.customers);
  const matched = matchCustomer(customers, props.customer);
  const canDiscount = user && ["superadmin", "propietario", "gerente"].includes(user.role);
  const changeQty = (key: string, d: number) =>
    setCart((c) => c.flatMap((l) => (l.key !== key ? [l] : l.qty + d <= 0 ? [] : [{ ...l, qty: l.qty + d }])));

  return (
    <Card className="flex max-h-[calc(100dvh-7rem)] flex-col">
      <div className="border-b border-line p-4">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1">
          {(["local", "llevar", "delivery"] as OrderType[]).map((t) => (
            <button
              key={t}
              onClick={() => props.setOrderType(t)}
              className={cn("h-8 rounded-lg text-xs font-medium", props.orderType === t ? "bg-surface shadow-sm" : "text-muted")}
            >
              {t === "local" ? "En local" : t === "llevar" ? "Para llevar" : "Delivery"}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {props.orderType === "local" ? (
            <Select value={props.table} onChange={(e) => props.setTable(e.target.value)} aria-label="Mesa">
              <option value="">Sin mesa</option>
              {tables.map((t) => (
                <option key={t.id} value={t.name}>
                  {t.name} · {t.status === "libre" ? "libre" : t.status}
                </option>
              ))}
            </Select>
          ) : null}
          <Input
            value={props.customer}
            onChange={(e) => props.setCustomer(e.target.value)}
            placeholder={props.orderType === "delivery" ? "Cliente y dirección" : "Cliente o teléfono (suma puntos)"}
            className={props.orderType === "local" ? "" : "col-span-2"}
            list="pos-customers"
          />
          <datalist id="pos-customers">
            {customers.map((c) => (
              <option key={c.id} value={c.name}>
                {c.phone} · {c.points} pts
              </option>
            ))}
          </datalist>
          {matched && (
            <div className="col-span-2 flex items-center justify-between rounded-lg bg-olive-soft px-2.5 py-1.5 text-xs text-olive">
              <span>
                Cliente {tierOf(matched.spent)} · {matched.points} pts
              </span>
              <span>+{Math.floor(props.total)} pts con esta compra</span>
            </div>
          )}
        </div>
      </div>

      <div className="scroll-thin min-h-[120px] flex-1 overflow-y-auto px-4">
        {!cart.length ? (
          <Empty icon={<ShoppingCart className="h-7 w-7" />} title="Pedido vacío">
            Toca un producto para agregarlo.
          </Empty>
        ) : (
          <ul className="divide-y divide-line">
            {cart.map((l) => (
              <li key={l.key} className="py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{l.name}</div>
                    <div className="text-xs text-muted">
                      {[l.sizeName, ...l.extraNames].filter(Boolean).join(" · ") || "Estándar"}
                    </div>
                    {l.note && (
                      <div className="mt-0.5 flex items-center gap-1 text-xs text-accent">
                        <StickyNote className="h-3 w-3" /> {l.note}
                      </div>
                    )}
                  </div>
                  <div className="tabular text-sm font-semibold">{money(l.unitPrice * l.qty)}</div>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => changeQty(l.key, -1)} aria-label="Quitar uno">
                      <Minus className="h-3.5 w-3.5" />
                    </Button>
                    <span className="tabular w-7 text-center text-sm font-medium">{l.qty}</span>
                    <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => changeQty(l.key, 1)} aria-label="Agregar uno">
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <button className="text-muted hover:text-danger" onClick={() => setCart((c) => c.filter((x) => x.key !== l.key))} aria-label="Eliminar">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-3 border-t border-line p-4">
        {props.couponApplied ? (
          <div className="flex items-center justify-between rounded-xl bg-olive-soft px-3 py-2 text-sm text-olive">
            <span className="flex items-center gap-2">
              <Tag className="h-4 w-4" /> {props.couponApplied.code} · {props.couponApplied.description}
            </span>
            <button className="text-xs underline" onClick={props.clearCoupon}>
              Quitar
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <Input value={props.coupon} onChange={(e) => props.setCoupon(e.target.value)} placeholder="Cupón (ej. CAFE10)" className="h-9" />
            <Button variant="secondary" size="sm" className="h-9" onClick={props.applyCoupon} disabled={!props.coupon}>
              Aplicar
            </Button>
          </div>
        )}
        {canDiscount && (
          <label className="flex items-center justify-between gap-2 text-sm text-muted">
            Descuento manual
            <Select className="h-8 w-24" value={props.manualPct} onChange={(e) => props.setManualPct(Number(e.target.value))}>
              {[0, 5, 10, 15, 20, 50, 100].map((v) => (
                <option key={v} value={v}>
                  {v}%
                </option>
              ))}
            </Select>
          </label>
        )}
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between text-muted">
            <dt>Subtotal</dt>
            <dd className="tabular">{money(props.subtotal)}</dd>
          </div>
          {props.discount > 0 && (
            <div className="flex justify-between text-olive">
              <dt>Descuento</dt>
              <dd className="tabular">−{money(props.discount)}</dd>
            </div>
          )}
          <div className="flex items-baseline justify-between pt-1">
            <dt className="font-semibold">Total</dt>
            <dd className="tabular font-display text-2xl font-semibold">{money(props.total)}</dd>
          </div>
        </dl>
        <Button size="lg" className="w-full" disabled={!cart.length} onClick={props.onCheckout}>
          Cobrar {money(props.total)}
        </Button>
      </div>
    </Card>
  );
}

function CustomizeDialog({
  product,
  onClose,
  onAdd,
}: {
  product: Product;
  onClose: () => void;
  onAdd: (sizeId: string | undefined, extraIds: string[], qty: number, note?: string) => void;
}) {
  const extras = useStore((s) => s.extras).filter((e) => product.extraIds.includes(e.id));
  const defaultSize = product.sizes.find((z) => z.factor === 1) ?? product.sizes[0];
  const [sizeId, setSizeId] = React.useState(defaultSize?.id);
  const [sel, setSel] = React.useState<string[]>([]);
  const [qty, setQty] = React.useState(1);
  const [note, setNote] = React.useState("");
  const size = product.sizes.find((z) => z.id === sizeId);
  const unit = product.price + (size?.priceDelta ?? 0) + extras.filter((e) => sel.includes(e.id)).reduce((a, e) => a + e.price, 0);
  return (
    <Dialog
      open
      onClose={onClose}
      title={`${product.emoji} ${product.name}`}
      description={product.description}
      footer={
        <>
          <div className="mr-auto flex items-center gap-1">
            <Button variant="outline" size="icon" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Menos">
              <Minus className="h-4 w-4" />
            </Button>
            <span className="tabular w-8 text-center font-medium">{qty}</span>
            <Button variant="outline" size="icon" onClick={() => setQty(qty + 1)} aria-label="Más">
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <Button onClick={() => onAdd(sizeId, sel, qty, note.trim() || undefined)}>Agregar · {money(unit * qty)}</Button>
        </>
      }
    >
      {product.sizes.length > 0 && (
        <div>
          <div className="mb-2 text-sm font-medium">Tamaño</div>
          <div className="grid grid-cols-3 gap-2">
            {product.sizes.map((z) => (
              <button
                key={z.id}
                onClick={() => setSizeId(z.id)}
                className={cn("rounded-xl border p-3 text-left text-sm", sizeId === z.id ? "border-primary bg-primary-soft" : "border-line hover:bg-surface-2")}
              >
                <div className="font-medium">{z.name}</div>
                <div className="tabular text-xs text-muted">{money(product.price + z.priceDelta)}</div>
              </button>
            ))}
          </div>
        </div>
      )}
      {extras.length > 0 && (
        <div className="mt-5">
          <div className="mb-2 text-sm font-medium">Complementos</div>
          <div className="grid gap-2 sm:grid-cols-2">
            {extras.map((e) => {
              const on = sel.includes(e.id);
              return (
                <button
                  key={e.id}
                  onClick={() => setSel(on ? sel.filter((x) => x !== e.id) : [...sel, e.id])}
                  className={cn("flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm", on ? "border-olive bg-olive-soft" : "border-line hover:bg-surface-2")}
                >
                  {e.name}
                  <span className="tabular text-muted">+{money(e.price)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      <Field label="Nota para barra" className="mt-5">
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej. sin azúcar, extra caliente" />
      </Field>
    </Dialog>
  );
}

function CheckoutDialog({
  total,
  onClose,
  build,
  onDone,
}: {
  total: number;
  onClose: () => void;
  build: (doc: DocType, payments: Payment[], ruc?: string) => Parameters<ReturnType<typeof useStore.getState>["checkout"]>[0];
  onDone: (s: Sale) => void;
}) {
  const checkout = useStore((s) => s.checkout);
  const openSession = useStore((s) => s.openSession);
  const session = useStore((s) => s.sessions.find((x) => x.status === "abierta"));
  const [docType, setDocType] = React.useState<DocType>("boleta");
  const [ruc, setRuc] = React.useState("");
  const [razon, setRazon] = React.useState("");
  const [payments, setPayments] = React.useState<{ method: PaymentMethod; amount: string }[]>([{ method: "efectivo", amount: total.toFixed(2) }]);
  const [opening, setOpening] = React.useState("200");

  const paid = round2(payments.reduce((a, p) => a + (Number(p.amount) || 0), 0));
  const nonCash = round2(payments.filter((p) => p.method !== "efectivo").reduce((a, p) => a + (Number(p.amount) || 0), 0));
  const missing = round2(total - paid);
  const change = round2(Math.max(0, paid - total));
  const rucOk = docType !== "factura" || /^(10|20)\d{9}$/.test(ruc);
  const valid = missing <= 0 && nonCash <= total + 0.001 && rucOk && !!session;

  const setPay = (i: number, patch: Partial<{ method: PaymentMethod; amount: string }>) =>
    setPayments((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title="Cobrar pedido"
      description={`Total a cobrar: ${money(total)} (precios incluyen IGV)`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={!valid}
            onClick={() => {
              const clean: Payment[] = payments
                .map((p) => ({ method: p.method, amount: round2(Number(p.amount) || 0) }))
                .filter((p) => p.amount > 0);
              const input = build(docType, clean, docType === "factura" ? ruc : undefined);
              if (docType === "factura") input.customer = razon.trim() || input.customer;
              const sale = checkout(input);
              onDone(sale);
            }}
          >
            Confirmar venta
          </Button>
        </>
      }
    >
      {!session && (
        <div className="mb-4 rounded-2xl border border-warn/40 bg-warn-soft p-4 text-sm">
          <div className="font-medium text-warn">La caja está cerrada</div>
          <p className="mt-1 text-muted">Para registrar ventas abre la caja con el fondo inicial.</p>
          <div className="mt-3 flex gap-2">
            <Input value={opening} onChange={(e) => setOpening(e.target.value)} inputMode="decimal" className="h-9 w-32" aria-label="Fondo inicial" />
            <Button size="sm" className="h-9" onClick={() => openSession(Number(opening) || 0)}>
              Abrir caja
            </Button>
          </div>
        </div>
      )}

      <div className="mb-2 text-sm font-medium">Comprobante</div>
      <div className="grid grid-cols-3 gap-2">
        {(["boleta", "factura", "ticket"] as DocType[]).map((d) => (
          <button
            key={d}
            onClick={() => setDocType(d)}
            className={cn("rounded-xl border px-3 py-2.5 text-sm font-medium", docType === d ? "border-primary bg-primary-soft" : "border-line hover:bg-surface-2")}
          >
            {d === "ticket" ? "Nota de venta" : d === "boleta" ? "Boleta" : "Factura"}
          </button>
        ))}
      </div>
      {docType === "factura" && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="RUC" hint={ruc && !rucOk ? "El RUC debe tener 11 dígitos y empezar con 10 o 20." : undefined}>
            <Input value={ruc} onChange={(e) => setRuc(e.target.value.replace(/\D/g, "").slice(0, 11))} inputMode="numeric" placeholder="20xxxxxxxxx" />
          </Field>
          <Field label="Razón social">
            <Input value={razon} onChange={(e) => setRazon(e.target.value)} placeholder="Empresa S.A.C." />
          </Field>
        </div>
      )}

      <div className="mb-2 mt-5 flex items-center justify-between">
        <span className="text-sm font-medium">Pagos</span>
        <Button variant="ghost" size="sm" onClick={() => setPayments([...payments, { method: "yape", amount: Math.max(0, missing).toFixed(2) }])}>
          <Plus className="h-3.5 w-3.5" /> Otro método
        </Button>
      </div>
      <div className="space-y-3">
        {payments.map((p, i) => (
          <div key={i} className="rounded-2xl border border-line p-3">
            <div className="scroll-thin flex gap-1.5 overflow-x-auto">
              {METHODS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setPay(i, { method: m.id })}
                  className={cn(
                    "flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium",
                    p.method === m.id ? "border-primary bg-primary text-primary-ink" : "border-line hover:bg-surface-2",
                  )}
                >
                  {m.icon}
                  {m.label}
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span className="text-sm text-muted">S/</span>
              <Input value={p.amount} onChange={(e) => setPay(i, { amount: e.target.value })} inputMode="decimal" className="h-9 max-w-40" aria-label="Monto" />
              {p.method === "efectivo" &&
                [10, 20, 50, 100].map((v) => (
                  <Button key={v} variant="outline" size="sm" className="hidden sm:inline-flex" onClick={() => setPay(i, { amount: String(v) })}>
                    {v}
                  </Button>
                ))}
              {payments.length > 1 && (
                <button className="ml-auto text-muted hover:text-danger" onClick={() => setPayments(payments.filter((_, j) => j !== i))} aria-label="Quitar pago">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
        <div className="rounded-xl bg-surface-2 p-2.5">
          <dt className="text-xs text-muted">Recibido</dt>
          <dd className="tabular font-semibold">{money(paid)}</dd>
        </div>
        <div className={cn("rounded-xl p-2.5", missing > 0 ? "bg-danger-soft text-danger" : "bg-surface-2")}>
          <dt className="text-xs opacity-80">Falta</dt>
          <dd className="tabular font-semibold">{money(Math.max(0, missing))}</dd>
        </div>
        <div className="rounded-xl bg-olive-soft p-2.5 text-olive">
          <dt className="text-xs opacity-80">Vuelto</dt>
          <dd className="tabular font-semibold">{money(change)}</dd>
        </div>
      </dl>
      {nonCash > total + 0.001 && <p className="mt-2 text-xs text-danger">Los pagos con tarjeta o billetera no pueden superar el total; solo el efectivo da vuelto.</p>}
    </Dialog>
  );
}

// En la vista previa embebida (iframe) el navegador no permite imprimir.
const canPrint = () => typeof window !== "undefined" && window.self === window.top;

export function ReceiptDialog({ sale, onClose }: { sale: Sale; onClose: () => void }) {
  const cashier = DEMO_USERS.find((u) => u.id === sale.cashierId);
  const base = round2(sale.total / (1 + IGV));
  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      title={sale.status === "anulada" ? "Comprobante anulado" : "Venta registrada"}
      description={`Pedido #${sale.number} · ${ORDER_LABEL[sale.orderType]}`}
      footer={
        <>
          {canPrint() && (
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Imprimir ticket
            </Button>
          )}
          <Button onClick={onClose}>Listo</Button>
        </>
      }
    >
      <div className="print-area rounded-xl border border-dashed border-line bg-white p-4 font-mono text-[12px] leading-relaxed text-[#2e1d14]">
        <div className="text-center">
          <div className="text-sm font-bold">NV COFFE</div>
          <div>RUC 20000000001 (demo)</div>
          <div>Av. Ejemplo 123, Lima</div>
          <div className="mt-1 font-bold uppercase">{sale.docType === "ticket" ? "Nota de venta" : `${sale.docType} electrónica`}</div>
          <div>{sale.docNumber}</div>
        </div>
        <div className="my-2 border-t border-dashed border-[#c9b8a3]" />
        <div>Fecha: {new Date(sale.createdAt).toLocaleString("es-PE")}</div>
        <div>Cajero: {cashier?.name ?? "—"}</div>
        {sale.table && <div>{sale.table}</div>}
        {sale.customer && <div>Cliente: {sale.customer}</div>}
        <div className="my-2 border-t border-dashed border-[#c9b8a3]" />
        {sale.items.map((i, k) => (
          <div key={k} className="flex justify-between gap-2">
            <span>
              {i.qty} x {i.name}
              {i.sizeName ? ` (${i.sizeName.split(" ")[0]})` : ""}
              {i.extraNames.length ? ` + ${i.extraNames.join(", ")}` : ""}
            </span>
            <span>{(i.qty * i.unitPrice).toFixed(2)}</span>
          </div>
        ))}
        <div className="my-2 border-t border-dashed border-[#c9b8a3]" />
        {sale.discount > 0 && (
          <div className="flex justify-between">
            <span>Descuento {sale.coupon ?? ""}</span>
            <span>-{sale.discount.toFixed(2)}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>Op. gravada</span>
          <span>{base.toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span>IGV 18%</span>
          <span>{(sale.total - base).toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-sm font-bold">
          <span>TOTAL S/</span>
          <span>{sale.total.toFixed(2)}</span>
        </div>
        {sale.payments.map((p, k) => (
          <div key={k} className="flex justify-between">
            <span>{METHOD_LABEL[p.method]}</span>
            <span>{p.amount.toFixed(2)}</span>
          </div>
        ))}
        {sale.change > 0 && (
          <div className="flex justify-between">
            <span>Vuelto</span>
            <span>{sale.change.toFixed(2)}</span>
          </div>
        )}
        <div className="mt-3 text-center">¡Gracias por tu visita!</div>
        <div className="text-center text-[10px]">Comprobante de demostración, sin validez tributaria</div>
      </div>
    </Dialog>
  );
}

/* ------------------------------ Historial ------------------------------ */

function History() {
  const sales = useStore((s) => s.sales);
  const voidSale = useStore((s) => s.voidSale);
  const user = useCurrentUser();
  const [range, setRange] = React.useState<"hoy" | "7d">("hoy");
  const [q, setQ] = React.useState("");
  const [view, setView] = React.useState<Sale | null>(null);
  const [voiding, setVoiding] = React.useState<Sale | null>(null);
  const today = dayKey(new Date());
  const since = Date.now() - 7 * 86400000;
  const list = [...sales]
    .filter((s) => (range === "hoy" ? dayKey(s.createdAt) === today : new Date(s.createdAt).getTime() >= since))
    .filter((s) => !q || String(s.number).includes(q) || s.items.some((i) => i.name.toLowerCase().includes(q.toLowerCase())))
    .reverse();
  const shown = list.slice(0, 150);
  const ok = list.filter((s) => s.status === "completada");

  return (
    <Card>
      <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
        <Tabs
          value={range}
          onChange={setRange}
          items={[
            { value: "hoy", label: "Hoy" },
            { value: "7d", label: "Últimos 7 días" },
          ]}
        />
        <div className="relative sm:ml-auto sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="N.º de pedido o producto" className="pl-9" />
        </div>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-1 px-4 py-3 text-sm text-muted">
        <span>
          {ok.length} ventas · <span className="tabular font-medium text-text">{money(ok.reduce((a, s) => a + s.total, 0))}</span>
        </span>
        <span>{list.length - ok.length} anuladas</span>
      </div>
      {shown.length ? (
        <Table>
          <thead>
            <tr>
              <Th>Pedido</Th>
              <Th>Hora</Th>
              <Th>Detalle</Th>
              <Th>Pago</Th>
              <Th className="text-right">Total</Th>
              <Th>Estado</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {shown.map((s) => (
              <tr key={s.id} className="hover:bg-surface-2/60">
                <Td className="font-medium">#{s.number}</Td>
                <Td className="whitespace-nowrap text-muted">{range === "hoy" ? time(s.createdAt) : dateTime(s.createdAt)}</Td>
                <Td className="max-w-[260px] truncate">{s.items.map((i) => `${i.qty} ${i.name}`).join(", ")}</Td>
                <Td className="whitespace-nowrap">{s.payments.map((p) => METHOD_LABEL[p.method]).join(" + ")}</Td>
                <Td className="tabular text-right font-medium">{money(s.total)}</Td>
                <Td>{s.status === "anulada" ? <Badge tone="danger">Anulada</Badge> : <Badge tone="ok">Completada</Badge>}</Td>
                <Td className="whitespace-nowrap text-right">
                  <Button variant="ghost" size="sm" onClick={() => setView(s)}>
                    <ReceiptIcon className="h-4 w-4" />
                  </Button>
                  {s.status === "completada" && (
                    <Button variant="ghost" size="sm" className="text-danger" onClick={() => setVoiding(s)} aria-label="Anular">
                      <Ban className="h-4 w-4" />
                    </Button>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <Empty title="Sin ventas en este período">
          Registra una venta en <Link href="/pos" className="text-primary underline">Nueva venta</Link>.
        </Empty>
      )}
      {list.length > shown.length && <p className="px-4 py-3 text-xs text-muted">Mostrando las 150 más recientes.</p>}
      {view && <ReceiptDialog sale={view} onClose={() => setView(null)} />}
      {voiding && (
        <VoidDialog
          sale={voiding}
          needsPin={!user || !["superadmin", "propietario", "gerente"].includes(user.role)}
          onClose={() => setVoiding(null)}
          onConfirm={(reason) => {
            voidSale(voiding.id, reason);
            setVoiding(null);
          }}
        />
      )}
    </Card>
  );
}

function VoidDialog({ sale, needsPin, onClose, onConfirm }: { sale: Sale; needsPin: boolean; onClose: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = React.useState("");
  const [pin, setPin] = React.useState("");
  const authorized = !needsPin || DEMO_USERS.some((u) => ["propietario", "gerente", "superadmin"].includes(u.role) && u.pin === pin);
  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      title={`Anular venta #${sale.number}`}
      description={`${money(sale.total)} · se devolverán los ingredientes al inventario`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="danger" disabled={!reason.trim() || !authorized} onClick={() => onConfirm(reason.trim())}>
            Anular venta
          </Button>
        </>
      }
    >
      <Field label="Motivo">
        <Select value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="">Selecciona…</option>
          <option>Error de digitación</option>
          <option>Cliente desistió</option>
          <option>Producto defectuoso (devolución)</option>
          <option>Cobro duplicado</option>
        </Select>
      </Field>
      {needsPin && (
        <Field label="PIN de autorización (gerente o propietario)" hint="Demo: 1234" className="mt-4">
          <Input type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} />
        </Field>
      )}
    </Dialog>
  );
}

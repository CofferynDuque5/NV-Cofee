"use client";

import * as React from "react";
import { useShallow } from "zustand/react/shallow";
import { AlertTriangle, CheckCircle2, ClipboardList, Download, PackageCheck, Pencil, Plus, Send, Star, Trash2, Truck, Wallet, Wand2, XCircle } from "lucide-react";
import { Badge, Button, Card, CardHeader, DemoNote, Dialog, Empty, Field, Input, Kpi, PageHeader, Select, Table, Tabs, Td, Th, Textarea, useToast } from "@/components/ui";
import { useStore } from "@/lib/store";
import { dateTime, dayKey, money, num, round2, uid, unitLabel } from "@/lib/format";
import { downloadCsv } from "@/lib/export";
import type { Ingredient, PurchaseLine, PurchaseOrder, PurchaseStatus, Supplier } from "@/lib/types";
import { cn } from "@/lib/cn";

type Tab = "ordenes" | "proveedores" | "precios" | "pagar";
const STATUS_TONE: Record<PurchaseStatus, "neutral" | "primary" | "ok" | "danger"> = { borrador: "neutral", enviada: "primary", recibida: "ok", anulada: "danger" };
const bulk = (u: Ingredient["unit"]) => (u === "ud" ? 1 : 1000);
const bulkLabel = (u: Ingredient["unit"]) => (u === "g" ? "kg" : u === "ml" ? "L" : "ud.");
const daysUntil = (d?: string) => (d ? Math.ceil((new Date(d + "T23:59:59").getTime() - Date.now()) / 86400000) : null);

export function SuppliersView() {
  const [tab, setTab] = React.useState<Tab>("ordenes");
  const purchases = useStore((s) => s.purchases);
  const suppliers = useStore((s) => s.suppliers);
  const payable = purchases.filter((p) => p.status === "recibida" && !p.paidAt);
  const overdue = payable.filter((p) => (daysUntil(p.dueDate) ?? 1) < 0);
  const pending = purchases.filter((p) => p.status === "enviada").length;
  const monthKey = dayKey(new Date()).slice(0, 7);
  const bought = purchases.filter((p) => p.status === "recibida" && p.receivedAt?.slice(0, 7) === monthKey).reduce((a, p) => a + p.total, 0);

  return (
    <div>
      <PageHeader title="Proveedores y compras" subtitle={<DemoNote>Proveedores, órdenes y facturas de demostración.</DemoNote>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={<Truck className="h-4 w-4" />} label="Proveedores activos" value={num(suppliers.filter((s) => s.active).length)} />
        <Kpi icon={<ClipboardList className="h-4 w-4" />} label="Órdenes por recibir" value={num(pending)} tone={pending ? "accent" : undefined} />
        <Kpi icon={<PackageCheck className="h-4 w-4" />} label="Compras del mes" value={money(bought)} />
        <Kpi
          icon={<Wallet className="h-4 w-4" />}
          label="Cuentas por pagar"
          value={money(payable.reduce((a, p) => a + p.total, 0))}
          hint={overdue.length ? <span className="text-danger">{overdue.length} vencida(s)</span> : "Al día"}
          tone={overdue.length ? "danger" : undefined}
        />
      </div>
      <Tabs
        className="mt-5 w-fit"
        value={tab}
        onChange={setTab}
        items={[
          { value: "ordenes", label: "Órdenes de compra" },
          { value: "proveedores", label: "Proveedores" },
          { value: "precios", label: "Comparar precios" },
          { value: "pagar", label: "Cuentas por pagar" },
        ]}
      />
      <div className="mt-4">
        {tab === "ordenes" && <Orders />}
        {tab === "proveedores" && <SupplierList />}
        {tab === "precios" && <PriceCompare />}
        {tab === "pagar" && <Payables />}
      </div>
    </div>
  );
}

function Orders() {
  const purchases = useStore((s) => s.purchases);
  const suppliers = useStore((s) => s.suppliers);
  const ingredients = useStore((s) => s.ingredients);
  const setStatus = useStore((s) => s.setPurchaseStatus);
  const [editing, setEditing] = React.useState<PurchaseOrder | null>(null);
  const [receiving, setReceiving] = React.useState<PurchaseOrder | null>(null);
  const [filter, setFilter] = React.useState<PurchaseStatus | "todas">("todas");
  const { toast, toastNode } = useToast();
  const sup = (id: string) => suppliers.find((s) => s.id === id);
  const list = [...purchases].filter((p) => filter === "todas" || p.status === filter).sort((a, b) => b.number - a.number);
  const ingName = (id: string) => ingredients.find((i) => i.id === id)?.name ?? id;

  const blank = (): PurchaseOrder => ({ id: uid("po"), number: 0, supplierId: suppliers[0]?.id ?? "", createdAt: new Date().toISOString(), status: "borrador", lines: [], total: 0 });

  return (
    <Card>
      <CardHeader
        title="Órdenes de compra"
        subtitle="Al recibir una orden, el stock y el costo promedio de cada insumo se actualizan solos."
        action={
          <div className="flex gap-2">
            <Select value={filter} onChange={(e) => setFilter(e.target.value as never)} className="h-8 w-36 text-xs" aria-label="Filtrar por estado">
              <option value="todas">Todas</option>
              {(["borrador", "enviada", "recibida", "anulada"] as const).map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
            </Select>
            <Button size="sm" onClick={() => setEditing(blank())}><Plus className="h-4 w-4" /> Nueva orden</Button>
          </div>
        }
      />
      <Table className="mt-3">
        <thead>
          <tr><Th>N.º</Th><Th>Proveedor</Th><Th>Detalle</Th><Th>Fecha</Th><Th>Estado</Th><Th className="text-right">Total</Th><Th /></tr>
        </thead>
        <tbody>
          {list.map((p) => (
            <tr key={p.id}>
              <Td className="tabular font-medium">OC-{p.number}</Td>
              <Td>{sup(p.supplierId)?.name}</Td>
              <Td className="max-w-64 text-muted">
                <div className="truncate">{p.lines.map((l) => ingName(l.ingredientId)).join(", ")}</div>
                {p.note && <div className="truncate text-xs">{p.note}</div>}
              </Td>
              <Td className="text-muted">{dateTime(p.createdAt)}</Td>
              <Td>
                <Badge tone={STATUS_TONE[p.status]}>{p.status}</Badge>
                {p.status === "recibida" && p.invoice && <div className="mt-1 text-xs text-muted">Fact. {p.invoice}</div>}
              </Td>
              <Td className="tabular text-right font-medium">{money(p.total)}</Td>
              <Td>
                <div className="flex justify-end gap-1">
                  {p.status === "borrador" && (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => setEditing(p)} aria-label="Editar"><Pencil className="h-4 w-4" /></Button>
                      <Button size="sm" variant="outline" onClick={() => { setStatus(p.id, "enviada"); toast(`OC-${p.number} enviada a ${sup(p.supplierId)?.name}`); }}>
                        <Send className="h-4 w-4" /> Enviar
                      </Button>
                    </>
                  )}
                  {p.status === "enviada" && (
                    <Button size="sm" variant="olive" onClick={() => setReceiving(p)}><PackageCheck className="h-4 w-4" /> Recibir</Button>
                  )}
                  {(p.status === "borrador" || p.status === "enviada") && (
                    <Button size="sm" variant="ghost" className="text-danger" onClick={() => setStatus(p.id, "anulada")} aria-label="Anular"><XCircle className="h-4 w-4" /></Button>
                  )}
                </div>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {!list.length && <Empty title="No hay órdenes con ese estado" />}
      {editing && <OrderDialog order={editing} onClose={() => setEditing(null)} />}
      {receiving && <ReceiveDialog order={receiving} onClose={() => setReceiving(null)} onDone={(m) => toast(m)} />}
      {toastNode}
    </Card>
  );
}

function OrderDialog({ order, onClose }: { order: PurchaseOrder; onClose: () => void }) {
  const suppliers = useStore(useShallow((s) => s.suppliers.filter((x) => x.active)));
  const ingredients = useStore((s) => s.ingredients);
  const save = useStore((s) => s.savePurchase);
  const [supplierId, setSupplierId] = React.useState(order.supplierId);
  const [lines, setLines] = React.useState<PurchaseLine[]>(order.lines);
  const [note, setNote] = React.useState(order.note ?? "");
  const [expectedAt, setExpectedAt] = React.useState(order.expectedAt ?? "");
  const sup = suppliers.find((s) => s.id === supplierId);
  const offered = sup ? ingredients.filter((i) => sup.prices.some((p) => p.ingredientId === i.id)) : ingredients;
  const priceOf = (ingId: string) => sup?.prices.find((p) => p.ingredientId === ingId)?.unitCost ?? ingredients.find((i) => i.id === ingId)?.costPerUnit ?? 0;
  const total = lines.reduce((a, l) => a + l.qty * l.unitCost, 0);

  const suggest = () => {
    // Reponer hasta el doble del mínimo los insumos de este proveedor que estén bajos
    const low = offered.filter((i) => i.stock <= i.minStock * 1.2);
    const pack = (id: string) => sup?.prices.find((p) => p.ingredientId === id)?.packQty ?? 1;
    setLines(
      low.map((i) => {
        const need = Math.max(0, i.minStock * 2 - i.stock);
        const qty = Math.ceil(need / pack(i.id)) * pack(i.id);
        return { ingredientId: i.id, qty, unitCost: priceOf(i.id) };
      }).filter((l) => l.qty > 0),
    );
  };
  const addLine = () => {
    const first = offered.find((i) => !lines.some((l) => l.ingredientId === i.id));
    if (first) setLines([...lines, { ingredientId: first.id, qty: bulk(first.unit), unitCost: priceOf(first.id) }]);
  };

  return (
    <Dialog
      open
      size="lg"
      onClose={onClose}
      title={order.number ? `Orden OC-${order.number}` : "Nueva orden de compra"}
      footer={
        <>
          <span className="mr-auto self-center text-sm">Total: <b className="tabular">{money(total)}</b></span>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button
            disabled={!lines.length || lines.some((l) => l.qty <= 0)}
            onClick={() => { save({ ...order, supplierId, lines, note: note || undefined, expectedAt: expectedAt || undefined }); onClose(); }}
          >
            Guardar borrador
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Proveedor">
          <Select value={supplierId} onChange={(e) => { setSupplierId(e.target.value); setLines([]); }}>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
        <Field label="Entrega esperada">
          <Input type="date" value={expectedAt} onChange={(e) => setExpectedAt(e.target.value)} />
        </Field>
      </div>
      <div className="mt-5 flex items-center justify-between">
        <h4 className="font-medium">Insumos</h4>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={suggest}><Wand2 className="h-4 w-4" /> Sugerir por stock bajo</Button>
          <Button size="sm" variant="outline" onClick={addLine}><Plus className="h-4 w-4" /> Agregar</Button>
        </div>
      </div>
      <div className="mt-2 space-y-2">
        {lines.map((l, idx) => {
          const ing = ingredients.find((i) => i.id === l.ingredientId)!;
          const f = bulk(ing.unit);
          return (
            <div key={idx} className="grid grid-cols-[1fr_7rem_7rem_auto] items-end gap-2 rounded-xl bg-surface-2 p-2">
              <Field label="Insumo">
                <Select
                  value={l.ingredientId}
                  onChange={(e) => setLines(lines.map((x, i) => (i === idx ? { ...x, ingredientId: e.target.value, unitCost: priceOf(e.target.value) } : x)))}
                >
                  {offered.map((i) => <option key={i.id} value={i.id}>{i.name} (stock {unitLabel(i.unit, i.stock)})</option>)}
                </Select>
              </Field>
              <Field label={`Cant. (${bulkLabel(ing.unit)})`}>
                <Input type="number" min={0} step="0.5" value={l.qty / f} onChange={(e) => setLines(lines.map((x, i) => (i === idx ? { ...x, qty: Number(e.target.value) * f } : x)))} />
              </Field>
              <Field label={`S/ por ${bulkLabel(ing.unit)}`}>
                <Input type="number" min={0} step="0.01" value={round2(l.unitCost * f)} onChange={(e) => setLines(lines.map((x, i) => (i === idx ? { ...x, unitCost: Number(e.target.value) / f } : x)))} />
              </Field>
              <Button variant="ghost" size="icon" onClick={() => setLines(lines.filter((_, i) => i !== idx))} aria-label="Quitar línea"><Trash2 className="h-4 w-4" /></Button>
            </div>
          );
        })}
        {!lines.length && <p className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-muted">Agrega insumos o usa «Sugerir por stock bajo».</p>}
      </div>
      <Field label="Nota para el proveedor" className="mt-4">
        <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
    </Dialog>
  );
}

function ReceiveDialog({ order, onClose, onDone }: { order: PurchaseOrder; onClose: () => void; onDone: (msg: string) => void }) {
  const ingredients = useStore((s) => s.ingredients);
  const receive = useStore((s) => s.receivePurchase);
  const [rows, setRows] = React.useState(order.lines.map((l) => ({ ingredientId: l.ingredientId, qty: l.qty, unitCost: l.unitCost })));
  const [invoice, setInvoice] = React.useState("");
  const total = rows.reduce((a, r) => a + r.qty * r.unitCost, 0);
  return (
    <Dialog
      open
      size="lg"
      onClose={onClose}
      title={`Recibir OC-${order.number}`}
      description="Confirma lo que llegó realmente. Las diferencias quedan registradas."
      footer={
        <>
          <span className="mr-auto self-center text-sm">Total recibido: <b className="tabular">{money(total)}</b></span>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button variant="olive" onClick={() => { receive(order.id, rows, invoice.trim()); onDone(`OC-${order.number} recibida: inventario actualizado`); onClose(); }}>
            <PackageCheck className="h-4 w-4" /> Confirmar recepción
          </Button>
        </>
      }
    >
      <Field label="N.º de factura o guía" className="mb-4">
        <Input value={invoice} onChange={(e) => setInvoice(e.target.value)} placeholder="F001-000123" />
      </Field>
      <div className="space-y-2">
        {rows.map((r, idx) => {
          const ing = ingredients.find((i) => i.id === r.ingredientId)!;
          const f = bulk(ing.unit);
          const ordered = order.lines[idx].qty;
          return (
            <div key={r.ingredientId} className="grid grid-cols-[1fr_7rem_7rem] items-end gap-2 rounded-xl bg-surface-2 p-2">
              <div className="pb-2">
                <div className="font-medium">{ing.name}</div>
                <div className="text-xs text-muted">
                  Pedido: {unitLabel(ing.unit, ordered)}
                  {r.qty !== ordered && <span className="text-warn"> · diferencia {unitLabel(ing.unit, r.qty - ordered)}</span>}
                </div>
              </div>
              <Field label={`Recibido (${bulkLabel(ing.unit)})`}>
                <Input type="number" min={0} step="0.5" value={r.qty / f} onChange={(e) => setRows(rows.map((x, i) => (i === idx ? { ...x, qty: Number(e.target.value) * f } : x)))} />
              </Field>
              <Field label={`S/ por ${bulkLabel(ing.unit)}`}>
                <Input type="number" min={0} step="0.01" value={round2(r.unitCost * f)} onChange={(e) => setRows(rows.map((x, i) => (i === idx ? { ...x, unitCost: Number(e.target.value) / f } : x)))} />
              </Field>
            </div>
          );
        })}
      </div>
    </Dialog>
  );
}

function SupplierList() {
  const suppliers = useStore((s) => s.suppliers);
  const purchases = useStore((s) => s.purchases);
  const [editing, setEditing] = React.useState<Supplier | null>(null);
  const blank = (): Supplier => ({ id: uid("sp"), name: "", ruc: "", contact: "", phone: "", email: "", category: "", creditDays: 0, rating: 4, prices: [], active: true });
  return (
    <Card>
      <CardHeader title="Proveedores" action={<Button size="sm" onClick={() => setEditing(blank())}><Plus className="h-4 w-4" /> Nuevo proveedor</Button>} />
      <div className="grid gap-3 p-5 md:grid-cols-2 xl:grid-cols-3">
        {suppliers.map((s) => {
          const total = purchases.filter((p) => p.supplierId === s.id && p.status === "recibida").reduce((a, p) => a + p.total, 0);
          return (
            <div key={s.id} className={cn("rounded-2xl border border-line p-4", !s.active && "opacity-60")}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-semibold">{s.name}</div>
                  <div className="text-xs text-muted">RUC {s.ruc} · {s.category}</div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setEditing(s)} aria-label={`Editar ${s.name}`}><Pencil className="h-4 w-4" /></Button>
              </div>
              <div className="mt-2 flex items-center gap-0.5 text-accent" aria-label={`Calificación ${s.rating} de 5`}>
                {Array.from({ length: 5 }, (_, i) => <Star key={i} className={cn("h-3.5 w-3.5", i < s.rating ? "fill-current" : "opacity-30")} />)}
              </div>
              <dl className="mt-3 space-y-1 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Contacto</dt><dd>{s.contact}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Teléfono</dt><dd>{s.phone}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Crédito</dt><dd>{s.creditDays ? `${s.creditDays} días` : "Contado"}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Comprado</dt><dd className="tabular">{money(total)}</dd></div>
              </dl>
            </div>
          );
        })}
      </div>
      {editing && <SupplierDialog supplier={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function SupplierDialog({ supplier, onClose }: { supplier: Supplier; onClose: () => void }) {
  const save = useStore((s) => s.saveSupplier);
  const [s, setS] = React.useState(supplier);
  const up = (p: Partial<Supplier>) => setS((x) => ({ ...x, ...p }));
  const valid = s.name.trim() && /^(10|20)\d{9}$/.test(s.ruc);
  return (
    <Dialog
      open
      onClose={onClose}
      title={supplier.name ? "Editar proveedor" : "Nuevo proveedor"}
      footer={<><Button variant="outline" onClick={onClose}>Cancelar</Button><Button disabled={!valid} onClick={() => { save(s); onClose(); }}>Guardar</Button></>}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Razón social" className="sm:col-span-2"><Input value={s.name} onChange={(e) => up({ name: e.target.value })} autoFocus /></Field>
        <Field label="RUC" hint="11 dígitos, empieza en 10 o 20"><Input value={s.ruc} inputMode="numeric" maxLength={11} onChange={(e) => up({ ruc: e.target.value.replace(/\D/g, "") })} /></Field>
        <Field label="Rubro"><Input value={s.category} onChange={(e) => up({ category: e.target.value })} /></Field>
        <Field label="Contacto"><Input value={s.contact} onChange={(e) => up({ contact: e.target.value })} /></Field>
        <Field label="Teléfono"><Input value={s.phone} onChange={(e) => up({ phone: e.target.value })} /></Field>
        <Field label="Correo" className="sm:col-span-2"><Input type="email" value={s.email} onChange={(e) => up({ email: e.target.value })} /></Field>
        <Field label="Días de crédito" hint="0 = pago al contado"><Input type="number" min={0} value={s.creditDays} onChange={(e) => up({ creditDays: Number(e.target.value) })} /></Field>
        <Field label="Calificación (1–5)"><Input type="number" min={1} max={5} value={s.rating} onChange={(e) => up({ rating: Math.min(5, Math.max(1, Number(e.target.value))) })} /></Field>
      </div>
    </Dialog>
  );
}

function PriceCompare() {
  const suppliers = useStore(useShallow((s) => s.suppliers.filter((x) => x.active)));
  const ingredients = useStore((s) => s.ingredients);
  const rows = ingredients
    .map((i) => ({ ing: i, offers: suppliers.flatMap((s) => s.prices.filter((p) => p.ingredientId === i.id).map((p) => ({ s, cost: p.unitCost }))).sort((a, b) => a.cost - b.cost) }))
    .filter((r) => r.offers.length);
  return (
    <Card>
      <CardHeader title="Comparación de precios" subtitle="Precio de lista por kg, litro o unidad. En verde, la mejor opción." />
      <Table className="mt-3">
        <thead><tr><Th>Insumo</Th><Th className="text-right">Costo actual</Th><Th>Ofertas</Th><Th className="text-right">Ahorro posible</Th></tr></thead>
        <tbody>
          {rows.map(({ ing, offers }) => {
            const f = bulk(ing.unit);
            const best = offers[0];
            const save = Math.max(0, ing.costPerUnit - best.cost) * f;
            return (
              <tr key={ing.id}>
                <Td className="font-medium">{ing.name}</Td>
                <Td className="tabular text-right">{money(ing.costPerUnit * f)} / {bulkLabel(ing.unit)}</Td>
                <Td>
                  <div className="flex flex-wrap gap-1.5">
                    {offers.map((o, i) => (
                      <Badge key={o.s.id} tone={i === 0 && offers.length > 1 ? "ok" : "neutral"}>
                        {o.s.name.split(" ").slice(0, 2).join(" ")}: {money(o.cost * f)}
                      </Badge>
                    ))}
                  </div>
                </Td>
                <Td className={cn("tabular text-right", save > 0.005 && "font-medium text-olive")}>{save > 0.005 ? `${money(save)} / ${bulkLabel(ing.unit)}` : "—"}</Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}

function Payables() {
  const purchases = useStore((s) => s.purchases);
  const suppliers = useStore((s) => s.suppliers);
  const pay = useStore((s) => s.payPurchase);
  const { toast, toastNode } = useToast();
  const list = purchases.filter((p) => p.status === "recibida").sort((a, b) => (a.paidAt ? 1 : 0) - (b.paidAt ? 1 : 0) || (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
  const name = (id: string) => suppliers.find((s) => s.id === id)?.name ?? "—";
  return (
    <Card>
      <CardHeader
        title="Facturas de proveedores"
        action={
          <Button size="sm" variant="outline" onClick={() => downloadCsv(`cuentas-por-pagar-${dayKey(new Date())}.csv`, [
            ["OC", "Proveedor", "Factura", "Vence", "Total S/", "Estado"],
            ...list.map((p) => [`OC-${p.number}`, name(p.supplierId), p.invoice, p.dueDate, p.total, p.paidAt ? "Pagada" : "Pendiente"]),
          ])}>
            <Download className="h-4 w-4" /> Excel
          </Button>
        }
      />
      <Table className="mt-3">
        <thead><tr><Th>OC</Th><Th>Proveedor</Th><Th>Factura</Th><Th>Vence</Th><Th className="text-right">Monto</Th><Th>Estado</Th><Th /></tr></thead>
        <tbody>
          {list.map((p) => {
            const d = daysUntil(p.dueDate);
            return (
              <tr key={p.id}>
                <Td className="tabular font-medium">OC-{p.number}</Td>
                <Td>{name(p.supplierId)}</Td>
                <Td className="text-muted">{p.invoice ?? "—"}</Td>
                <Td className="text-muted">{p.dueDate ? new Date(p.dueDate + "T12:00:00").toLocaleDateString("es-PE", { day: "numeric", month: "short" }) : "—"}</Td>
                <Td className="tabular text-right font-medium">{money(p.total)}</Td>
                <Td>
                  {p.paidAt ? (
                    <Badge tone="ok"><CheckCircle2 className="h-3 w-3" /> Pagada</Badge>
                  ) : d !== null && d < 0 ? (
                    <Badge tone="danger"><AlertTriangle className="h-3 w-3" /> Vencida hace {-d} d</Badge>
                  ) : (
                    <Badge tone="warn">Vence en {d ?? 0} d</Badge>
                  )}
                </Td>
                <Td className="text-right">
                  {!p.paidAt && <Button size="sm" variant="outline" onClick={() => { pay(p.id); toast(`Pago registrado: OC-${p.number}`); }}>Registrar pago</Button>}
                </Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      {toastNode}
    </Card>
  );
}

"use client";

import * as React from "react";
import { ArrowDownToLine, Plus, Search, SlidersHorizontal, PackageX, Boxes, AlertTriangle, CalendarClock, Coins } from "lucide-react";
import { Badge, Button, Card, Dialog, Empty, Field, Input, PageHeader, Select, Table, Tabs, Td, Th, useToast } from "@/components/ui";
import { useStore, DEMO_USERS } from "@/lib/store";
import { dateTime, money, num, uid, unitLabel } from "@/lib/format";
import type { Ingredient, MovementType } from "@/lib/types";
import { cn } from "@/lib/cn";

type Tab = "stock" | "kardex" | "reposicion";
const CATS: Ingredient["category"][] = ["Café", "Lácteos", "Endulzantes", "Panadería", "Descartables", "Otros"];
const TYPE_TONE: Record<MovementType, "ok" | "danger" | "warn" | "neutral" | "primary"> = {
  entrada: "ok",
  venta: "primary",
  merma: "danger",
  ajuste: "warn",
  anulación: "neutral",
};
/** Para g y ml mostramos el costo por kg o L, que es como se compra. */
const bulk = (u: Ingredient["unit"]) => (u === "ud" ? 1 : 1000);
const bulkLabel = (u: Ingredient["unit"]) => (u === "g" ? "kg" : u === "ml" ? "L" : "ud.");

function status(i: Ingredient) {
  if (i.stock <= 0) return { label: "Agotado", tone: "danger" as const };
  if (i.stock <= i.minStock) return { label: "Stock bajo", tone: "warn" as const };
  return { label: "Disponible", tone: "ok" as const };
}
const daysTo = (d?: string) => (d ? Math.ceil((new Date(d + "T23:59:59").getTime() - Date.now()) / 86400000) : null);

export function InventoryView() {
  const [tab, setTab] = React.useState<Tab>("stock");
  const ingredients = useStore((s) => s.ingredients);
  const movements = useStore((s) => s.movements);
  const [moving, setMoving] = React.useState<Ingredient | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [kardexFor, setKardexFor] = React.useState<string>("all");
  const { toast, toastNode } = useToast();

  const value = ingredients.reduce((a, i) => a + Math.max(0, i.stock) * i.costPerUnit, 0);
  const low = ingredients.filter((i) => i.stock <= i.minStock).length;
  const expiring = ingredients.filter((i) => {
    const d = daysTo(i.expiresAt);
    return d !== null && d <= 3;
  }).length;
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const waste = movements
    .filter((m) => m.type === "merma" && new Date(m.date) >= monthStart)
    .reduce((a, m) => a + Math.abs(m.qty) * m.unitCost, 0);

  return (
    <div>
      <PageHeader
        title="Inventario"
        subtitle="Las ventas descuentan ingredientes automáticamente según cada receta."
        actions={
          <>
            <Button variant="outline" onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" /> Nuevo insumo
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { icon: <Coins className="h-4 w-4" />, label: "Valor del inventario", value: money(value) },
          { icon: <AlertTriangle className="h-4 w-4" />, label: "Con stock bajo", value: num(low), tone: low ? "warn" : "" },
          { icon: <CalendarClock className="h-4 w-4" />, label: "Vencen en ≤ 3 días", value: num(expiring), tone: expiring ? "accent" : "" },
          { icon: <PackageX className="h-4 w-4" />, label: "Mermas del mes", value: money(waste) },
        ].map((k) => (
          <Card key={k.label} className="p-4">
            <div className="flex items-center gap-2 text-sm text-muted">
              <span className={cn("grid h-8 w-8 place-items-center rounded-lg bg-primary-soft text-primary", k.tone === "warn" && "bg-warn-soft text-warn", k.tone === "accent" && "bg-warn-soft text-accent")}>
                {k.icon}
              </span>
              {k.label}
            </div>
            <div className="tabular mt-2 font-display text-2xl font-semibold">{k.value}</div>
          </Card>
        ))}
      </div>

      <div className="mt-5">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          items={[
            { value: "stock", label: "Stock" },
            { value: "kardex", label: "Kardex (movimientos)" },
            { value: "reposicion", label: "Reposición sugerida" },
          ]}
          className="w-fit max-w-full"
        />
      </div>
      <div className="mt-4">
        {tab === "stock" && (
          <StockTable
            onMove={setMoving}
            onKardex={(id) => {
              setKardexFor(id);
              setTab("kardex");
            }}
          />
        )}
        {tab === "kardex" && <Kardex filter={kardexFor} setFilter={setKardexFor} />}
        {tab === "reposicion" && <Replenishment onBuy={setMoving} />}
      </div>

      {moving && (
        <MovementDialog
          ingredient={moving}
          onClose={() => setMoving(null)}
          onDone={(msg) => {
            setMoving(null);
            toast(msg);
          }}
        />
      )}
      {creating && (
        <NewIngredientDialog
          onClose={() => setCreating(false)}
          onDone={(n) => {
            setCreating(false);
            toast(`«${n}» creado`);
          }}
        />
      )}
      {toastNode}
    </div>
  );
}

function StockTable({ onMove, onKardex }: { onMove: (i: Ingredient) => void; onKardex: (id: string) => void }) {
  const ingredients = useStore((s) => s.ingredients);
  const [q, setQ] = React.useState("");
  const [cat, setCat] = React.useState("all");
  const [onlyAlerts, setOnlyAlerts] = React.useState(false);
  const list = ingredients
    .filter((i) => (cat === "all" || i.category === cat) && (!q || i.name.toLowerCase().includes(q.toLowerCase())))
    .filter((i) => !onlyAlerts || i.stock <= i.minStock || (daysTo(i.expiresAt) ?? 99) <= 3)
    .sort((a, b) => a.stock / Math.max(1, a.minStock) - b.stock / Math.max(1, b.minStock));
  return (
    <Card>
      <div className="flex flex-col gap-3 border-b border-line p-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar insumo" className="pl-9" />
        </div>
        <Select value={cat} onChange={(e) => setCat(e.target.value)} className="md:w-48">
          <option value="all">Todas las categorías</option>
          {CATS.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
        <Button variant={onlyAlerts ? "primary" : "outline"} onClick={() => setOnlyAlerts(!onlyAlerts)}>
          <AlertTriangle className="h-4 w-4" /> Solo alertas
        </Button>
      </div>
      <Table>
        <thead>
          <tr>
            <Th>Insumo</Th>
            <Th className="text-right">Stock</Th>
            <Th className="text-right">Mínimo</Th>
            <Th>Estado</Th>
            <Th>Vence</Th>
            <Th className="text-right">Costo</Th>
            <Th className="text-right">Valor</Th>
            <Th />
          </tr>
        </thead>
        <tbody>
          {list.map((i) => {
            const st = status(i);
            const d = daysTo(i.expiresAt);
            const ratio = Math.min(1, Math.max(0, i.stock / (i.minStock * 2 || 1)));
            return (
              <tr key={i.id} className="hover:bg-surface-2/60">
                <Td>
                  <div className="font-medium">{i.name}</div>
                  <div className="text-xs text-muted">
                    {i.category} · {i.location}
                    {i.lot ? ` · Lote ${i.lot}` : ""}
                  </div>
                </Td>
                <Td className="text-right">
                  <div className="tabular font-medium">{unitLabel(i.unit, i.stock)}</div>
                  <div className="ml-auto mt-1 h-1.5 w-20 rounded-full bg-surface-2">
                    <div className={cn("h-1.5 rounded-full", st.tone === "ok" ? "bg-olive" : st.tone === "warn" ? "bg-warn" : "bg-danger")} style={{ width: `${ratio * 100}%` }} />
                  </div>
                </Td>
                <Td className="tabular text-right text-muted">{unitLabel(i.unit, i.minStock)}</Td>
                <Td>
                  <Badge tone={st.tone}>{st.label}</Badge>
                </Td>
                <Td className="whitespace-nowrap">
                  {d === null ? <span className="text-muted">—</span> : d < 0 ? <Badge tone="danger">Vencido</Badge> : d <= 3 ? <Badge tone="accent">{d === 0 ? "Hoy" : `${d} d`}</Badge> : <span className="text-muted">{d} días</span>}
                </Td>
                <Td className="tabular whitespace-nowrap text-right text-muted">
                  S/ {num(i.costPerUnit * bulk(i.unit), 2)}/{bulkLabel(i.unit)}
                </Td>
                <Td className="tabular text-right">{money(Math.max(0, i.stock) * i.costPerUnit)}</Td>
                <Td className="whitespace-nowrap text-right">
                  <Button variant="secondary" size="sm" onClick={() => onMove(i)}>
                    <SlidersHorizontal className="h-3.5 w-3.5" /> Movimiento
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => onKardex(i.id)}>
                    Kardex
                  </Button>
                </Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      {!list.length && <Empty title="Sin insumos con ese filtro" />}
    </Card>
  );
}

function Kardex({ filter, setFilter }: { filter: string; setFilter: (v: string) => void }) {
  const ingredients = useStore((s) => s.ingredients);
  const movements = useStore((s) => s.movements);
  const ingMap = new Map(ingredients.map((i) => [i.id, i]));
  const list = movements.filter((m) => filter === "all" || m.ingredientId === filter).slice().reverse().slice(0, 200);
  return (
    <Card>
      <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
        <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="sm:max-w-sm">
          <option value="all">Todos los insumos</option>
          {ingredients.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </Select>
        <p className="text-xs text-muted sm:ml-auto">Entradas, salidas por venta, ajustes, mermas y anulaciones. Los días anteriores se muestran resumidos (demo).</p>
      </div>
      <Table>
        <thead>
          <tr>
            <Th>Fecha</Th>
            {filter === "all" && <Th>Insumo</Th>}
            <Th>Tipo</Th>
            <Th className="text-right">Cantidad</Th>
            <Th className="text-right">Saldo</Th>
            <Th>Referencia</Th>
            <Th>Usuario</Th>
          </tr>
        </thead>
        <tbody>
          {list.map((m) => {
            const ing = ingMap.get(m.ingredientId);
            const u = ing?.unit ?? "ud";
            return (
              <tr key={m.id}>
                <Td className="whitespace-nowrap text-muted">{dateTime(m.date)}</Td>
                {filter === "all" && <Td>{ing?.name}</Td>}
                <Td>
                  <Badge tone={TYPE_TONE[m.type]} className="capitalize">
                    {m.type}
                  </Badge>
                </Td>
                <Td className={cn("tabular whitespace-nowrap text-right font-medium", m.qty >= 0 ? "text-olive" : "text-danger")}>
                  {m.qty >= 0 ? "+" : "−"}
                  {unitLabel(u, Math.abs(m.qty))}
                </Td>
                <Td className="tabular whitespace-nowrap text-right">{unitLabel(u, m.balance)}</Td>
                <Td className="max-w-[260px] truncate text-muted">{[m.ref, m.note].filter(Boolean).join(" · ") || "—"}</Td>
                <Td className="whitespace-nowrap text-muted">{DEMO_USERS.find((x) => x.id === m.userId)?.name ?? "Sistema"}</Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      {!list.length && <Empty title="Sin movimientos" />}
    </Card>
  );
}

function Replenishment({ onBuy }: { onBuy: (i: Ingredient) => void }) {
  const ingredients = useStore((s) => s.ingredients);
  const movements = useStore((s) => s.movements);
  const since = Date.now() - 7 * 86400000;
  const COVER_DAYS = 10;
  const rows = ingredients
    .map((i) => {
      const used = movements
        .filter((m) => m.ingredientId === i.id && m.type === "venta" && new Date(m.date).getTime() >= since)
        .reduce((a, m) => a + Math.abs(m.qty), 0);
      const daily = used / 7;
      const cover = daily > 0 ? i.stock / daily : Infinity;
      const buy = Math.max(0, daily * COVER_DAYS + i.minStock - i.stock);
      return { i, daily, cover, buy };
    })
    .sort((a, b) => a.cover - b.cover);
  const toBuy = rows.filter((r) => r.buy > 0);
  const budget = toBuy.reduce((a, r) => a + r.buy * r.i.costPerUnit, 0);
  return (
    <Card>
      <div className="flex flex-col gap-1 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          Según el consumo real de los últimos 7 días, para cubrir {COVER_DAYS} días más el stock mínimo.
        </p>
        <p className="text-sm">
          {toBuy.length} insumos por comprar · presupuesto estimado <span className="tabular font-semibold">{money(budget)}</span>
        </p>
      </div>
      <Table>
        <thead>
          <tr>
            <Th>Insumo</Th>
            <Th className="text-right">Consumo diario</Th>
            <Th className="text-right">Stock</Th>
            <Th>Cobertura</Th>
            <Th className="text-right">Comprar</Th>
            <Th className="text-right">Costo est.</Th>
            <Th />
          </tr>
        </thead>
        <tbody>
          {rows.map(({ i, daily, cover, buy }) => (
            <tr key={i.id} className={cn(buy === 0 && "opacity-60")}>
              <Td className="font-medium">{i.name}</Td>
              <Td className="tabular text-right text-muted">{daily ? unitLabel(i.unit, daily) : "—"}</Td>
              <Td className="tabular text-right">{unitLabel(i.unit, i.stock)}</Td>
              <Td>
                {cover === Infinity ? (
                  <span className="text-muted">Sin consumo</span>
                ) : (
                  <Badge tone={cover < 3 ? "danger" : cover < 7 ? "warn" : "ok"}>{num(cover, 1)} días</Badge>
                )}
              </Td>
              <Td className="tabular text-right font-medium">{buy ? unitLabel(i.unit, Math.ceil(buy)) : "—"}</Td>
              <Td className="tabular text-right">{buy ? money(buy * i.costPerUnit) : "—"}</Td>
              <Td className="text-right">
                {buy > 0 && (
                  <Button size="sm" variant="secondary" onClick={() => onBuy(i)}>
                    <ArrowDownToLine className="h-3.5 w-3.5" /> Registrar compra
                  </Button>
                )}
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

function MovementDialog({ ingredient, onClose, onDone }: { ingredient: Ingredient; onClose: () => void; onDone: (msg: string) => void }) {
  const register = useStore((s) => s.registerMovement);
  const [type, setType] = React.useState<"entrada" | "ajuste" | "merma">("entrada");
  const [qty, setQty] = React.useState("");
  const [inBulk, setInBulk] = React.useState(ingredient.unit !== "ud");
  const [cost, setCost] = React.useState((ingredient.costPerUnit * bulk(ingredient.unit)).toFixed(2));
  const [note, setNote] = React.useState("");
  const factor = inBulk ? bulk(ingredient.unit) : 1;
  const n = Number(qty) * factor;
  const preview = type === "entrada" ? ingredient.stock + Math.abs(n) : type === "merma" ? ingredient.stock - Math.abs(n) : ingredient.stock + n;
  const reasons = type === "merma" ? ["Producto vencido", "Derrame", "Preparación fallida", "Dañado en recepción"] : type === "ajuste" ? ["Conteo físico", "Corrección de registro"] : [];

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Movimiento · ${ingredient.name}`}
      description={`Stock actual: ${unitLabel(ingredient.unit, ingredient.stock)}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={!qty || !Number.isFinite(n) || n === 0 || (type !== "entrada" && !note)}
            onClick={() => {
              register({
                ingredientId: ingredient.id,
                type,
                qty: n,
                unitCost: type === "entrada" ? Number(cost) / bulk(ingredient.unit) : undefined,
                note: note || (type === "entrada" ? "Compra" : undefined),
              });
              onDone(type === "entrada" ? "Entrada registrada; costos de recetas actualizados" : type === "merma" ? "Merma registrada" : "Ajuste registrado");
            }}
          >
            Registrar
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ["entrada", "Entrada / compra"],
            ["ajuste", "Ajuste"],
            ["merma", "Merma"],
          ] as const
        ).map(([v, l]) => (
          <button
            key={v}
            onClick={() => {
              setType(v);
              setNote("");
            }}
            className={cn("rounded-xl border px-3 py-2.5 text-sm font-medium", type === v ? "border-primary bg-primary-soft" : "border-line hover:bg-surface-2")}
          >
            {l}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label={type === "ajuste" ? "Cantidad (+ suma, − resta)" : "Cantidad"}>
          <div className="flex gap-2">
            <Input type="number" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" />
            {ingredient.unit !== "ud" && (
              <Select value={inBulk ? "bulk" : "base"} onChange={(e) => setInBulk(e.target.value === "bulk")} className="w-24">
                <option value="bulk">{bulkLabel(ingredient.unit)}</option>
                <option value="base">{ingredient.unit}</option>
              </Select>
            )}
          </div>
        </Field>
        {type === "entrada" && (
          <Field label={`Costo de compra por ${bulkLabel(ingredient.unit)} (S/)`} hint="Se recalcula el costo promedio ponderado.">
            <Input type="number" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} />
          </Field>
        )}
      </div>
      <Field label={type === "entrada" ? "Proveedor / comprobante (opcional)" : "Motivo"} className="mt-4">
        {reasons.length ? (
          <Select value={note} onChange={(e) => setNote(e.target.value)}>
            <option value="">Selecciona…</option>
            {reasons.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
        ) : (
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej. Factura F001-2231 · Tostaduría Andina" />
        )}
      </Field>
      {qty && Number.isFinite(n) && (
        <div className="mt-4 rounded-xl bg-surface-2 px-4 py-3 text-sm">
          Stock después del movimiento: <span className={cn("tabular font-semibold", preview < 0 && "text-danger")}>{unitLabel(ingredient.unit, preview)}</span>
        </div>
      )}
    </Dialog>
  );
}

function NewIngredientDialog({ onClose, onDone }: { onClose: () => void; onDone: (n: string) => void }) {
  const save = useStore((s) => s.saveIngredient);
  const register = useStore((s) => s.registerMovement);
  const [f, setF] = React.useState({ name: "", unit: "g" as Ingredient["unit"], category: "Otros" as Ingredient["category"], cost: "", stock: "", min: "", location: "Almacén principal", expiresAt: "" });
  const b = bulk(f.unit);
  return (
    <Dialog
      open
      onClose={onClose}
      title="Nuevo insumo"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={!f.name.trim() || !f.cost}
            onClick={() => {
              const id = uid("i");
              save({
                id,
                name: f.name.trim(),
                unit: f.unit,
                category: f.category,
                costPerUnit: Number(f.cost) / b,
                stock: 0,
                minStock: Number(f.min || 0) * b,
                location: f.location,
                expiresAt: f.expiresAt || undefined,
              });
              if (Number(f.stock) > 0) register({ ingredientId: id, type: "entrada", qty: Number(f.stock) * b, unitCost: Number(f.cost) / b, note: "Stock inicial" });
              onDone(f.name.trim());
            }}
          >
            Crear
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre" className="sm:col-span-2">
          <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ej. Leche deslactosada" />
        </Field>
        <Field label="Unidad de control">
          <Select value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value as Ingredient["unit"] })}>
            <option value="g">Gramos (se compra por kg)</option>
            <option value="ml">Mililitros (se compra por L)</option>
            <option value="ud">Unidades</option>
          </Select>
        </Field>
        <Field label="Categoría">
          <Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as Ingredient["category"] })}>
            {CATS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Field label={`Costo por ${bulkLabel(f.unit)} (S/)`}>
          <Input type="number" step="0.01" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} />
        </Field>
        <Field label={`Stock inicial (${bulkLabel(f.unit)})`}>
          <Input type="number" value={f.stock} onChange={(e) => setF({ ...f, stock: e.target.value })} />
        </Field>
        <Field label={`Stock mínimo (${bulkLabel(f.unit)})`}>
          <Input type="number" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} />
        </Field>
        <Field label="Vencimiento (opcional)">
          <Input type="date" value={f.expiresAt} onChange={(e) => setF({ ...f, expiresAt: e.target.value })} />
        </Field>
        <Field label="Ubicación" className="sm:col-span-2">
          <Select value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })}>
            {["Almacén principal", "Refrigerador 1", "Refrigerador 2", "Congelador", "Barra"].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </Select>
        </Field>
      </div>
      <p className="mt-4 flex items-center gap-2 text-xs text-muted">
        <Boxes className="h-3.5 w-3.5" /> Luego agrégalo a las recetas en Recetas y costos.
      </p>
    </Dialog>
  );
}

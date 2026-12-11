"use client";

import * as React from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, Download, FileText, Plus, Scale, Target, Trash2, TrendingUp, Wallet } from "lucide-react";
import { Badge, Button, Card, CardHeader, DemoNote, Dialog, Empty, Field, Input, Kpi, PageHeader, Select, Table, Tabs, Td, Th, useToast } from "@/components/ui";
import { useStore } from "@/lib/store";
import { dateTime, dayKey, money, num, pct, round2, uid } from "@/lib/format";
import { downloadCsv } from "@/lib/export";
import type { Expense, ExpenseCategory, PaymentMethod } from "@/lib/types";
import { cn } from "@/lib/cn";

type Tab = "resultados" | "flujo" | "gastos" | "presupuesto" | "sunat";
type Period = "7d" | "mes";
const IGV = 0.18;
const CATEGORIES: ExpenseCategory[] = ["Alquiler", "Planilla", "Servicios", "Insumos", "Marketing", "Mantenimiento", "Impuestos", "Otros"];
/** Presupuesto mensual de referencia por categoría (editable cuando se conecte la base de datos). */
const BUDGET: Record<ExpenseCategory, number> = {
  Alquiler: 3800, Planilla: 8500, Servicios: 1100, Insumos: 0, Marketing: 400, Mantenimiento: 300, Impuestos: 1000, Otros: 250,
};
const canPrint = () => typeof window !== "undefined" && window.self === window.top;
const tooltipStyle = { background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, color: "var(--text)" };

function rangeOf(period: Period) {
  const from = new Date();
  if (period === "7d") from.setDate(from.getDate() - 6);
  else from.setDate(1);
  from.setHours(0, 0, 0, 0);
  const days = Math.round((Date.now() - from.getTime()) / 86400000 + 0.5);
  return { from, days: Math.max(1, days) };
}

function useFinance(period: Period) {
  const sales = useStore((s) => s.sales);
  const expenses = useStore((s) => s.expenses);
  const purchases = useStore((s) => s.purchases);
  return React.useMemo(() => {
    const { from, days } = rangeOf(period);
    const fromIso = from.toISOString();
    const ok = sales.filter((s) => s.status === "completada" && s.createdAt >= fromIso);
    const gross = ok.reduce((a, s) => a + s.total, 0);
    const net = gross / (1 + IGV);
    const igv = gross - net;
    const cogs = ok.reduce((a, s) => a + s.cost, 0);
    const exp = expenses.filter((e) => e.date >= fromIso);
    // Para 7 días prorrateamos los gastos fijos mensuales; los variables se toman tal cual.
    const monthFixed = expenses.filter((e) => e.kind === "fijo" && e.date.slice(0, 7) === dayKey(new Date()).slice(0, 7));
    const fixedMonthly = Object.values(
      expenses.filter((e) => e.kind === "fijo").reduce<Record<string, number>>((acc, e) => {
        const m = e.date.slice(0, 7);
        acc[m] = (acc[m] ?? 0) + e.amount;
        return acc;
      }, {}),
    ).reduce((a, b, _, arr) => a + b / arr.length, 0);
    const fixed = period === "7d" ? (fixedMonthly * days) / 30 : monthFixed.reduce((a, e) => a + e.amount, 0);
    const variable = exp.filter((e) => e.kind === "variable").reduce((a, e) => a + e.amount, 0);
    const byCat = new Map<ExpenseCategory, number>();
    for (const e of exp) byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount);
    const opex = fixed + variable;
    const grossProfit = net - cogs;
    const operating = grossProfit - opex;
    const contribution = net > 0 ? (net - cogs - variable) / net : 0;
    const breakEvenMonthly = contribution > 0 ? (fixedMonthly / contribution) * (1 + IGV) : 0;
    const dailyAvg = gross / days;

    // Flujo de caja diario
    const flow = Array.from({ length: days }, (_, i) => {
      const d = new Date(from);
      d.setDate(from.getDate() + i);
      const k = dayKey(d);
      const inflow = ok.filter((s) => dayKey(s.createdAt) === k).reduce((a, s) => a + s.total, 0);
      const outExp = expenses.filter((e) => dayKey(e.date) === k).reduce((a, e) => a + e.amount, 0);
      const outSup = purchases.filter((p) => p.paidAt && dayKey(p.paidAt) === k).reduce((a, p) => a + p.total, 0);
      return { k, dia: d.toLocaleDateString("es-PE", { day: "numeric", month: "short" }), ingresos: round2(inflow), egresos: round2(outExp + outSup) };
    });
    let acc = 0;
    const flowAcc = flow.map((f) => ({ ...f, saldo: round2((acc += f.ingresos - f.egresos)) }));
    const payable = purchases.filter((p) => p.status === "recibida" && !p.paidAt).reduce((a, p) => a + p.total, 0);

    return { from, days, count: ok.length, gross, net, igv, cogs, fixed, variable, opex, byCat, grossProfit, operating, contribution, fixedMonthly, breakEvenMonthly, dailyAvg, flow: flowAcc, payable, exp };
  }, [sales, expenses, purchases, period]);
}

export function FinanceView() {
  const [tab, setTab] = React.useState<Tab>("resultados");
  const [period, setPeriod] = React.useState<Period>("7d");
  const f = useFinance(period);
  const margin = f.net ? f.operating / f.net : 0;

  return (
    <div>
      <PageHeader
        title="Finanzas"
        subtitle={<DemoNote>Ventas de demostración de los últimos 8 días y gastos ficticios.</DemoNote>}
        actions={<Tabs value={period} onChange={setPeriod} items={[{ value: "7d", label: "Últimos 7 días" }, { value: "mes", label: "Este mes" }]} />}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={<ArrowUpRight className="h-4 w-4" />} label="Ingresos (con IGV)" value={money(f.gross)} hint={`${num(f.count)} ventas`} tone="ok" />
        <Kpi icon={<ArrowDownRight className="h-4 w-4" />} label="Costos y gastos" value={money(f.cogs + f.opex)} hint={`Insumos ${money(f.cogs)} · Gastos ${money(f.opex)}`} />
        <Kpi icon={<TrendingUp className="h-4 w-4" />} label="Utilidad operativa" value={money(f.operating)} hint={`Margen ${pct(margin)}`} tone={f.operating < 0 ? "danger" : "ok"} />
        <Kpi icon={<Scale className="h-4 w-4" />} label="Punto de equilibrio" value={`${money(f.breakEvenMonthly / 30)} / día`} hint={`Vendes ${money(f.dailyAvg)} / día en promedio`} tone={f.dailyAvg >= f.breakEvenMonthly / 30 ? "ok" : "warn"} />
      </div>
      <Tabs
        className="mt-5 w-fit"
        value={tab}
        onChange={setTab}
        items={[
          { value: "resultados", label: "Estado de resultados" },
          { value: "flujo", label: "Flujo de caja" },
          { value: "gastos", label: "Gastos" },
          { value: "presupuesto", label: "Presupuesto" },
          { value: "sunat", label: "Facturación SUNAT" },
        ]}
      />
      <div className="mt-4">
        {tab === "resultados" && <Results f={f} period={period} />}
        {tab === "flujo" && <CashFlow f={f} />}
        {tab === "gastos" && <Expenses />}
        {tab === "presupuesto" && <Budget />}
        {tab === "sunat" && <Sunat />}
      </div>
    </div>
  );
}

type F = ReturnType<typeof useFinance>;

function Results({ f, period }: { f: F; period: Period }) {
  const rows: [string, number, "head" | "sub" | "total" | "line"][] = [
    ["Ventas brutas (con IGV)", f.gross, "line"],
    ["(–) IGV 18 %", -f.igv, "line"],
    ["Ventas netas", f.net, "sub"],
    ["(–) Costo de ventas (recetas)", -f.cogs, "line"],
    ["Utilidad bruta", f.grossProfit, "sub"],
    ...CATEGORIES.filter((c) => f.byCat.get(c)).map((c) => [`(–) ${c}`, -(f.byCat.get(c) ?? 0), "line"] as [string, number, "line"]),
    ...(period === "7d" ? ([["Ajuste: gastos fijos prorrateados a 7 días", -(f.fixed - f.exp.filter((e) => e.kind === "fijo").reduce((a, e) => a + e.amount, 0)), "line"]] as [string, number, "line"][]) : []),
    ["Utilidad operativa", f.operating, "total"],
  ];
  const label = period === "7d" ? "últimos 7 días" : new Date().toLocaleDateString("es-PE", { month: "long", year: "numeric" });
  const exportCsv = () => downloadCsv(`estado-de-resultados-${dayKey(new Date())}.csv`, [["Concepto", "Monto S/", "% de ventas netas"], ...rows.map(([n, v]) => [n, round2(v), f.net ? round2((v / f.net) * 100) : 0])]);

  return (
    <div className="grid gap-4 xl:grid-cols-[1.3fr_1fr]">
      <Card className="print-report">
        <CardHeader
          title="Estado de resultados"
          subtitle={`NV Coffe · ${label}`}
          action={
            <div className="no-print flex gap-2">
              <Button size="sm" variant="outline" onClick={exportCsv}><Download className="h-4 w-4" /> Excel</Button>
              {canPrint() && <Button size="sm" variant="outline" onClick={() => window.print()}><FileText className="h-4 w-4" /> PDF</Button>}
            </div>
          }
        />
        <table className="mt-3 w-full text-sm">
          <tbody>
            {rows.map(([n, v, kind]) => (
              <tr key={n} className={cn(kind !== "line" && "font-semibold", kind === "total" && "text-base")}>
                <td className={cn("border-b border-line/70 px-5 py-2.5", kind === "line" && "pl-8 text-muted")}>{n}</td>
                <td className={cn("tabular border-b border-line/70 px-5 py-2.5 text-right", kind === "total" && (v < 0 ? "text-danger" : "text-olive"))}>{money(v)}</td>
                <td className="tabular w-20 border-b border-line/70 px-5 py-2.5 text-right text-xs text-muted">{f.net ? pct(v / f.net) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-5 py-3 text-xs text-muted">Antes de impuesto a la renta. El costo de ventas sale del costeo de cada receta al momento de vender.</p>
      </Card>
      <Card>
        <CardHeader title="Punto de equilibrio" subtitle="Cuánto hay que vender para cubrir los gastos fijos" />
        <div className="space-y-4 p-5">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-surface-2 p-3"><div className="text-muted">Gastos fijos al mes</div><div className="tabular mt-1 text-lg font-semibold">{money(f.fixedMonthly)}</div></div>
            <div className="rounded-xl bg-surface-2 p-3"><div className="text-muted">Margen de contribución</div><div className="tabular mt-1 text-lg font-semibold">{pct(f.contribution)}</div></div>
            <div className="rounded-xl bg-surface-2 p-3"><div className="text-muted">Ventas mínimas / mes</div><div className="tabular mt-1 text-lg font-semibold">{money(f.breakEvenMonthly)}</div></div>
            <div className="rounded-xl bg-surface-2 p-3"><div className="text-muted">Ventas mínimas / día</div><div className="tabular mt-1 text-lg font-semibold">{money(f.breakEvenMonthly / 30)}</div></div>
          </div>
          <div>
            <div className="mb-1 flex justify-between text-sm"><span>Promedio diario actual</span><span className="tabular font-medium">{money(f.dailyAvg)}</span></div>
            <div className="h-3 overflow-hidden rounded-full bg-surface-2">
              <div className={cn("h-full rounded-full", f.dailyAvg >= f.breakEvenMonthly / 30 ? "bg-olive" : "bg-warn")} style={{ width: `${Math.min(100, f.breakEvenMonthly ? (f.dailyAvg / (f.breakEvenMonthly / 30)) * 50 : 0)}%` }} />
            </div>
            <div className="mt-1 flex justify-between text-xs text-muted"><span>0</span><span>Equilibrio</span><span>2×</span></div>
          </div>
          <p className="text-sm text-muted">
            {f.dailyAvg >= f.breakEvenMonthly / 30
              ? `Vas ${pct(f.dailyAvg / (f.breakEvenMonthly / 30) - 1, 0)} por encima del punto de equilibrio.`
              : `Faltan ${money(f.breakEvenMonthly / 30 - f.dailyAvg)} diarios para cubrir los gastos fijos.`}
          </p>
        </div>
      </Card>
    </div>
  );
}

function CashFlow({ f }: { f: F }) {
  const totalIn = f.flow.reduce((a, x) => a + x.ingresos, 0);
  const totalOut = f.flow.reduce((a, x) => a + x.egresos, 0);
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Flujo de caja"
          subtitle="Ingresos por ventas frente a gastos y pagos a proveedores"
          action={<Button size="sm" variant="outline" onClick={() => downloadCsv(`flujo-de-caja-${dayKey(new Date())}.csv`, [["Día", "Ingresos S/", "Egresos S/", "Saldo acumulado S/"], ...f.flow.map((x) => [x.k, x.ingresos, x.egresos, x.saldo])])}><Download className="h-4 w-4" /> Excel</Button>}
        />
        <div className="h-72 px-2 pb-4 pt-3">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={f.flow} margin={{ left: 8, right: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis dataKey="dia" tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} />
              <YAxis tickLine={false} axisLine={false} width={56} tick={{ fill: "var(--muted)", fontSize: 12 }} tickFormatter={(v) => `S/ ${num(v / 1000, 1)}k`} />
              <Tooltip cursor={{ fill: "var(--surface-2)" }} contentStyle={tooltipStyle} formatter={(v: number, n: string) => [money(v), n[0].toUpperCase() + n.slice(1)]} />
              <Bar dataKey="ingresos" fill="var(--chart-2)" radius={[6, 6, 0, 0]} maxBarSize={28} />
              <Bar dataKey="egresos" fill="var(--chart-3)" radius={[6, 6, 0, 0]} maxBarSize={28} />
              <Line dataKey="saldo" stroke="var(--chart-1)" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="flex flex-wrap gap-4 px-5 pb-4 text-sm">
          <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--chart-2)]" /> Ingresos {money(totalIn)}</span>
          <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--chart-3)]" /> Egresos {money(totalOut)}</span>
          <span className="flex items-center gap-2"><span className="h-0.5 w-4 bg-[var(--chart-1)]" /> Saldo acumulado {money(totalIn - totalOut)}</span>
        </div>
      </Card>
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi icon={<Wallet className="h-4 w-4" />} label="Saldo del periodo" value={money(totalIn - totalOut)} tone={totalIn - totalOut < 0 ? "danger" : "ok"} />
        <Kpi icon={<ArrowDownRight className="h-4 w-4" />} label="Por pagar a proveedores" value={money(f.payable)} tone={f.payable ? "warn" : undefined} />
        <Kpi icon={<Target className="h-4 w-4" />} label="IGV por declarar (ventas)" value={money(f.igv)} hint="Sin descontar el crédito fiscal de compras" />
      </div>
    </div>
  );
}

function Expenses() {
  const expenses = useStore((s) => s.expenses);
  const save = useStore((s) => s.saveExpense);
  const del = useStore((s) => s.deleteExpense);
  const [cat, setCat] = React.useState<ExpenseCategory | "todas">("todas");
  const [adding, setAdding] = React.useState(false);
  const { toast, toastNode } = useToast();
  const list = [...expenses].filter((e) => cat === "todas" || e.category === cat).sort((a, b) => b.date.localeCompare(a.date));
  const [form, setForm] = React.useState({ date: dayKey(new Date()), category: "Servicios" as ExpenseCategory, description: "", amount: "", kind: "variable" as Expense["kind"], method: "transferencia" as PaymentMethod });

  return (
    <Card>
      <CardHeader
        title="Gastos"
        action={
          <div className="flex gap-2">
            <Select value={cat} onChange={(e) => setCat(e.target.value as never)} className="h-8 w-36 text-xs" aria-label="Categoría">
              <option value="todas">Todas</option>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
            <Button size="sm" variant="outline" onClick={() => downloadCsv(`gastos-${dayKey(new Date())}.csv`, [["Fecha", "Categoría", "Descripción", "Tipo", "Medio", "Monto S/"], ...list.map((e) => [dayKey(e.date), e.category, e.description, e.kind, e.method, e.amount])])}>
              <Download className="h-4 w-4" /> Excel
            </Button>
            <Button size="sm" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Nuevo gasto</Button>
          </div>
        }
      />
      <Table className="mt-3">
        <thead><tr><Th>Fecha</Th><Th>Categoría</Th><Th>Descripción</Th><Th>Tipo</Th><Th>Medio</Th><Th className="text-right">Monto</Th><Th /></tr></thead>
        <tbody>
          {list.map((e) => (
            <tr key={e.id}>
              <Td className="text-muted">{new Date(e.date).toLocaleDateString("es-PE", { day: "numeric", month: "short" })}</Td>
              <Td><Badge tone="primary">{e.category}</Badge></Td>
              <Td>{e.description}</Td>
              <Td><Badge tone={e.kind === "fijo" ? "neutral" : "accent"}>{e.kind}</Badge></Td>
              <Td className="capitalize text-muted">{e.method}</Td>
              <Td className="tabular text-right font-medium">{money(e.amount)}</Td>
              <Td className="text-right"><Button variant="ghost" size="icon" onClick={() => { del(e.id); toast("Gasto eliminado"); }} aria-label="Eliminar gasto"><Trash2 className="h-4 w-4" /></Button></Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {!list.length && <Empty title="Sin gastos" />}
      {adding && (
        <Dialog
          open
          onClose={() => setAdding(false)}
          title="Nuevo gasto"
          footer={
            <>
              <Button variant="outline" onClick={() => setAdding(false)}>Cancelar</Button>
              <Button
                disabled={!form.description.trim() || !(Number(form.amount) > 0)}
                onClick={() => {
                  const d = new Date(`${form.date}T12:00:00`);
                  save({ id: uid("ex"), date: d.toISOString(), category: form.category, description: form.description.trim(), amount: round2(Number(form.amount)), kind: form.kind, method: form.method });
                  setAdding(false);
                  setForm({ ...form, description: "", amount: "" });
                  toast("Gasto registrado");
                }}
              >
                Guardar
              </Button>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Fecha"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Monto (S/)"><Input type="number" min={0} step="0.1" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} autoFocus /></Field>
            <Field label="Descripción" className="sm:col-span-2"><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <Field label="Categoría"><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ExpenseCategory })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
            <Field label="Tipo"><Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as Expense["kind"] })}><option value="fijo">Fijo (se repite cada mes)</option><option value="variable">Variable</option></Select></Field>
            <Field label="Medio de pago" className="sm:col-span-2">
              <Select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value as PaymentMethod })}>
                {(["efectivo", "transferencia", "tarjeta", "yape", "plin"] as PaymentMethod[]).map((m) => <option key={m} value={m}>{m[0].toUpperCase() + m.slice(1)}</option>)}
              </Select>
            </Field>
          </div>
        </Dialog>
      )}
      {toastNode}
    </Card>
  );
}

function Budget() {
  const expenses = useStore((s) => s.expenses);
  const month = dayKey(new Date()).slice(0, 7);
  const rows = CATEGORIES.filter((c) => BUDGET[c] > 0).map((c) => {
    const spent = expenses.filter((e) => e.category === c && e.date.slice(0, 7) === month).reduce((a, e) => a + e.amount, 0);
    return { c, spent, budget: BUDGET[c], ratio: spent / BUDGET[c] };
  });
  const dayRatio = new Date().getDate() / new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
  return (
    <Card>
      <CardHeader title="Presupuesto del mes" subtitle={`Vas en el día ${new Date().getDate()} (${pct(dayRatio, 0)} del mes). La línea marca lo esperado a la fecha.`} />
      <div className="space-y-4 p-5">
        {rows.map((r) => (
          <div key={r.c}>
            <div className="mb-1 flex justify-between text-sm">
              <span className="font-medium">{r.c}</span>
              <span className="tabular">{money(r.spent)} <span className="text-muted">de {money(r.budget)}</span></span>
            </div>
            <div className="relative h-2.5 overflow-hidden rounded-full bg-surface-2">
              <div className={cn("h-full rounded-full", r.ratio > 1 ? "bg-danger" : r.ratio > dayRatio + 0.15 ? "bg-warn" : "bg-olive")} style={{ width: `${Math.min(100, r.ratio * 100)}%` }} />
              <div className="absolute inset-y-0 w-0.5 bg-text/40" style={{ left: `${dayRatio * 100}%` }} />
            </div>
          </div>
        ))}
        <div className="flex justify-between border-t border-line pt-3 text-sm font-semibold">
          <span>Total</span>
          <span className="tabular">{money(rows.reduce((a, r) => a + r.spent, 0))} / {money(rows.reduce((a, r) => a + r.budget, 0))}</span>
        </div>
      </div>
    </Card>
  );
}

function Sunat() {
  const sales = useStore((s) => s.sales);
  const recent = [...sales].filter((s) => s.docType !== "ticket").sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 12);
  return (
    <Card>
      <CardHeader title="Facturación electrónica SUNAT" subtitle="Boletas y facturas emitidas desde el POS" />
      <div className="mx-5 mt-3 rounded-xl border border-dashed border-accent/60 bg-warn-soft/40 p-4 text-sm">
        <b>Pendiente de conexión.</b> Para enviar comprobantes a SUNAT se necesita un proveedor de servicios electrónicos (OSE/PSE) y el certificado digital del RUC.
        Mientras tanto, las series B001 y F001 se numeran en el sistema y se muestran como «por enviar».
      </div>
      <Table className="mt-3">
        <thead><tr><Th>Comprobante</Th><Th>Fecha</Th><Th>Cliente</Th><Th className="text-right">Total</Th><Th>Estado SUNAT</Th></tr></thead>
        <tbody>
          {recent.map((s) => (
            <tr key={s.id}>
              <Td className="tabular font-medium">{s.docNumber ?? `${s.docType === "factura" ? "F001" : "B001"}-${String(s.number).padStart(6, "0")}`}</Td>
              <Td className="text-muted">{dateTime(s.createdAt)}</Td>
              <Td className="text-muted">{s.customer ?? "Clientes varios"}</Td>
              <Td className="tabular text-right">{money(s.total)}</Td>
              <Td>{s.status === "anulada" ? <Badge tone="danger">Anulada</Badge> : <Badge tone="warn">Por enviar</Badge>}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

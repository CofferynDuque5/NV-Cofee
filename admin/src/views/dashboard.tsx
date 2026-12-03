"use client";

import * as React from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Clock, Receipt, TrendingUp, Wallet, ShoppingBag } from "lucide-react";
import { Badge, Card, CardHeader, DemoNote, PageHeader, Tabs } from "@/components/ui";
import { useStore } from "@/lib/store";
import { dayKey, money, num, pct, time } from "@/lib/format";
import { productEconomics, marginTone } from "@/lib/costing";
import type { Sale } from "@/lib/types";
import { cn } from "@/lib/cn";

type Period = "hoy" | "ayer" | "7d";
const DOW = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const METHOD_LABEL: Record<string, string> = { efectivo: "Efectivo", tarjeta: "Tarjeta", yape: "Yape", plin: "Plin", transferencia: "Transferencia" };
const CHART = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

function rangeFor(period: Period, offset = 0) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const span = period === "7d" ? 7 : 1;
  if (period === "ayer") start.setDate(start.getDate() - 1);
  if (period === "7d") start.setDate(start.getDate() - 6);
  start.setDate(start.getDate() - offset * span);
  const end = new Date(start);
  end.setDate(start.getDate() + span);
  return [start.getTime(), end.getTime()] as const;
}

function summarize(sales: Sale[]) {
  const ok = sales.filter((s) => s.status === "completada");
  const total = ok.reduce((a, s) => a + s.total, 0);
  const cost = ok.reduce((a, s) => a + s.cost, 0);
  return { total, count: ok.length, profit: total - cost, margin: total ? (total - cost) / total : 0, avg: ok.length ? total / ok.length : 0 };
}

function Delta({ now, before, suffix = "respecto al período anterior" }: { now: number; before: number; suffix?: string }) {
  if (!before) return <span className="text-xs text-muted">Sin datos para comparar</span>;
  const d = (now - before) / before;
  const up = d >= 0;
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs", up ? "text-olive" : "text-danger")}>
      {up ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
      {pct(Math.abs(d), 0)} <span className="text-muted">{suffix}</span>
    </span>
  );
}

function Kpi({ icon, label, value, foot }: { icon: React.ReactNode; label: string; value: string; foot: React.ReactNode }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between text-sm text-muted">
        {label}
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary-soft text-primary">{icon}</span>
      </div>
      <div className="tabular mt-2 font-display text-[28px] font-semibold leading-none tracking-tight">{value}</div>
      <div className="mt-2">{foot}</div>
    </Card>
  );
}

export function DashboardView() {
  const sales = useStore((s) => s.sales);
  const ingredients = useStore((s) => s.ingredients);
  const products = useStore((s) => s.products);
  const todayKey = dayKey(new Date());
  const hasToday = sales.some((s) => dayKey(s.createdAt) === todayKey && s.status === "completada");
  const [period, setPeriod] = React.useState<Period>(hasToday ? "hoy" : "ayer");

  const [a, b] = rangeFor(period);
  const [pa, pb] = rangeFor(period, 1);
  const inRange = (s: Sale, x: number, y: number) => {
    const t = new Date(s.createdAt).getTime();
    return t >= x && t < y;
  };
  const current = sales.filter((s) => inRange(s, a, b));
  const previous = sales.filter((s) => inRange(s, pa, pb));
  const cur = summarize(current);
  const prev = summarize(previous);
  const prevLabel = period === "hoy" ? "vs. ayer" : period === "ayer" ? "vs. anteayer" : "vs. 7 días previos";

  // Ventas de la semana
  const week = React.useMemo(() => {
    const out: { day: string; ventas: number; key: string }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const k = dayKey(d);
      const total = sales.filter((s) => s.status === "completada" && dayKey(s.createdAt) === k).reduce((x, s) => x + s.total, 0);
      out.push({ day: i === 0 ? "Hoy" : DOW[d.getDay()], ventas: Math.round(total * 100) / 100, key: k });
    }
    return out;
  }, [sales]);

  // Demanda por hora
  const hourly = React.useMemo(() => {
    const h = Array.from({ length: 16 }, (_, i) => ({ hora: `${i + 6}h`, pedidos: 0 }));
    for (const s of current) {
      if (s.status !== "completada") continue;
      const hr = new Date(s.createdAt).getHours() - 6;
      if (h[hr]) h[hr].pedidos += period === "7d" ? 1 / 7 : 1;
    }
    return h.map((x) => ({ ...x, pedidos: Math.round(x.pedidos * 10) / 10 }));
  }, [current, period]);

  // Productos más vendidos
  const top = React.useMemo(() => {
    const m = new Map<string, { name: string; qty: number; total: number }>();
    for (const s of current) {
      if (s.status !== "completada") continue;
      for (const i of s.items) {
        const e = m.get(i.productId) ?? { name: i.name, qty: 0, total: 0 };
        e.qty += i.qty;
        e.total += i.qty * i.unitPrice;
        m.set(i.productId, e);
      }
    }
    return [...m.values()].sort((x, y) => y.qty - x.qty).slice(0, 6);
  }, [current]);

  const methods = React.useMemo(() => {
    const m = new Map<string, number>();
    for (const s of current) if (s.status === "completada") for (const p of s.payments) m.set(p.method, (m.get(p.method) ?? 0) + p.amount);
    return [...m.entries()].map(([k, v]) => ({ name: METHOD_LABEL[k], value: Math.round(v * 100) / 100 })).sort((x, y) => y.value - x.value);
  }, [current]);

  const lowStock = ingredients.filter((i) => i.stock <= i.minStock);
  const soon = Date.now() + 3 * 86400000;
  const expiring = ingredients.filter((i) => i.expiresAt && new Date(i.expiresAt).getTime() <= soon);
  const ingMap = new Map(ingredients.map((i) => [i.id, i]));
  const lowMargin = products
    .filter((p) => p.active)
    .map((p) => ({ p, e: productEconomics(p, ingMap, p.sizes.find((z) => z.factor === 1)) }))
    .filter((x) => marginTone(x.e.margin) !== "ok")
    .sort((x, y) => x.e.margin - y.e.margin)
    .slice(0, 4);
  const recent = [...sales].filter((s) => dayKey(s.createdAt) === todayKey).reverse().slice(0, 6);
  const maxTop = Math.max(1, ...top.map((t) => t.qty));

  return (
    <div>
      <PageHeader
        title="Resumen de la cafetería"
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            Vista administrativa · {period === "hoy" ? "Hoy" : period === "ayer" ? "Ayer" : "Últimos 7 días"}
            <DemoNote />
          </span>
        }
        actions={
          <Tabs<Period>
            value={period}
            onChange={setPeriod}
            items={[
              { value: "hoy", label: "Hoy" },
              { value: "ayer", label: "Ayer" },
              { value: "7d", label: "7 días" },
            ]}
          />
        }
      />

      {!hasToday && period === "hoy" && (
        <div className="mb-4 rounded-2xl border border-dashed border-line bg-surface px-4 py-3 text-sm text-muted">
          Aún no hay ventas registradas hoy. Registra una en el <Link href="/pos" className="font-medium text-primary underline">punto de venta</Link> y aparecerá aquí al instante.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={<TrendingUp className="h-4 w-4" />} label="Ventas" value={money(cur.total)} foot={<Delta now={cur.total} before={prev.total} suffix={prevLabel} />} />
        <Kpi
          icon={<ShoppingBag className="h-4 w-4" />}
          label="Pedidos realizados"
          value={num(cur.count)}
          foot={<Delta now={cur.count} before={prev.count} suffix={prevLabel} />}
        />
        <Kpi icon={<Wallet className="h-4 w-4" />} label="Ganancia bruta estimada" value={money(cur.profit)} foot={<span className="text-xs text-muted">Margen del {pct(cur.margin, 0)} sobre costo de recetas</span>} />
        <Kpi icon={<Receipt className="h-4 w-4" />} label="Ticket promedio" value={money(cur.avg)} foot={<Delta now={cur.avg} before={prev.avg} suffix={prevLabel} />} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Ventas de la semana" subtitle="Total cobrado por día" />
          <div className="h-72 px-2 pb-3 pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={week} margin={{ left: 8, right: 12 }}>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tick={{ fill: "var(--muted)", fontSize: 12 }}
                  tickFormatter={(v: number) => (v >= 1000 ? `S/ ${num(v / 1000, 1)}K` : `S/ ${v}`)}
                />
                <Tooltip
                  cursor={{ fill: "var(--surface-2)" }}
                  contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, color: "var(--text)" }}
                  formatter={(v: number) => [money(v), "Ventas"]}
                />
                <Bar dataKey="ventas" radius={[8, 8, 0, 0]} maxBarSize={48}>
                  {week.map((d) => (
                    <Cell key={d.key} fill={d.key === todayKey ? "var(--accent)" : "var(--chart-1)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Productos más vendidos" subtitle="Unidades en el período" />
          <ul className="space-y-3 px-5 pb-5 pt-4">
            {top.length === 0 && <li className="text-sm text-muted">Sin ventas en este período.</li>}
            {top.map((t, i) => (
              <li key={t.name}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate">
                    <span className="mr-2 text-muted">{i + 1}.</span>
                    {t.name}
                  </span>
                  <span className="tabular font-semibold">{num(t.qty)}</span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-surface-2">
                  <div className="h-2 rounded-full bg-primary" style={{ width: `${(t.qty / maxTop) * 100}%`, opacity: 1 - i * 0.1 }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader
            title="Alertas de inventario"
            subtitle={`${lowStock.length} ingredientes con stock bajo · ${expiring.length} por vencer`}
            action={
              <Link href="/inventario" className="text-sm font-medium text-primary hover:underline">
                Ver todo
              </Link>
            }
          />
          <ul className="divide-y divide-line px-5 pb-3 pt-2">
            {lowStock.slice(0, 4).map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <AlertTriangle className={cn("h-4 w-4 shrink-0", i.stock <= 0 ? "text-danger" : "text-warn")} />
                  <span className="truncate">{i.name}</span>
                </span>
                <Badge tone={i.stock <= 0 ? "danger" : "warn"}>{i.stock <= 0 ? "Agotado" : "Stock bajo"}</Badge>
              </li>
            ))}
            {expiring.slice(0, 3).map((i) => (
              <li key={`e-${i.id}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <Clock className="h-4 w-4 shrink-0 text-accent" />
                  <span className="truncate">{i.name}</span>
                </span>
                <Badge tone="accent">Vence {new Date(i.expiresAt! + "T12:00:00").toLocaleDateString("es-PE", { day: "2-digit", month: "short" })}</Badge>
              </li>
            ))}
            {!lowStock.length && !expiring.length && <li className="py-3 text-sm text-muted">Todo en orden.</li>}
          </ul>
        </Card>

        <Card>
          <CardHeader title="Métodos de pago" subtitle="Monto cobrado por método" />
          <div className="flex items-center gap-4 px-5 pb-5 pt-2">
            <div className="h-40 w-40 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={methods} dataKey="value" nameKey="name" innerRadius={44} outerRadius={70} paddingAngle={2} stroke="var(--surface)">
                    {methods.map((m, i) => (
                      <Cell key={m.name} fill={CHART[i % CHART.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12 }}
                    formatter={(v: number) => money(v)}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="flex-1 space-y-2 text-sm">
              {methods.map((m, i) => (
                <li key={m.name} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: CHART[i % CHART.length] }} />
                    {m.name}
                  </span>
                  <span className="tabular whitespace-nowrap text-muted">{money(m.value)}</span>
                </li>
              ))}
              {!methods.length && <li className="text-muted">Sin cobros.</li>}
            </ul>
          </div>
        </Card>

        <Card className="lg:col-span-2 xl:col-span-1">
          <CardHeader title="Horas de mayor demanda" subtitle={period === "7d" ? "Pedidos promedio por hora" : "Pedidos por hora"} />
          <div className="h-48 px-2 pb-3 pt-3">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hourly} margin={{ left: 0, right: 12 }}>
                <defs>
                  <linearGradient id="g-hour" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="hora" tickLine={false} axisLine={false} interval={2} tick={{ fill: "var(--muted)", fontSize: 11 }} />
                <YAxis tickLine={false} axisLine={false} width={28} tick={{ fill: "var(--muted)", fontSize: 11 }} />
                <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12 }} />
                <Area type="monotone" dataKey="pedidos" stroke="var(--chart-2)" strokeWidth={2} fill="url(#g-hour)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Productos con margen bajo"
            subtitle="Tamaño mediano, según costo actual de ingredientes"
            action={
              <Link href="/recetas" className="text-sm font-medium text-primary hover:underline">
                Revisar recetas
              </Link>
            }
          />
          <ul className="divide-y divide-line px-5 pb-3 pt-2">
            {lowMargin.map(({ p, e }) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="truncate">
                  {p.emoji} {p.name}
                </span>
                <span className="flex items-center gap-3">
                  <span className="tabular text-muted">
                    {money(e.cost)} / {money(e.price)}
                  </span>
                  <Badge tone={marginTone(e.margin) === "danger" ? "danger" : "warn"}>{pct(e.margin, 0)}</Badge>
                </span>
              </li>
            ))}
            {!lowMargin.length && <li className="py-3 text-sm text-muted">Todos los productos superan el margen objetivo.</li>}
          </ul>
        </Card>
        <Card>
          <CardHeader
            title="Últimas ventas de hoy"
            action={
              <Link href="/pos?tab=historial" className="text-sm font-medium text-primary hover:underline">
                Historial
              </Link>
            }
          />
          <ul className="divide-y divide-line px-5 pb-3 pt-2">
            {recent.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="font-medium">#{s.number}</span>{" "}
                  <span className="text-muted">
                    · {time(s.createdAt)} · {s.items.map((i) => `${i.qty} ${i.name}`).join(", ")}
                  </span>
                </span>
                <span className={cn("tabular shrink-0 font-medium", s.status === "anulada" && "text-muted line-through")}>{money(s.total)}</span>
              </li>
            ))}
            {!recent.length && <li className="py-3 text-sm text-muted">Sin ventas hoy todavía.</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}

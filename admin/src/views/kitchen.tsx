"use client";

import * as React from "react";
import { useShallow } from "zustand/react/shallow";
import { Bell, BellOff, Bike, Check, ChefHat, Clock, Coffee, Flag, ShoppingBag, Timer, Utensils } from "lucide-react";
import { Badge, Button, Card, DemoNote, Empty, Kpi, PageHeader, Select, Tabs } from "@/components/ui";
import { useStore } from "@/lib/store";
import { dayKey, num, time } from "@/lib/format";
import type { KitchenTicket, TicketStatus } from "@/lib/types";
import { cn } from "@/lib/cn";

type Station = "todas" | "barra" | "cocina";
const COLUMNS: { status: TicketStatus; title: string; action: string }[] = [
  { status: "pendiente", title: "Pendiente", action: "Empezar" },
  { status: "preparando", title: "Preparando", action: "Listo" },
  { status: "listo", title: "Listo para entregar", action: "Entregado" },
];
/** Minutos a partir de los cuales una comanda se marca en ámbar y en rojo. */
const WARN_MIN = 6;
const LATE_MIN = 10;
const mins = (from?: string, to?: string) => (from ? Math.max(0, ((to ? new Date(to) : new Date()).getTime() - new Date(from).getTime()) / 60000) : 0);

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.18].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.15);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.16);
    });
    setTimeout(() => ctx.close(), 600);
  } catch {}
}

export function KitchenView() {
  const tickets = useStore((s) => s.tickets);
  const [station, setStation] = React.useState<Station>("todas");
  const [sound, setSound] = React.useState(false);
  const [, tick] = React.useState(0);
  React.useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 15000);
    return () => clearInterval(t);
  }, []);

  // Aviso sonoro cuando entra una comanda nueva
  const pendingIds = tickets.filter((t) => t.status === "pendiente").map((t) => t.id);
  const seen = React.useRef<Set<string>>(new Set(pendingIds));
  React.useEffect(() => {
    const fresh = pendingIds.filter((id) => !seen.current.has(id));
    if (fresh.length && sound) beep();
    for (const id of pendingIds) seen.current.add(id);
  }, [pendingIds.join(","), sound]); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = tickets.filter((t) => station === "todas" || t.station === station);
  const today = dayKey(new Date());
  const doneToday = tickets.filter((t) => t.readyAt && dayKey(t.readyAt) === today && t.startedAt);
  const avgPrep = doneToday.length ? doneToday.reduce((a, t) => a + mins(t.createdAt, t.readyAt), 0) / doneToday.length : 0;
  const active = tickets.filter((t) => t.status === "pendiente" || t.status === "preparando");
  const late = active.filter((t) => mins(t.createdAt) >= LATE_MIN).length;

  return (
    <div>
      <PageHeader
        title="Cocina y baristas"
        subtitle={<DemoNote>Las ventas del POS crean comandas aquí. Las primeras son de demostración.</DemoNote>}
        actions={
          <>
            <Tabs value={station} onChange={setStation} items={[{ value: "todas", label: "Todas" }, { value: "barra", label: "Barra" }, { value: "cocina", label: "Cocina" }]} />
            <Button variant={sound ? "olive" : "outline"} onClick={() => { setSound(!sound); if (!sound) beep(); }} aria-pressed={sound}>
              {sound ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />} Sonido
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={<ChefHat className="h-4 w-4" />} label="En cola" value={num(active.length)} />
        <Kpi icon={<Timer className="h-4 w-4" />} label={`Atrasadas (≥ ${LATE_MIN} min)`} value={num(late)} tone={late ? "danger" : "ok"} />
        <Kpi icon={<Clock className="h-4 w-4" />} label="Tiempo promedio hoy" value={`${num(avgPrep, 1)} min`} hint="Desde que entra hasta que está lista" />
        <Kpi icon={<Check className="h-4 w-4" />} label="Listas hoy" value={num(doneToday.length)} />
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const list = visible
            .filter((t) => t.status === col.status)
            .sort((a, b) => Number(b.priority) - Number(a.priority) || a.createdAt.localeCompare(b.createdAt));
          return (
            <section key={col.status} className="rounded-2xl bg-surface-2/70 p-3" aria-label={col.title}>
              <h2 className="mb-3 flex items-center justify-between px-1 font-semibold">
                {col.title} <Badge tone={col.status === "listo" ? "ok" : col.status === "preparando" ? "primary" : "neutral"}>{list.length}</Badge>
              </h2>
              <div className="space-y-3">
                {list.map((t) => <TicketCard key={t.id} t={t} action={col.action} />)}
                {!list.length && <Empty title="Nada por aquí" />}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function TicketCard({ t, action }: { t: KitchenTicket; action: string }) {
  const employees = useStore(useShallow((s) => s.employees.filter((e) => e.active && (e.role === "barista" || e.role === "gerente"))));
  const advance = useStore((s) => s.advanceTicket);
  const toggleItem = useStore((s) => s.toggleTicketItem);
  const assign = useStore((s) => s.assignTicket);
  const togglePriority = useStore((s) => s.togglePriority);
  const elapsed = mins(t.createdAt, t.status === "listo" ? t.readyAt : undefined);
  const late = t.status !== "listo" && elapsed >= LATE_MIN;
  const warn = t.status !== "listo" && elapsed >= WARN_MIN;
  const TypeIcon = t.orderType === "delivery" ? Bike : t.orderType === "llevar" ? ShoppingBag : Utensils;

  return (
    <Card className={cn("overflow-hidden", late ? "border-danger/60" : warn ? "border-warn/60" : "", t.priority && "ring-2 ring-accent")}>
      <div className={cn("flex items-center justify-between px-4 py-2 text-sm", late ? "bg-danger-soft" : warn ? "bg-warn-soft" : "bg-surface-2")}>
        <span className="flex items-center gap-2 font-semibold">
          <TypeIcon className="h-4 w-4" /> #{t.saleNumber}
          <span className="font-normal text-muted">{t.table ?? (t.orderType === "llevar" ? "Para llevar" : "Delivery")}</span>
        </span>
        <span className={cn("tabular flex items-center gap-1", late ? "font-semibold text-danger" : warn ? "text-warn" : "text-muted")}>
          <Clock className="h-3.5 w-3.5" /> {Math.floor(elapsed)} min
        </span>
      </div>
      <div className="px-4 py-3">
        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <Badge tone={t.station === "barra" ? "primary" : "accent"}>{t.station === "barra" ? <Coffee className="h-3 w-3" /> : <Utensils className="h-3 w-3" />} {t.station}</Badge>
          <span>entró {time(t.createdAt)}</span>
          {t.customer && <span className="truncate">· {t.customer}</span>}
        </div>
        <ul className="space-y-1.5">
          {t.items.map((it, i) => (
            <li key={i}>
              <button
                className={cn("flex w-full items-start gap-2 rounded-lg px-1 py-0.5 text-left hover:bg-surface-2", it.done && "text-muted line-through")}
                onClick={() => toggleItem(t.id, i)}
                disabled={t.status === "pendiente"}
              >
                <span className={cn("mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border", it.done ? "border-olive bg-olive text-white" : "border-line")}>
                  {it.done && <Check className="h-3 w-3" />}
                </span>
                <span className="min-w-0">
                  <span className="font-medium">{it.qty}× {it.name}</span>
                  {it.detail && <span className="block text-xs text-muted">{it.detail}</span>}
                  {it.note && <span className="block text-xs font-medium text-accent no-underline">Nota: {it.note}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-center gap-2">
          <Select
            value={t.assigneeId ?? ""}
            onChange={(e) => assign(t.id, e.target.value || undefined)}
            className="h-8 flex-1 text-xs"
            aria-label="Asignar a"
            disabled={t.status === "listo"}
          >
            <option value="">Sin asignar</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </Select>
          <Button size="icon" variant={t.priority ? "secondary" : "ghost"} className="h-8 w-8" onClick={() => togglePriority(t.id)} aria-label="Prioridad" aria-pressed={t.priority}>
            <Flag className={cn("h-4 w-4", t.priority && "fill-accent text-accent")} />
          </Button>
          <Button size="sm" variant={t.status === "preparando" ? "olive" : "primary"} onClick={() => advance(t.id)}>{action}</Button>
        </div>
      </div>
    </Card>
  );
}

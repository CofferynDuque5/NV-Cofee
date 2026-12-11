"use client";

import * as React from "react";
import { useShallow } from "zustand/react/shallow";
import QRCode from "qrcode";
import { Armchair, CalendarCheck, CalendarPlus, Clock, Phone, QrCode, Sparkles, Users, UserCheck, XCircle } from "lucide-react";
import { Badge, Button, Card, CardHeader, DemoNote, Dialog, Empty, Field, Input, Kpi, PageHeader, Select, Tabs, Textarea, useToast } from "@/components/ui";
import { useStore } from "@/lib/store";
import { dayKey, money, num, time, uid } from "@/lib/format";
import type { DiningTable, Reservation, TableStatus } from "@/lib/types";
import { cn } from "@/lib/cn";

type Tab = "plano" | "reservas";
const STATUS: Record<TableStatus, { label: string; card: string; dot: string; tone: "ok" | "danger" | "primary" | "warn" }> = {
  libre: { label: "Libre", card: "border-olive/40 bg-olive-soft/50", dot: "bg-olive", tone: "ok" },
  ocupada: { label: "Ocupada", card: "border-primary/40 bg-primary-soft", dot: "bg-primary", tone: "primary" },
  reservada: { label: "Reservada", card: "border-accent/50 bg-warn-soft/60", dot: "bg-accent", tone: "warn" },
  limpieza: { label: "Limpieza", card: "border-line bg-surface-2", dot: "bg-muted", tone: "danger" },
};
const RES_TONE: Record<Reservation["status"], "neutral" | "ok" | "primary" | "danger" | "warn"> = {
  pendiente: "warn", confirmada: "ok", sentada: "primary", cancelada: "neutral", "no asistió": "danger",
};
const MENU_URL = "https://nvcoffe.pe/menu";
const minsSince = (iso?: string) => (iso ? Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)) : 0);

export function TablesView() {
  const [tab, setTab] = React.useState<Tab>("plano");
  const tables = useStore((s) => s.tables);
  const reservations = useStore((s) => s.reservations);
  const today = dayKey(new Date());
  const occ = tables.filter((t) => t.status === "ocupada");
  const seats = tables.reduce((a, t) => a + t.seats, 0);
  const guests = occ.reduce((a, t) => a + (t.guests ?? 0), 0);
  const resToday = reservations.filter((r) => dayKey(r.at) === today && r.status !== "cancelada");

  return (
    <div>
      <PageHeader title="Mesas y reservas" subtitle={<DemoNote>Estado de mesas y reservas de demostración.</DemoNote>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={<Armchair className="h-4 w-4" />} label="Mesas ocupadas" value={`${occ.length} / ${tables.length}`} tone="ok" />
        <Kpi icon={<Users className="h-4 w-4" />} label="Personas en salón" value={`${num(guests)} / ${num(seats)}`} hint={`Ocupación ${num(seats ? (guests / seats) * 100 : 0)} %`} />
        <Kpi icon={<CalendarCheck className="h-4 w-4" />} label="Reservas hoy" value={num(resToday.length)} hint={`${resToday.reduce((a, r) => a + r.people, 0)} personas`} tone={resToday.length ? "accent" : undefined} />
        <Kpi icon={<Sparkles className="h-4 w-4" />} label="Por limpiar" value={num(tables.filter((t) => t.status === "limpieza").length)} tone={tables.some((t) => t.status === "limpieza") ? "warn" : undefined} />
      </div>
      <Tabs className="mt-5 w-fit" value={tab} onChange={setTab} items={[{ value: "plano", label: "Plano del salón" }, { value: "reservas", label: "Reservas" }]} />
      <div className="mt-4">{tab === "plano" ? <FloorPlan /> : <Reservations />}</div>
    </div>
  );
}

function FloorPlan() {
  const tables = useStore((s) => s.tables);
  const sales = useStore((s) => s.sales);
  const [open, setOpen] = React.useState<DiningTable | null>(null);
  const [, tick] = React.useState(0);
  React.useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, []);
  const zones = ["Salón", "Terraza", "Barra"] as const;
  const accountOf = (t: DiningTable) =>
    t.status === "ocupada" && t.since ? sales.filter((s) => s.table === t.name && s.status === "completada" && s.createdAt >= t.since!) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 text-sm">
        {(Object.keys(STATUS) as TableStatus[]).map((k) => (
          <span key={k} className="flex items-center gap-1.5"><span className={cn("h-2.5 w-2.5 rounded-full", STATUS[k].dot)} />{STATUS[k].label}</span>
        ))}
      </div>
      {zones.map((z) => (
        <Card key={z}>
          <CardHeader title={z} subtitle={`${tables.filter((t) => t.zone === z).length} mesas`} />
          <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-3 lg:grid-cols-6">
            {tables.filter((t) => t.zone === z).map((t) => {
              const st = STATUS[t.status];
              const acc = accountOf(t);
              const m = minsSince(t.since);
              return (
                <button
                  key={t.id}
                  onClick={() => setOpen(t)}
                  className={cn("flex aspect-[4/3] flex-col justify-between rounded-2xl border-2 p-3 text-left transition-transform hover:-translate-y-0.5", st.card)}
                >
                  <div className="flex items-start justify-between">
                    <span className="font-display text-lg font-semibold">{t.name.replace("Mesa ", "")}</span>
                    <span className="flex items-center gap-1 text-xs text-muted"><Users className="h-3 w-3" />{t.status === "ocupada" && t.guests ? `${t.guests}/` : ""}{t.seats}</span>
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-medium"><span className={cn("h-2 w-2 rounded-full", st.dot)} />{st.label}</div>
                    {t.status === "ocupada" && (
                      <div className={cn("tabular mt-0.5 text-xs", m > 60 ? "text-warn" : "text-muted")}>
                        <Clock className="mr-0.5 inline h-3 w-3" />{m} min{acc.length ? ` · ${money(acc.reduce((a, s) => a + s.total, 0))}` : ""}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>
      ))}
      {open && <TableDialog table={open} onClose={() => setOpen(null)} account={accountOf(open)} />}
    </div>
  );
}

function TableDialog({ table, onClose, account }: { table: DiningTable; onClose: () => void; account: ReturnType<typeof useStore.getState>["sales"] }) {
  const t = useStore((s) => s.tables.find((x) => x.id === table.id)) ?? table;
  const setStatus = useStore((s) => s.setTableStatus);
  const tickets = useStore(useShallow((s) => s.tickets.filter((k) => k.table === table.name && k.status !== "entregado")));
  const [guests, setGuests] = React.useState(String(Math.min(2, t.seats)));
  const [qr, setQr] = React.useState<string | null>(null);
  const url = `${MENU_URL}?mesa=${t.name.replace("Mesa ", "")}`;
  React.useEffect(() => {
    QRCode.toDataURL(url, { margin: 1, width: 220, color: { dark: "#2e1d14", light: "#ffffff" } }).then(setQr).catch(() => setQr(null));
  }, [url]);
  const total = account.reduce((a, s) => a + s.total, 0);

  return (
    <Dialog open onClose={onClose} size="lg" title={t.name} description={`${t.zone} · ${t.seats} sillas`}>
      <div className="grid gap-5 sm:grid-cols-[1fr_auto]">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Badge tone={STATUS[t.status].tone}>{STATUS[t.status].label}</Badge>
            {t.since && t.status !== "libre" && <span className="text-sm text-muted">desde las {time(t.since)} ({minsSince(t.since)} min)</span>}
          </div>
          {t.status !== "ocupada" ? (
            <div className="flex items-end gap-2">
              <Field label="Personas" className="w-28">
                <Input type="number" min={1} max={t.seats + 4} value={guests} onChange={(e) => setGuests(e.target.value)} />
              </Field>
              <Button variant="olive" onClick={() => { setStatus(t.id, "ocupada", Number(guests) || 1); onClose(); }}>
                <UserCheck className="h-4 w-4" /> Sentar clientes
              </Button>
            </div>
          ) : (
            <div className="rounded-xl bg-surface-2 p-3">
              <div className="flex items-center justify-between text-sm font-medium">
                <span>Cuenta de la mesa</span>
                <span className="tabular">{money(total)}</span>
              </div>
              {account.length ? (
                <ul className="mt-2 space-y-1 text-sm text-muted">
                  {account.map((s) => <li key={s.id}>#{s.number} · {s.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</li>)}
                </ul>
              ) : (
                <p className="mt-1 text-sm text-muted">Sin ventas registradas. Cobra desde el POS eligiendo «{t.name}».</p>
              )}
              {tickets.length > 0 && <p className="mt-2 text-xs text-accent">{tickets.length} comanda(s) en preparación</p>}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {t.status === "ocupada" && <Button variant="outline" onClick={() => { setStatus(t.id, "limpieza"); onClose(); }}>Cliente se retiró → limpieza</Button>}
            {t.status === "limpieza" && <Button variant="olive" onClick={() => { setStatus(t.id, "libre"); onClose(); }}><Sparkles className="h-4 w-4" /> Mesa limpia</Button>}
            {t.status === "libre" && <Button variant="outline" onClick={() => { setStatus(t.id, "reservada"); onClose(); }}>Marcar reservada</Button>}
            {t.status === "reservada" && <Button variant="outline" onClick={() => { setStatus(t.id, "libre"); onClose(); }}>Liberar</Button>}
          </div>
          <p className="text-xs text-muted">Dividir, unir o trasladar cuentas llega con el módulo de pedidos (fase 3).</p>
        </div>
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-line p-3">
          <div className="flex items-center gap-1 text-sm font-medium"><QrCode className="h-4 w-4" /> QR de la mesa</div>
          {qr ? <img src={qr} alt={`Código QR del menú para ${t.name}`} className="h-40 w-40 rounded-lg" /> : <div className="h-40 w-40 animate-pulse rounded-lg bg-surface-2" />}
          <a href={qr ?? undefined} download={`qr-${t.name.replace(" ", "-").toLowerCase()}.png`} className="text-xs text-primary underline">Descargar PNG</a>
          <span className="max-w-40 break-all text-center text-[11px] text-muted">{url}</span>
        </div>
      </div>
    </Dialog>
  );
}

function Reservations() {
  const reservations = useStore((s) => s.reservations);
  const tables = useStore((s) => s.tables);
  const setStatus = useStore((s) => s.setReservationStatus);
  const [adding, setAdding] = React.useState(false);
  const { toast, toastNode } = useToast();
  const today = dayKey(new Date());
  const [showPast, setShowPast] = React.useState(false);
  const list = [...reservations].filter((r) => showPast || dayKey(r.at) >= today).sort((a, b) => a.at.localeCompare(b.at));
  const groups = new Map<string, Reservation[]>();
  for (const r of list) groups.set(dayKey(r.at), [...(groups.get(dayKey(r.at)) ?? []), r]);
  const tableName = (id?: string) => tables.find((t) => t.id === id)?.name;

  return (
    <Card>
      <CardHeader
        title="Reservas"
        action={
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setShowPast(!showPast)}>{showPast ? "Ocultar pasadas" : "Ver pasadas"}</Button>
            <Button size="sm" onClick={() => setAdding(true)}><CalendarPlus className="h-4 w-4" /> Nueva reserva</Button>
          </div>
        }
      />
      <div className="space-y-5 p-5">
        {[...groups].map(([k, rs]) => (
          <div key={k}>
            <h4 className="mb-2 text-sm font-semibold capitalize text-muted">
              {k === today ? "Hoy" : new Date(k + "T12:00:00").toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" })}
            </h4>
            <ul className="space-y-2">
              {rs.map((r) => (
                <li key={r.id} className="flex flex-col gap-2 rounded-xl border border-line p-3 sm:flex-row sm:items-center">
                  <div className="tabular w-14 font-display text-lg font-semibold">{time(r.at)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{r.name}</span>
                      <Badge tone={RES_TONE[r.status]}>{r.status}</Badge>
                      <span className="text-xs text-muted">vía {r.source}</span>
                    </div>
                    <div className="text-sm text-muted">
                      <Users className="mr-1 inline h-3.5 w-3.5" />{r.people} personas · {tableName(r.tableId) ?? "Mesa por asignar"} · <Phone className="mx-0.5 inline h-3.5 w-3.5" />{r.phone}
                    </div>
                    {r.note && <div className="text-xs text-accent">{r.note}</div>}
                  </div>
                  <div className="flex gap-1">
                    {r.status === "pendiente" && <Button size="sm" variant="outline" onClick={() => setStatus(r.id, "confirmada")}>Confirmar</Button>}
                    {(r.status === "pendiente" || r.status === "confirmada") && (
                      <>
                        <Button size="sm" variant="olive" onClick={() => { setStatus(r.id, "sentada"); toast(`${r.name} sentados${r.tableId ? ` en ${tableName(r.tableId)}` : ""}`); }}>Llegaron</Button>
                        <Button size="sm" variant="ghost" onClick={() => setStatus(r.id, "no asistió")}>No vino</Button>
                        <Button size="sm" variant="ghost" className="text-danger" onClick={() => setStatus(r.id, "cancelada")} aria-label="Cancelar reserva"><XCircle className="h-4 w-4" /></Button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {!list.length && <Empty icon={<CalendarCheck className="h-7 w-7" />} title="No hay reservas próximas" />}
      </div>
      {adding && <ReservationDialog onClose={() => setAdding(false)} onSaved={(m) => toast(m)} />}
      {toastNode}
    </Card>
  );
}

function ReservationDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (m: string) => void }) {
  const tables = useStore((s) => s.tables);
  const save = useStore((s) => s.saveReservation);
  const setTable = useStore((s) => s.setTableStatus);
  const [f, setF] = React.useState({ name: "", phone: "", date: dayKey(new Date()), time: "18:00", people: "2", tableId: "", source: "teléfono" as Reservation["source"], note: "" });
  const valid = f.name.trim() && f.phone.trim() && Number(f.people) > 0;
  const people = Number(f.people) || 0;
  return (
    <Dialog
      open
      onClose={onClose}
      title="Nueva reserva"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button
            disabled={!valid}
            onClick={() => {
              const at = new Date(`${f.date}T${f.time}:00`).toISOString();
              save({ id: uid("rs"), name: f.name.trim(), phone: f.phone.trim(), at, people, tableId: f.tableId || undefined, status: "confirmada", source: f.source, note: f.note || undefined });
              // Si es para las próximas 2 horas, bloquea la mesa
              const t = tables.find((x) => x.id === f.tableId);
              if (t && t.status === "libre" && new Date(at).getTime() - Date.now() < 2 * 3600000) setTable(t.id, "reservada");
              onSaved(`Reserva registrada para ${f.name.trim()}`);
              onClose();
            }}
          >
            Guardar reserva
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
        <Field label="Teléfono"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Fecha"><Input type="date" value={f.date} min={dayKey(new Date())} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Hora"><Input type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
        <Field label="Personas"><Input type="number" min={1} value={f.people} onChange={(e) => setF({ ...f, people: e.target.value })} /></Field>
        <Field label="Mesa">
          <Select value={f.tableId} onChange={(e) => setF({ ...f, tableId: e.target.value })}>
            <option value="">Asignar al llegar</option>
            {tables.filter((t) => t.seats >= people).map((t) => <option key={t.id} value={t.id}>{t.name} · {t.zone} · {t.seats} sillas</option>)}
          </Select>
        </Field>
        <Field label="Canal">
          <Select value={f.source} onChange={(e) => setF({ ...f, source: e.target.value as Reservation["source"] })}>
            {(["teléfono", "WhatsApp", "web", "presencial"] as const).map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
          </Select>
        </Field>
        <Field label="Nota" className="sm:col-span-2"><Textarea rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Ocasión especial, silla para bebé…" /></Field>
      </div>
    </Dialog>
  );
}

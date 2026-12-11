"use client";

import * as React from "react";
import { useShallow } from "zustand/react/shallow";
import { Cake, CheckCircle2, Gift, Heart, MessageSquareWarning, Pencil, Plus, Search, Star, UserPlus, Users } from "lucide-react";
import { Badge, Button, Card, CardHeader, DemoNote, Dialog, Empty, Field, Input, Kpi, PageHeader, Select, Switch, Table, Tabs, Td, Th, Textarea, useToast } from "@/components/ui";
import { POINT_VALUE, tierOf, useStore } from "@/lib/store";
import { dateTime, dayKey, money, num, uid } from "@/lib/format";
import { downloadCsv } from "@/lib/export";
import type { Customer, CustomerTier } from "@/lib/types";
import { cn } from "@/lib/cn";

type Tab = "clientes" | "fidelizacion" | "opiniones";
const TIER_TONE: Record<CustomerTier, "neutral" | "primary" | "accent"> = { Bronce: "neutral", Plata: "primary", Oro: "accent" };
const REDEEM_STEP = 100;

const birthdayIn = (c: Customer, month: number) => !!c.birthday && Number(c.birthday.slice(5, 7)) === month;
const daysToBirthday = (c: Customer) => {
  if (!c.birthday) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const next = new Date(now.getFullYear(), Number(c.birthday.slice(5, 7)) - 1, Number(c.birthday.slice(8, 10)));
  if (next < now) next.setFullYear(now.getFullYear() + 1);
  return Math.round((next.getTime() - now.getTime()) / 86400000);
};

export function CustomersView() {
  const [tab, setTab] = React.useState<Tab>("clientes");
  const customers = useStore((s) => s.customers);
  const feedback = useStore((s) => s.feedback);
  const month = new Date().getMonth() + 1;
  const bdays = customers.filter((c) => birthdayIn(c, month)).length;
  const avg = feedback.length ? feedback.reduce((a, f) => a + f.rating, 0) / feedback.length : 0;
  const open = feedback.filter((f) => f.status === "abierto").length;

  return (
    <div>
      <PageHeader title="Clientes" subtitle={<DemoNote>Clientes y opiniones de demostración.</DemoNote>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={<Users className="h-4 w-4" />} label="Clientes registrados" value={num(customers.length)} hint={`${customers.filter((c) => c.consent).length} aceptan comunicaciones`} />
        <Kpi icon={<Star className="h-4 w-4" />} label="Puntos en circulación" value={num(customers.reduce((a, c) => a + c.points, 0))} hint={`Equivalen a ${money(customers.reduce((a, c) => a + c.points, 0) * POINT_VALUE)}`} />
        <Kpi icon={<Cake className="h-4 w-4" />} label="Cumpleaños este mes" value={num(bdays)} tone={bdays ? "accent" : undefined} />
        <Kpi icon={<Heart className="h-4 w-4" />} label="Satisfacción" value={`${num(avg, 1)} / 5`} hint={open ? <span className="text-danger">{open} reclamo(s) abierto(s)</span> : "Sin reclamos abiertos"} tone={open ? "danger" : "ok"} />
      </div>
      <Tabs
        className="mt-5 w-fit"
        value={tab}
        onChange={setTab}
        items={[
          { value: "clientes", label: "Clientes" },
          { value: "fidelizacion", label: "Fidelización" },
          { value: "opiniones", label: "Encuestas y reclamos" },
        ]}
      />
      <div className="mt-4">
        {tab === "clientes" && <CustomerList />}
        {tab === "fidelizacion" && <Loyalty />}
        {tab === "opiniones" && <FeedbackTab />}
      </div>
    </div>
  );
}

function CustomerList() {
  const customers = useStore((s) => s.customers);
  const [q, setQ] = React.useState("");
  const [tier, setTier] = React.useState<CustomerTier | "todos">("todos");
  const [open, setOpen] = React.useState<Customer | null>(null);
  const [editing, setEditing] = React.useState<Customer | null>(null);
  const list = customers
    .filter((c) => tier === "todos" || tierOf(c.spent) === tier)
    .filter((c) => !q || `${c.name} ${c.phone} ${c.email ?? ""}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.spent - a.spent);
  const blank = (): Customer => ({ id: uid("c"), name: "", phone: "", points: 0, spent: 0, visits: 0, consent: false, createdAt: new Date().toISOString() });

  return (
    <Card>
      <div className="flex flex-col gap-2 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, teléfono o correo" className="pl-9" />
        </div>
        <Select value={tier} onChange={(e) => setTier(e.target.value as never)} className="sm:w-40" aria-label="Nivel">
          <option value="todos">Todos los niveles</option>
          <option>Oro</option><option>Plata</option><option>Bronce</option>
        </Select>
        <Button variant="outline" onClick={() => downloadCsv(`clientes-${dayKey(new Date())}.csv`, [
          ["Nombre", "Teléfono", "Correo", "Nivel", "Puntos", "Gastado S/", "Visitas", "Favorito", "Acepta comunicaciones"],
          ...list.map((c) => [c.name, c.phone, c.email, tierOf(c.spent), c.points, c.spent, c.visits, c.favorite, c.consent ? "Sí" : "No"]),
        ])}>Excel</Button>
        <Button onClick={() => setEditing(blank())}><UserPlus className="h-4 w-4" /> Nuevo cliente</Button>
      </div>
      <Table>
        <thead>
          <tr><Th>Cliente</Th><Th>Nivel</Th><Th className="text-right">Puntos</Th><Th className="text-right">Gastado</Th><Th className="text-right">Visitas</Th><Th>Favorito</Th><Th>Última visita</Th></tr>
        </thead>
        <tbody>
          {list.map((c) => {
            const d = daysToBirthday(c);
            return (
              <tr key={c.id} className="cursor-pointer hover:bg-surface-2/60" onClick={() => setOpen(c)}>
                <Td>
                  <div className="font-medium">
                    {c.name} {d !== null && d <= 7 && <Cake className="ml-1 inline h-3.5 w-3.5 text-accent" aria-label="Cumpleaños cercano" />}
                  </div>
                  <div className="text-xs text-muted">{c.phone}</div>
                </Td>
                <Td><Badge tone={TIER_TONE[tierOf(c.spent)]}>{tierOf(c.spent)}</Badge></Td>
                <Td className="tabular text-right">{num(c.points)}</Td>
                <Td className="tabular text-right">{money(c.spent)}</Td>
                <Td className="tabular text-right">{num(c.visits)}</Td>
                <Td className="text-muted">{c.favorite ?? "—"}</Td>
                <Td className="text-muted">{c.lastVisit ? dateTime(c.lastVisit) : "—"}</Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      {!list.length && <Empty title="Sin resultados" />}
      {open && <CustomerDetail customer={open} onClose={() => setOpen(null)} onEdit={() => { setEditing(open); setOpen(null); }} />}
      {editing && <CustomerDialog customer={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function CustomerDetail({ customer, onClose, onEdit }: { customer: Customer; onClose: () => void; onEdit: () => void }) {
  const c = useStore((s) => s.customers.find((x) => x.id === customer.id)) ?? customer;
  const sales = useStore(useShallow((s) => s.sales.filter((x) => x.customerId === customer.id)));
  const redeem = useStore((s) => s.redeemPoints);
  const [code, setCode] = React.useState<string | null>(null);
  const top = new Map<string, number>();
  for (const s of sales) for (const i of s.items) top.set(i.name, (top.get(i.name) ?? 0) + i.qty);
  const prefs = [...top].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const tier = tierOf(c.spent);
  const next = tier === "Bronce" ? 400 : tier === "Plata" ? 1000 : null;

  return (
    <Dialog
      open
      size="lg"
      onClose={onClose}
      title={c.name}
      description={`${c.phone}${c.email ? ` · ${c.email}` : ""}`}
      footer={<Button variant="outline" onClick={onEdit}><Pencil className="h-4 w-4" /> Editar</Button>}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-sidebar p-4 text-sidebar-text sm:col-span-2">
          <div className="flex items-center justify-between text-xs uppercase tracking-[0.14em] text-sidebar-muted">
            <span>Tarjeta NV Coffe</span>
            <span className="text-accent">{tier}</span>
          </div>
          <div className="tabular mt-3 font-display text-3xl font-semibold">{num(c.points)} pts</div>
          <div className="text-sm text-sidebar-muted">Valen {money(c.points * POINT_VALUE)} en tu próxima compra</div>
          {next && (
            <div className="mt-3">
              <div className="h-1.5 overflow-hidden rounded-full bg-sidebar-2">
                <div className="h-full bg-accent" style={{ width: `${Math.min(100, (c.spent / next) * 100)}%` }} />
              </div>
              <div className="mt-1 text-xs text-sidebar-muted">Faltan {money(next - c.spent)} para {tier === "Bronce" ? "Plata" : "Oro"}</div>
            </div>
          )}
        </div>
        <div className="flex flex-col justify-between gap-2 rounded-2xl border border-line p-4">
          <div className="text-sm text-muted">Canje</div>
          <Button
            variant="olive"
            disabled={c.points < REDEEM_STEP}
            onClick={() => {
              redeem(c.id, REDEEM_STEP);
              setCode(`NV-${c.id.slice(-3).toUpperCase()}${Math.floor(Math.random() * 900 + 100)}`);
            }}
          >
            <Gift className="h-4 w-4" /> Canjear {REDEEM_STEP} pts
          </Button>
          {code ? <div className="text-xs">Cupón <b>{code}</b> por {money(REDEEM_STEP * POINT_VALUE)}</div> : <div className="text-xs text-muted">{REDEEM_STEP} pts = {money(REDEEM_STEP * POINT_VALUE)}</div>}
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div><dt className="text-muted">Gastado</dt><dd className="tabular font-medium">{money(c.spent)}</dd></div>
        <div><dt className="text-muted">Visitas</dt><dd className="tabular font-medium">{num(c.visits)}</dd></div>
        <div><dt className="text-muted">Ticket promedio</dt><dd className="tabular font-medium">{money(c.visits ? c.spent / c.visits : 0)}</dd></div>
        <div><dt className="text-muted">Cumpleaños</dt><dd className="font-medium">{c.birthday ? new Date(c.birthday + "T12:00:00").toLocaleDateString("es-PE", { day: "numeric", month: "long" }) : "—"}</dd></div>
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">
        <Badge tone={c.consent ? "ok" : "neutral"}>{c.consent ? "Acepta comunicaciones" : "No acepta comunicaciones"}</Badge>
        {c.favorite && <Badge tone="primary">Favorito: {c.favorite}</Badge>}
        {prefs.map(([n, q]) => <Badge key={n}>{n} ×{q}</Badge>)}
      </div>
      {c.notes && <p className="mt-3 rounded-xl bg-surface-2 p-3 text-sm">{c.notes}</p>}
      <h4 className="mt-5 font-medium">Compras registradas en el POS</h4>
      {sales.length ? (
        <ul className="mt-2 divide-y divide-line/70 text-sm">
          {[...sales].reverse().slice(0, 10).map((s) => (
            <li key={s.id} className="flex justify-between py-2">
              <span>#{s.number} · {s.items.map((i) => i.name).join(", ")}</span>
              <span className="tabular">{money(s.total)} {s.pointsEarned ? <span className="text-olive">+{s.pointsEarned} pts</span> : null}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted">Aún no hay ventas vinculadas. En el POS, escribe el nombre o teléfono del cliente para sumar puntos.</p>
      )}
    </Dialog>
  );
}

function CustomerDialog({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const save = useStore((s) => s.saveCustomer);
  const [c, setC] = React.useState(customer);
  const up = (p: Partial<Customer>) => setC((x) => ({ ...x, ...p }));
  return (
    <Dialog
      open
      onClose={onClose}
      title={customer.name ? "Editar cliente" : "Nuevo cliente"}
      footer={<><Button variant="outline" onClick={onClose}>Cancelar</Button><Button disabled={!c.name.trim() || !c.phone.trim()} onClick={() => { save({ ...c, name: c.name.trim() }); onClose(); }}>Guardar</Button></>}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre" className="sm:col-span-2"><Input value={c.name} onChange={(e) => up({ name: e.target.value })} autoFocus /></Field>
        <Field label="Teléfono / WhatsApp"><Input value={c.phone} onChange={(e) => up({ phone: e.target.value })} /></Field>
        <Field label="Correo"><Input type="email" value={c.email ?? ""} onChange={(e) => up({ email: e.target.value || undefined })} /></Field>
        <Field label="Cumpleaños"><Input type="date" value={c.birthday ?? ""} onChange={(e) => up({ birthday: e.target.value || undefined })} /></Field>
        <Field label="Bebida favorita"><Input value={c.favorite ?? ""} onChange={(e) => up({ favorite: e.target.value || undefined })} /></Field>
        <Field label="Notas" className="sm:col-span-2"><Textarea rows={2} value={c.notes ?? ""} onChange={(e) => up({ notes: e.target.value || undefined })} placeholder="Alergias, preferencias, etc." /></Field>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2 sm:col-span-2">
          <span className="text-sm">Acepta recibir promociones por WhatsApp o correo (Ley 29733)</span>
          <Switch checked={c.consent} onChange={(v) => up({ consent: v })} label="Consentimiento de comunicaciones" />
        </div>
      </div>
    </Dialog>
  );
}

function Loyalty() {
  const customers = useStore((s) => s.customers);
  const month = new Date().getMonth() + 1;
  const tiers = (["Oro", "Plata", "Bronce"] as CustomerTier[]).map((t) => ({ t, n: customers.filter((c) => tierOf(c.spent) === t).length }));
  const bdays = customers.filter((c) => birthdayIn(c, month)).sort((a, b) => (daysToBirthday(a) ?? 0) - (daysToBirthday(b) ?? 0));
  const { toast, toastNode } = useToast();
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader title="Programa de puntos" subtitle="Reglas vigentes" />
        <div className="space-y-3 p-5 text-sm">
          <div className="flex items-center justify-between rounded-xl bg-surface-2 p-3"><span>Acumulación</span><b>1 punto por cada S/ 1</b></div>
          <div className="flex items-center justify-between rounded-xl bg-surface-2 p-3"><span>Canje</span><b>{REDEEM_STEP} puntos = {money(REDEEM_STEP * POINT_VALUE)}</b></div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { t: "Bronce" as const, rule: "Desde la 1.ª compra", perk: "Puntos y cupón de cumpleaños" },
              { t: "Plata" as const, rule: "Desde S/ 400", perk: "+ Shot extra gratis los lunes" },
              { t: "Oro" as const, rule: "Desde S/ 1,000", perk: "+ 10 % en granos para casa" },
            ].map((x) => (
              <div key={x.t} className="rounded-xl border border-line p-3">
                <Badge tone={TIER_TONE[x.t]}>{x.t}</Badge>
                <div className="mt-2 text-xs text-muted">{x.rule}</div>
                <div className="mt-1 text-xs">{x.perk}</div>
                <div className="tabular mt-2 font-display text-xl font-semibold">{tiers.find((y) => y.t === x.t)?.n}</div>
              </div>
            ))}
          </div>
        </div>
      </Card>
      <Card>
        <CardHeader title="Cumpleaños del mes" subtitle="Envía un cupón personalizado (solo a quienes aceptaron comunicaciones)." />
        <ul className="mt-3 divide-y divide-line/70">
          {bdays.map((c) => {
            const d = daysToBirthday(c);
            return (
              <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                <Cake className="h-5 w-5 text-accent" />
                <div className="flex-1">
                  <div className="font-medium">{c.name}</div>
                  <div className="text-xs text-muted">
                    {new Date(c.birthday! + "T12:00:00").toLocaleDateString("es-PE", { day: "numeric", month: "long" })} · {d === 0 ? "¡Hoy!" : d! > 300 ? "Ya pasó" : `en ${d} días`}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!c.consent}
                  onClick={() => toast(`Cupón CUMPLE-${c.name.split(" ")[0].toUpperCase()} listo para enviar a ${c.phone} (demo: no se envía).`)}
                >
                  <Gift className="h-4 w-4" /> Cupón 20 %
                </Button>
              </li>
            );
          })}
          {!bdays.length && <Empty title="Nadie cumple años este mes" />}
        </ul>
      </Card>
      {toastNode}
    </div>
  );
}

function FeedbackTab() {
  const feedback = useStore((s) => s.feedback);
  const customers = useStore((s) => s.customers);
  const add = useStore((s) => s.addFeedback);
  const resolve = useStore((s) => s.resolveFeedback);
  const [adding, setAdding] = React.useState(false);
  const [form, setForm] = React.useState({ customerId: "", rating: 5, comment: "", kind: "encuesta" as "encuesta" | "reclamo" });
  const list = [...feedback].sort((a, b) => b.date.localeCompare(a.date));
  const name = (id?: string) => customers.find((c) => c.id === id)?.name ?? "Anónimo";
  return (
    <Card>
      <CardHeader title="Encuestas y reclamos" action={<Button size="sm" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Registrar</Button>} />
      <ul className="mt-3 divide-y divide-line/70">
        {list.map((f) => (
          <li key={f.id} className="flex gap-3 px-5 py-3">
            {f.kind === "reclamo" ? <MessageSquareWarning className="mt-0.5 h-5 w-5 shrink-0 text-danger" /> : <Star className="mt-0.5 h-5 w-5 shrink-0 text-accent" />}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{name(f.customerId)}</span>
                <span className="text-accent" aria-label={`${f.rating} de 5`}>{"★".repeat(f.rating)}<span className="opacity-30">{"★".repeat(5 - f.rating)}</span></span>
                <span className="text-xs text-muted">{dateTime(f.date)}</span>
              </div>
              <p className="mt-0.5 text-sm">{f.comment}</p>
            </div>
            {f.kind === "reclamo" && (f.status === "abierto" ? (
              <Button size="sm" variant="outline" onClick={() => resolve(f.id)}>Marcar resuelto</Button>
            ) : (
              <Badge tone="ok"><CheckCircle2 className="h-3 w-3" /> Resuelto</Badge>
            ))}
          </li>
        ))}
      </ul>
      {adding && (
        <Dialog
          open
          size="sm"
          onClose={() => setAdding(false)}
          title="Registrar opinión"
          footer={<><Button variant="outline" onClick={() => setAdding(false)}>Cancelar</Button><Button disabled={!form.comment.trim()} onClick={() => { add({ ...form, customerId: form.customerId || undefined }); setAdding(false); setForm({ customerId: "", rating: 5, comment: "", kind: "encuesta" }); }}>Guardar</Button></>}
        >
          <div className="space-y-3">
            <Field label="Tipo">
              <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as never })}>
                <option value="encuesta">Encuesta de satisfacción</option>
                <option value="reclamo">Reclamo</option>
              </Select>
            </Field>
            <Field label="Cliente">
              <Select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
                <option value="">Anónimo</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <Field label="Calificación">
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" onClick={() => setForm({ ...form, rating: n })} className={cn("text-2xl", n <= form.rating ? "text-accent" : "text-line")} aria-label={`${n} estrellas`}>★</button>
                ))}
              </div>
            </Field>
            <Field label="Comentario"><Textarea rows={3} value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} /></Field>
          </div>
        </Dialog>
      )}
    </Card>
  );
}

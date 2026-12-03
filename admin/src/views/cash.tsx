"use client";

import * as React from "react";
import { Lock, LockOpen, MinusCircle, PlusCircle, Calculator } from "lucide-react";
import { Badge, Button, Card, CardHeader, Dialog, Empty, Field, Input, PageHeader, Select, Table, Td, Th, Textarea, useToast } from "@/components/ui";
import { DEMO_USERS, sessionTotals, useStore } from "@/lib/store";
import { dateTime, money, round2, time } from "@/lib/format";
import { cn } from "@/lib/cn";

const DENOMS = [200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1];
const METHOD_LABEL: Record<string, string> = { efectivo: "Efectivo", tarjeta: "Tarjeta", yape: "Yape", plin: "Plin", transferencia: "Transferencia" };
const userName = (id?: string) => DEMO_USERS.find((u) => u.id === id)?.name ?? "—";

export function CashView() {
  const sessions = useStore((s) => s.sessions);
  const open = sessions.find((s) => s.status === "abierta");
  const { toast, toastNode } = useToast();
  return (
    <div>
      <PageHeader title="Caja" subtitle="Apertura, ingresos y egresos, arqueo y cierre de turno." />
      {open ? <OpenSession onClosed={() => toast("Caja cerrada y arqueo guardado")} onToast={toast} /> : <OpenForm onOpened={() => toast("Caja abierta")} />}
      <SessionHistory />
      {toastNode}
    </div>
  );
}

function OpenForm({ onOpened }: { onOpened: () => void }) {
  const openSession = useStore((s) => s.openSession);
  const [amount, setAmount] = React.useState("200");
  return (
    <Card className="p-6">
      <div className="flex flex-col gap-6 md:flex-row md:items-center">
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-warn-soft text-warn">
          <Lock className="h-6 w-6" />
        </div>
        <div className="flex-1">
          <h2 className="font-display text-xl font-semibold">La caja está cerrada</h2>
          <p className="mt-1 text-sm text-muted">Cuenta el fondo inicial (sencillo) y abre la caja para empezar a vender.</p>
        </div>
        <div className="flex items-end gap-2">
          <Field label="Fondo inicial (S/)">
            <Input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" className="w-36" />
          </Field>
          <Button
            size="lg"
            className="h-10"
            onClick={() => {
              openSession(Number(amount) || 0);
              onOpened();
            }}
          >
            <LockOpen className="h-4 w-4" /> Abrir caja
          </Button>
        </div>
      </div>
    </Card>
  );
}

function OpenSession({ onClosed, onToast }: { onClosed: () => void; onToast: (m: string) => void }) {
  const session = useStore((s) => s.sessions.find((x) => x.status === "abierta"))!;
  const sales = useStore((s) => s.sales);
  const cashMovements = useStore((s) => s.cashMovements);
  const addCashMovement = useStore((s) => s.addCashMovement);
  const [closing, setClosing] = React.useState(false);
  const [mvType, setMvType] = React.useState<"ingreso" | "egreso">("egreso");
  const [mvAmount, setMvAmount] = React.useState("");
  const [mvReason, setMvReason] = React.useState("");
  const t = sessionTotals(session, sales, cashMovements);
  const mvs = cashMovements.filter((m) => m.sessionId === session.id).slice().reverse();

  const tiles = [
    { label: "Fondo inicial", value: session.openingAmount },
    { label: "Ventas en efectivo (neto de vuelto)", value: t.cashIn },
    { label: "Ingresos de caja", value: t.ingresos },
    { label: "Egresos de caja", value: -t.egresos },
  ];

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-olive-soft text-olive">
              <LockOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl font-semibold">Caja abierta</h2>
                <Badge tone="ok">En turno</Badge>
              </div>
              <p className="text-sm text-muted">
                Desde las {time(session.openedAt)} · {userName(session.openedBy)} · {t.count} ventas · {money(t.total)} cobrados
              </p>
            </div>
          </div>
          <Button variant="danger" className="md:ml-auto" onClick={() => setClosing(true)}>
            <Calculator className="h-4 w-4" /> Arqueo y cierre
          </Button>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Efectivo esperado en caja" subtitle="Lo que debería haber físicamente en el cajón" />
          <div className="grid gap-3 p-5 sm:grid-cols-2">
            {tiles.map((x) => (
              <div key={x.label} className="flex items-center justify-between rounded-xl bg-surface-2 px-4 py-3 text-sm">
                <span className="text-muted">{x.label}</span>
                <span className={cn("tabular font-medium", x.value < 0 && "text-danger")}>{money(x.value)}</span>
              </div>
            ))}
          </div>
          <div className="mx-5 mb-5 flex items-center justify-between rounded-2xl bg-primary px-5 py-4 text-primary-ink">
            <span className="font-medium">Efectivo esperado</span>
            <span className="tabular font-display text-3xl font-semibold">{money(t.expected)}</span>
          </div>
        </Card>
        <Card>
          <CardHeader title="Cobros por método" />
          <ul className="space-y-2 p-5 text-sm">
            {Object.entries(t.byMethod).map(([k, v]) => (
              <li key={k} className="flex justify-between">
                <span className="text-muted">{METHOD_LABEL[k]}</span>
                <span className="tabular font-medium">{money(v)}</span>
              </li>
            ))}
            <li className="flex justify-between border-t border-line pt-2 font-semibold">
              <span>Total</span>
              <span className="tabular">{money(t.total)}</span>
            </li>
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader title="Ingresos y egresos de caja" subtitle="Pagos menores, compras urgentes, retiros o depósitos de sencillo" />
        <div className="flex flex-col gap-2 p-5 md:flex-row">
          <Select value={mvType} onChange={(e) => setMvType(e.target.value as "ingreso" | "egreso")} className="md:w-36">
            <option value="egreso">Egreso</option>
            <option value="ingreso">Ingreso</option>
          </Select>
          <Input value={mvAmount} onChange={(e) => setMvAmount(e.target.value)} placeholder="Monto S/" inputMode="decimal" className="md:w-36" />
          <Input value={mvReason} onChange={(e) => setMvReason(e.target.value)} placeholder="Motivo (ej. compra de hielo, retiro a caja fuerte)" className="flex-1" />
          <Button
            disabled={!Number(mvAmount) || !mvReason.trim()}
            onClick={() => {
              addCashMovement(mvType, Number(mvAmount), mvReason.trim());
              setMvAmount("");
              setMvReason("");
              onToast(mvType === "egreso" ? "Egreso registrado" : "Ingreso registrado");
            }}
          >
            Registrar
          </Button>
        </div>
        {mvs.length ? (
          <ul className="divide-y divide-line border-t border-line px-5">
            {mvs.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="flex items-center gap-2">
                  {m.type === "ingreso" ? <PlusCircle className="h-4 w-4 text-olive" /> : <MinusCircle className="h-4 w-4 text-danger" />}
                  {m.reason}
                  <span className="text-muted">· {time(m.date)} · {userName(m.userId)}</span>
                </span>
                <span className={cn("tabular font-medium", m.type === "ingreso" ? "text-olive" : "text-danger")}>
                  {m.type === "ingreso" ? "+" : "−"}
                  {money(m.amount)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="border-t border-line px-5 py-4 text-sm text-muted">Sin movimientos en este turno.</p>
        )}
      </Card>
      {closing && (
        <CloseDialog
          expected={t.expected}
          onClose={() => setClosing(false)}
          onDone={() => {
            setClosing(false);
            onClosed();
          }}
        />
      )}
    </div>
  );
}

function CloseDialog({ expected, onClose, onDone }: { expected: number; onClose: () => void; onDone: () => void }) {
  const closeSession = useStore((s) => s.closeSession);
  const [counts, setCounts] = React.useState<Record<string, string>>({});
  const [note, setNote] = React.useState("");
  const counted = round2(DENOMS.reduce((a, d) => a + d * (Number(counts[d]) || 0), 0));
  const diff = round2(counted - expected);
  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title="Arqueo y cierre de caja"
      description="Cuenta el efectivo por denominación. El sistema calcula la diferencia."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Seguir vendiendo
          </Button>
          <Button
            variant="danger"
            disabled={Math.abs(diff) > 0.009 && !note.trim()}
            onClick={() => {
              closeSession(counted, note.trim() || undefined);
              onDone();
            }}
          >
            Cerrar caja
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
        {DENOMS.map((d) => (
          <label key={d} className="flex items-center gap-2 text-sm">
            <span className="tabular w-20 shrink-0 rounded-lg bg-surface-2 px-2 py-1.5 text-center font-medium">
              {d >= 10 ? `S/ ${d}` : d >= 1 ? `S/ ${d}` : `${Math.round(d * 100)} cént.`}
            </span>
            <span className="text-muted">×</span>
            <Input
              inputMode="numeric"
              value={counts[d] ?? ""}
              onChange={(e) => setCounts({ ...counts, [d]: e.target.value.replace(/\D/g, "") })}
              className="h-9"
              aria-label={`Cantidad de ${d}`}
            />
          </label>
        ))}
      </div>
      <dl className="mt-5 grid grid-cols-3 gap-2 text-center text-sm">
        <div className="rounded-xl bg-surface-2 p-3">
          <dt className="text-xs text-muted">Esperado</dt>
          <dd className="tabular text-lg font-semibold">{money(expected)}</dd>
        </div>
        <div className="rounded-xl bg-surface-2 p-3">
          <dt className="text-xs text-muted">Contado</dt>
          <dd className="tabular text-lg font-semibold">{money(counted)}</dd>
        </div>
        <div className={cn("rounded-xl p-3", Math.abs(diff) < 0.01 ? "bg-olive-soft text-olive" : diff > 0 ? "bg-warn-soft text-warn" : "bg-danger-soft text-danger")}>
          <dt className="text-xs opacity-80">{Math.abs(diff) < 0.01 ? "Cuadra" : diff > 0 ? "Sobrante" : "Faltante"}</dt>
          <dd className="tabular text-lg font-semibold">{money(diff)}</dd>
        </div>
      </dl>
      {Math.abs(diff) > 0.009 && (
        <Field label="Justificación de la diferencia (obligatoria)" className="mt-4">
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      )}
    </Dialog>
  );
}

function SessionHistory() {
  const sessions = useStore((s) => s.sessions);
  const closed = sessions.filter((s) => s.status === "cerrada").slice().reverse();
  return (
    <Card className="mt-4">
      <CardHeader title="Historial de cierres" subtitle="Arqueos de turnos anteriores" />
      {closed.length ? (
        <Table className="mt-3">
          <thead>
            <tr>
              <Th>Apertura</Th>
              <Th>Cierre</Th>
              <Th>Responsable</Th>
              <Th className="text-right">Fondo</Th>
              <Th className="text-right">Esperado</Th>
              <Th className="text-right">Contado</Th>
              <Th>Diferencia</Th>
            </tr>
          </thead>
          <tbody>
            {closed.map((s) => {
              const d = s.difference ?? 0;
              return (
                <tr key={s.id}>
                  <Td className="whitespace-nowrap">{dateTime(s.openedAt)}</Td>
                  <Td className="whitespace-nowrap text-muted">{s.closedAt ? dateTime(s.closedAt) : "—"}</Td>
                  <Td>{userName(s.closedBy)}</Td>
                  <Td className="tabular text-right text-muted">{money(s.openingAmount)}</Td>
                  <Td className="tabular text-right">{money(s.expectedCash ?? 0)}</Td>
                  <Td className="tabular text-right">{money(s.countedCash ?? 0)}</Td>
                  <Td>
                    <Badge tone={Math.abs(d) < 0.01 ? "ok" : d > 0 ? "warn" : "danger"}>{Math.abs(d) < 0.01 ? "Cuadra" : money(d)}</Badge>
                    {s.note && <div className="mt-1 text-xs text-muted">{s.note}</div>}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      ) : (
        <Empty title="Aún no hay cierres" />
      )}
    </Card>
  );
}

"use client";

import * as React from "react";
import { useShallow } from "zustand/react/shallow";
import { Clock, Coins, Download, LogIn, LogOut, Pencil, Plus, Timer, Trash2, Users } from "lucide-react";
import { Badge, Button, Card, CardHeader, DemoNote, Dialog, Empty, Field, Input, Kpi, PageHeader, Select, Switch, Table, Tabs, Td, Th, useToast } from "@/components/ui";
import { useStore } from "@/lib/store";
import { ROLE_LABEL } from "@/lib/nav";
import { dayKey, money, num, round2, time, uid } from "@/lib/format";
import { downloadCsv, hoursLabel, minutesBetween } from "@/lib/export";
import { weekStart } from "@/lib/seed2";
import type { Employee, RoleId, Shift } from "@/lib/types";
import { cn } from "@/lib/cn";

type Tab = "equipo" | "horarios" | "asistencia" | "planilla";
const ROLES: RoleId[] = ["propietario", "gerente", "cajero", "barista", "almacenista"];
const DOW = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
/** Horas extra: por encima de 48 h semanales (jornada máxima en Perú) se pagan +25 %. */
const WEEKLY_LIMIT_MIN = 48 * 60;

const workedMin = (clockIn: string, clockOut?: string) =>
  Math.max(0, ((clockOut ? new Date(clockOut) : new Date()).getTime() - new Date(clockIn).getTime()) / 60000);

export function EmployeesView() {
  const [tab, setTab] = React.useState<Tab>("equipo");
  const employees = useStore((s) => s.employees);
  const attendance = useStore((s) => s.attendance);
  const today = dayKey(new Date());
  const present = attendance.filter((a) => a.date === today && !a.clockOut).length;
  const active = employees.filter((e) => e.active);
  const monthStart = new Date();
  monthStart.setDate(1);
  const mKey = dayKey(monthStart);
  const tips = attendance.filter((a) => a.date >= mKey).reduce((a, x) => a + x.tips, 0);
  const late = attendance.filter((a) => a.date >= dayKey(new Date(Date.now() - 7 * 86400000)) && a.lateMin > 0).length;

  return (
    <div>
      <PageHeader title="Empleados" subtitle={<DemoNote>Personal, turnos y asistencia de demostración.</DemoNote>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={<Users className="h-4 w-4" />} label="Personal activo" value={num(active.length)} />
        <Kpi icon={<LogIn className="h-4 w-4" />} label="Trabajando ahora" value={num(present)} tone="ok" />
        <Kpi icon={<Timer className="h-4 w-4" />} label="Tardanzas (7 días)" value={num(late)} tone={late ? "warn" : undefined} />
        <Kpi icon={<Coins className="h-4 w-4" />} label="Propinas del mes" value={money(tips)} />
      </div>
      <Tabs
        className="mt-5 w-fit"
        value={tab}
        onChange={setTab}
        items={[
          { value: "equipo", label: "Equipo" },
          { value: "horarios", label: "Horarios" },
          { value: "asistencia", label: "Asistencia" },
          { value: "planilla", label: "Planilla y rendimiento" },
        ]}
      />
      <div className="mt-4">
        {tab === "equipo" && <Team />}
        {tab === "horarios" && <Schedule />}
        {tab === "asistencia" && <AttendanceTab />}
        {tab === "planilla" && <Payroll />}
      </div>
    </div>
  );
}

function Team() {
  const employees = useStore((s) => s.employees);
  const [editing, setEditing] = React.useState<Employee | null>(null);
  const blank = (): Employee => ({
    id: uid("e"), name: "", role: "barista", dni: "", phone: "", payType: "mensual", salary: 1130, hireDate: dayKey(new Date()), active: true, color: "#a3826a",
  });
  return (
    <Card>
      <CardHeader
        title="Equipo"
        subtitle="Roles y permisos: cada rol ve solo sus módulos del menú."
        action={
          <Button size="sm" onClick={() => setEditing(blank())}>
            <Plus className="h-4 w-4" /> Nuevo empleado
          </Button>
        }
      />
      <Table className="mt-3">
        <thead>
          <tr>
            <Th>Nombre</Th>
            <Th>Rol</Th>
            <Th>Contacto</Th>
            <Th>Pago</Th>
            <Th>Ingreso</Th>
            <Th>Estado</Th>
            <Th />
          </tr>
        </thead>
        <tbody>
          {employees.map((e) => (
            <tr key={e.id}>
              <Td>
                <div className="flex items-center gap-3">
                  <span className="grid h-8 w-8 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: e.color }}>
                    {e.name[0]}
                  </span>
                  <div>
                    <div className="font-medium">{e.name}</div>
                    <div className="text-xs text-muted">DNI {e.dni}</div>
                  </div>
                </div>
              </Td>
              <Td>
                <Badge tone="primary">{ROLE_LABEL[e.role]}</Badge>
                {e.userId && <div className="mt-1 text-xs text-muted">Con acceso al sistema</div>}
              </Td>
              <Td className="text-muted">
                <div>{e.phone}</div>
                {e.email && <div className="text-xs">{e.email}</div>}
              </Td>
              <Td className="tabular">{e.payType === "mensual" ? (e.salary ? `${money(e.salary)} / mes` : "Propietario") : `${money(e.salary)} / hora`}</Td>
              <Td className="text-muted">{new Date(e.hireDate + "T12:00:00").toLocaleDateString("es-PE", { month: "short", year: "numeric" })}</Td>
              <Td>{e.active ? <Badge tone="ok">Activo</Badge> : <Badge>Inactivo</Badge>}</Td>
              <Td className="text-right">
                <Button variant="ghost" size="icon" onClick={() => setEditing(e)} aria-label={`Editar ${e.name}`}>
                  <Pencil className="h-4 w-4" />
                </Button>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {editing && <EmployeeDialog employee={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function EmployeeDialog({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const save = useStore((s) => s.saveEmployee);
  const [e, setE] = React.useState(employee);
  const up = (p: Partial<Employee>) => setE((x) => ({ ...x, ...p }));
  const valid = e.name.trim() && /^\d{8}$/.test(e.dni);
  return (
    <Dialog
      open
      onClose={onClose}
      title={employee.name ? "Editar empleado" : "Nuevo empleado"}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={!valid} onClick={() => { save({ ...e, name: e.name.trim() }); onClose(); }}>Guardar</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre completo" className="sm:col-span-2">
          <Input value={e.name} onChange={(x) => up({ name: x.target.value })} autoFocus />
        </Field>
        <Field label="DNI" hint="8 dígitos">
          <Input value={e.dni} inputMode="numeric" maxLength={8} onChange={(x) => up({ dni: x.target.value.replace(/\D/g, "") })} />
        </Field>
        <Field label="Teléfono">
          <Input value={e.phone} onChange={(x) => up({ phone: x.target.value })} />
        </Field>
        <Field label="Rol">
          <Select value={e.role} onChange={(x) => up({ role: x.target.value as RoleId })}>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </Select>
        </Field>
        <Field label="Fecha de ingreso">
          <Input type="date" value={e.hireDate} onChange={(x) => up({ hireDate: x.target.value })} />
        </Field>
        <Field label="Tipo de pago">
          <Select value={e.payType} onChange={(x) => up({ payType: x.target.value as Employee["payType"] })}>
            <option value="mensual">Sueldo mensual</option>
            <option value="hora">Por hora (part-time)</option>
          </Select>
        </Field>
        <Field label={e.payType === "mensual" ? "Sueldo mensual (S/)" : "Tarifa por hora (S/)"} hint={e.payType === "mensual" ? "Remuneración mínima vital: S/ 1,130" : undefined}>
          <Input type="number" min={0} step="0.5" value={e.salary} onChange={(x) => up({ salary: Number(x.target.value) })} />
        </Field>
        <div className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2 sm:col-span-2">
          <span className="text-sm">Empleado activo</span>
          <Switch checked={e.active} onChange={(v) => up({ active: v })} label="Empleado activo" />
        </div>
      </div>
    </Dialog>
  );
}

function Schedule() {
  const employees = useStore(useShallow((s) => s.employees.filter((e) => e.active)));
  const shifts = useStore((s) => s.shifts);
  const [offset, setOffset] = React.useState(0);
  const [editing, setEditing] = React.useState<Shift | null>(null);
  const mon = weekStart();
  mon.setDate(mon.getDate() + offset * 7);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(mon);
    d.setDate(mon.getDate() + i);
    return d;
  });
  const todayKey = dayKey(new Date());
  const label = `${days[0].toLocaleDateString("es-PE", { day: "numeric", month: "short" })} – ${days[6].toLocaleDateString("es-PE", { day: "numeric", month: "short" })}`;

  return (
    <Card>
      <CardHeader
        title="Horario semanal"
        subtitle="Toca una celda para asignar o cambiar un turno."
        action={
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" onClick={() => setOffset(offset - 1)} aria-label="Semana anterior">‹</Button>
            <span className="min-w-36 text-center text-sm font-medium">{label}</span>
            <Button variant="outline" size="sm" onClick={() => setOffset(offset + 1)} aria-label="Semana siguiente">›</Button>
          </div>
        }
      />
      <div className="scroll-thin mt-3 overflow-x-auto px-5 pb-5">
        <table className="w-full min-w-[820px] border-separate border-spacing-1 text-sm">
          <thead>
            <tr>
              <th className="w-40 text-left text-xs font-semibold uppercase tracking-wide text-muted">Empleado</th>
              {days.map((d, i) => (
                <th key={i} className={cn("rounded-lg py-1 text-xs font-semibold text-muted", dayKey(d) === todayKey && "bg-primary-soft text-primary")}>
                  {DOW[i]} {d.getDate()}
                </th>
              ))}
              <th className="text-right text-xs font-semibold uppercase tracking-wide text-muted">Horas</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((e) => {
              let total = 0;
              return (
                <tr key={e.id}>
                  <td className="pr-2">
                    <div className="font-medium leading-tight">{e.name.split(" ")[0]}</div>
                    <div className="text-xs text-muted">{ROLE_LABEL[e.role]}</div>
                  </td>
                  {days.map((d) => {
                    const k = dayKey(d);
                    const sh = shifts.find((x) => x.employeeId === e.id && x.date === k);
                    if (sh) total += minutesBetween(sh.start, sh.end);
                    return (
                      <td key={k}>
                        <button
                          onClick={() => setEditing(sh ?? { id: uid("sh"), employeeId: e.id, date: k, start: "08:00", end: "16:00" })}
                          className={cn(
                            "h-12 w-full rounded-lg border text-xs transition-colors",
                            sh ? "border-transparent text-white" : "border-dashed border-line text-muted hover:bg-surface-2",
                          )}
                          style={sh ? { background: e.color } : undefined}
                        >
                          {sh ? (
                            <span className="tabular font-medium">
                              {sh.start}
                              <br />
                              {sh.end}
                            </span>
                          ) : (
                            "Descanso"
                          )}
                        </button>
                      </td>
                    );
                  })}
                  <td className={cn("tabular text-right font-medium", total > WEEKLY_LIMIT_MIN && "text-warn")}>{num(total / 60, 1)} h</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {editing && <ShiftDialog shift={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function ShiftDialog({ shift, onClose }: { shift: Shift; onClose: () => void }) {
  const save = useStore((s) => s.saveShift);
  const del = useStore((s) => s.deleteShift);
  const exists = useStore((s) => s.shifts.some((x) => x.id === shift.id));
  const emp = useStore((s) => s.employees.find((e) => e.id === shift.employeeId));
  const [start, setStart] = React.useState(shift.start);
  const [end, setEnd] = React.useState(shift.end);
  const valid = minutesBetween(start, end) > 0;
  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      title="Turno"
      description={`${emp?.name} · ${new Date(shift.date + "T12:00:00").toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" })}`}
      footer={
        <>
          {exists && (
            <Button variant="ghost" className="mr-auto text-danger" onClick={() => { del(shift.id); onClose(); }}>
              <Trash2 className="h-4 w-4" /> Quitar turno
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={!valid} onClick={() => { save({ ...shift, start, end }); onClose(); }}>Guardar</Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Entrada"><Input type="time" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="Salida"><Input type="time" value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
      </div>
      <p className="mt-3 text-sm text-muted">{valid ? `Duración: ${hoursLabel(minutesBetween(start, end))}` : "La salida debe ser después de la entrada."}</p>
    </Dialog>
  );
}

function AttendanceTab() {
  const employees = useStore(useShallow((s) => s.employees.filter((e) => e.active)));
  const attendance = useStore((s) => s.attendance);
  const shifts = useStore((s) => s.shifts);
  const clockIn = useStore((s) => s.clockIn);
  const clockOut = useStore((s) => s.clockOut);
  const [closing, setClosing] = React.useState<Employee | null>(null);
  const [tips, setTips] = React.useState("0");
  const { toast, toastNode } = useToast();
  const today = dayKey(new Date());
  const log = [...attendance].sort((a, b) => b.clockIn.localeCompare(a.clockIn)).slice(0, 40);
  const name = (id: string) => employees.find((e) => e.id === id)?.name ?? "—";

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_1.2fr]">
      <Card>
        <CardHeader title="Marcar entrada y salida" subtitle="Hoy" />
        <ul className="mt-3 divide-y divide-line/70">
          {employees.map((e) => {
            const open = attendance.find((a) => a.employeeId === e.id && !a.clockOut);
            const sh = shifts.find((x) => x.employeeId === e.id && x.date === today);
            const done = attendance.find((a) => a.employeeId === e.id && a.date === today && a.clockOut);
            return (
              <li key={e.id} className="flex items-center gap-3 px-5 py-3">
                <span className="grid h-9 w-9 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: e.color }}>{e.name[0]}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{e.name}</div>
                  <div className="text-xs text-muted">
                    {sh ? `Turno ${sh.start} – ${sh.end}` : "Sin turno hoy"}
                    {open && ` · Entró ${time(open.clockIn)}`}
                    {open && open.lateMin > 0 && <span className="text-warn"> ({open.lateMin} min tarde)</span>}
                    {!open && done && ` · Salió ${time(done.clockOut!)}`}
                  </div>
                </div>
                {open ? (
                  <Button size="sm" variant="outline" onClick={() => { setClosing(e); setTips("0"); }}>
                    <LogOut className="h-4 w-4" /> Salida
                  </Button>
                ) : (
                  <Button size="sm" variant="olive" onClick={() => { clockIn(e.id); toast(`Entrada registrada: ${e.name}`); }}>
                    <LogIn className="h-4 w-4" /> Entrada
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </Card>
      <Card>
        <CardHeader title="Registro de asistencia" subtitle="Últimas marcaciones" />
        <Table className="mt-3">
          <thead>
            <tr><Th>Empleado</Th><Th>Fecha</Th><Th>Entrada</Th><Th>Salida</Th><Th className="text-right">Horas</Th><Th className="text-right">Propinas</Th></tr>
          </thead>
          <tbody>
            {log.map((a) => (
              <tr key={a.id}>
                <Td className="font-medium">{name(a.employeeId)}</Td>
                <Td className="text-muted">{new Date(a.date + "T12:00:00").toLocaleDateString("es-PE", { weekday: "short", day: "numeric" })}</Td>
                <Td className="tabular">
                  {time(a.clockIn)} {a.lateMin > 0 && <Badge tone="warn">+{a.lateMin} min</Badge>}
                </Td>
                <Td className="tabular">{a.clockOut ? time(a.clockOut) : <Badge tone="ok">En turno</Badge>}</Td>
                <Td className="tabular text-right">{num(workedMin(a.clockIn, a.clockOut) / 60, 1)}</Td>
                <Td className="tabular text-right">{a.tips ? money(a.tips) : "—"}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      {closing && (
        <Dialog
          open
          size="sm"
          onClose={() => setClosing(null)}
          title="Registrar salida"
          description={closing.name}
          footer={
            <>
              <Button variant="outline" onClick={() => setClosing(null)}>Cancelar</Button>
              <Button onClick={() => { clockOut(closing.id, Number(tips) || 0); toast(`Salida registrada: ${closing.name}`); setClosing(null); }}>Confirmar salida</Button>
            </>
          }
        >
          <Field label="Propinas del turno (S/)" hint="Opcional. Se suman a la planilla del periodo.">
            <Input type="number" min={0} step="0.5" value={tips} onChange={(e) => setTips(e.target.value)} autoFocus />
          </Field>
        </Dialog>
      )}
      {toastNode}
    </div>
  );
}

function Payroll() {
  const employees = useStore((s) => s.employees);
  const attendance = useStore((s) => s.attendance);
  const sales = useStore((s) => s.sales);
  const tickets = useStore((s) => s.tickets);
  const [period, setPeriod] = React.useState<"7d" | "mes">("7d");
  const from = new Date();
  if (period === "7d") from.setDate(from.getDate() - 6);
  else from.setDate(1);
  from.setHours(0, 0, 0, 0);
  const fromKey = dayKey(from);

  const rows = employees
    .filter((e) => e.active)
    .map((e) => {
      const att = attendance.filter((a) => a.employeeId === e.id && a.date >= fromKey);
      const min = att.reduce((a, x) => a + workedMin(x.clockIn, x.clockOut), 0);
      const tips = att.reduce((a, x) => a + x.tips, 0);
      const late = att.reduce((a, x) => a + x.lateMin, 0);
      const weeks = period === "7d" ? 1 : Math.max(1, (Date.now() - from.getTime()) / (7 * 86400000));
      const extraMin = Math.max(0, min - WEEKLY_LIMIT_MIN * weeks);
      const hourly = e.payType === "hora" ? e.salary : e.salary / 30 / 8;
      const days = period === "7d" ? 7 : new Date().getDate();
      const base = e.payType === "hora" ? (min / 60) * e.salary : (e.salary / 30) * days;
      const overtime = (extraMin / 60) * hourly * 1.25;
      const mySales = e.userId ? sales.filter((s) => s.cashierId === e.userId && s.status === "completada" && s.createdAt >= from.toISOString()) : [];
      const prepared = tickets.filter((t) => t.assigneeId === e.id && t.readyAt && t.startedAt);
      const prepMin = prepared.length ? prepared.reduce((a, t) => a + (new Date(t.readyAt!).getTime() - new Date(t.startedAt!).getTime()) / 60000, 0) / prepared.length : null;
      return {
        e, min, tips, late, extraMin, base: round2(base), overtime: round2(overtime), total: round2(base + overtime + tips),
        salesCount: mySales.length, salesTotal: mySales.reduce((a, s) => a + s.total, 0), prepared: prepared.length, prepMin,
      };
    });

  const exportCsv = () =>
    downloadCsv(`planilla-${period}-${dayKey(new Date())}.csv`, [
      ["Empleado", "Rol", "Horas", "Horas extra", "Tardanza (min)", "Base S/", "Horas extra S/", "Propinas S/", "Total S/"],
      ...rows.map((r) => [r.e.name, ROLE_LABEL[r.e.role], round2(r.min / 60), round2(r.extraMin / 60), r.late, r.base, r.overtime, round2(r.tips), r.total]),
    ]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Planilla estimada"
          subtitle="Base según horas marcadas (por hora) o sueldo prorrateado (mensual). Horas extra +25 % sobre 48 h semanales."
          action={
            <div className="flex gap-2">
              <Tabs value={period} onChange={setPeriod} items={[{ value: "7d", label: "7 días" }, { value: "mes", label: "Este mes" }]} />
              <Button size="sm" variant="outline" onClick={exportCsv}><Download className="h-4 w-4" /> Excel</Button>
            </div>
          }
        />
        <Table className="mt-3">
          <thead>
            <tr>
              <Th>Empleado</Th><Th className="text-right">Horas</Th><Th className="text-right">Extra</Th><Th className="text-right">Tardanza</Th>
              <Th className="text-right">Base</Th><Th className="text-right">H. extra</Th><Th className="text-right">Propinas</Th><Th className="text-right">Total</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.e.id}>
                <Td><div className="font-medium">{r.e.name}</div><div className="text-xs text-muted">{ROLE_LABEL[r.e.role]}</div></Td>
                <Td className="tabular text-right">{num(r.min / 60, 1)}</Td>
                <Td className={cn("tabular text-right", r.extraMin > 0 && "text-warn")}>{r.extraMin ? num(r.extraMin / 60, 1) : "—"}</Td>
                <Td className="tabular text-right">{r.late ? `${r.late} min` : "—"}</Td>
                <Td className="tabular text-right">{money(r.base)}</Td>
                <Td className="tabular text-right">{r.overtime ? money(r.overtime) : "—"}</Td>
                <Td className="tabular text-right">{r.tips ? money(r.tips) : "—"}</Td>
                <Td className="tabular text-right font-semibold">{money(r.total)}</Td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <Td className="font-semibold">Total</Td>
              <Td colSpan={6} />
              <Td className="tabular text-right font-semibold">{money(rows.reduce((a, r) => a + r.total, 0))}</Td>
            </tr>
          </tfoot>
        </Table>
        <p className="px-5 pb-4 pt-2 text-xs text-muted">Estimación operativa. No incluye CTS, gratificaciones, EsSalud ni retenciones de AFP/ONP.</p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Ventas por cajero" subtitle={period === "7d" ? "Últimos 7 días" : "Este mes"} />
          <ul className="mt-3 divide-y divide-line/70">
            {rows.filter((r) => r.salesCount).sort((a, b) => b.salesTotal - a.salesTotal).map((r) => (
              <li key={r.e.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <span className="font-medium">{r.e.name}</span>
                <span className="tabular text-right">
                  {money(r.salesTotal)} <span className="text-muted">· {num(r.salesCount)} ventas · ticket {money(r.salesTotal / r.salesCount)}</span>
                </span>
              </li>
            ))}
            {!rows.some((r) => r.salesCount) && <Empty title="Sin ventas en el periodo" />}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Tiempos por barista" subtitle="Comandas preparadas en la pantalla de cocina" />
          <ul className="mt-3 divide-y divide-line/70">
            {rows.filter((r) => r.prepared).map((r) => (
              <li key={r.e.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <span className="font-medium">{r.e.name}</span>
                <span className="tabular">
                  <Clock className="mr-1 inline h-3.5 w-3.5 text-muted" />
                  {num(r.prepMin ?? 0, 1)} min promedio <span className="text-muted">· {r.prepared} comandas</span>
                </span>
              </li>
            ))}
            {!rows.some((r) => r.prepared) && <Empty title="Aún no hay comandas terminadas" />}
          </ul>
        </Card>
      </div>
    </div>
  );
}

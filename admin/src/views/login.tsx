"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Coffee, KeyRound, ShieldCheck } from "lucide-react";
import { Button, Field, Input, DemoNote } from "@/components/ui";
import { DEMO_USERS, useStore } from "@/lib/store";
import { ROLE_LABEL, homeFor } from "@/lib/nav";
import { useHydrated } from "@/components/shell/app-shell";

export function LoginView() {
  const hydrated = useHydrated();
  const login = useStore((s) => s.login);
  const userId = useStore((s) => s.userId);
  const router = useRouter();
  const [email, setEmail] = React.useState(DEMO_USERS[0].email);
  const [pin, setPin] = React.useState("");
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    if (!hydrated || !userId) return;
    const u = DEMO_USERS.find((x) => x.id === userId);
    if (u) router.replace(homeFor(u.role));
  }, [hydrated, userId, router]);

  const submit = (e?: React.FormEvent, override?: { email: string; pin: string }) => {
    e?.preventDefault();
    const u = login(override?.email ?? email, override?.pin ?? pin);
    if (!u) {
      setError("Correo o PIN incorrectos.");
      return;
    }
    router.replace(homeFor(u.role));
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-sidebar p-12 text-sidebar-text lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-accent text-[#2b1a12]">
            <Coffee className="h-5 w-5" />
          </div>
          <div className="font-display text-xl font-semibold">NV Coffe Admin</div>
        </div>
        <div className="max-w-md">
          <h1 className="font-display text-5xl font-semibold leading-[1.05]">Toda tu cafetería, desde un solo lugar.</h1>
          <p className="mt-4 text-sidebar-muted">
            Ventas, caja, inventario, recetas y costos conectados: cada venta descuenta ingredientes y actualiza tu margen al instante.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3 text-sm">
          {[
            ["POS", "Pagos mixtos, Yape y Plin"],
            ["Recetas", "Costo y margen por tamaño"],
            ["Caja", "Arqueo y cierre"],
          ].map(([t, d]) => (
            <div key={t} className="rounded-2xl bg-sidebar-2 p-4">
              <div className="font-semibold text-accent">{t}</div>
              <div className="mt-1 text-sidebar-muted">{d}</div>
            </div>
          ))}
        </div>
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-accent/10" />
        <div className="pointer-events-none absolute -bottom-32 right-10 h-96 w-96 rounded-full bg-olive/10" />
      </section>

      <section className="flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-primary-ink">
              <Coffee className="h-5 w-5" />
            </div>
            <div className="font-display text-xl font-semibold">NV Coffe Admin</div>
          </div>
          <h2 className="font-display text-3xl font-semibold">Iniciar sesión</h2>
          <p className="mt-1 text-sm text-muted">Ingresa con tu correo y PIN de empleado.</p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <Field label="Correo">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
            </Field>
            <Field label="PIN">
              <Input
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                autoComplete="current-password"
              />
            </Field>
            {error && <p className="text-sm text-danger">{error}</p>}
            <Button type="submit" size="lg" className="w-full" disabled={!hydrated}>
              <KeyRound className="h-4 w-4" /> Entrar
            </Button>
          </form>

          <div className="mt-8 rounded-2xl border border-line bg-surface p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">Accesos de demostración</span>
              <DemoNote>Demo</DemoNote>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {DEMO_USERS.map((u) => (
                <button
                  key={u.id}
                  onClick={() => submit(undefined, { email: u.email, pin: u.pin })}
                  className="rounded-xl border border-line px-3 py-2 text-left hover:border-accent hover:bg-surface-2"
                  disabled={!hydrated}
                >
                  <div className="text-sm font-medium">{ROLE_LABEL[u.role]}</div>
                  <div className="text-xs text-muted">{u.email} · PIN {u.pin}</div>
                </button>
              ))}
            </div>
            <p className="mt-3 flex items-start gap-2 text-xs text-muted">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Cada rol ve solo sus módulos. En producción el acceso se valida en el servidor con Supabase Auth.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

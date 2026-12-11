"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, ShoppingCart, ClipboardList, ChefHat, Armchair, Calculator, Boxes, Truck, Users, IdCard, Wallet,
  Megaphone, Globe, Bike, BarChart3, Sparkles, Store, SprayCan, Bell, ShieldCheck, Settings, Banknote,
} from "lucide-react";
import { Coffee, LogOut, Menu, RotateCcw, Moon, Sun, Lock, X } from "lucide-react";
import { ALL_ITEMS, NAV, ROLE_LABEL, canAccess, homeFor, isBuilt, type IconName } from "@/lib/nav";
import { useCurrentUser, useStore } from "@/lib/store";
import { cn } from "@/lib/cn";
import { Badge, Button, Empty } from "@/components/ui";

const ICONS: Record<IconName, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard, ShoppingCart, ClipboardList, ChefHat, Armchair, Coffee, Calculator, Boxes, Truck, Users, IdCard, Wallet,
  Megaphone, Globe, Bike, BarChart3, Sparkles, Store, SprayCan, Bell, ShieldCheck, Settings, Banknote,
};

export const NavIcon = ({ name, className }: { name: IconName; className?: string }) => {
  const C = ICONS[name] ?? Coffee;
  return <C className={className} />;
};

export function useHydrated() {
  // En el servidor no hay localStorage: se muestra un cargador y se hidrata en el cliente.
  const [ok, setOk] = React.useState(false);
  React.useEffect(() => {
    const api = useStore.persist;
    if (!api) return setOk(true);
    const unsub = api.onFinishHydration(() => setOk(true));
    if (!api.hasHydrated()) void api.rehydrate();
    else setOk(true);
    return unsub;
  }, []);
  return ok;
}

function Brand() {
  return (
    <div className="flex items-center gap-3 px-2">
      <div className="grid h-10 w-10 place-items-center rounded-xl bg-accent/90 text-[#2b1a12]">
        <Coffee className="h-5 w-5" />
      </div>
      <div className="leading-tight">
        <div className="font-display text-lg font-semibold text-sidebar-text">NV Coffe Admin</div>
        <div className="text-xs text-sidebar-muted">Sistema de administración</div>
      </div>
    </div>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const user = useCurrentUser();
  const lowStock = useStore((s) => s.ingredients.filter((i) => i.stock <= i.minStock).length);
  if (!user) return null;
  return (
    <nav className="scroll-thin flex h-full flex-col gap-5 overflow-y-auto bg-sidebar px-3 py-5" aria-label="Menú principal">
      <Brand />
      {NAV.map((group) => {
        const items = group.items.filter((i) => canAccess(i, user.role));
        if (!items.length) return null;
        return (
          <div key={group.title}>
            <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-sidebar-muted/80">{group.title}</div>
            <ul className="space-y-0.5">
              {items.map((item) => {
                const active = pathname === `/${item.slug}` || pathname?.startsWith(`/${item.slug}/`);
                return (
                  <li key={item.slug}>
                    <Link
                      href={`/${item.slug}`}
                      onClick={onNavigate}
                      className={cn(
                        "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors",
                        active ? "bg-sidebar-2 text-sidebar-text" : "text-sidebar-muted hover:bg-sidebar-2/60 hover:text-sidebar-text",
                      )}
                    >
                      <NavIcon name={item.icon} className={cn("h-[18px] w-[18px] shrink-0", active && "text-accent")} />
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.slug === "inventario" && lowStock > 0 && (
                        <span className="rounded-full bg-accent px-1.5 text-[11px] font-semibold text-[#2b1a12]">{lowStock}</span>
                      )}
                      {!isBuilt(item) && <span className="text-[10px] text-sidebar-muted/60">F{item.phase}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function ThemeToggle() {
  const [dark, setDark] = React.useState(false);
  React.useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("nv-theme");
    } catch {}
    const isDark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    setDark(isDark);
    if (saved) document.documentElement.dataset.theme = saved;
  }, []);
  const toggle = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("nv-theme", next);
    } catch {}
    setDark(!dark);
  };
  return (
    <Button variant="ghost" size="icon" onClick={toggle} aria-label="Cambiar tema">
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  );
}

function Topbar({ onMenu }: { onMenu: () => void }) {
  const user = useCurrentUser();
  const logout = useStore((s) => s.logout);
  const resetDemo = useStore((s) => s.resetDemo);
  const session = useStore((s) => s.sessions.find((x) => x.status === "abierta"));
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const today = new Date().toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" });
  if (!user) return null;
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-bg/85 px-4 backdrop-blur sm:px-6">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenu} aria-label="Abrir menú">
        <Menu className="h-5 w-5" />
      </Button>
      <div className="hidden text-sm text-muted first-letter:uppercase sm:block">{today}</div>
      <div className="ml-auto flex items-center gap-2">
        <Link href="/caja">
          <Badge tone={session ? "ok" : "warn"} className="h-7 px-3 text-xs">
            <span className={cn("h-1.5 w-1.5 rounded-full", session ? "bg-olive" : "bg-warn")} />
            {session ? "Caja abierta" : "Caja cerrada"}
          </Badge>
        </Link>
        <ThemeToggle />
        <div className="relative">
          <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-surface-2" aria-haspopup="menu" aria-expanded={open}>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-ink">{user.name[0]}</span>
            <span className="hidden text-left leading-tight md:block">
              <span className="block text-sm font-medium">{user.name}</span>
              <span className="block text-xs text-muted">{ROLE_LABEL[user.role]}</span>
            </span>
          </button>
          {open && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
              <div className="absolute right-0 z-20 mt-2 w-60 rounded-2xl border border-line bg-surface p-1.5 shadow-xl" role="menu">
                <div className="px-3 py-2 text-xs text-muted">{user.email}</div>
                <button
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-surface-2"
                  onClick={() => {
                    if (confirmReset()) resetDemo();
                    setOpen(false);
                  }}
                >
                  <RotateCcw className="h-4 w-4" /> Restablecer datos demo
                </button>
                <button
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-danger hover:bg-danger-soft"
                  onClick={() => {
                    logout();
                    router.push("/login");
                  }}
                >
                  <LogOut className="h-4 w-4" /> Cerrar sesión
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

// Evitamos window.confirm (bloquea); usamos una bandera simple en sessionStorage para doble clic.
function confirmReset() {
  try {
    const k = "nv-reset-armed";
    if (sessionStorage.getItem(k)) {
      sessionStorage.removeItem(k);
      return true;
    }
    sessionStorage.setItem(k, "1");
    setTimeout(() => sessionStorage.removeItem(k), 4000);
    alertLite("Vuelve a pulsar «Restablecer datos demo» para confirmar.");
    return false;
  } catch {
    return true;
  }
}
function alertLite(text: string) {
  const el = document.createElement("div");
  el.textContent = text;
  el.className = "fixed bottom-5 left-1/2 z-[70] -translate-x-1/2 rounded-xl bg-sidebar px-4 py-2.5 text-sm text-sidebar-text shadow-xl";
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const user = useCurrentUser();
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const [drawer, setDrawer] = React.useState(false);

  React.useEffect(() => {
    if (hydrated && !user) router.replace("/login");
  }, [hydrated, user, router]);

  if (!hydrated || !user) {
    return (
      <div className="grid min-h-dvh place-items-center text-muted">
        <Coffee className="h-6 w-6 animate-pulse" />
      </div>
    );
  }

  const slug = pathname.split("/")[1];
  const item = ALL_ITEMS.find((i) => i.slug === slug);
  const allowed = !item || canAccess(item, user.role);

  return (
    <div className="min-h-dvh lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">
        <Sidebar />
      </aside>
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw]">
            <Sidebar onNavigate={() => setDrawer(false)} />
            <button className="absolute right-3 top-5 rounded-lg p-1 text-sidebar-muted" onClick={() => setDrawer(false)} aria-label="Cerrar menú">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}
      <Topbar onMenu={() => setDrawer(true)} />
      <main className="mx-auto w-full max-w-[1400px] px-4 py-5 sm:px-6 sm:py-6">
        {allowed ? (
          children
        ) : (
          <Empty icon={<Lock className="h-8 w-8" />} title="No tienes acceso a este módulo">
            Tu rol ({ROLE_LABEL[user.role]}) no incluye «{item?.label}». <Link className="text-primary underline" href={homeFor(user.role)}>Ir a mi inicio</Link>
          </Empty>
        )}
      </main>
    </div>
  );
}

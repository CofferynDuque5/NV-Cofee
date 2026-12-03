"use client";

import { CheckCircle2, Hourglass } from "lucide-react";
import { ALL_ITEMS } from "@/lib/nav";
import { Badge, Card, PageHeader } from "@/components/ui";
import { NavIcon } from "@/components/shell/app-shell";

const PHASE_NAME: Record<number, string> = {
  2: "Administración completa",
  3: "Digitalización comercial",
  4: "Funciones avanzadas",
  5: "Optimización y lanzamiento",
};

export function ComingSoonView({ slug }: { slug: string }) {
  const item = ALL_ITEMS.find((i) => i.slug === slug);
  if (!item) return null;
  return (
    <div>
      <PageHeader title={item.label} subtitle={item.summary} />
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-start sm:p-8">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
            <NavIcon name={item.icon} className="h-8 w-8" />
          </div>
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">
                <Hourglass className="h-3 w-3" /> Fase {item.phase} · {PHASE_NAME[item.phase]}
              </Badge>
              <Badge>Próximamente</Badge>
            </div>
            <h2 className="mt-3 font-display text-xl font-semibold">Este módulo llega en la fase {item.phase}</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              La fase 1 (sistema operativo básico) ya está activa. Esto es lo que incluirá {item.label.toLowerCase()}:
            </p>
            {item.features && (
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {item.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 rounded-xl bg-surface-2 px-3 py-2.5 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-olive" /> {f}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

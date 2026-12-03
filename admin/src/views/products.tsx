"use client";

import * as React from "react";
import Link from "next/link";
import { Pencil, Plus, Search, Trash2, Calculator } from "lucide-react";
import { Badge, Button, Card, Dialog, Field, Input, PageHeader, Select, Switch, Table, Td, Textarea, Th, useToast } from "@/components/ui";
import { categories, useStore } from "@/lib/store";
import { productEconomics, marginTone } from "@/lib/costing";
import { money, pct, uid } from "@/lib/format";
import type { Product, Size } from "@/lib/types";
import { cn } from "@/lib/cn";

const ALLERGENS = ["Lácteos", "Gluten", "Huevo", "Frutos secos", "Soya", "Maní"];
const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? "—";

export function ProductsView() {
  const products = useStore((s) => s.products);
  const ingredients = useStore((s) => s.ingredients);
  const saveProduct = useStore((s) => s.saveProduct);
  const [q, setQ] = React.useState("");
  const [cat, setCat] = React.useState("all");
  const [editing, setEditing] = React.useState<Product | null>(null);
  const { toast, toastNode } = useToast();
  const ingMap = React.useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);

  const list = products.filter((p) => (cat === "all" || p.categoryId === cat) && (!q || p.name.toLowerCase().includes(q.toLowerCase())));

  const blank = (): Product => ({
    id: uid("p"),
    name: "",
    description: "",
    categoryId: categories[0].id,
    price: 10,
    emoji: "☕",
    active: true,
    online: false,
    sizes: [],
    extraIds: [],
    recipe: [],
    otherCost: 0.2,
    allergens: [],
  });

  return (
    <div>
      <PageHeader
        title="Productos y menú"
        subtitle={`${products.filter((p) => p.active).length} productos activos · ${products.filter((p) => p.online).length} visibles en la tienda online`}
        actions={
          <Button onClick={() => setEditing(blank())}>
            <Plus className="h-4 w-4" /> Nuevo producto
          </Button>
        }
      />
      <Card>
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar producto" className="pl-9" />
          </div>
          <Select value={cat} onChange={(e) => setCat(e.target.value)} className="sm:w-60">
            <option value="all">Todas las categorías</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <Table>
          <thead>
            <tr>
              <Th>Producto</Th>
              <Th>Categoría</Th>
              <Th className="text-right">Precio</Th>
              <Th className="text-right">Costo</Th>
              <Th>Margen</Th>
              <Th>Activo</Th>
              <Th>Web</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {list.map((p) => {
              const e = productEconomics(p, ingMap, p.sizes.find((z) => z.factor === 1));
              const tone = marginTone(e.margin);
              return (
                <tr key={p.id} className={cn("hover:bg-surface-2/60", !p.active && "opacity-60")}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-xl">{p.emoji}</span>
                      <div className="min-w-0">
                        <div className="font-medium">{p.name}</div>
                        <div className="truncate text-xs text-muted">
                          {p.sizes.length ? `${p.sizes.length} tamaños` : "Tamaño único"}
                          {p.allergens.length ? ` · ${p.allergens.join(", ")}` : ""}
                        </div>
                      </div>
                    </div>
                  </Td>
                  <Td className="whitespace-nowrap text-muted">{catName(p.categoryId)}</Td>
                  <Td className="tabular text-right font-medium">{money(p.price)}</Td>
                  <Td className="tabular text-right text-muted">{money(e.cost)}</Td>
                  <Td>
                    <Badge tone={tone === "ok" ? "ok" : tone === "warn" ? "warn" : "danger"}>{pct(e.margin, 0)}</Badge>
                  </Td>
                  <Td>
                    <Switch checked={p.active} onChange={(v) => saveProduct({ ...p, active: v })} label={`Activo ${p.name}`} />
                  </Td>
                  <Td>
                    <Switch checked={p.online} onChange={(v) => saveProduct({ ...p, online: v })} label={`Visible en web ${p.name}`} />
                  </Td>
                  <Td className="whitespace-nowrap text-right">
                    <Link href={`/recetas?p=${p.id}`} className="inline-flex h-8 items-center rounded-lg px-2 text-muted hover:bg-surface-2 hover:text-text" aria-label="Receta">
                      <Calculator className="h-4 w-4" />
                    </Link>
                    <Button variant="ghost" size="sm" onClick={() => setEditing(p)} aria-label="Editar">
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
      {editing && (
        <ProductDialog
          product={editing}
          isNew={!products.some((p) => p.id === editing.id)}
          onClose={() => setEditing(null)}
          onSaved={(name) => {
            setEditing(null);
            toast(`«${name}» guardado`);
          }}
        />
      )}
      {toastNode}
    </div>
  );
}

function ProductDialog({ product, isNew, onClose, onSaved }: { product: Product; isNew: boolean; onClose: () => void; onSaved: (n: string) => void }) {
  const saveProduct = useStore((s) => s.saveProduct);
  const deleteProduct = useStore((s) => s.deleteProduct);
  const extras = useStore((s) => s.extras);
  const [p, setP] = React.useState<Product>(product);
  const [confirmDel, setConfirmDel] = React.useState(false);
  const set = <K extends keyof Product>(k: K, v: Product[K]) => setP((x) => ({ ...x, [k]: v }));
  const setSize = (i: number, patch: Partial<Size>) => set("sizes", p.sizes.map((z, j) => (j === i ? { ...z, ...patch } : z)));

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={isNew ? "Nuevo producto" : `Editar ${product.name}`}
      description="La receta y el costo se gestionan en Recetas y costos."
      footer={
        <>
          {!isNew && (
            <Button
              variant="ghost"
              className="mr-auto text-danger"
              onClick={() => {
                if (!confirmDel) return setConfirmDel(true);
                deleteProduct(p.id);
                onClose();
              }}
            >
              <Trash2 className="h-4 w-4" /> {confirmDel ? "Confirmar eliminación" : "Eliminar"}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={!p.name.trim() || p.price <= 0}
            onClick={() => {
              saveProduct({ ...p, name: p.name.trim() });
              onSaved(p.name.trim());
            }}
          >
            Guardar
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-[88px_1fr]">
        <Field label="Ícono">
          <Input value={p.emoji} onChange={(e) => set("emoji", e.target.value.slice(0, 4))} className="text-center text-2xl" />
        </Field>
        <Field label="Nombre">
          <Input value={p.name} onChange={(e) => set("name", e.target.value)} placeholder="Ej. Flat white" />
        </Field>
      </div>
      <Field label="Descripción" className="mt-4">
        <Textarea rows={2} value={p.description} onChange={(e) => set("description", e.target.value)} />
      </Field>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Field label="Categoría">
          <Select value={p.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Precio de venta (S/)">
          <Input type="number" step="0.5" min="0" value={p.price} onChange={(e) => set("price", Number(e.target.value))} />
        </Field>
        <Field label="Otros costos directos (S/)" hint="Servilleta, gas, etc.">
          <Input type="number" step="0.05" min="0" value={p.otherCost} onChange={(e) => set("otherCost", Number(e.target.value))} />
        </Field>
      </div>

      <div className="mt-5 flex flex-wrap gap-6">
        <label className="flex items-center gap-3 text-sm">
          <Switch checked={p.active} onChange={(v) => set("active", v)} /> Disponible para venta
        </label>
        <label className="flex items-center gap-3 text-sm">
          <Switch checked={p.online} onChange={(v) => set("online", v)} /> Visible en la tienda online
        </label>
      </div>

      <div className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-medium">Tamaños y variantes</span>
          <Button variant="ghost" size="sm" onClick={() => set("sizes", [...p.sizes, { id: uid("s"), name: "Nuevo tamaño", priceDelta: 0, factor: 1 }])}>
            <Plus className="h-3.5 w-3.5" /> Agregar
          </Button>
        </div>
        {p.sizes.length === 0 && <p className="text-sm text-muted">Tamaño único.</p>}
        <div className="space-y-2">
          {p.sizes.map((z, i) => (
            <div key={z.id} className="grid grid-cols-[1fr_96px_96px_36px] items-end gap-2">
              <Field label={i === 0 ? "Nombre" : ""}>
                <Input value={z.name} onChange={(e) => setSize(i, { name: e.target.value })} />
              </Field>
              <Field label={i === 0 ? "± Precio" : ""}>
                <Input type="number" step="0.5" value={z.priceDelta} onChange={(e) => setSize(i, { priceDelta: Number(e.target.value) })} />
              </Field>
              <Field label={i === 0 ? "× Receta" : ""}>
                <Input type="number" step="0.05" value={z.factor} onChange={(e) => setSize(i, { factor: Number(e.target.value) })} />
              </Field>
              <Button variant="ghost" size="icon" onClick={() => set("sizes", p.sizes.filter((_, j) => j !== i))} aria-label="Quitar tamaño">
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <div className="mb-2 text-sm font-medium">Complementos permitidos</div>
        <div className="flex flex-wrap gap-2">
          {extras.map((e) => {
            const on = p.extraIds.includes(e.id);
            return (
              <button
                key={e.id}
                onClick={() => set("extraIds", on ? p.extraIds.filter((x) => x !== e.id) : [...p.extraIds, e.id])}
                className={cn("rounded-full border px-3 py-1.5 text-sm", on ? "border-olive bg-olive-soft text-olive" : "border-line text-muted hover:bg-surface-2")}
              >
                {e.name} · +{money(e.price)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6">
        <div className="mb-2 text-sm font-medium">Alérgenos</div>
        <div className="flex flex-wrap gap-2">
          {ALLERGENS.map((a) => {
            const on = p.allergens.includes(a);
            return (
              <button
                key={a}
                onClick={() => set("allergens", on ? p.allergens.filter((x) => x !== a) : [...p.allergens, a])}
                className={cn("rounded-full border px-3 py-1.5 text-sm", on ? "border-warn bg-warn-soft text-warn" : "border-line text-muted hover:bg-surface-2")}
              >
                {a}
              </button>
            );
          })}
        </div>
      </div>
    </Dialog>
  );
}

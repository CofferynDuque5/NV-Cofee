"use client";

import * as React from "react";
import { Plus, Trash2, Save, Wand2, TrendingUp } from "lucide-react";
import { Badge, Button, Card, CardHeader, Input, PageHeader, Select, Table, Td, Th, Tabs, useToast } from "@/components/ui";
import { useStore } from "@/lib/store";
import { MARGIN_TARGET, marginTone, productEconomics, recipeLines, suggestedPrice } from "@/lib/costing";
import { money, num, pct } from "@/lib/format";
import type { Ingredient, Product } from "@/lib/types";
import { cn } from "@/lib/cn";

const unitShort = (u: string) => (u === "ud" ? "ud." : u);

export function RecipesView() {
  const products = useStore((s) => s.products);
  const ingredients = useStore((s) => s.ingredients);
  const saveProduct = useStore((s) => s.saveProduct);
  const ingMap = React.useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  const [selId, setSelId] = React.useState(products.find((p) => p.id === "p_cappuccino")?.id ?? products[0]?.id);
  React.useEffect(() => {
    const m = window.location.href.match(/[?&]p=([\w-]+)/);
    if (m && products.some((p) => p.id === m[1])) setSelId(m[1]);
  }, [products]);
  const { toast, toastNode } = useToast();

  const rows = products.map((p) => ({ p, e: productEconomics(p, ingMap, p.sizes.find((z) => z.factor === 1)) }));
  const lowCount = rows.filter((r) => marginTone(r.e.margin) === "danger").length;
  const selected = products.find((p) => p.id === selId);

  return (
    <div>
      <PageHeader
        title="Recetas y costos"
        subtitle={
          <>
            El costo se calcula con el precio actual de cada ingrediente. Margen objetivo: {pct(MARGIN_TARGET, 0)}.{" "}
            {lowCount > 0 && <Badge tone="danger">{lowCount} productos poco rentables</Badge>}
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <Card className="h-fit overflow-hidden">
          <ul className="scroll-thin max-h-[70dvh] divide-y divide-line overflow-y-auto">
            {rows
              .sort((a, b) => a.e.margin - b.e.margin)
              .map(({ p, e }) => {
                const tone = marginTone(e.margin);
                return (
                  <li key={p.id}>
                    <button
                      onClick={() => setSelId(p.id)}
                      className={cn("flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2", selId === p.id && "bg-primary-soft")}
                    >
                      <span className="text-xl">{p.emoji}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{p.name}</span>
                        <span className="tabular block text-xs text-muted">
                          {money(e.cost)} costo · {money(e.price)}
                        </span>
                      </span>
                      <Badge tone={tone === "ok" ? "ok" : tone === "warn" ? "warn" : "danger"}>{pct(e.margin, 0)}</Badge>
                    </button>
                  </li>
                );
              })}
          </ul>
        </Card>
        <div className="min-w-0 space-y-4">
          {selected && (
            <RecipeCard
              key={selected.id}
              product={selected}
              ingredients={ingredients}
              ingMap={ingMap}
              onSave={(p) => {
                saveProduct(p);
                toast("Receta actualizada");
              }}
            />
          )}
          <PriceSimulator products={products} ingredients={ingredients} />
        </div>
      </div>
      {toastNode}
    </div>
  );
}

function RecipeCard({
  product,
  ingredients,
  ingMap,
  onSave,
}: {
  product: Product;
  ingredients: Ingredient[];
  ingMap: Map<string, Ingredient>;
  onSave: (p: Product) => void;
}) {
  const [draft, setDraft] = React.useState<Product>(product);
  const [sizeId, setSizeId] = React.useState(product.sizes.find((z) => z.factor === 1)?.id ?? product.sizes[0]?.id ?? "base");
  const [addId, setAddId] = React.useState("");
  const dirty = JSON.stringify(draft) !== JSON.stringify(product);
  const size = draft.sizes.find((z) => z.id === sizeId);
  const lines = recipeLines(draft, ingMap, size);
  const e = productEconomics(draft, ingMap, size);
  const sugg = suggestedPrice(e.cost, MARGIN_TARGET);
  const tone = marginTone(e.margin);

  const setQty = (idx: number, qty: number) =>
    setDraft((d) => ({ ...d, recipe: d.recipe.map((l, i) => (i === idx ? { ...l, qty: size && ingMap.get(l.ingredientId)?.unit !== "ud" ? qty / size.factor : qty } : l)) }));

  return (
    <Card>
      <CardHeader
        title={
          <span className="font-display text-xl">
            {draft.emoji} {draft.name}
          </span>
        }
        subtitle="Ficha técnica"
        action={
          <Button size="sm" disabled={!dirty} onClick={() => onSave(draft)}>
            <Save className="h-4 w-4" /> Guardar
          </Button>
        }
      />
      {draft.sizes.length > 0 && (
        <div className="px-5 pt-4">
          <Tabs value={sizeId} onChange={setSizeId} items={draft.sizes.map((z) => ({ value: z.id, label: z.name }))} />
        </div>
      )}
      <div className="mt-4 grid gap-3 px-5 sm:grid-cols-4">
        {[
          ["Precio de venta", money(e.price), ""],
          ["Costo directo", money(e.cost), ""],
          ["Ganancia bruta", money(e.profit), ""],
          ["Margen bruto", pct(e.margin), tone],
        ].map(([label, value, t]) => (
          <div
            key={label}
            className={cn(
              "rounded-2xl p-4",
              t === "ok" ? "bg-olive-soft text-olive" : t === "warn" ? "bg-warn-soft text-warn" : t === "danger" ? "bg-danger-soft text-danger" : "bg-surface-2",
            )}
          >
            <div className={cn("text-xs", t ? "opacity-80" : "text-muted")}>{label}</div>
            <div className="tabular mt-1 font-display text-2xl font-semibold">{value}</div>
          </div>
        ))}
      </div>

      <Table className="mt-4">
        <thead>
          <tr>
            <Th>Ingrediente</Th>
            <Th className="w-40">Cantidad</Th>
            <Th className="text-right">Costo unit.</Th>
            <Th className="text-right">Costo</Th>
            <Th />
          </tr>
        </thead>
        <tbody>
          {lines.map(({ line, ing, qty, cost }, idx) => (
            <tr key={line.ingredientId + idx}>
              <Td>
                <div className="font-medium">{ing?.name ?? "Ingrediente eliminado"}</div>
                {ing && ing.stock <= ing.minStock && <div className="text-xs text-warn">Stock bajo</div>}
              </Td>
              <Td>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min="0"
                    step={ing?.unit === "ud" ? 1 : 1}
                    value={Math.round(qty * 100) / 100}
                    onChange={(ev) => setQty(idx, Number(ev.target.value))}
                    className="h-8 w-24"
                    aria-label={`Cantidad de ${ing?.name}`}
                  />
                  <span className="text-xs text-muted">{unitShort(ing?.unit ?? "")}</span>
                </div>
              </Td>
              <Td className="tabular text-right text-muted">
                {ing ? `S/ ${num(ing.costPerUnit * (ing.unit === "ud" ? 1 : 1000), 2)}${ing.unit === "ud" ? "" : ing.unit === "g" ? "/kg" : "/L"}` : "—"}
              </Td>
              <Td className="tabular text-right font-medium">{money(cost)}</Td>
              <Td className="text-right">
                <Button variant="ghost" size="sm" onClick={() => setDraft((d) => ({ ...d, recipe: d.recipe.filter((_, i) => i !== idx) }))} aria-label="Quitar">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </Td>
            </tr>
          ))}
          <tr>
            <Td>
              <div className="font-medium">Otros costos directos</div>
              <div className="text-xs text-muted">Servilleta, gas, mermas menores</div>
            </Td>
            <Td>
              <Input
                type="number"
                step="0.05"
                min="0"
                value={draft.otherCost}
                onChange={(ev) => setDraft((d) => ({ ...d, otherCost: Number(ev.target.value) }))}
                className="h-8 w-24"
                aria-label="Otros costos"
              />
            </Td>
            <Td className="text-right text-muted">—</Td>
            <Td className="tabular text-right font-medium">{money(draft.otherCost)}</Td>
            <Td />
          </tr>
        </tbody>
      </Table>
      <div className="flex flex-col gap-2 border-t border-line p-4 sm:flex-row sm:items-center">
        <Select value={addId} onChange={(ev) => setAddId(ev.target.value)} className="sm:max-w-xs">
          <option value="">Agregar ingrediente…</option>
          {ingredients
            .filter((i) => !draft.recipe.some((l) => l.ingredientId === i.id))
            .map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} ({unitShort(i.unit)})
              </option>
            ))}
        </Select>
        <Button
          variant="secondary"
          disabled={!addId}
          onClick={() => {
            const ing = ingMap.get(addId);
            setDraft((d) => ({ ...d, recipe: [...d.recipe, { ingredientId: addId, qty: ing?.unit === "ud" ? 1 : 10 }] }));
            setAddId("");
          }}
        >
          <Plus className="h-4 w-4" /> Agregar
        </Button>
        <p className="text-xs text-muted sm:ml-auto">
          {draft.sizes.length > 0 ? "Las cantidades en g y ml se escalan según el tamaño; las unidades no." : "Producto de tamaño único."}
        </p>
      </div>

      <div className="grid gap-4 border-t border-line p-5 md:grid-cols-2">
        <div>
          <div className="text-sm font-medium">Costo por tamaño</div>
          <ul className="mt-2 space-y-1.5 text-sm">
            {(draft.sizes.length ? draft.sizes : [undefined]).map((z) => {
              const ez = productEconomics(draft, ingMap, z);
              return (
                <li key={z?.id ?? "u"} className="flex items-center justify-between gap-2">
                  <span>{z?.name ?? "Único"}</span>
                  <span className="tabular text-muted">
                    {money(ez.cost)} → {money(ez.price)}{" "}
                    <Badge tone={marginTone(ez.margin) === "ok" ? "ok" : marginTone(ez.margin) === "warn" ? "warn" : "danger"}>{pct(ez.margin, 0)}</Badge>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="rounded-2xl bg-surface-2 p-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Wand2 className="h-4 w-4 text-accent" /> Precio sugerido
          </div>
          {sugg > e.price ? (
            <p className="mt-1 text-sm text-muted">
              Para llegar al margen objetivo del {pct(MARGIN_TARGET, 0)} {size ? `en ${size.name}` : ""} el precio debería ser{" "}
              <span className="tabular font-semibold text-text">{money(sugg)}</span>.
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted">
              El precio actual ya supera el margen objetivo del {pct(MARGIN_TARGET, 0)} (el mínimo sería {money(sugg)}).
            </p>
          )}
          {sugg > e.price && (
            <Button
              size="sm"
              variant="outline"
              className="mt-3"
              onClick={() => setDraft((d) => ({ ...d, price: Math.max(0.5, Math.round((d.price + (sugg - e.price)) * 2) / 2) }))}
            >
              Aplicar a la carta
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

function PriceSimulator({ products, ingredients }: { products: Product[]; ingredients: Ingredient[] }) {
  const [ingId, setIngId] = React.useState("i_leche");
  const [rise, setRise] = React.useState(15);
  const base = new Map(ingredients.map((i) => [i.id, i]));
  const sim = new Map(ingredients.map((i) => [i.id, i.id === ingId ? { ...i, costPerUnit: i.costPerUnit * (1 + rise / 100) } : i]));
  const affected = products
    .filter((p) => p.recipe.some((l) => l.ingredientId === ingId))
    .map((p) => {
      const z = p.sizes.find((s) => s.factor === 1);
      const before = productEconomics(p, base, z);
      const after = productEconomics(p, sim, z);
      return { p, before, after, sugg: suggestedPrice(after.cost, MARGIN_TARGET) };
    });
  return (
    <Card>
      <CardHeader title="Simulador de alza de costos" subtitle="¿Qué pasa con tus márgenes si sube un ingrediente?" />
      <div className="flex flex-col gap-2 px-5 pt-4 sm:flex-row">
        <Select value={ingId} onChange={(e) => setIngId(e.target.value)} className="sm:max-w-xs">
          {ingredients.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </Select>
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-danger" />
          <Input type="number" value={rise} onChange={(e) => setRise(Number(e.target.value))} className="w-24" aria-label="Porcentaje de alza" />
          <span className="text-sm text-muted">% de alza</span>
        </div>
      </div>
      {affected.length ? (
        <Table className="mt-3">
          <thead>
            <tr>
              <Th>Producto</Th>
              <Th className="text-right">Costo hoy</Th>
              <Th className="text-right">Costo nuevo</Th>
              <Th>Margen</Th>
              <Th className="text-right">Precio sugerido</Th>
            </tr>
          </thead>
          <tbody>
            {affected.map(({ p, before, after, sugg }) => (
              <tr key={p.id}>
                <Td>
                  {p.emoji} {p.name}
                </Td>
                <Td className="tabular text-right text-muted">{money(before.cost)}</Td>
                <Td className="tabular text-right">{money(after.cost)}</Td>
                <Td className="whitespace-nowrap">
                  <span className="tabular text-muted">{pct(before.margin, 0)} → </span>
                  <Badge tone={marginTone(after.margin) === "ok" ? "ok" : marginTone(after.margin) === "warn" ? "warn" : "danger"}>{pct(after.margin, 0)}</Badge>
                </Td>
                <Td className="tabular text-right font-medium">{sugg > after.price ? money(sugg) : <span className="text-muted">Sin cambio</span>}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p className="px-5 py-4 text-sm text-muted">Ningún producto usa este ingrediente.</p>
      )}
      <p className="px-5 pb-4 pt-2 text-xs text-muted">
        Al registrar una compra en Inventario con un nuevo costo, el sistema actualiza el costo promedio y todas las recetas se recalculan solas.
      </p>
    </Card>
  );
}

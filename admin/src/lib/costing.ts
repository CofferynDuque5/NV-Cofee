import type { Extra, Ingredient, Product, RecipeLine, Size } from "./types";

type IngMap = Map<string, Ingredient>;

/** Las unidades (vasos, croissants) no cambian con el tamaño; gramos y ml sí. */
export const scaledQty = (line: RecipeLine, ing: Ingredient | undefined, size?: Size) =>
  ing?.unit === "ud" ? line.qty : line.qty * (size?.factor ?? 1);

export function recipeLines(product: Product, ings: IngMap, size?: Size) {
  return product.recipe.map((line) => {
    const ing = ings.get(line.ingredientId);
    const qty = scaledQty(line, ing, size);
    return { line, ing, qty, cost: qty * (ing?.costPerUnit ?? 0) };
  });
}

export function unitCostOf(
  product: Product,
  ings: IngMap,
  size?: Size,
  extras: Pick<Extra, "recipe">[] = [],
) {
  const base = recipeLines(product, ings, size).reduce((a, l) => a + l.cost, 0);
  const ex = extras.reduce(
    (a, e) => a + e.recipe.reduce((b, l) => b + l.qty * (ings.get(l.ingredientId)?.costPerUnit ?? 0), 0),
    0,
  );
  return base + ex + product.otherCost;
}

export function productEconomics(product: Product, ings: IngMap, size?: Size) {
  const price = product.price + (size?.priceDelta ?? 0);
  const cost = unitCostOf(product, ings, size);
  const profit = price - cost;
  const margin = price > 0 ? profit / price : 0;
  return { price, cost, profit, margin };
}

/** Precio sugerido para alcanzar un margen bruto objetivo, redondeado a S/ 0.50 */
export const suggestedPrice = (cost: number, targetMargin: number) =>
  Math.ceil(cost / (1 - targetMargin) / 0.5) * 0.5;

export const MARGIN_TARGET = 0.65;
export const MARGIN_LOW = 0.55;

export function marginTone(m: number): "ok" | "warn" | "danger" {
  if (m >= MARGIN_TARGET) return "ok";
  if (m >= MARGIN_LOW) return "warn";
  return "danger";
}

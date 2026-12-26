export interface Ingredient {
  type: string;
  amount: number;
}
export interface Recipe {
  output: Ingredient;
  inputs: readonly Ingredient[];
}

export interface SlotItem {
  type: string;
  amount: number;
}

export function planIngredients(
  slots: readonly (SlotItem | undefined)[],
  ingredients: readonly Ingredient[],
): Map<number, number> | undefined {
  const used = new Map<number, number>();
  for (const ingredient of ingredients) {
    if (!Number.isSafeInteger(ingredient.amount) || ingredient.amount < 1)
      return undefined;
    let remaining = ingredient.amount;
    for (const [index, item] of slots.entries()) {
      if (!item || item.type !== ingredient.type) continue;
      const available = item.amount - (used.get(index) ?? 0);
      const take = Math.min(available, remaining);
      if (take > 0) used.set(index, (used.get(index) ?? 0) + take);
      remaining -= take;
      if (!remaining) break;
    }
    if (remaining) return undefined;
  }
  return used;
}

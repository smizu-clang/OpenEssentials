import {
  EntityInventoryComponent,
  ItemStack,
  type Player,
} from "@minecraft/server";
import { planIngredients, type Recipe } from "./recipes.js";

export function craft(
  player: Player,
  recipe: Recipe,
): "done" | "missing" | "full" | "error" {
  const inventory = player.getComponent(
    EntityInventoryComponent.componentId,
  ) as EntityInventoryComponent | undefined;
  if (!inventory) return "error";
  const container = inventory.container;
  const snapshot = Array.from({ length: container.size }, (_, i) =>
    container.getItem(i),
  );
  const slots = snapshot.map((item) =>
    item && !item.nameTag && item.getLore().length === 0
      ? { type: item.typeId, amount: item.amount }
      : undefined,
  );
  const plan = planIngredients(slots, recipe.inputs);
  if (!plan) return "missing";
  const output = new ItemStack(recipe.output.type, recipe.output.amount);
  const restore = (): void => {
    for (const [index, item] of snapshot.entries())
      container.setItem(index, item);
  };
  try {
    for (const [index, amount] of plan) {
      const item = snapshot[index];
      if (!item) throw new Error("Ingredient disappeared");
      if (item.amount === amount) container.setItem(index);
      else {
        const remainder = container.getItem(index);
        if (!remainder) throw new Error("Ingredient disappeared");
        remainder.amount -= amount;
        container.setItem(index, remainder);
      }
    }
    if (container.addItem(output)) {
      restore();
      return "full";
    }
    return "done";
  } catch (error) {
    restore();
    throw error;
  }
}

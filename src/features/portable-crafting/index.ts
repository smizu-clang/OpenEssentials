import type { CooldownManager } from "../../core/cooldown.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { LocalizationManager } from "../../core/localization.js";
import { portableRecipes } from "../../core/portable-recipes.js";
import type { UIManager } from "../../core/ui.js";

export function portableCrafting(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
  ui: UIManager;
  errors: ErrorHandler;
}) {
  const input = (type: string, amount: number) => ({
    type: `minecraft:${type}`,
    amount,
  });
  return portableRecipes(
    {
      id: "portable_crafting",
      trigger: "minecraft:crafting_table",
      title: { en: "Portable Crafting Table", ja: "携帯作業台" },
      recipes: [
        { output: input("stick", 4), inputs: [input("oak_planks", 2)] },
        {
          output: input("crafting_table", 1),
          inputs: [input("oak_planks", 4)],
        },
        { output: input("chest", 1), inputs: [input("oak_planks", 8)] },
        { output: input("furnace", 1), inputs: [input("cobblestone", 8)] },
        {
          output: input("torch", 4),
          inputs: [input("coal", 1), input("stick", 1)],
        },
      ],
    },
    services,
  );
}

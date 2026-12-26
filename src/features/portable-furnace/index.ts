import type { CooldownManager } from "../../core/cooldown.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { LocalizationManager } from "../../core/localization.js";
import { portableRecipes } from "../../core/portable-recipes.js";
import type { UIManager } from "../../core/ui.js";

export function portableFurnace(services: {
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
      id: "portable_furnace",
      trigger: "minecraft:furnace",
      title: { en: "Portable Furnace", ja: "携帯かまど" },
      recipes: [
        {
          output: input("iron_ingot", 8),
          inputs: [input("raw_iron", 8), input("coal", 1)],
        },
        {
          output: input("gold_ingot", 8),
          inputs: [input("raw_gold", 8), input("coal", 1)],
        },
        {
          output: input("copper_ingot", 8),
          inputs: [input("raw_copper", 8), input("coal", 1)],
        },
        {
          output: input("glass", 8),
          inputs: [input("sand", 8), input("coal", 1)],
        },
        {
          output: input("stone", 8),
          inputs: [input("cobblestone", 8), input("coal", 1)],
        },
      ],
    },
    services,
  );
}

import type { CooldownManager } from "../../core/cooldown.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { LocalizationManager } from "../../core/localization.js";
import { portableRecipes } from "../../core/portable-recipes.js";
import type { UIManager } from "../../core/ui.js";

export function rottenFleshSmoking(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
  ui: UIManager;
  errors: ErrorHandler;
}) {
  return portableRecipes(
    {
      id: "rotten_flesh_smoking",
      trigger: "minecraft:smoker",
      title: { en: "Rotten Flesh Smoking", ja: "腐った肉の燻製" },
      recipes: [
        {
          output: { type: "minecraft:leather", amount: 8 },
          inputs: [
            { type: "minecraft:rotten_flesh", amount: 8 },
            { type: "minecraft:coal", amount: 1 },
          ],
        },
      ],
    },
    services,
  );
}

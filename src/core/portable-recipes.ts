import { system, world } from "@minecraft/server";
import type { CooldownManager } from "./cooldown.js";
import type { ErrorHandler } from "./errors.js";
import { isFeatureItem } from "./feature-item.js";
import type { EventManager } from "./events.js";
import { fillTemplate, type LocalizationManager } from "./localization.js";
import { craft } from "./portable-crafting.js";
import type { Recipe } from "./recipes.js";
import type { Feature } from "./registry.js";
import type { UIManager } from "./ui.js";

export function portableRecipes(
  config: {
    id: string;
    trigger: string;
    title: { en: string; ja: string };
    recipes: readonly Recipe[];
  },
  services: {
    events: EventManager;
    cooldowns: CooldownManager;
    localization: LocalizationManager;
    ui: UIManager;
    errors: ErrorHandler;
  },
): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: config.id,
    initialize() {
      services.localization.register("en", {
        [`${config.id}.title`]: config.title.en,
        "craft.done": "Crafted {item}.",
        "craft.missing": "Missing ingredients.",
        "craft.full": "Inventory is full.",
        "craft.error": "Crafting failed.",
        "craft.recipe": "{item} × {amount} ({inputs})",
      });
      services.localization.register("ja", {
        [`${config.id}.title`]: config.title.ja,
        "craft.done": "{item} を作成しました。",
        "craft.missing": "素材が不足しています。",
        "craft.full": "所持品が満杯です。",
        "craft.error": "作成に失敗しました。",
        "craft.recipe": "{item} × {amount}（{inputs}）",
      });
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !player.isSneaking ||
            !isFeatureItem(event.itemStack?.typeId, config.id, config.trigger)
          )
            return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, config.id) > 0
          )
            return;
          services.cooldowns.start(player.id, config.id, 20);
          system.run(() => {
            void (async () => {
              if (!player.isValid) return;
              const t = (key: string) =>
                services.localization.translate(`craft.${key}`, player);
              const form = services.ui
                .action()
                .title(
                  services.localization.translate(`${config.id}.title`, player),
                );
              for (const recipe of config.recipes)
                form.button(
                  fillTemplate(t("recipe"), {
                    item: recipe.output.type,
                    amount: String(recipe.output.amount),
                    inputs: recipe.inputs
                      .map((input) => `${input.type} × ${input.amount}`)
                      .join(", "),
                  }),
                );
              const result = await services.ui.show(player, form, config.id);
              if (
                !player.isValid ||
                result.status !== "submitted" ||
                result.response.selection === undefined
              )
                return;
              const recipe = config.recipes[result.response.selection];
              if (!recipe) return;
              const status = craft(player, recipe);
              player.sendMessage(
                fillTemplate(t(status), { item: recipe.output.type }),
              );
            })().catch((error: unknown) =>
              services.errors.report(config.id, "craft", error),
            );
          });
        },
        config.id,
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

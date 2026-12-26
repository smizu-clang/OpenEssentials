import {
  EntityInventoryComponent,
  GameMode,
  system,
  world,
} from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { LocalizationManager } from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import { sortSwaps } from "./order.js";

export function sortingStick(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "sorting_stick",
    initialize() {
      services.localization.register("en", {
        "sort.done": "Inventory sorted.",
      });
      services.localization.register("ja", {
        "sort.done": "所持品を整理しました。",
      });
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !player.isSneaking ||
            player.getGameMode() !== GameMode.Survival ||
            event.itemStack?.typeId !== "minecraft:stick"
          )
            return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, "sorting_stick") > 0
          )
            return;
          services.cooldowns.start(player.id, "sorting_stick", 20);
          system.run(() => {
            try {
              if (!player.isValid) return;
              const inventory = player.getComponent(
                EntityInventoryComponent.componentId,
              ) as EntityInventoryComponent | undefined;
              if (!inventory) return;
              const container = inventory.container;
              const types = Array.from(
                { length: Math.max(0, container.size - 9) },
                (_, i) => container.getItem(i + 9)?.typeId,
              );
              for (const [a, b] of sortSwaps(types))
                container.swapItems(a + 9, b + 9, container);
              player.sendMessage(
                services.localization.translate("sort.done", player),
              );
            } catch (error) {
              services.errors.report("sorting_stick", "sort", error);
            }
          });
        },
        "sorting_stick",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

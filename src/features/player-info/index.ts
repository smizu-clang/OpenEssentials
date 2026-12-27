import {
  EntityEquippableComponent,
  EquipmentSlot,
  ItemDurabilityComponent,
  ItemFoodComponent,
  system,
  world,
} from "@minecraft/server";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { LocalizationManager } from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";

export function lowDurability(services: {
  errors: ErrorHandler;
  localization: LocalizationManager;
}): Feature {
  let interval: number | undefined;
  return {
    id: "low_durability_warning",
    initialize() {
      services.localization.register("en", {
        "durability.low": "Low tool durability: {remaining}/{max}",
      });
      services.localization.register("ja", {
        "durability.low": "道具の耐久値が低下しています {remaining}/{max}",
      });
      const warned = new Map<string, string>();
      interval = system.runInterval(() => {
        const online = new Set<string>();
        for (const player of world.getAllPlayers()) {
          online.add(player.id);
          services.errors.run("low_durability_warning", "check", () => {
            const equipment = player.getComponent(
              EntityEquippableComponent.componentId,
            ) as EntityEquippableComponent | undefined;
            const item = equipment?.getEquipment(EquipmentSlot.Mainhand);
            if (
              !item ||
              (!/^minecraft:(wooden|stone|iron|golden|gold|diamond|netherite)_(pickaxe|axe|shovel|hoe)$/.test(
                item.typeId,
              ) &&
                ![
                  "openessentials:iron_paxel",
                  "openessentials:diamond_paxel",
                ].includes(item.typeId))
            ) {
              warned.delete(player.id);
              return;
            }
            const durability = item.getComponent(
              ItemDurabilityComponent.componentId,
            ) as ItemDurabilityComponent | undefined;
            if (!durability || durability.unbreakable) return;
            const remaining = durability.maxDurability - durability.damage;
            const key = item.typeId + ":" + remaining;
            if (
              remaining >
              Math.max(1, Math.floor(durability.maxDurability * 0.1))
            ) {
              warned.delete(player.id);
              return;
            }
            if (warned.get(player.id) === key) return;
            const message = services.localization
              .translate("durability.low", player)
              .replace("{remaining}", String(remaining))
              .replace("{max}", String(durability.maxDurability));
            player.onScreenDisplay.setActionBar(message);
            warned.set(player.id, key);
          });
        }
        for (const id of warned.keys()) if (!online.has(id)) warned.delete(id);
      }, 40);
    },
    dispose() {
      if (interval !== undefined) system.clearRun(interval);
    },
  };
}

export function foodInfo(services: {
  events: EventManager;
  localization: LocalizationManager;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "food_info",
    initialize() {
      services.localization.register("en", {
        "food.info": "Nutrition: {nutrition} | Saturation: {saturation}",
      });
      services.localization.register("ja", {
        "food.info": "満腹度 {nutrition} | 隠し満腹度 {saturation}",
      });
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerInteractWithBlock,
        (event) => {
          if (
            !event.isFirstEvent ||
            !event.player.isSneaking ||
            !event.beforeItemStack
          )
            return;
          const food = event.beforeItemStack.getComponent(
            ItemFoodComponent.componentId,
          ) as ItemFoodComponent | undefined;
          if (!food) return;
          event.player.sendMessage(
            services.localization
              .translate("food.info", event.player)
              .replace("{nutrition}", String(food.nutrition))
              .replace(
                "{saturation}",
                String(food.nutrition * food.saturationModifier * 2),
              ),
          );
        },
        "food_info",
      );
    },
    dispose() {
      unsubscribe?.();
    },
  };
}

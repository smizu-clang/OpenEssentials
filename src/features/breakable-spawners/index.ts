import {
  GameMode,
  ItemEnchantableComponent,
  ItemStack,
  system,
  world,
} from "@minecraft/server";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { LocalizationManager } from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";

export function breakableSpawners(services: {
  events: EventManager;
  errors: ErrorHandler;
  localization: LocalizationManager;
}): Feature {
  const unsubscribes: (() => void)[] = [];
  return {
    id: "breakable_spawners",
    initialize() {
      services.localization.register("en", {
        "spawner.failed": "Could not place the spawner.",
      });
      services.localization.register("ja", {
        "spawner.failed": "スポナーを設置できませんでした。",
      });
      unsubscribes.push(
        services.events.subscribe(
          world.afterEvents.playerBreakBlock,
          (event) => {
            if (
              event.player.getGameMode() !== GameMode.Survival ||
              event.brokenBlockPermutation.type.id !== "minecraft:mob_spawner"
            )
              return;
            const tool = event.itemStackBeforeBreak;
            if (
              !tool ||
              (!tool.typeId.endsWith("_pickaxe") &&
                tool.typeId !== "openessentials:iron_paxel" &&
                tool.typeId !== "openessentials:diamond_paxel")
            )
              return;
            const enchantable = tool.getComponent(
              ItemEnchantableComponent.componentId,
            ) as ItemEnchantableComponent | undefined;
            if (!enchantable?.getEnchantment("silk_touch")) return;
            event.block.dimension.spawnItem(
              new ItemStack("openessentials:spawner", 1),
              event.block.location,
            );
          },
          "breakable_spawners",
        ),
      );
      unsubscribes.push(
        services.events.subscribe(
          world.beforeEvents.playerInteractWithBlock,
          (event) => {
            const player = event.player;
            if (
              !player.isSneaking ||
              player.getGameMode() !== GameMode.Survival ||
              event.itemStack?.typeId !== "openessentials:spawner"
            )
              return;
            event.cancel = true;
            if (!event.isFirstEvent) return;
            const dimension = event.block.dimension;
            const location = {
              ...event.block.location,
              y: event.block.location.y + 1,
            };
            const slot = player.selectedSlotIndex;
            system.run(() => {
              try {
                if (
                  !player.isValid ||
                  player.getGameMode() !== GameMode.Survival ||
                  player.selectedSlotIndex !== slot ||
                  player.dimension.id !== dimension.id
                )
                  return;
                const inventory = player.getComponent(
                  "minecraft:inventory",
                )?.container;
                const item = inventory?.getItem(slot);
                const block = dimension.getBlock(location);
                if (
                  !inventory ||
                  item?.typeId !== "openessentials:spawner" ||
                  !block?.isAir
                )
                  return;
                block.setType("minecraft:mob_spawner");
                try {
                  if (item.amount === 1) inventory.setItem(slot);
                  else {
                    item.amount--;
                    inventory.setItem(slot, item);
                  }
                } catch (error) {
                  block.setType("minecraft:air");
                  throw error;
                }
              } catch (error) {
                services.errors.report("breakable_spawners", "place", error);
                if (player.isValid)
                  player.sendMessage(
                    services.localization.translate("spawner.failed", player),
                  );
              }
            });
          },
          "breakable_spawners",
        ),
      );
    },
    dispose() {
      for (const unsubscribe of unsubscribes.splice(0)) unsubscribe();
    },
  };
}

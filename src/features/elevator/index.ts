import { world } from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { EventManager } from "../../core/events.js";
import { type LocalizationManager } from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import { findElevator } from "./search.js";

export function elevator(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "elevator",
    initialize() {
      services.localization.register("en", {
        "elevator.missing": "No clear elevator destination found.",
      });
      services.localization.register("ja", {
        "elevator.missing": "移動できるエレベーターが見つかりません。",
      });
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !event.isFirstEvent ||
            event.block.typeId !== "minecraft:quartz_block" ||
            event.beforeItemStack?.typeId !== "minecraft:blaze_rod"
          )
            return;
          if (services.cooldowns.remaining(player.id, "elevator") > 0) return;
          services.cooldowns.start(player.id, "elevator", 20);
          const { x, y, z } = event.block.location;
          const dimension = event.block.dimension;
          const target = findElevator(
            y,
            player.isSneaking ? -1 : 1,
            (height) => {
              try {
                const block = dimension.getBlock({ x, y: height, z });
                const feet = dimension.getBlock({ x, y: height + 1, z });
                const head = dimension.getBlock({ x, y: height + 2, z });
                if (!block || !feet || !head) return undefined;
                return (
                  block.typeId === "minecraft:quartz_block" &&
                  feet.isAir &&
                  head.isAir
                );
              } catch {
                return undefined;
              }
            },
          );
          if (
            target === undefined ||
            !player.tryTeleport(
              { x: x + 0.5, y: target + 1, z: z + 0.5 },
              {
                dimension,
                checkForBlocks: true,
              },
            )
          ) {
            player.sendMessage(
              services.localization.translate("elevator.missing", player),
            );
          }
        },
        "elevator",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

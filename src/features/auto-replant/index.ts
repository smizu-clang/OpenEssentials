import { GameMode, system, world } from "@minecraft/server";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { Feature } from "../../core/registry.js";
import { matureCrop } from "./crops.js";
import { replantCrop } from "./plant.js";

export function autoReplant(services: {
  events: EventManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "auto_replant",
    initialize() {
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerBreakBlock,
        (event) => {
          const player = event.player;
          if (
            player.getGameMode() !== GameMode.Survival ||
            !/^minecraft:(wooden|stone|iron|golden|gold|diamond|netherite)_hoe$/.test(
              event.itemStackBeforeBreak?.typeId ?? "",
            )
          )
            return;
          const type = event.brokenBlockPermutation.type.id;
          const states = event.brokenBlockPermutation.getAllStates();
          if (!matureCrop(type, states.growth)) return;
          const position = { ...event.block.location };
          const dimension = event.dimension;
          system.run(() => {
            try {
              replantCrop(player, dimension, position, type, states);
            } catch (error) {
              services.errors.report("auto_replant", "plant", error);
            }
          });
        },
        "auto_replant",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

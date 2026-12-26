import {
  BlockPermutation,
  EntityInventoryComponent,
  GameMode,
  system,
  world,
} from "@minecraft/server";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { Feature } from "../../core/registry.js";
import { matureCrop } from "./crops.js";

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
          const permutation = event.brokenBlockPermutation;
          const type = permutation.type.id;
          const states = permutation.getAllStates();
          const rule = matureCrop(type, states.growth);
          if (!rule) return;
          const { x, y, z } = event.block.location;
          const dimension = event.dimension;
          system.run(() => {
            try {
              if (!player.isValid || player.dimension.id !== dimension.id)
                return;
              const block = dimension.getBlock({ x, y, z });
              const below = dimension.getBlock({ x, y: y - 1, z });
              if (!block?.isAir || below?.typeId !== "minecraft:farmland")
                return;
              const inventory = player.getComponent(
                EntityInventoryComponent.componentId,
              ) as EntityInventoryComponent | undefined;
              if (!inventory) return;
              const container = inventory.container;
              for (let slot = 0; slot < container.size; slot++) {
                const seed = container.getItem(slot);
                if (
                  !seed ||
                  seed.typeId !== rule.seed ||
                  seed.nameTag ||
                  seed.getLore().length
                )
                  continue;
                const planted = BlockPermutation.resolve<string>(type, {
                  ...states,
                  growth: 0,
                });
                const original = container.getItem(slot);
                if (seed.amount === 1) container.setItem(slot);
                else {
                  seed.amount--;
                  container.setItem(slot, seed);
                }
                try {
                  block.setPermutation(planted);
                } catch (error) {
                  container.setItem(slot, original);
                  throw error;
                }
                return;
              }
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

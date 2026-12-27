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
import { isAxe } from "../tree-breaker/column.js";
import { saplingFor } from "./rules.js";

export function treeReplant(services: {
  events: EventManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "tree_replant",
    initialize() {
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerBreakBlock,
        (event) => {
          const player = event.player;
          const sapling = saplingFor(event.brokenBlockPermutation.type.id);
          if (
            !sapling ||
            !player.isSneaking ||
            player.getGameMode() !== GameMode.Survival ||
            !isAxe(event.itemStackBeforeBreak?.typeId ?? "")
          )
            return;
          const position = { ...event.block.location };
          const dimension = event.dimension;
          system.run(() => {
            try {
              if (!player.isValid || player.dimension.id !== dimension.id)
                return;
              const block = dimension.getBlock(position);
              const soil = dimension.getBlock({
                ...position,
                y: position.y - 1,
              });
              if (
                !block?.isAir ||
                !soil ||
                ![
                  "minecraft:dirt",
                  "minecraft:grass_block",
                  "minecraft:grass",
                  "minecraft:podzol",
                  "minecraft:rooted_dirt",
                  "minecraft:mud",
                ].includes(soil.typeId)
              )
                return;
              const inventory = (
                player.getComponent(EntityInventoryComponent.componentId) as
                  EntityInventoryComponent | undefined
              )?.container;
              if (!inventory) return;
              for (let slot = 0; slot < inventory.size; slot++) {
                const item = inventory.getItem(slot);
                if (
                  !item ||
                  item.typeId !== sapling ||
                  item.nameTag ||
                  item.getLore().length
                )
                  continue;
                const permutation = BlockPermutation.resolve<string>(sapling);
                const original = item.clone();
                if (item.amount === 1) inventory.setItem(slot);
                else {
                  item.amount--;
                  inventory.setItem(slot, item);
                }
                try {
                  block.setPermutation(permutation);
                } catch (error) {
                  inventory.setItem(slot, original);
                  throw error;
                }
                return;
              }
            } catch (error) {
              services.errors.report("tree_replant", "plant", error);
            }
          });
        },
        "tree_replant",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

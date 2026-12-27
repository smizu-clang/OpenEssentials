import {
  EntityInventoryComponent,
  GameMode,
  ItemStack,
  system,
  world,
} from "@minecraft/server";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { Feature } from "../../core/registry.js";

export function lavaReflow(services: {
  events: EventManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  const offsets = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;
  return {
    id: "lava_reflow",
    initialize() {
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          const block = event.block;
          if (
            player.getGameMode() !== GameMode.Survival ||
            event.itemStack?.typeId !== "minecraft:bucket" ||
            block.typeId !== "minecraft:lava" ||
            block.permutation.getState("liquid_depth") !== 0
          )
            return;
          const dimension = block.dimension;
          const pos = { ...block.location };
          let sources = 0;
          for (const [dx, dz] of offsets) {
            const neighbor = dimension.getBlock({
              x: pos.x + dx,
              y: pos.y,
              z: pos.z + dz,
            });
            if (
              neighbor?.typeId === "minecraft:lava" &&
              neighbor.permutation.getState("liquid_depth") === 0
            )
              sources++;
          }
          if (sources < 2) return;
          event.cancel = true;
          if (!event.isFirstEvent) return;
          const slot = player.selectedSlotIndex;
          system.run(() => {
            try {
              if (
                !player.isValid ||
                player.dimension.id !== dimension.id ||
                player.selectedSlotIndex !== slot ||
                dimension.getBlock(pos)?.typeId !== "minecraft:lava"
              )
                return;
              const inventory = (
                player.getComponent(EntityInventoryComponent.componentId) as
                  EntityInventoryComponent | undefined
              )?.container;
              const bucket = inventory?.getItem(slot);
              if (!inventory || bucket?.typeId !== "minecraft:bucket") return;
              const lava = new ItemStack("minecraft:lava_bucket", 1);
              if (bucket.amount === 1) {
                inventory.setItem(slot, lava);
                return;
              }
              let empty = -1;
              for (let i = 0; i < inventory.size; i++)
                if (!inventory.getItem(i)) {
                  empty = i;
                  break;
                }
              if (empty < 0) return;
              inventory.setItem(empty, lava);
              try {
                bucket.amount--;
                inventory.setItem(slot, bucket);
              } catch (error) {
                inventory.setItem(empty);
                throw error;
              }
            } catch (error) {
              services.errors.report("lava_reflow", "collect", error);
            }
          });
        },
        "lava_reflow",
      );
    },
    dispose() {
      unsubscribe?.();
    },
  };
}

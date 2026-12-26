import { GameMode, world } from "@minecraft/server";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { Feature } from "../../core/registry.js";

export function lavaReflow(services: {
  events: EventManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  const neighbors = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  return {
    id: "lava_reflow",
    initialize() {
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerBreakBlock,
        (event) => {
          if (
            event.player.getGameMode() !== GameMode.Survival ||
            event.brokenBlockPermutation.type.id === "minecraft:lava"
          )
            return;
          const block = event.block;
          if (!block.isAir) return;
          const { x, y, z } = block.location;
          let sources = 0;
          for (const [dx, dz] of neighbors) {
            if (dx === undefined || dz === undefined) continue;
            const neighbor = block.dimension.getBlock({
              x: x + dx,
              y,
              z: z + dz,
            });
            if (
              neighbor?.typeId === "minecraft:lava" &&
              neighbor.permutation.getState("liquid_depth") === 0
            )
              sources++;
          }
          if (sources >= 2 && block.isAir) block.setType("minecraft:lava");
        },
        "lava_reflow",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

import {
  EntityEquippableComponent,
  EquipmentSlot,
  GameMode,
  system,
  world,
} from "@minecraft/server";
import type { ErrorHandler } from "../../core/errors.js";
import type { Feature } from "../../core/registry.js";

export function magnet(errors: ErrorHandler): Feature {
  let interval: number | undefined;
  return {
    id: "magnet",
    initialize() {
      interval = system.runInterval(() => {
        for (const player of world.getAllPlayers())
          errors.run("magnet", "attract", () => {
            if (player.getGameMode() !== GameMode.Survival || player.isSneaking)
              return;
            const equipment = player.getComponent(
              EntityEquippableComponent.componentId,
            ) as EntityEquippableComponent | undefined;
            if (
              equipment?.getEquipment(EquipmentSlot.Mainhand)?.typeId !==
              "openessentials:magnet"
            )
              return;
            const items = player.dimension.getEntities({
              type: "minecraft:item",
              location: player.location,
              maxDistance: 6,
            });
            for (const item of items.slice(0, 16)) {
              if (item.isValid)
                item.teleport(player.location, { dimension: player.dimension });
            }
          });
      }, 10);
    },
    dispose() {
      if (interval !== undefined) system.clearRun(interval);
    },
  };
}

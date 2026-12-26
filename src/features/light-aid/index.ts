import {
  EntityEquippableComponent,
  EquipmentSlot,
  system,
  world,
} from "@minecraft/server";
import type { ErrorHandler } from "../../core/errors.js";
import type { Feature } from "../../core/registry.js";

export function lightAid(
  kind: "mining_helmet" | "flashlight",
  errors: ErrorHandler,
): Feature {
  let interval: number | undefined;
  return {
    id: kind,
    initialize() {
      interval = system.runInterval(() => {
        for (const player of world.getAllPlayers()) {
          errors.run(kind, "visibility", () => {
            const equipment = player.getComponent(
              EntityEquippableComponent.componentId,
            ) as EntityEquippableComponent | undefined;
            const slot =
              kind === "mining_helmet"
                ? EquipmentSlot.Head
                : EquipmentSlot.Mainhand;
            if (
              equipment?.getEquipment(slot)?.typeId !== `openessentials:${kind}`
            )
              return;
            const effect = player.getEffect("night_vision");
            if (!effect || effect.duration < 140)
              player.addEffect("night_vision", 240, { showParticles: false });
          });
        }
      }, 100);
    },
    dispose() {
      if (interval !== undefined) system.clearRun(interval);
      interval = undefined;
    },
  };
}

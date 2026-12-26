import {
  BlockPermutation,
  EntityEquippableComponent,
  EquipmentSlot,
  GameMode,
  system,
  world,
} from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { Feature } from "../../core/registry.js";
import { oxidized } from "./stages.js";

export function oxidant(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "oxidant",
    initialize() {
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          const mode = player.getGameMode();
          if (
            !player.isSneaking ||
            event.itemStack?.typeId !== "minecraft:fermented_spider_eye" ||
            (mode !== GameMode.Survival && mode !== GameMode.Creative)
          )
            return;
          const target = oxidized(event.block.typeId);
          if (!target) return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, "oxidant") > 0
          )
            return;
          services.cooldowns.start(player.id, "oxidant", 20);
          const { x, y, z } = event.block.location;
          const dimension = event.block.dimension;
          const original = event.block.typeId;
          system.run(() => {
            try {
              if (!player.isValid || player.dimension.id !== dimension.id)
                return;
              const block = dimension.getBlock({ x, y, z });
              const equipment = player.getComponent(
                EntityEquippableComponent.componentId,
              ) as EntityEquippableComponent | undefined;
              const item = equipment?.getEquipment(EquipmentSlot.Mainhand);
              if (
                !block ||
                block.typeId !== original ||
                !equipment ||
                item?.typeId !== "minecraft:fermented_spider_eye"
              )
                return;
              const permutation = BlockPermutation.resolve(target);
              block.setPermutation(permutation);
              if (mode === GameMode.Survival) {
                const remaining = item.amount - 1;
                if (remaining > 0) item.amount = remaining;
                if (
                  !equipment.setEquipment(
                    EquipmentSlot.Mainhand,
                    remaining > 0 ? item : undefined,
                  )
                )
                  throw new Error("Could not consume oxidant");
              }
            } catch (error) {
              services.errors.report("oxidant", "oxidize", error);
            }
          });
        },
        "oxidant",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

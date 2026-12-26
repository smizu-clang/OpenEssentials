import {
  BlockPermutation,
  EntityEquippableComponent,
  EquipmentSlot,
  GameMode,
  world,
} from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { EventManager } from "../../core/events.js";
import type { Feature } from "../../core/registry.js";
import { repairedAnvil, repairedDamage } from "./repair.js";

export function repairableAnvil(services: {
  events: EventManager;
  cooldowns: CooldownManager;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "repairable_anvil",
    initialize() {
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !event.isFirstEvent ||
            !player.isSneaking ||
            (player.getGameMode() !== GameMode.Survival &&
              player.getGameMode() !== GameMode.Creative) ||
            event.beforeItemStack?.typeId !== "minecraft:iron_ingot"
          )
            return;
          const states = event.block.permutation.getAllStates();
          const damage = repairedDamage(event.block.typeId, states.damage);
          const target =
            repairedAnvil(event.block.typeId) ??
            (damage === undefined ? undefined : event.block.typeId);
          if (
            !target ||
            services.cooldowns.remaining(player.id, "repairable_anvil") > 0
          )
            return;
          const equipment = player.getComponent(
            EntityEquippableComponent.componentId,
          ) as EntityEquippableComponent | undefined;
          const ingots = equipment?.getEquipment(EquipmentSlot.Mainhand);
          if (!equipment || !ingots || ingots.typeId !== "minecraft:iron_ingot")
            return;
          const permutation = BlockPermutation.resolve<string>(
            target,
            damage === undefined ? states : { ...states, damage },
          );
          services.cooldowns.start(player.id, "repairable_anvil", 20);
          event.block.setPermutation(permutation);
          if (player.getGameMode() !== GameMode.Creative) {
            const remaining = ingots.amount - 1;
            if (remaining > 0) ingots.amount = remaining;
            if (
              !equipment.setEquipment(
                EquipmentSlot.Mainhand,
                remaining > 0 ? ingots : undefined,
              )
            ) {
              throw new Error("Could not update iron ingots");
            }
          }
        },
        "repairable_anvil",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

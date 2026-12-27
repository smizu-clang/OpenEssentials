import {
  EntityHealthComponent,
  GameMode,
  system,
  world,
  type Player,
} from "@minecraft/server";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { Feature } from "../../core/registry.js";

export function mobHealthBars(errors: ErrorHandler): Feature {
  let interval: number | undefined;
  return {
    id: "mob_health_bars",
    initialize() {
      interval = system.runInterval(() => {
        for (const player of world.getAllPlayers())
          errors.run("mob_health_bars", "display", () => {
            if (
              player.getGameMode() === GameMode.Spectator ||
              !player.isSneaking ||
              player
                .getComponent("minecraft:inventory")
                ?.container?.getItem(player.selectedSlotIndex)?.typeId !==
                "minecraft:spyglass"
            )
              return;
            const target = player
              .getEntitiesFromViewDirection({ maxDistance: 24 })
              .find((hit) => hit.entity.typeId !== "minecraft:player")?.entity;
            const health = target?.getComponent(
              EntityHealthComponent.componentId,
            ) as EntityHealthComponent | undefined;
            if (!target || !health || health.effectiveMax <= 0) return;
            const fraction = Math.max(
              0,
              Math.min(1, health.currentValue / health.effectiveMax),
            );
            const filled = Math.round(fraction * 10);
            player.onScreenDisplay.setActionBar(
              `§a${"■".repeat(filled)}§7${"■".repeat(10 - filled)} §f${Math.ceil(health.currentValue)}/${Math.ceil(health.effectiveMax)}`,
            );
          });
      }, 10);
    },
    dispose() {
      if (interval !== undefined) system.clearRun(interval);
    },
  };
}

export function damageIndicators(services: { events: EventManager }): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "damage_indicators",
    enabledByDefault: false,
    initialize() {
      unsubscribe = services.events.subscribe(
        world.afterEvents.entityHurt,
        (event) => {
          const player = event.damageSource.damagingEntity;
          if (
            player?.typeId !== "minecraft:player" ||
            event.hurtEntity.typeId === "minecraft:player"
          )
            return;
          const health = event.hurtEntity.getComponent(
            EntityHealthComponent.componentId,
          ) as EntityHealthComponent | undefined;
          if (!health) return;
          (player as Player).onScreenDisplay.setActionBar(
            `§c-${event.damage.toFixed(1)} §7 | §f${Math.ceil(health.currentValue)}/${Math.ceil(health.effectiveMax)}`,
          );
        },
        "damage_indicators",
      );
    },
    dispose() {
      unsubscribe?.();
    },
  };
}

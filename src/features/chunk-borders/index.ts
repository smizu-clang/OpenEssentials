import { MolangVariableMap, world } from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { EventManager } from "../../core/events.js";
import type { LocalizationManager } from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import { chunkBorder, chunkOrigin } from "./borders.js";

export function chunkBorders(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "chunk_borders",
    initialize() {
      services.localization.register("en", {
        "chunk.result": "Chunk origin: {x}, {z}",
      });
      services.localization.register("ja", {
        "chunk.result": "チャンクの始点: {x}, {z}",
      });
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !event.isFirstEvent ||
            !player.isSneaking ||
            event.beforeItemStack?.typeId !== "minecraft:feather"
          )
            return;
          if (services.cooldowns.remaining(player.id, "chunk_borders") > 0)
            return;
          services.cooldowns.start(player.id, "chunk_borders", 40);
          const { x, y, z } = event.block.location;
          const color = new MolangVariableMap();
          color.setColorRGB("variable.color", {
            red: 0.3,
            green: 1,
            blue: 0.3,
          });
          for (const point of chunkBorder(x, z)) {
            player.spawnParticle(
              "minecraft:colored_flame_particle",
              { x: point.x + 0.5, y: y + 1.05, z: point.z + 0.5 },
              color,
            );
          }
          player.sendMessage(
            services.localization
              .translate("chunk.result", player)
              .replace("{x}", String(chunkOrigin(x)))
              .replace("{z}", String(chunkOrigin(z))),
          );
        },
        "chunk_borders",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

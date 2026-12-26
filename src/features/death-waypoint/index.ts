import { world, type Player } from "@minecraft/server";
import type { PlayerDataManager } from "../../core/data.js";
import type { EventManager } from "../../core/events.js";
import {
  fillTemplate,
  type LocalizationManager,
} from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import { locationRecord, parseLocation } from "../../core/location.js";

export function deathWaypoint(services: {
  events: EventManager;
  playerData: PlayerDataManager;
  localization: LocalizationManager;
}): Feature {
  const removals: (() => void)[] = [];
  return {
    id: "death_waypoint",
    initialize() {
      services.localization.register("en", {
        "death_waypoint.result": "Last death: {x}, {y}, {z} ({dimension})",
      });
      services.localization.register("ja", {
        "death_waypoint.result": "前回の死亡地点: {x}, {y}, {z} ({dimension})",
      });
      removals.push(
        services.events.subscribe(
          world.afterEvents.entityDie,
          (event) => {
            if (event.deadEntity.typeId !== "minecraft:player") return;
            const player = event.deadEntity as Player;
            const { x, y, z } = player.location;
            const location = {
              dimension: player.dimension.id,
              x: Math.floor(x),
              y: Math.floor(y),
              z: Math.floor(z),
            };
            services.playerData.write(
              player,
              "death_waypoint",
              locationRecord(location),
            );
          },
          "death_waypoint",
        ),
      );
      removals.push(
        services.events.subscribe(
          world.afterEvents.playerSpawn,
          (event) => {
            if (event.initialSpawn) return;
            const location = parseLocation(
              services.playerData.read(event.player, "death_waypoint"),
            );
            if (!location) return;
            event.player.sendMessage(
              fillTemplate(
                services.localization.translate(
                  "death_waypoint.result",
                  event.player,
                ),
                {
                  x: String(location.x),
                  y: String(location.y),
                  z: String(location.z),
                  dimension: location.dimension,
                },
              ),
            );
          },
          "death_waypoint",
        ),
      );
    },
    dispose() {
      for (const remove of removals.splice(0)) remove();
    },
  };
}

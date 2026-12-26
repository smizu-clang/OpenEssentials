import { world } from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { EventManager } from "../../core/events.js";
import {
  fillTemplate,
  type LocalizationManager,
} from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import { Measurements } from "./measurement.js";

export function measuringTape(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
}): Feature {
  const measurements = new Measurements();
  const removals: (() => void)[] = [];
  return {
    id: "measuring_tape",
    initialize() {
      services.localization.register("en", {
        "tape.start": "First point selected. Select a second block.",
        "tape.result":
          "Distance: {distance} blocks | ΔX: {x}, ΔY: {y}, ΔZ: {z}",
      });
      services.localization.register("ja", {
        "tape.start": "始点を選択しました。次のブロックを選択してください。",
        "tape.result": "距離: {distance} ブロック | ΔX: {x}, ΔY: {y}, ΔZ: {z}",
      });
      removals.push(
        services.events.subscribe(
          world.afterEvents.playerInteractWithBlock,
          (event) => {
            const { player, block } = event;
            if (
              !event.isFirstEvent ||
              !player.isSneaking ||
              event.beforeItemStack?.typeId !== "minecraft:compass"
            )
              return;
            if (services.cooldowns.remaining(player.id, "measuring_tape") > 0)
              return;
            const result = measurements.select(
              player.id,
              block.dimension.id,
              block.location,
            );
            const message = result
              ? fillTemplate(
                  services.localization.translate("tape.result", player),
                  {
                    distance: result.distance.toFixed(2),
                    x: String(result.x),
                    y: String(result.y),
                    z: String(result.z),
                  },
                )
              : services.localization.translate("tape.start", player);
            player.sendMessage(message);
            services.cooldowns.start(player.id, "measuring_tape", 10);
          },
          "measuring_tape",
        ),
      );
      removals.push(
        services.events.subscribe(
          world.afterEvents.playerLeave,
          (event) => {
            measurements.clear(event.playerId);
          },
          "measuring_tape",
        ),
      );
    },
    dispose() {
      for (const remove of removals.splice(0)) remove();
      measurements.clearAll();
    },
  };
}

import { GameMode, system, world } from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import {
  fillTemplate,
  type LocalizationManager,
} from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";

export function superSponge(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  const jobs = new Set<number>();
  return {
    id: "super_sponge",
    initialize() {
      services.localization.register("en", {
        "sponge.done": "Removed {count} water blocks.",
      });
      services.localization.register("ja", {
        "sponge.done": "水を {count} ブロック除去しました。",
      });
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !player.isSneaking ||
            event.itemStack?.typeId !== "minecraft:sponge"
          )
            return;
          const mode = player.getGameMode();
          if (mode !== GameMode.Survival && mode !== GameMode.Creative) return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, "super_sponge") > 0
          )
            return;
          services.cooldowns.start(player.id, "super_sponge", 100);
          const { x, y, z } = event.block.location;
          const dimension = event.block.dimension;
          let job = 0;
          const run = function* (): Generator<void, void, void> {
            let count = 0;
            let checked = 0;
            try {
              for (let dx = -3; dx <= 3; dx++)
                for (let dy = -3; dy <= 3; dy++)
                  for (let dz = -3; dz <= 3; dz++) {
                    if (
                      !player.isValid ||
                      player.dimension.id !== dimension.id ||
                      count >= 64
                    )
                      return;
                    let block;
                    try {
                      block = dimension.getBlock({
                        x: x + dx,
                        y: y + dy,
                        z: z + dz,
                      });
                    } catch {
                      continue;
                    }
                    if (
                      block?.typeId === "minecraft:water" ||
                      block?.typeId === "minecraft:flowing_water"
                    ) {
                      block.setType("minecraft:air");
                      count++;
                    }
                    if (++checked % 16 === 0) yield;
                  }
            } catch (error) {
              services.errors.report("super_sponge", "absorb", error);
            } finally {
              jobs.delete(job);
              if (player.isValid)
                player.sendMessage(
                  fillTemplate(
                    services.localization.translate("sponge.done", player),
                    { count: String(count) },
                  ),
                );
            }
          };
          system.run(() => {
            job = system.runJob(run());
            jobs.add(job);
          });
        },
        "super_sponge",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
      for (const job of jobs) system.clearJob(job);
      jobs.clear();
    },
  };
}

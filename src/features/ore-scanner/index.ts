import { isFeatureItem } from "../../core/feature-item.js";
import { system, world } from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import {
  fillTemplate,
  type LocalizationManager,
} from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import { featureSetting, type SettingsManager } from "../../core/settings.js";
import { isOre, scanPositions } from "./scan.js";

export const scanRadius = featureSetting(
  "ore_scanner",
  "radius",
  4,
  (value): value is number =>
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 4,
);

export function oreScanner(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  settings: SettingsManager;
  localization: LocalizationManager;
  errors: ErrorHandler;
}): Feature {
  const removals: (() => void)[] = [];
  const jobs = new Map<string, number>();
  return {
    id: "ore_scanner",
    initialize() {
      services.localization.register("en", {
        "ore.scan": "Ore scan: {results}",
        "ore.none": "No ores found",
        "ore.partial": " (some blocks unavailable)",
      });
      services.localization.register("ja", {
        "ore.scan": "鉱石スキャン: {results}",
        "ore.none": "鉱石なし",
        "ore.partial": "（一部のブロックを取得できませんでした）",
      });
      removals.push(
        services.events.subscribe(
          world.afterEvents.playerInteractWithBlock,
          (event) => {
            const player = event.player;
            if (
              !event.isFirstEvent ||
              !player.isSneaking ||
              !isFeatureItem(
                event.beforeItemStack?.typeId,
                "ore_scanner",
                "minecraft:spyglass",
              )
            )
              return;
            const id = player.id;
            if (
              jobs.has(id) ||
              services.cooldowns.remaining(id, "ore_scanner") > 0
            )
              return;
            services.cooldowns.start(id, "ore_scanner", 40);
            const { x, y, z } = event.block.location;
            const center = { x, y, z };
            const dimension = event.block.dimension;
            const radius = services.settings.get(scanRadius);
            const run = function* (): Generator<void, void, void> {
              const counts = new Map<string, number>();
              let checked = 0;
              let partial = false;
              try {
                for (const position of scanPositions(center, radius)) {
                  if (!player.isValid || player.dimension.id !== dimension.id)
                    return;
                  try {
                    const type = dimension.getBlock(position)?.typeId;
                    if (!type) partial = true;
                    else if (isOre(type))
                      counts.set(type, (counts.get(type) ?? 0) + 1);
                  } catch {
                    partial = true;
                  }
                  if (++checked % 32 === 0) yield;
                }
                const t = (key: string) =>
                  services.localization.translate(key, player);
                const results =
                  [...counts]
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([type, count]) => `${type} × ${count}`)
                    .join(", ") || t("ore.none");
                player.sendMessage(
                  fillTemplate(t("ore.scan"), { results }) +
                    (partial ? t("ore.partial") : ""),
                );
              } catch (error) {
                services.errors.report("ore_scanner", "scan", error);
              } finally {
                jobs.delete(id);
              }
            };
            jobs.set(id, system.runJob(run()));
          },
          "ore_scanner",
        ),
      );
      removals.push(
        services.events.subscribe(
          world.afterEvents.playerLeave,
          (event) => {
            const job = jobs.get(event.playerId);
            if (job !== undefined) system.clearJob(job);
            jobs.delete(event.playerId);
          },
          "ore_scanner",
        ),
      );
    },
    dispose() {
      for (const remove of removals.splice(0)) remove();
      for (const job of jobs.values()) system.clearJob(job);
      jobs.clear();
    },
  };
}

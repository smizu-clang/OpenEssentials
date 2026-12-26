import { GameMode, system, world } from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import {
  fillTemplate,
  type LocalizationManager,
} from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import { activeVotes, isBed, isNight } from "./votes.js";

export function sleepingBag(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
  errors: ErrorHandler;
}): Feature {
  const votes = new Map<string, number>();
  let unsubscribe: (() => void) | undefined;
  return {
    id: "sleeping_bag",
    initialize() {
      services.localization.register("en", {
        "sleep.day": "It is not night.",
        "sleep.vote": "Sleep votes: {count}/{total}",
        "sleep.done": "Morning has arrived.",
      });
      services.localization.register("ja", {
        "sleep.day": "夜ではありません。",
        "sleep.vote": "睡眠の賛成票: {count}/{total}",
        "sleep.done": "朝になりました。",
      });
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          const type = event.itemStack?.typeId;
          const mode = player.getGameMode();
          if (
            !player.isSneaking ||
            !type ||
            !isBed(type) ||
            (mode !== GameMode.Survival && mode !== GameMode.Creative) ||
            player.dimension.id !== "minecraft:overworld"
          )
            return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, "sleeping_bag") > 0
          )
            return;
          services.cooldowns.start(player.id, "sleeping_bag", 20);
          system.run(() => {
            try {
              if (
                !player.isValid ||
                player.dimension.id !== "minecraft:overworld"
              )
                return;
              const t = (key: string) =>
                services.localization.translate(`sleep.${key}`, player);
              if (!isNight(world.getTimeOfDay())) {
                votes.clear();
                player.sendMessage(t("day"));
                return;
              }
              const players = world
                .getAllPlayers()
                .filter((p) => p.dimension.id === "minecraft:overworld")
                .map((p) => p.id);
              votes.set(player.id, system.currentTick + 200);
              const count = activeVotes(votes, players, system.currentTick);
              if (count > 0 && count === players.length) {
                world.setTimeOfDay(0);
                votes.clear();
                player.sendMessage(t("done"));
              } else
                player.sendMessage(
                  fillTemplate(t("vote"), {
                    count: String(count),
                    total: String(players.length),
                  }),
                );
            } catch (error) {
              services.errors.report("sleeping_bag", "vote", error);
            }
          });
        },
        "sleeping_bag",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
      votes.clear();
    },
  };
}

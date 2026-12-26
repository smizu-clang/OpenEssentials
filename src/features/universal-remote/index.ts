import { GameMode, system, world } from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { PlayerDataManager } from "../../core/data.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import { parseLocation } from "../../core/location.js";
import {
  fillTemplate,
  type LocalizationManager,
} from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import { teleportTo } from "../../core/teleport.js";
import type { UIManager } from "../../core/ui.js";

export function universalRemote(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  playerData: PlayerDataManager;
  localization: LocalizationManager;
  ui: UIManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "universal_remote",
    initialize() {
      services.localization.register("en", {
        "remote.title": "Universal Remote",
        "remote.checkpoint": "Go to checkpoint",
        "remote.death": "Last death",
        "remote.xp": "XP Satchel",
        "remote.language": "Language",
        "remote.en": "English",
        "remote.ja": "Japanese",
        "remote.missing": "No saved location or unavailable destination.",
        "remote.location": "{x}, {y}, {z} ({dimension})",
        "remote.balance": "Stored XP: {xp}",
      });
      services.localization.register("ja", {
        "remote.title": "ユニバーサルリモート",
        "remote.checkpoint": "チェックポイントへ移動",
        "remote.death": "前回の死亡地点",
        "remote.xp": "経験値サッチェル",
        "remote.language": "言語",
        "remote.en": "英語",
        "remote.ja": "日本語",
        "remote.missing": "保存地点がないか、移動できません。",
        "remote.location": "{x}, {y}, {z} ({dimension})",
        "remote.balance": "保存経験値: {xp}",
      });
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !player.isSneaking ||
            event.itemStack?.typeId !== "minecraft:nether_star"
          )
            return;
          const mode = player.getGameMode();
          if (mode !== GameMode.Survival && mode !== GameMode.Creative) return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, "universal_remote") > 0
          )
            return;
          services.cooldowns.start(player.id, "universal_remote", 20);
          system.run(() => {
            void (async () => {
              if (!player.isValid) return;
              const t = (key: string) =>
                services.localization.translate(`remote.${key}`, player);
              const form = services.ui
                .action()
                .title(t("title"))
                .button(t("checkpoint"))
                .button(t("death"))
                .button(t("xp"))
                .button(t("language"));
              const result = await services.ui.show(
                player,
                form,
                "universal_remote",
              );
              if (!player.isValid || result.status !== "submitted") return;
              if (result.response.selection === 0) {
                const location = parseLocation(
                  services.playerData.read(player, "checkpoint"),
                );
                if (!location || !teleportTo(player, location))
                  player.sendMessage(t("missing"));
              } else if (result.response.selection === 1) {
                const location = parseLocation(
                  services.playerData.read(player, "death_waypoint"),
                );
                if (!location) {
                  player.sendMessage(t("missing"));
                  return;
                }
                player.sendMessage(
                  fillTemplate(t("location"), {
                    x: String(location.x),
                    y: String(location.y),
                    z: String(location.z),
                    dimension: location.dimension,
                  }),
                );
              } else if (result.response.selection === 2) {
                const balance = services.playerData.read(
                  player,
                  "xp_satchel",
                )?.balance;
                player.sendMessage(
                  fillTemplate(t("balance"), {
                    xp: typeof balance === "number" ? String(balance) : "0",
                  }),
                );
              } else if (result.response.selection === 3) {
                const language = await services.ui.show(
                  player,
                  services.ui
                    .action()
                    .title(t("language"))
                    .button(t("en"))
                    .button(t("ja")),
                  "universal_remote",
                );
                if (!player.isValid || language.status !== "submitted") return;
                if (language.response.selection === 0)
                  services.localization.setLanguage("en", player);
                if (language.response.selection === 1)
                  services.localization.setLanguage("ja", player);
              }
            })().catch((error: unknown) =>
              services.errors.report("universal_remote", "menu", error),
            );
          });
        },
        "universal_remote",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

import { isFeatureItem } from "../../core/feature-item.js";
import { GameMode, system, world } from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { PlayerDataManager } from "../../core/data.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import { locationRecord, parseLocation } from "../../core/location.js";
import type { LocalizationManager } from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import { teleportTo } from "../../core/teleport.js";
import type { UIManager } from "../../core/ui.js";

export function teleporter(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  playerData: PlayerDataManager;
  localization: LocalizationManager;
  ui: UIManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "teleporter",
    initialize() {
      services.localization.register("en", {
        "tele.title": "Teleporter",
        "tele.save_a": "Save point A",
        "tele.save_b": "Save point B",
        "tele.go_a": "Go to A",
        "tele.go_b": "Go to B",
        "tele.saved": "Point saved.",
        "tele.failed":
          "Destination unavailable. Save while standing on the ground.",
      });
      services.localization.register("ja", {
        "tele.title": "テレポーター",
        "tele.save_a": "地点Aを保存",
        "tele.save_b": "地点Bを保存",
        "tele.go_a": "地点Aへ移動",
        "tele.go_b": "地点Bへ移動",
        "tele.saved": "地点を保存しました。",
        "tele.failed": "移動先を確認できません。保存時は地面に立ってください。",
      });
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !player.isSneaking ||
            !isFeatureItem(
              event.itemStack?.typeId,
              "teleporter",
              "minecraft:ender_eye",
            )
          )
            return;
          const mode = player.getGameMode();
          if (mode !== GameMode.Survival && mode !== GameMode.Creative) return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, "teleporter") > 0
          )
            return;
          services.cooldowns.start(player.id, "teleporter", 20);
          system.run(() => {
            void (async () => {
              if (!player.isValid) return;
              const t = (key: string) =>
                services.localization.translate(`tele.${key}`, player);
              const form = services.ui
                .action()
                .title(t("title"))
                .button(t("save_a"))
                .button(t("save_b"))
                .button(t("go_a"))
                .button(t("go_b"));
              const result = await services.ui.show(player, form, "teleporter");
              if (!player.isValid || result.status !== "submitted") return;
              const choice = result.response.selection;
              if (choice === undefined || choice < 0 || choice > 3) return;
              const section =
                choice % 2 === 0 ? "teleporter_a" : "teleporter_b";
              if (choice < 2) {
                if (!player.isOnGround) {
                  player.sendMessage(t("failed"));
                  return;
                }
                const { x, y, z } = player.location;
                if (
                  services.playerData.write(
                    player,
                    section,
                    locationRecord({ dimension: player.dimension.id, x, y, z }),
                  )
                )
                  player.sendMessage(t("saved"));
              } else {
                const location = parseLocation(
                  services.playerData.read(player, section),
                );
                if (!location || !teleportTo(player, location))
                  player.sendMessage(t("failed"));
              }
            })().catch((error: unknown) =>
              services.errors.report("teleporter", "menu", error),
            );
          });
        },
        "teleporter",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

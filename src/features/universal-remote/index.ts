import { isFeatureItem } from "../../core/feature-item.js";
import {
  GameMode,
  PlayerPermissionLevel,
  WeatherType,
  system,
  world,
} from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { CheckpointStore } from "../../core/checkpoints.js";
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
  checkpoints: CheckpointStore;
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
        "remote.time": "World time",
        "remote.weather": "Weather",
        "remote.day": "Day",
        "remote.night": "Night",
        "remote.clear": "Clear",
        "remote.rain": "Rain",
        "remote.thunder": "Thunder",
        "remote.updated": "World settings updated.",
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
        "remote.time": "時刻",
        "remote.weather": "天候",
        "remote.day": "昼",
        "remote.night": "夜",
        "remote.clear": "晴れ",
        "remote.rain": "雨",
        "remote.thunder": "雷雨",
        "remote.updated": "ワールド設定を変更しました。",
      });
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !player.isSneaking ||
            !isFeatureItem(
              event.itemStack?.typeId,
              "universal_remote",
              "minecraft:nether_star",
            )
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
              const operator =
                player.playerPermissionLevel === PlayerPermissionLevel.Operator;
              const form = services.ui
                .action()
                .title(t("title"))
                .button(t("checkpoint"))
                .button(t("death"))
                .button(t("xp"))
                .button(t("language"));
              if (operator) form.button(t("time")).button(t("weather"));
              const result = await services.ui.show(
                player,
                form,
                "universal_remote",
              );
              if (!player.isValid || result.status !== "submitted") return;
              if (result.response.selection === 0) {
                const location = services.checkpoints.read(player);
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
              } else if (
                operator &&
                (result.response.selection === 4 ||
                  result.response.selection === 5)
              ) {
                const time = result.response.selection === 4;
                const choices = time
                  ? ["day", "night"]
                  : ["clear", "rain", "thunder"];
                const menu = services.ui
                  .action()
                  .title(t(time ? "time" : "weather"));
                for (const choice of choices) menu.button(t(choice));
                const selection = await services.ui.show(
                  player,
                  menu,
                  "universal_remote",
                );
                if (
                  !player.isValid ||
                  player.playerPermissionLevel !==
                    PlayerPermissionLevel.Operator ||
                  selection.status !== "submitted" ||
                  selection.response.selection === undefined
                )
                  return;
                const choice = choices[selection.response.selection];
                if (time) {
                  if (choice !== "day" && choice !== "night") return;
                  world.setTimeOfDay(choice === "day" ? 1000 : 13000);
                } else {
                  const weather =
                    choice === "clear"
                      ? WeatherType.Clear
                      : choice === "rain"
                        ? WeatherType.Rain
                        : choice === "thunder"
                          ? WeatherType.Thunder
                          : undefined;
                  if (!weather) return;
                  world.getDimension("overworld").setWeather(weather);
                }
                player.sendMessage(t("updated"));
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

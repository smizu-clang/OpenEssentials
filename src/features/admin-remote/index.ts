import { PlayerPermissionLevel, system, world } from "@minecraft/server";
import { isFeatureItem } from "../../core/feature-item.js";
import type { CheckpointStore } from "../../core/checkpoints.js";
import type { CooldownManager } from "../../core/cooldown.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { LocalizationManager } from "../../core/localization.js";
import type { Feature, FeatureRegistry } from "../../core/registry.js";
import {
  featureEnabledSetting,
  type SettingsManager,
} from "../../core/settings.js";
import type { UIManager } from "../../core/ui.js";
import { bribeAllowed } from "../bribe/index.js";

export function clearCheckpoints(): Feature {
  return { id: "clear_checkpoints", initialize() {} };
}

export function adminRemote(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  checkpoints: CheckpointStore;
  localization: LocalizationManager;
  ui: UIManager;
  errors: ErrorHandler;
  features: FeatureRegistry;
  settings: SettingsManager;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "admin_remote",
    initialize() {
      services.localization.register("en", {
        "admin.title": "Admin Remote",
        "admin.features": "Feature settings",
        "admin.restart": "Change this setting? Restart the world to apply it.",
        "admin.enabled": "enabled",
        "admin.disabled": "disabled",
        "admin.saved": "Setting saved. Restart the world to apply it.",
        "admin.clear": "Clear all checkpoints",
        "admin.confirm":
          "Clear every player's checkpoint? This cannot be undone.",
        "admin.yes": "Confirm",
        "admin.no": "Cancel",
        "admin.done": "All checkpoints cleared.",
        "admin.failed": "Could not update settings.",
        "admin.bribe_on": "Disable villager trade reset",
        "admin.bribe_off": "Enable villager trade reset",
        "admin.bribe_done": "Villager trade reset setting updated.",
      });
      services.localization.register("ja", {
        "admin.title": "管理用リモート",
        "admin.features": "機能設定",
        "admin.restart":
          "設定を変更しますか？反映にはワールドの再起動が必要です。",
        "admin.enabled": "有効",
        "admin.disabled": "無効",
        "admin.saved": "設定を保存しました。ワールドを再起動してください。",
        "admin.clear": "全員のチェックポイントを削除",
        "admin.confirm":
          "全員のチェックポイントを削除しますか？元に戻せません。",
        "admin.yes": "確認",
        "admin.no": "キャンセル",
        "admin.done": "全員のチェックポイントを削除しました。",
        "admin.failed": "設定を更新できませんでした。",
        "admin.bribe_on": "村人の取引変更を無効にする",
        "admin.bribe_off": "村人の取引変更を有効にする",
        "admin.bribe_done": "村人の取引変更設定を更新しました。",
      });
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !player.isSneaking ||
            player.playerPermissionLevel !== PlayerPermissionLevel.Operator ||
            !isFeatureItem(
              event.itemStack?.typeId,
              "admin_remote",
              "minecraft:command_block",
            )
          )
            return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, "admin_remote") > 0
          )
            return;
          services.cooldowns.start(player.id, "admin_remote", 20);
          system.run(() => {
            void (async () => {
              const permitted = () =>
                player.isValid &&
                player.playerPermissionLevel === PlayerPermissionLevel.Operator;
              if (!permitted()) return;
              const t = (key: string) =>
                services.localization.translate("admin." + key, player);
              const actions: ("clear" | "bribe" | "features")[] = ["features"];
              const menu = services.ui
                .action()
                .title(t("title"))
                .button(t("features"));
              if (services.features.state("clear_checkpoints") === "active") {
                actions.push("clear");
                menu.button(t("clear"));
              }
              if (services.features.state("bribe") === "active") {
                actions.push("bribe");
                menu.button(
                  t(
                    services.settings.get(bribeAllowed)
                      ? "bribe_on"
                      : "bribe_off",
                  ),
                );
              }
              if (!actions.length) return;
              const choice = await services.ui.show(
                player,
                menu,
                "admin_remote",
              );
              if (
                !permitted() ||
                choice.status !== "submitted" ||
                choice.response.selection === undefined
              )
                return;
              const action = actions[choice.response.selection];
              if (action === "features") {
                const entries = services.features
                  .list()
                  .filter((entry) => entry.id !== "admin_remote");
                const list = services.ui.action().title(t("features"));
                for (const entry of entries) {
                  const setting = featureEnabledSetting(
                    entry.id,
                    entry.enabledByDefault,
                  );
                  list.button(
                    entry.id +
                      " · " +
                      t(
                        services.settings.get(setting) ? "enabled" : "disabled",
                      ),
                  );
                }
                const selected = await services.ui.show(
                  player,
                  list,
                  "admin_remote",
                );
                if (
                  !permitted() ||
                  selected.status !== "submitted" ||
                  selected.response.selection === undefined
                )
                  return;
                const entry = entries[selected.response.selection];
                if (!entry) return;
                const setting = featureEnabledSetting(
                  entry.id,
                  entry.enabledByDefault,
                );
                const confirm = services.ui
                  .message()
                  .title(entry.id)
                  .body(t("restart"))
                  .button1(t("yes"))
                  .button2(t("no"));
                const answer = await services.ui.show(
                  player,
                  confirm,
                  "admin_remote",
                );
                if (
                  !permitted() ||
                  answer.status !== "submitted" ||
                  answer.response.selection !== 0
                )
                  return;
                player.sendMessage(
                  t(
                    services.settings.set(
                      setting,
                      !services.settings.get(setting),
                    )
                      ? "saved"
                      : "failed",
                  ),
                );
                return;
              }
              if (
                action === "bribe" &&
                services.features.state("bribe") === "active"
              ) {
                player.sendMessage(
                  t(
                    services.settings.set(
                      bribeAllowed,
                      !services.settings.get(bribeAllowed),
                    )
                      ? "bribe_done"
                      : "failed",
                  ),
                );
                return;
              }
              if (
                action !== "clear" ||
                services.features.state("clear_checkpoints") !== "active"
              )
                return;
              const confirm = services.ui
                .message()
                .title(t("title"))
                .body(t("confirm"))
                .button1(t("yes"))
                .button2(t("no"));
              const answer = await services.ui.show(
                player,
                confirm,
                "admin_remote",
              );
              if (
                !permitted() ||
                services.features.state("clear_checkpoints") !== "active" ||
                answer.status !== "submitted" ||
                answer.response.selection !== 0
              )
                return;
              player.sendMessage(
                t(services.checkpoints.clearAll() ? "done" : "failed"),
              );
            })().catch((error: unknown) =>
              services.errors.report("admin_remote", "form", error),
            );
          });
        },
        "admin_remote",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

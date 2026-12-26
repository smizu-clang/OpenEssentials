import { isFeatureItem } from "../../core/feature-item.js";
import { PlayerPermissionLevel, system, world } from "@minecraft/server";
import type { CheckpointStore } from "../../core/checkpoints.js";
import type { CooldownManager } from "../../core/cooldown.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { LocalizationManager } from "../../core/localization.js";
import type { Feature, FeatureRegistry } from "../../core/registry.js";
import type { UIManager } from "../../core/ui.js";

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
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "admin_remote",
    initialize() {
      services.localization.register("en", {
        "admin.title": "Admin Remote",
        "admin.clear": "Clear all checkpoints",
        "admin.confirm":
          "Clear every player's checkpoint? This cannot be undone.",
        "admin.yes": "Clear",
        "admin.no": "Cancel",
        "admin.done": "All checkpoints cleared.",
        "admin.failed": "Could not clear checkpoints.",
      });
      services.localization.register("ja", {
        "admin.title": "管理用リモート",
        "admin.clear": "全員のチェックポイントを削除",
        "admin.confirm":
          "全員のチェックポイントを削除しますか？元に戻せません。",
        "admin.yes": "削除",
        "admin.no": "キャンセル",
        "admin.done": "全員のチェックポイントを削除しました。",
        "admin.failed": "チェックポイントを削除できませんでした。",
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
            ) ||
            services.features.state("clear_checkpoints") !== "active"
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
                player.playerPermissionLevel ===
                  PlayerPermissionLevel.Operator &&
                services.features.state("clear_checkpoints") === "active";
              if (!permitted()) return;
              const t = (key: string) =>
                services.localization.translate("admin." + key, player);
              const menu = services.ui
                .action()
                .title(t("title"))
                .button(t("clear"));
              const choice = await services.ui.show(
                player,
                menu,
                "admin_remote",
              );
              if (
                !permitted() ||
                choice.status !== "submitted" ||
                choice.response.selection !== 0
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

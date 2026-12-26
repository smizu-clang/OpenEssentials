import { system, world } from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { PlayerDataManager } from "../../core/data.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import { locationRecord, parseLocation } from "../../core/location.js";
import { type LocalizationManager } from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import type { UIManager } from "../../core/ui.js";

export function checkpoint(services: {
  events: EventManager;
  errors: ErrorHandler;
  cooldowns: CooldownManager;
  playerData: PlayerDataManager;
  localization: LocalizationManager;
  ui: UIManager;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "checkpoint",
    initialize() {
      services.localization.register("en", {
        "checkpoint.title": "Checkpoint",
        "checkpoint.body": "Manage your personal checkpoint.",
        "checkpoint.save": "Save current location",
        "checkpoint.go": "Teleport to checkpoint",
        "checkpoint.clear": "Clear checkpoint",
        "checkpoint.saved": "Checkpoint saved.",
        "checkpoint.cleared": "Checkpoint cleared.",
        "checkpoint.missing": "No checkpoint saved.",
        "checkpoint.ground": "Stand on the ground to save a checkpoint.",
        "checkpoint.failed": "Could not teleport to the checkpoint.",
        "checkpoint.done": "Teleported to checkpoint.",
      });
      services.localization.register("ja", {
        "checkpoint.title": "チェックポイント",
        "checkpoint.body": "個人のチェックポイントを管理します。",
        "checkpoint.save": "現在地を保存",
        "checkpoint.go": "チェックポイントへ移動",
        "checkpoint.clear": "チェックポイントを削除",
        "checkpoint.saved": "チェックポイントを保存しました。",
        "checkpoint.cleared": "チェックポイントを削除しました。",
        "checkpoint.missing": "チェックポイントがありません。",
        "checkpoint.ground": "地面に立ってから保存してください。",
        "checkpoint.failed": "チェックポイントへ移動できませんでした。",
        "checkpoint.done": "チェックポイントへ移動しました。",
      });
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerInteractWithBlock,
        async (event) => {
          const player = event.player;
          if (
            !event.isFirstEvent ||
            !player.isSneaking ||
            event.beforeItemStack?.typeId !== "minecraft:clock"
          )
            return;
          if (services.cooldowns.remaining(player.id, "checkpoint") > 0) return;
          services.cooldowns.start(player.id, "checkpoint", 20);
          const t = (key: string) =>
            services.localization.translate(`checkpoint.${key}`, player);
          // Defer the form until the interaction event has finished.
          system.run(() => {
            void (async () => {
              if (!player.isValid) return;
              const form = services.ui
                .action()
                .title(t("title"))
                .body(t("body"))
                .button(t("save"))
                .button(t("go"))
                .button(t("clear"));
              const result = await services.ui.show(player, form, "checkpoint");
              if (!player.isValid || result.status !== "submitted") return;
              if (result.response.selection === 0) {
                if (!player.isOnGround) {
                  player.sendMessage(t("ground"));
                  return;
                }
                const { x, y, z } = player.location;
                const saved = services.playerData.write(
                  player,
                  "checkpoint",
                  locationRecord({
                    dimension: player.dimension.id,
                    x,
                    y,
                    z,
                  }),
                );
                if (saved) player.sendMessage(t("saved"));
              } else if (result.response.selection === 1) {
                const location = parseLocation(
                  services.playerData.read(player, "checkpoint"),
                );
                if (!location) {
                  player.sendMessage(t("missing"));
                  return;
                }
                try {
                  const dimension = world.getDimension(location.dimension);
                  const floor = dimension.getBlock({
                    x: Math.floor(location.x),
                    y: Math.floor(location.y - 0.1),
                    z: Math.floor(location.z),
                  });
                  if (
                    !floor ||
                    floor.isAir ||
                    floor.isLiquid ||
                    !player.tryTeleport(
                      { x: location.x, y: location.y, z: location.z },
                      {
                        dimension,
                        checkForBlocks: true,
                        forceProvidedPositionOnDimensionChange: true,
                      },
                    )
                  ) {
                    player.sendMessage(t("failed"));
                    return;
                  }
                  player.sendMessage(t("done"));
                } catch {
                  player.sendMessage(t("failed"));
                }
              } else if (result.response.selection === 2) {
                if (services.playerData.write(player, "checkpoint", {}))
                  player.sendMessage(t("cleared"));
              }
            })().catch((error: unknown) => {
              // Surface failures from the deferred form through the event error handler.
              services.errors.report("checkpoint", "form", error);
            });
          });
        },
        "checkpoint",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

import { isFeatureItem } from "../../core/feature-item.js";
import { GameMode, system, world } from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import {
  fillTemplate,
  type LocalizationManager,
} from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import { teleportTo } from "../../core/teleport.js";
import type { UIManager } from "../../core/ui.js";

export function playerTeleporter(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
  ui: UIManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  const requests = new Set<string>();
  return {
    id: "player_teleporter",
    initialize() {
      services.localization.register("en", {
        "pt.title": "Teleport to player",
        "pt.request": "{name} requests to teleport to you.",
        "pt.accept": "Accept",
        "pt.decline": "Decline",
        "pt.failed": "Teleport request failed or expired.",
        "pt.sent": "Request sent.",
        "pt.busy": "Player is busy.",
      });
      services.localization.register("ja", {
        "pt.title": "プレイヤーへ移動",
        "pt.request": "{name} があなたの場所への移動を希望しています。",
        "pt.accept": "承認",
        "pt.decline": "拒否",
        "pt.failed": "移動要求が失敗したか期限切れです。",
        "pt.sent": "移動をリクエストしました。",
        "pt.busy": "相手は操作中です。",
      });
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !player.isSneaking ||
            !isFeatureItem(
              event.itemStack?.typeId,
              "player_teleporter",
              "minecraft:ender_pearl",
            )
          )
            return;
          const mode = player.getGameMode();
          if (mode !== GameMode.Survival && mode !== GameMode.Creative) return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, "player_teleporter") > 0
          )
            return;
          services.cooldowns.start(player.id, "player_teleporter", 200);
          system.run(() => {
            void (async () => {
              if (!player.isValid) return;
              const t = (key: string) =>
                services.localization.translate(`pt.${key}`, player);
              const targets = world
                .getAllPlayers()
                .filter((other) => other.id !== player.id);
              const form = services.ui.action().title(t("title"));
              for (const target of targets) form.button(target.name);
              if (!targets.length) {
                player.sendMessage(t("failed"));
                return;
              }
              const selected = await services.ui.show(
                player,
                form,
                "player_teleporter",
              );
              if (
                !player.isValid ||
                selected.status !== "submitted" ||
                selected.response.selection === undefined
              )
                return;
              const target = targets[selected.response.selection];
              if (!target?.isValid || requests.has(target.id)) {
                player.sendMessage(t("busy"));
                return;
              }
              const targetId = target.id;
              requests.add(targetId);
              const expires = system.currentTick + 600;
              try {
                const tt = (key: string) =>
                  services.localization.translate(`pt.${key}`, target);
                const confirm = services.ui
                  .message()
                  .title(tt("title"))
                  .body(fillTemplate(tt("request"), { name: player.name }))
                  .button1(tt("accept"))
                  .button2(tt("decline"));
                player.sendMessage(t("sent"));
                const answer = await services.ui.show(
                  target,
                  confirm,
                  "player_teleporter",
                );
                if (!player.isValid || !target.isValid) return;
                if (
                  answer.status !== "submitted" ||
                  answer.response.selection !== 0
                )
                  return;
                if (system.currentTick > expires || !target.isOnGround) {
                  player.sendMessage(t("failed"));
                  return;
                }
                const { x, y, z } = target.location;
                if (
                  !teleportTo(player, {
                    dimension: target.dimension.id,
                    x,
                    y,
                    z,
                  })
                )
                  player.sendMessage(t("failed"));
              } finally {
                requests.delete(targetId);
              }
            })().catch((error: unknown) =>
              services.errors.report("player_teleporter", "request", error),
            );
          });
        },
        "player_teleporter",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
      requests.clear();
    },
  };
}

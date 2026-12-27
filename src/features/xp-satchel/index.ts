import { isFeatureItem } from "../../core/feature-item.js";
import { system, world } from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { PlayerDataManager } from "../../core/data.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import {
  fillTemplate,
  type LocalizationManager,
} from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import type { UIManager } from "../../core/ui.js";
import { mendFromXp } from "./mending.js";
import { readBalance, transferAmount } from "./balance.js";

export function xpSatchel(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  playerData: PlayerDataManager;
  localization: LocalizationManager;
  ui: UIManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "xp_satchel",
    initialize() {
      services.localization.register("en", {
        "xp.title": "XP Satchel",
        "xp.balance": "Stored XP: {xp}",
        "xp.deposit": "Deposit up to 100 XP",
        "xp.withdraw": "Withdraw up to 100 XP",
        "xp.done": "Transferred {xp} XP.",
        "xp.empty": "No XP can be transferred.",
        "xp.failed": "Transfer failed.",
      });
      services.localization.register("ja", {
        "xp.title": "経験値サッチェル",
        "xp.balance": "保存経験値: {xp}",
        "xp.deposit": "最大100 XPを預ける",
        "xp.withdraw": "最大100 XPを取り出す",
        "xp.done": "{xp} XPを移動しました。",
        "xp.empty": "移動できる経験値がありません。",
        "xp.failed": "移動に失敗しました。",
      });
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !event.isFirstEvent ||
            !player.isSneaking ||
            !isFeatureItem(
              event.beforeItemStack?.typeId,
              "xp_satchel",
              "minecraft:amethyst_shard",
            )
          )
            return;
          if (services.cooldowns.remaining(player.id, "xp_satchel") > 0) return;
          services.cooldowns.start(player.id, "xp_satchel", 20);
          system.run(() => {
            void (async () => {
              if (!player.isValid) return;
              const t = (key: string) =>
                services.localization.translate(`xp.${key}`, player);
              const data = services.playerData.read(player, "xp_satchel");
              const balance = data && readBalance(data.balance);
              if (balance === undefined) {
                player.sendMessage(t("failed"));
                return;
              }
              const form = services.ui
                .action()
                .title(t("title"))
                .body(fillTemplate(t("balance"), { xp: String(balance) }))
                .button(t("deposit"))
                .button(t("withdraw"));
              const result = await services.ui.show(player, form, "xp_satchel");
              if (
                !player.isValid ||
                result.status !== "submitted" ||
                (result.response.selection !== 0 &&
                  result.response.selection !== 1)
              )
                return;
              // Re-read after the form closes because stored XP may have changed.
              const latest = services.playerData.read(player, "xp_satchel");
              const stored = latest && readBalance(latest.balance);
              if (stored === undefined) {
                player.sendMessage(t("failed"));
                return;
              }
              const deposit = result.response.selection === 0;
              const amount = transferAmount(
                stored,
                player.getTotalXp(),
                deposit,
              );
              if (!amount) {
                player.sendMessage(t("empty"));
                return;
              }
              if (deposit) {
                player.addExperience(-amount);
                if (
                  !services.playerData.write(player, "xp_satchel", {
                    balance: stored + amount,
                  })
                ) {
                  player.addExperience(amount);
                  player.sendMessage(t("failed"));
                  return;
                }
              } else {
                if (
                  !services.playerData.write(player, "xp_satchel", {
                    balance: stored - amount,
                  })
                ) {
                  player.sendMessage(t("failed"));
                  return;
                }
                const repaired = mendFromXp(player, amount, services.errors);
                try {
                  if (amount > repaired)
                    player.addExperience(amount - repaired);
                } catch (error) {
                  services.playerData.write(player, "xp_satchel", {
                    balance: stored - repaired,
                  });
                  throw error;
                }
              }
              player.sendMessage(
                fillTemplate(t("done"), { xp: String(amount) }),
              );
            })().catch((error: unknown) =>
              services.errors.report("xp_satchel", "transfer", error),
            );
          });
        },
        "xp_satchel",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

import { isFeatureItem } from "../../core/feature-item.js";
import {
  EntityEnderInventoryComponent,
  EntityInventoryComponent,
  GameMode,
  system,
  world,
} from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { LocalizationManager } from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import type { UIManager } from "../../core/ui.js";

export function portableEnderChest(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
  ui: UIManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "portable_ender_chest",
    initialize() {
      services.localization.register("en", {
        "ender.title": "Portable Ender Chest",
        "ender.deposit": "Deposit",
        "ender.withdraw": "Withdraw",
        "ender.empty": "No items available.",
        "ender.full": "No empty destination slot.",
        "ender.changed": "Inventory changed. Try again.",
        "ender.done": "Item moved.",
      });
      services.localization.register("ja", {
        "ender.title": "携帯エンダーチェスト",
        "ender.deposit": "預ける",
        "ender.withdraw": "取り出す",
        "ender.empty": "対象のアイテムがありません。",
        "ender.full": "移動先に空きがありません。",
        "ender.changed": "所持品が変わりました。もう一度お試しください。",
        "ender.done": "アイテムを移動しました。",
      });
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !player.isSneaking ||
            player.getGameMode() !== GameMode.Survival ||
            !isFeatureItem(
              event.itemStack?.typeId,
              "portable_ender_chest",
              "minecraft:ender_chest",
            )
          )
            return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, "portable_ender_chest") > 0
          )
            return;
          services.cooldowns.start(player.id, "portable_ender_chest", 20);
          system.run(() => {
            void (async () => {
              if (!player.isValid) return;
              const t = (key: string) =>
                services.localization.translate("ender." + key, player);
              const menu = services.ui
                .action()
                .title(t("title"))
                .button(t("deposit"))
                .button(t("withdraw"));
              const choice = await services.ui.show(
                player,
                menu,
                "portable_ender_chest",
              );
              if (
                !player.isValid ||
                choice.status !== "submitted" ||
                (choice.response.selection !== 0 &&
                  choice.response.selection !== 1)
              )
                return;
              const deposit = choice.response.selection === 0;
              const containers = () => ({
                inventory: (
                  player.getComponent(EntityInventoryComponent.componentId) as
                    EntityInventoryComponent | undefined
                )?.container,
                ender: (
                  player.getComponent(
                    EntityEnderInventoryComponent.componentId,
                  ) as EntityEnderInventoryComponent | undefined
                )?.container,
              });
              const initial = containers();
              const source = deposit ? initial.inventory : initial.ender;
              if (!source || !initial.inventory || !initial.ender) return;
              const entries: { slot: number; type: string; amount: number }[] =
                [];
              const list = services.ui
                .action()
                .title(t(deposit ? "deposit" : "withdraw"));
              for (let slot = 0; slot < source.size; slot++) {
                if (deposit && slot === player.selectedSlotIndex) continue;
                const item = source.getItem(slot);
                if (!item) continue;
                entries.push({ slot, type: item.typeId, amount: item.amount });
                list.button(item.typeId + " × " + item.amount);
              }
              if (!entries.length) {
                player.sendMessage(t("empty"));
                return;
              }
              const selection = await services.ui.show(
                player,
                list,
                "portable_ender_chest",
              );
              if (
                !player.isValid ||
                player.getGameMode() !== GameMode.Survival ||
                selection.status !== "submitted" ||
                selection.response.selection === undefined
              )
                return;
              const entry = entries[selection.response.selection];
              const latest = containers();
              const from = deposit ? latest.inventory : latest.ender;
              const to = deposit ? latest.ender : latest.inventory;
              if (
                !entry ||
                !from ||
                !to ||
                (deposit && entry.slot === player.selectedSlotIndex)
              )
                return;
              const item = from.getItem(entry.slot);
              if (
                !item ||
                item.typeId !== entry.type ||
                item.amount !== entry.amount
              ) {
                player.sendMessage(t("changed"));
                return;
              }
              let empty = -1;
              for (let slot = 0; slot < to.size; slot++) {
                if (!to.getItem(slot)) {
                  empty = slot;
                  break;
                }
              }
              if (empty < 0) {
                player.sendMessage(t("full"));
                return;
              }
              from.moveItem(entry.slot, empty, to);
              player.sendMessage(t("done"));
            })().catch((error: unknown) =>
              services.errors.report("portable_ender_chest", "transfer", error),
            );
          });
        },
        "portable_ender_chest",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

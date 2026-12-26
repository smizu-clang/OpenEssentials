import { isFeatureItem } from "../../core/feature-item.js";
import {
  EntityInventoryComponent,
  GameMode,
  ItemStack,
  system,
  world,
} from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { PlayerDataManager } from "../../core/data.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { LocalizationManager } from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import type { UIManager } from "../../core/ui.js";
import { depositStack, parseStorage, withdrawStack } from "./storage.js";

export function storageSatchel(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  playerData: PlayerDataManager;
  localization: LocalizationManager;
  ui: UIManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "storage_satchel",
    initialize() {
      services.localization.register("en", {
        "satchel.title": "Storage Satchel",
        "satchel.deposit": "Deposit",
        "satchel.withdraw": "Withdraw",
        "satchel.full": "Storage or inventory is full.",
        "satchel.empty": "No eligible items.",
        "satchel.done": "Storage updated.",
        "satchel.changed": "Storage or inventory changed.",
      });
      services.localization.register("ja", {
        "satchel.title": "収納サッチェル",
        "satchel.deposit": "預ける",
        "satchel.withdraw": "取り出す",
        "satchel.full": "収納または所持品が満杯です。",
        "satchel.empty": "対象のアイテムがありません。",
        "satchel.done": "収納を更新しました。",
        "satchel.changed": "収納または所持品が変わりました。",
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
              "storage_satchel",
              "minecraft:chest",
            )
          )
            return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, "storage_satchel") > 0
          )
            return;
          services.cooldowns.start(player.id, "storage_satchel", 20);
          system.run(() => {
            void (async () => {
              if (!player.isValid) return;
              const t = (key: string) =>
                services.localization.translate(`satchel.${key}`, player);
              const menu = services.ui
                .action()
                .title(t("title"))
                .button(t("deposit"))
                .button(t("withdraw"));
              const choice = await services.ui.show(
                player,
                menu,
                "storage_satchel",
              );
              if (
                !player.isValid ||
                choice.status !== "submitted" ||
                choice.response.selection === undefined
              )
                return;
              const inventory = (
                player.getComponent(EntityInventoryComponent.componentId) as
                  EntityInventoryComponent | undefined
              )?.container;
              const data = services.playerData.read(player, "storage_satchel");
              const storage = data && parseStorage(data.items);
              if (!inventory || !storage) {
                player.sendMessage(t("changed"));
                return;
              }
              const deposit = choice.response.selection === 0;
              if (!deposit && choice.response.selection !== 1) return;
              const entries: { type: string; amount: number; slot?: number }[] =
                [];
              if (deposit) {
                for (let slot = 0; slot < inventory.size; slot++) {
                  if (slot === player.selectedSlotIndex) continue;
                  const item = inventory.getItem(slot);
                  if (
                    !item?.isStackable ||
                    !item.typeId.startsWith("minecraft:")
                  )
                    continue;
                  const plain = new ItemStack(item.typeId, 1);
                  if (item.isStackableWith(plain))
                    entries.push({
                      type: item.typeId,
                      amount: item.amount,
                      slot,
                    });
                }
              } else {
                for (const [type, amount] of Object.entries(storage))
                  entries.push({ type, amount });
              }
              if (!entries.length) {
                player.sendMessage(t("empty"));
                return;
              }
              const list = services.ui
                .action()
                .title(t(deposit ? "deposit" : "withdraw"));
              for (const entry of entries)
                list.button(`${entry.type} × ${entry.amount}`);
              const selected = await services.ui.show(
                player,
                list,
                "storage_satchel",
              );
              if (
                !player.isValid ||
                selected.status !== "submitted" ||
                selected.response.selection === undefined
              )
                return;
              const entry = entries[selected.response.selection];
              const latestData = services.playerData.read(
                player,
                "storage_satchel",
              );
              const latest = latestData && parseStorage(latestData.items);
              const current = (
                player.getComponent(EntityInventoryComponent.componentId) as
                  EntityInventoryComponent | undefined
              )?.container;
              if (!entry || !latest || !current) return;
              if (deposit && entry.slot !== undefined) {
                const item = current.getItem(entry.slot);
                if (
                  !item ||
                  item.typeId !== entry.type ||
                  item.amount !== entry.amount ||
                  !item.isStackableWith(new ItemStack(entry.type, 1)) ||
                  entry.slot === player.selectedSlotIndex
                ) {
                  player.sendMessage(t("changed"));
                  return;
                }
                const next = depositStack(latest, entry.type, entry.amount);
                if (!next) {
                  player.sendMessage(t("full"));
                  return;
                }
                if (
                  !services.playerData.write(player, "storage_satchel", {
                    items: next,
                  })
                )
                  return;
                try {
                  current.setItem(entry.slot);
                } catch (error) {
                  services.playerData.write(player, "storage_satchel", {
                    items: latest,
                  });
                  throw error;
                }
              } else if (!deposit) {
                const prototype = new ItemStack(entry.type, 1);
                const amount = Math.min(
                  latest[entry.type] ?? 0,
                  prototype.maxAmount,
                );
                const next = withdrawStack(latest, entry.type, amount);
                if (!next) {
                  player.sendMessage(t("changed"));
                  return;
                }
                const snapshot = Array.from({ length: current.size }, (_, i) =>
                  current.getItem(i),
                );
                if (
                  !services.playerData.write(player, "storage_satchel", {
                    items: next,
                  })
                )
                  return;
                try {
                  if (current.addItem(new ItemStack(entry.type, amount))) {
                    for (const [slot, item] of snapshot.entries())
                      current.setItem(slot, item);
                    services.playerData.write(player, "storage_satchel", {
                      items: latest,
                    });
                    player.sendMessage(t("full"));
                    return;
                  }
                } catch (error) {
                  for (const [slot, item] of snapshot.entries())
                    current.setItem(slot, item);
                  services.playerData.write(player, "storage_satchel", {
                    items: latest,
                  });
                  throw error;
                }
              } else return;
              player.sendMessage(t("done"));
            })().catch((error: unknown) =>
              services.errors.report("storage_satchel", "transfer", error),
            );
          });
        },
        "storage_satchel",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

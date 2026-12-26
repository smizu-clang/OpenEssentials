import {
  EntityInventoryComponent,
  GameMode,
  system,
  world,
  type Player,
} from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import {
  fillTemplate,
  type LocalizationManager,
} from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import type { UIManager } from "../../core/ui.js";

function inventoryOf(player: Player) {
  return (
    player.getComponent(EntityInventoryComponent.componentId) as
      EntityInventoryComponent | undefined
  )?.container;
}

export function incinerator(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
  ui: UIManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "incinerator",
    initialize() {
      services.localization.register("en", {
        "incinerator.title": "Incinerator",
        "incinerator.confirm": "Permanently discard {item} × {amount}?",
        "incinerator.yes": "Discard",
        "incinerator.no": "Cancel",
        "incinerator.done": "Item discarded.",
        "incinerator.changed": "The selected slot changed.",
      });
      services.localization.register("ja", {
        "incinerator.title": "焼却炉",
        "incinerator.confirm": "{item} × {amount} を完全に廃棄しますか？",
        "incinerator.yes": "廃棄する",
        "incinerator.no": "キャンセル",
        "incinerator.done": "アイテムを廃棄しました。",
        "incinerator.changed": "選択したスロットが変わりました。",
      });
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !player.isSneaking ||
            player.getGameMode() !== GameMode.Survival ||
            event.itemStack?.typeId !== "minecraft:cauldron"
          )
            return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, "incinerator") > 0
          )
            return;
          services.cooldowns.start(player.id, "incinerator", 20);
          system.run(() => {
            void (async () => {
              if (!player.isValid) return;
              const container = inventoryOf(player);
              if (!container) return;
              const t = (key: string) =>
                services.localization.translate(`incinerator.${key}`, player);
              const items = [];
              const form = services.ui.action().title(t("title"));
              for (let slot = 0; slot < container.size; slot++) {
                if (slot === player.selectedSlotIndex) continue;
                const item = container.getItem(slot);
                if (!item) continue;
                items.push({ slot, item });
                form.button(
                  `${slot + 1}: ${item.nameTag ?? item.typeId} × ${item.amount}`,
                );
              }
              if (!items.length) return;
              const selected = await services.ui.show(
                player,
                form,
                "incinerator",
              );
              if (
                !player.isValid ||
                selected.status !== "submitted" ||
                selected.response.selection === undefined
              )
                return;
              const entry = items[selected.response.selection];
              if (!entry) return;
              const confirm = services.ui
                .message()
                .title(t("title"))
                .body(
                  fillTemplate(t("confirm"), {
                    item: entry.item.nameTag ?? entry.item.typeId,
                    amount: String(entry.item.amount),
                  }),
                )
                .button1(t("yes"))
                .button2(t("no"));
              const answer = await services.ui.show(
                player,
                confirm,
                "incinerator",
              );
              if (
                !player.isValid ||
                answer.status !== "submitted" ||
                answer.response.selection !== 0
              )
                return;
              const current = inventoryOf(player);
              const item = current?.getItem(entry.slot);
              if (
                !current ||
                !item ||
                item.typeId !== entry.item.typeId ||
                item.amount !== entry.item.amount ||
                item.nameTag !== entry.item.nameTag ||
                JSON.stringify(item.getLore()) !==
                  JSON.stringify(entry.item.getLore()) ||
                (entry.item.isStackable && !item.isStackableWith(entry.item))
              ) {
                player.sendMessage(t("changed"));
                return;
              }
              current.setItem(entry.slot);
              player.sendMessage(t("done"));
            })().catch((error: unknown) =>
              services.errors.report("incinerator", "discard", error),
            );
          });
        },
        "incinerator",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

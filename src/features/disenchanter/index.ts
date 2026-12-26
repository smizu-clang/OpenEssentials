import {
  EntityInventoryComponent,
  GameMode,
  ItemEnchantableComponent,
  system,
  world,
  type ItemStack,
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
import { isMiningTool } from "../tool-replacement/selection.js";
import { enchantmentSignature, removableEnchantments } from "./rules.js";

function inventory(player: Player) {
  return (
    player.getComponent(EntityInventoryComponent.componentId) as
      EntityInventoryComponent | undefined
  )?.container;
}
function enchantments(item: ItemStack) {
  return (
    (
      item.getComponent(ItemEnchantableComponent.componentId) as
        ItemEnchantableComponent | undefined
    )?.getEnchantments() ?? []
  );
}
function signature(item: ItemStack): string {
  return enchantmentSignature(
    enchantments(item).map((entry) => ({
      id: entry.type.id,
      level: entry.level,
    })),
  );
}

export function disenchanter(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
  ui: UIManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "disenchanter",
    initialize() {
      services.localization.register("en", {
        "disen.title": "Disenchanter",
        "disen.confirm": "Remove non-curse enchantments from {item}?",
        "disen.yes": "Remove",
        "disen.no": "Cancel",
        "disen.empty": "No eligible mining tools.",
        "disen.changed": "The selected item changed.",
        "disen.done": "Enchantments removed.",
      });
      services.localization.register("ja", {
        "disen.title": "解呪台",
        "disen.confirm": "{item} の呪い以外のエンチャントを解除しますか？",
        "disen.yes": "解除",
        "disen.no": "キャンセル",
        "disen.empty": "対象の採掘道具がありません。",
        "disen.changed": "選択したアイテムが変わりました。",
        "disen.done": "エンチャントを解除しました。",
      });
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !player.isSneaking ||
            player.getGameMode() !== GameMode.Survival ||
            event.itemStack?.typeId !== "minecraft:grindstone"
          )
            return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, "disenchanter") > 0
          )
            return;
          services.cooldowns.start(player.id, "disenchanter", 20);
          system.run(() => {
            void (async () => {
              if (!player.isValid) return;
              const t = (key: string) =>
                services.localization.translate(`disen.${key}`, player);
              const container = inventory(player);
              if (!container) return;
              const entries: {
                slot: number;
                type: string;
                signature: string;
              }[] = [];
              const form = services.ui.action().title(t("title"));
              for (let slot = 0; slot < container.size; slot++) {
                const item = container.getItem(slot);
                if (
                  !item ||
                  !isMiningTool(item.typeId) ||
                  !removableEnchantments(
                    enchantments(item).map((e) => e.type.id),
                  ).length
                )
                  continue;
                entries.push({
                  slot,
                  type: item.typeId,
                  signature: signature(item),
                });
                form.button(`${slot + 1}: ${item.nameTag ?? item.typeId}`);
              }
              if (!entries.length) {
                player.sendMessage(t("empty"));
                return;
              }
              const selected = await services.ui.show(
                player,
                form,
                "disenchanter",
              );
              if (
                !player.isValid ||
                selected.status !== "submitted" ||
                selected.response.selection === undefined
              )
                return;
              const entry = entries[selected.response.selection];
              if (!entry) return;
              const confirm = services.ui
                .message()
                .title(t("title"))
                .body(fillTemplate(t("confirm"), { item: entry.type }))
                .button1(t("yes"))
                .button2(t("no"));
              const answer = await services.ui.show(
                player,
                confirm,
                "disenchanter",
              );
              if (
                !player.isValid ||
                answer.status !== "submitted" ||
                answer.response.selection !== 0
              )
                return;
              const current = inventory(player);
              const item = current?.getItem(entry.slot);
              if (
                !current ||
                !item ||
                item.typeId !== entry.type ||
                signature(item) !== entry.signature
              ) {
                player.sendMessage(t("changed"));
                return;
              }
              const component = item.getComponent(
                ItemEnchantableComponent.componentId,
              ) as ItemEnchantableComponent | undefined;
              if (!component) return;
              for (const id of removableEnchantments(
                enchantments(item).map((e) => e.type.id),
              ))
                component.removeEnchantment(id);
              current.setItem(entry.slot, item);
              player.sendMessage(t("done"));
            })().catch((error: unknown) =>
              services.errors.report("disenchanter", "remove", error),
            );
          });
        },
        "disenchanter",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

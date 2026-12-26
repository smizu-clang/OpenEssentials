import { isFeatureItem } from "../../core/feature-item.js";
import {
  EntityInventoryComponent,
  GameMode,
  ItemDurabilityComponent,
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
import { combinedToolDamage, REPAIR_XP } from "./repair.js";

function durability(item: ItemStack | undefined) {
  return item?.getComponent(ItemDurabilityComponent.componentId) as
    ItemDurabilityComponent | undefined;
}

function plainDonor(item: ItemStack): boolean {
  const enchantable = item.getComponent(
    ItemEnchantableComponent.componentId,
  ) as ItemEnchantableComponent | undefined;
  return (
    !item.nameTag &&
    item.getLore().length === 0 &&
    (!enchantable || enchantable.getEnchantments().length === 0)
  );
}

function inventory(player: Player) {
  return (
    player.getComponent(EntityInventoryComponent.componentId) as
      EntityInventoryComponent | undefined
  )?.container;
}

export function portableAnvil(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
  ui: UIManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "portable_anvil",
    initialize() {
      services.localization.register("en", {
        "anvil.title": "Portable Anvil",
        "anvil.target": "Choose a damaged mining tool",
        "anvil.donor": "Choose a spare tool to consume",
        "anvil.missing": "No suitable tool or spare found.",
        "anvil.confirm": "Consume the spare and 5 XP to repair {item}?",
        "anvil.yes": "Repair",
        "anvil.no": "Cancel",
        "anvil.done": "Tool repaired.",
        "anvil.failed": "Repair unavailable or insufficient XP.",
      });
      services.localization.register("ja", {
        "anvil.title": "携帯金床",
        "anvil.target": "修復する採掘道具を選択",
        "anvil.donor": "消費する予備道具を選択",
        "anvil.missing": "対応する道具がありません。",
        "anvil.confirm": "予備道具と 5 XP を消費して {item} を修復しますか？",
        "anvil.yes": "修復",
        "anvil.no": "キャンセル",
        "anvil.done": "道具を修復しました。",
        "anvil.failed": "修復できないか、経験値が不足しています。",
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
              "portable_anvil",
              "minecraft:anvil",
            )
          )
            return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, "portable_anvil") > 0
          )
            return;
          services.cooldowns.start(player.id, "portable_anvil", 20);
          system.run(() => {
            void (async () => {
              if (!player.isValid) return;
              const t = (key: string) =>
                services.localization.translate(`anvil.${key}`, player);
              const container = inventory(player);
              if (!container) return;
              const targets: { slot: number; type: string; damage: number }[] =
                [];
              const form = services.ui.action().title(t("target"));
              for (let slot = 0; slot < container.size; slot++) {
                const item = container.getItem(slot);
                const wear = durability(item);
                if (
                  !item ||
                  !isMiningTool(item.typeId) ||
                  !wear ||
                  wear.damage < 1
                )
                  continue;
                targets.push({ slot, type: item.typeId, damage: wear.damage });
                form.button(
                  `${slot + 1}: ${item.nameTag ?? item.typeId} (${wear.damage})`,
                );
              }
              if (!targets.length) {
                player.sendMessage(t("missing"));
                return;
              }
              const chosen = await services.ui.show(
                player,
                form,
                "portable_anvil",
              );
              if (
                !player.isValid ||
                chosen.status !== "submitted" ||
                chosen.response.selection === undefined
              )
                return;
              const target = targets[chosen.response.selection];
              if (!target) return;
              const donors: { slot: number; damage: number }[] = [];
              const options = services.ui.action().title(t("donor"));
              for (let slot = 0; slot < container.size; slot++) {
                if (slot === target.slot) continue;
                const item = container.getItem(slot);
                const wear = durability(item);
                if (
                  !item ||
                  item.typeId !== target.type ||
                  !wear ||
                  !plainDonor(item)
                )
                  continue;
                donors.push({ slot, damage: wear.damage });
                options.button(`${slot + 1}: ${item.typeId} (${wear.damage})`);
              }
              if (!donors.length) {
                player.sendMessage(t("missing"));
                return;
              }
              const selected = await services.ui.show(
                player,
                options,
                "portable_anvil",
              );
              if (
                !player.isValid ||
                selected.status !== "submitted" ||
                selected.response.selection === undefined
              )
                return;
              const donor = donors[selected.response.selection];
              if (!donor) return;
              const confirm = services.ui
                .message()
                .title(t("title"))
                .body(fillTemplate(t("confirm"), { item: target.type }))
                .button1(t("yes"))
                .button2(t("no"));
              const answer = await services.ui.show(
                player,
                confirm,
                "portable_anvil",
              );
              if (
                !player.isValid ||
                answer.status !== "submitted" ||
                answer.response.selection !== 0
              )
                return;
              const current = inventory(player);
              const item = current?.getItem(target.slot);
              const spare = current?.getItem(donor.slot);
              const wear = durability(item);
              const spareWear = durability(spare);
              if (
                !current ||
                !item ||
                !spare ||
                !wear ||
                !spareWear ||
                item.typeId !== target.type ||
                spare.typeId !== target.type ||
                wear.damage !== target.damage ||
                spareWear.damage !== donor.damage ||
                !plainDonor(spare) ||
                player.getTotalXp() < REPAIR_XP
              ) {
                player.sendMessage(t("failed"));
                return;
              }
              const damage = combinedToolDamage(
                wear.damage,
                spareWear.damage,
                wear.maxDurability,
              );
              if (damage === undefined) {
                player.sendMessage(t("failed"));
                return;
              }
              wear.damage = damage;
              current.setItem(target.slot, item);
              try {
                current.setItem(donor.slot);
                player.addExperience(-REPAIR_XP);
              } catch (error) {
                wear.damage = target.damage;
                current.setItem(target.slot, item);
                current.setItem(donor.slot, spare);
                throw error;
              }
              player.sendMessage(t("done"));
            })().catch((error: unknown) =>
              services.errors.report("portable_anvil", "repair", error),
            );
          });
        },
        "portable_anvil",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

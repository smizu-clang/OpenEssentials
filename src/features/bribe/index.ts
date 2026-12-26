import {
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
import { featureSetting, type SettingsManager } from "../../core/settings.js";
import type { UIManager } from "../../core/ui.js";

export const bribeAllowed = featureSetting(
  "bribe",
  "allow_trade_reset",
  false,
  (value): value is boolean => typeof value === "boolean",
);

export function bribe(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  settings: SettingsManager;
  localization: LocalizationManager;
  ui: UIManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "bribe",
    initialize() {
      services.localization.register("en", {
        "bribe.title": "Bribe to change trades",
        "bribe.body":
          "Replace this villager for one emerald? Its profession, trades, name and progress may be lost.",
        "bribe.yes": "Replace",
        "bribe.no": "Cancel",
        "bribe.done": "Villager replaced. It can acquire a profession again.",
        "bribe.failed": "Could not replace the villager.",
      });
      services.localization.register("ja", {
        "bribe.title": "村人の取引を変更",
        "bribe.body":
          "エメラルド1個で村人を入れ替えますか？職業、取引、名前、進行状況が失われる場合があります。",
        "bribe.yes": "入れ替える",
        "bribe.no": "キャンセル",
        "bribe.done": "村人を入れ替えました。再び職業に就くことができます。",
        "bribe.failed": "村人を入れ替えできませんでした。",
      });
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithEntity,
        (event) => {
          const { player, target } = event;
          if (
            !services.settings.get(bribeAllowed) ||
            !player.isSneaking ||
            player.getGameMode() !== GameMode.Survival ||
            event.itemStack?.typeId !== "minecraft:emerald" ||
            !["minecraft:villager_v2", "minecraft:villager"].includes(
              target.typeId,
            )
          )
            return;
          event.cancel = true;
          if (services.cooldowns.remaining(player.id, "bribe") > 0) return;
          services.cooldowns.start(player.id, "bribe", 40);
          const slot = player.selectedSlotIndex;
          system.run(() => {
            void (async () => {
              const t = (key: string) =>
                services.localization.translate("bribe." + key, player);
              if (!player.isValid || !target.isValid) return;
              const form = services.ui
                .message()
                .title(t("title"))
                .body(t("body"))
                .button1(t("yes"))
                .button2(t("no"));
              const answer = await services.ui.show(player, form, "bribe");
              if (
                answer.status !== "submitted" ||
                answer.response.selection !== 0 ||
                !player.isValid ||
                !target.isValid ||
                !services.settings.get(bribeAllowed) ||
                player.getGameMode() !== GameMode.Survival ||
                player.selectedSlotIndex !== slot ||
                player.dimension.id !== target.dimension.id
              )
                return;
              const a = player.location;
              const b = target.location;
              if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 > 36)
                return;
              const inventory = (
                player.getComponent(EntityInventoryComponent.componentId) as
                  EntityInventoryComponent | undefined
              )?.container;
              const emerald = inventory?.getItem(slot);
              if (!inventory || emerald?.typeId !== "minecraft:emerald") return;
              const replacement = target.dimension.spawnEntity(
                target.typeId,
                b,
              );
              try {
                replacement.setRotation(target.getRotation());
                if (target.nameTag) replacement.nameTag = target.nameTag;
                if (emerald.amount === 1) inventory.setItem(slot);
                else {
                  const reduced = emerald.clone();
                  reduced.amount--;
                  inventory.setItem(slot, reduced);
                }
                try {
                  target.remove();
                } catch (error) {
                  inventory.setItem(slot, emerald);
                  throw error;
                }
              } catch (error) {
                if (replacement.isValid) replacement.remove();
                throw error;
              }
              if (player.isValid) player.sendMessage(t("done"));
            })().catch((error: unknown) => {
              services.errors.report("bribe", "replace", error);
              if (player.isValid)
                player.sendMessage(
                  services.localization.translate("bribe.failed", player),
                );
            });
          });
        },
        "bribe",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

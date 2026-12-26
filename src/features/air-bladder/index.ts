import { world } from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { EventManager } from "../../core/events.js";
import type { LocalizationManager } from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";

export function airBladder(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "air_bladder",
    initialize() {
      services.localization.register("en", {
        "air.used": "Water breathing granted for 10 seconds.",
        "air.cooldown": "Air bladder is cooling down.",
      });
      services.localization.register("ja", {
        "air.used": "10秒間の水中呼吸を付与しました。",
        "air.cooldown": "エアブラダーは再使用待ちです。",
      });
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !event.isFirstEvent ||
            !player.isSneaking ||
            !player.isInWater ||
            event.beforeItemStack?.typeId !== "minecraft:nautilus_shell"
          )
            return;
          if (services.cooldowns.remaining(player.id, "air_bladder") > 0) {
            player.sendMessage(
              services.localization.translate("air.cooldown", player),
            );
            return;
          }
          player.addEffect("water_breathing", 200, { showParticles: false });
          services.cooldowns.start(player.id, "air_bladder", 1200);
          player.sendMessage(
            services.localization.translate("air.used", player),
          );
        },
        "air_bladder",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

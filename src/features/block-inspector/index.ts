import { world } from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { EventManager } from "../../core/events.js";
import {
  fillTemplate,
  type LocalizationManager,
} from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import { formatStates } from "./format.js";

export function blockInspector(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "block_inspector",
    initialize() {
      services.localization.register("en", {
        "inspector.result":
          "Block: {type} | Position: {position} | States: {states}",
        "inspector.none": "none",
      });
      services.localization.register("ja", {
        "inspector.result":
          "ブロック: {type} | 座標: {position} | 状態: {states}",
        "inspector.none": "なし",
      });
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerInteractWithBlock,
        (event) => {
          const { player, block } = event;
          if (
            !event.isFirstEvent ||
            !player.isSneaking ||
            event.beforeItemStack
          )
            return;
          if (services.cooldowns.remaining(player.id, "block_inspector") > 0)
            return;
          const { x, y, z } = block.location;
          const states = formatStates(block.permutation.getAllStates());
          const message = fillTemplate(
            services.localization.translate("inspector.result", player),
            {
              type: block.typeId,
              position: `${x}, ${y}, ${z}`,
              states:
                states ||
                services.localization.translate("inspector.none", player),
            },
          );
          player.sendMessage(message);
          services.cooldowns.start(player.id, "block_inspector", 10);
        },
        "block_inspector",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

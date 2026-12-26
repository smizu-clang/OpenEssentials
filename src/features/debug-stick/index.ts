import {
  BlockPermutation,
  BlockStates,
  GameMode,
  system,
  world,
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
import { nextState } from "./states.js";

export function debugStick(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
  ui: UIManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "debug_stick",
    initialize() {
      services.localization.register("en", {
        "debug.title": "Block states",
        "debug.none": "No configurable states.",
        "debug.changed": "Changed {state} to {value}.",
        "debug.failed": "The block could not be changed.",
      });
      services.localization.register("ja", {
        "debug.title": "ブロックの状態",
        "debug.none": "変更できる状態がありません。",
        "debug.changed": "{state} を {value} に変更しました。",
        "debug.failed": "ブロックを変更できませんでした。",
      });
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !event.isFirstEvent ||
            !player.isSneaking ||
            player.getGameMode() !== GameMode.Creative ||
            event.beforeItemStack?.typeId !== "minecraft:stick"
          )
            return;
          if (services.cooldowns.remaining(player.id, "debug_stick") > 0)
            return;
          services.cooldowns.start(player.id, "debug_stick", 20);
          const { x, y, z } = event.block.location;
          const dimension = event.block.dimension;
          const type = event.block.typeId;
          const states = event.block.permutation.getAllStates();
          const snapshot = JSON.stringify(states);
          const names = Object.keys(states)
            .filter(
              (key) => (BlockStates.get(key)?.validValues.length ?? 0) > 1,
            )
            .sort();
          const t = (key: string) =>
            services.localization.translate(`debug.${key}`, player);
          if (!names.length) {
            player.sendMessage(t("none"));
            return;
          }
          system.run(() => {
            void (async () => {
              if (!player.isValid) return;
              const form = services.ui.action().title(t("title"));
              for (const name of names)
                form.button(`${name} = ${String(states[name])}`);
              const result = await services.ui.show(
                player,
                form,
                "debug_stick",
              );
              if (
                !player.isValid ||
                player.getGameMode() !== GameMode.Creative ||
                result.status !== "submitted"
              )
                return;
              const name =
                result.response.selection === undefined
                  ? undefined
                  : names[result.response.selection];
              if (!name || player.dimension.id !== dimension.id) return;
              const location = player.location;
              if (
                Math.hypot(location.x - x, location.y - y, location.z - z) > 12
              )
                return;
              const block = dimension.getBlock({ x, y, z });
              const current = states[name];
              const next =
                current === undefined
                  ? undefined
                  : nextState(
                      BlockStates.get(name)?.validValues ?? [],
                      current,
                    );
              if (
                !block ||
                block.typeId !== type ||
                JSON.stringify(block.permutation.getAllStates()) !== snapshot ||
                next === undefined
              ) {
                player.sendMessage(t("failed"));
                return;
              }
              try {
                block.setPermutation(
                  BlockPermutation.resolve<string>(type, {
                    ...states,
                    [name]: next,
                  }),
                );
                player.sendMessage(
                  fillTemplate(t("changed"), {
                    state: name,
                    value: String(next),
                  }),
                );
              } catch {
                player.sendMessage(t("failed"));
              }
            })().catch((error: unknown) =>
              services.errors.report("debug_stick", "form", error),
            );
          });
        },
        "debug_stick",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

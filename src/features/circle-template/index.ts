import { MolangVariableMap, system, world } from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { LocalizationManager } from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import type { UIManager } from "../../core/ui.js";
import { circleOffsets } from "./circle.js";

export function circleTemplate(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
  ui: UIManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "circle_template",
    initialize() {
      services.localization.register("en", {
        "circle.title": "Circle Template",
        "circle.radius": "Radius in blocks",
        "circle.show": "Show circle",
        "circle.far": "Move closer to the selected block.",
      });
      services.localization.register("ja", {
        "circle.title": "円テンプレート",
        "circle.radius": "半径（ブロック）",
        "circle.show": "円を表示",
        "circle.far": "選択したブロックに近づいてください。",
      });
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !event.isFirstEvent ||
            !player.isSneaking ||
            event.beforeItemStack?.typeId !== "minecraft:paper"
          )
            return;
          if (services.cooldowns.remaining(player.id, "circle_template") > 0)
            return;
          services.cooldowns.start(player.id, "circle_template", 20);
          const { x, y, z } = event.block.location;
          const dimension = event.block.dimension.id;
          system.run(() => {
            void (async () => {
              if (!player.isValid) return;
              const t = (key: string) =>
                services.localization.translate(`circle.${key}`, player);
              const form = services.ui
                .modal()
                .title(t("title"))
                .slider(t("radius"), 1, 16)
                .submitButton(t("show"));
              const result = await services.ui.show(
                player,
                form,
                "circle_template",
              );
              if (!player.isValid || result.status !== "submitted") return;
              const radius = result.response.formValues?.[0];
              if (typeof radius !== "number") return;
              const location = player.location;
              if (
                player.dimension.id !== dimension ||
                Math.hypot(location.x - x, location.y - y, location.z - z) > 48
              ) {
                player.sendMessage(t("far"));
                return;
              }
              const color = new MolangVariableMap();
              color.setColorRGB("variable.color", {
                red: 0.2,
                green: 0.8,
                blue: 1,
              });
              for (const point of circleOffsets(radius)) {
                player.spawnParticle(
                  "minecraft:colored_flame_particle",
                  {
                    x: x + point.x + 0.5,
                    y: y + 1.05,
                    z: z + point.z + 0.5,
                  },
                  color,
                );
              }
            })().catch((error: unknown) =>
              services.errors.report("circle_template", "display", error),
            );
          });
        },
        "circle_template",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

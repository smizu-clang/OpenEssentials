import { BiomeTypes, BlockVolume, system, world } from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { LocalizationManager } from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import type { UIManager } from "../../core/ui.js";

export function worldInspector(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
  ui: UIManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "world_inspector",
    initialize() {
      services.localization.register("en", {
        "worldinfo.title": "World Inspector",
        "worldinfo.search": "Find biome",
        "worldinfo.landmark": "Find nearby landmark",
        "worldinfo.none": "No matching landmark in loaded search area.",
        "worldinfo.landmarks":
          "Bell · Village hint|Trial spawner|Monster spawner|End portal frame",
        "worldinfo.input": "Biome identifier",
        "worldinfo.invalid": "Unknown biome.",
        "worldinfo.missing": "Biome not found within the search area.",
        "worldinfo.failed": "Search failed.",
      });
      services.localization.register("ja", {
        "worldinfo.title": "ワールドインスペクター",
        "worldinfo.search": "バイオームを探す",
        "worldinfo.landmark": "近くの目印を探す",
        "worldinfo.none": "読み込み範囲に目印が見つかりませんでした。",
        "worldinfo.landmarks":
          "鐘・村の目印|トライアルスポナー|モンスタースポナー|エンドポータル枠",
        "worldinfo.input": "バイオーム ID",
        "worldinfo.invalid": "不明なバイオームです。",
        "worldinfo.missing": "探索範囲内に見つかりませんでした。",
        "worldinfo.failed": "検索できませんでした。",
      });
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !player.isSneaking ||
            event.itemStack?.typeId !== "openessentials:world_inspector"
          )
            return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, "world_inspector") > 0
          )
            return;
          services.cooldowns.start(player.id, "world_inspector", 1200);
          system.run(() => {
            void (async () => {
              const t = (key: string) =>
                services.localization.translate("worldinfo." + key, player);
              if (!player.isValid) return;
              const menu = services.ui
                .action()
                .title(t("title"))
                .button(t("search"))
                .button(t("landmark"));
              const choice = await services.ui.show(
                player,
                menu,
                "world_inspector",
              );
              if (!player.isValid || choice.status !== "submitted") return;
              if (choice.response.selection === 1) {
                const labels = t("landmarks").split("|");
                const list = services.ui.action().title(t("landmark"));
                for (const label of labels) list.button(label);
                const selection = await services.ui.show(
                  player,
                  list,
                  "world_inspector",
                );
                if (
                  !player.isValid ||
                  selection.status !== "submitted" ||
                  selection.response.selection === undefined
                )
                  return;
                const types = [
                  "minecraft:bell",
                  "minecraft:trial_spawner",
                  "minecraft:mob_spawner",
                  "minecraft:end_portal_frame",
                ];
                const type = types[selection.response.selection];
                if (!type) return;
                const p = player.location;
                const center = {
                  x: Math.floor(p.x),
                  y: Math.floor(p.y),
                  z: Math.floor(p.z),
                };
                const volume = new BlockVolume(
                  { x: center.x - 16, y: center.y - 8, z: center.z - 16 },
                  { x: center.x + 16, y: center.y + 8, z: center.z + 16 },
                );
                const found = player.dimension.getBlocks(
                  volume,
                  { includeTypes: [type], closest: 1, location: center },
                  true,
                );
                const first = found.getBlockLocationIterator().next().value;
                if (!first) {
                  player.sendMessage(t("none"));
                  return;
                }
                player.sendMessage(
                  type + " · " + first.x + ", " + first.y + ", " + first.z,
                );
                return;
              }
              if (choice.response.selection !== 0) return;
              const biome = player.dimension.getBiome(player.location);
              const form = services.ui
                .modal()
                .title(t("title"))
                .textField(
                  biome.id + " · " + player.dimension.id,
                  "minecraft:plains",
                );
              const result = await services.ui.show(
                player,
                form,
                "world_inspector",
              );
              if (!player.isValid || result.status !== "submitted") return;
              const value = result.response.formValues?.[0];
              if (typeof value !== "string" || !value.trim()) return;
              const target = BiomeTypes.get(value.trim());
              if (!target) {
                player.sendMessage(t("invalid"));
                return;
              }
              const pos = player.dimension.calculateClosestBiomeFromSeed(
                player.location,
                target,
                {
                  boundingSize: { x: 2048, y: 256, z: 2048 },
                },
              );
              if (!pos) {
                player.sendMessage(t("missing"));
                return;
              }
              player.sendMessage(
                target.id +
                  " · " +
                  Math.floor(pos.x) +
                  ", " +
                  Math.floor(pos.y) +
                  ", " +
                  Math.floor(pos.z),
              );
            })().catch((error: unknown) => {
              services.errors.report("world_inspector", "search", error);
              if (player.isValid)
                player.sendMessage(
                  services.localization.translate("worldinfo.failed", player),
                );
            });
          });
        },
        "world_inspector",
      );
    },
    dispose() {
      unsubscribe?.();
    },
  };
}

import {
  EntityInventoryComponent,
  GameMode,
  ItemStack,
  ItemTypes,
  system,
  world,
} from "@minecraft/server";
import type { PlayerDataManager } from "../../core/data.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { LocalizationManager } from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import { mapGrid } from "./grid.js";

export function autoUpdatingMap(services: {
  playerData: PlayerDataManager;
  localization: LocalizationManager;
  errors: ErrorHandler;
}): Feature {
  let interval: number | undefined;
  return {
    id: "auto_updating_map",
    initialize() {
      services.localization.register("en", {
        "automap.start":
          "Map tracking started. Carry paper to receive a new empty map when crossing a map boundary.",
        "automap.new": "New empty map supplied. Use it to activate the map.",
        "automap.paper":
          "Carry paper and leave an empty inventory slot for the next map.",
      });
      services.localization.register("ja", {
        "automap.start":
          "地図の追跡を開始しました。紙を持ち、地図の境界を越えると空の地図を補充します。",
        "automap.new":
          "空の地図を補充しました。使用して地図を作成してください。",
        "automap.paper": "次の地図用に紙と所持品の空き枠が必要です。",
      });
      const waiting = new Set<string>();
      interval = system.runInterval(() => {
        const online = new Set<string>();
        for (const player of world.getAllPlayers()) {
          online.add(player.id);
          try {
            if (
              player.getGameMode() !== GameMode.Survival ||
              player.dimension.id !== "minecraft:overworld"
            )
              continue;
            const inventory = (
              player.getComponent(EntityInventoryComponent.componentId) as
                EntityInventoryComponent | undefined
            )?.container;
            if (
              !inventory ||
              inventory.getItem(player.selectedSlotIndex)?.typeId !==
                "openessentials:auto_updating_map"
            )
              continue;
            const grid = mapGrid(player.location.x, player.location.z);
            const data = services.playerData.read(player, "auto_updating_map");
            if (!grid || !data) continue;
            const key = `${grid.x},${grid.z}`;
            if (typeof data.grid !== "string") {
              if (
                services.playerData.write(player, "auto_updating_map", {
                  grid: key,
                })
              )
                player.sendMessage(
                  services.localization.translate("automap.start", player),
                );
              continue;
            }
            if (data.grid === key) {
              waiting.delete(player.id);
              continue;
            }
            const mapType =
              ItemTypes.get("minecraft:empty_map") ??
              ItemTypes.get("minecraft:map");
            if (!mapType) continue;
            let paperSlot = -1;
            let emptySlot = -1;
            for (let slot = 0; slot < inventory.size; slot++) {
              const item = inventory.getItem(slot);
              if (!item && emptySlot < 0) emptySlot = slot;
              if (item?.typeId === "minecraft:paper" && paperSlot < 0)
                paperSlot = slot;
            }
            if (paperSlot < 0 || emptySlot < 0) {
              if (!waiting.has(player.id)) {
                player.sendMessage(
                  services.localization.translate("automap.paper", player),
                );
                waiting.add(player.id);
              }
              continue;
            }
            const paper = inventory.getItem(paperSlot);
            if (!paper) continue;
            const map = new ItemStack(mapType, 1);
            if (
              !services.playerData.write(player, "auto_updating_map", {
                grid: key,
              })
            )
              continue;
            try {
              inventory.setItem(emptySlot, map);
              try {
                if (paper.amount === 1) inventory.setItem(paperSlot);
                else {
                  const reduced = paper.clone();
                  reduced.amount--;
                  inventory.setItem(paperSlot, reduced);
                }
              } catch (error) {
                inventory.setItem(emptySlot);
                throw error;
              }
            } catch (error) {
              services.playerData.write(player, "auto_updating_map", {
                grid: data.grid,
              });
              throw error;
            }
            waiting.delete(player.id);
            player.sendMessage(
              services.localization.translate("automap.new", player),
            );
          } catch (error) {
            services.errors.report("auto_updating_map", "update", error);
          }
        }
        for (const id of waiting) if (!online.has(id)) waiting.delete(id);
      }, 40);
    },
    dispose() {
      if (interval !== undefined) system.clearRun(interval);
      interval = undefined;
    },
  };
}

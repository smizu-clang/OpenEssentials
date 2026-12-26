import { GameMode, StructureSaveMode, system, world } from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { PlayerDataManager, WorldDataManager } from "../../core/data.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { LocalizationManager } from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";

const animals = new Set([
  "minecraft:cow",
  "minecraft:pig",
  "minecraft:sheep",
  "minecraft:chicken",
  "minecraft:rabbit",
  "minecraft:goat",
  "minecraft:mooshroom",
]);

export function captureCube(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  playerData: PlayerDataManager;
  worldData: WorldDataManager;
  localization: LocalizationManager;
  errors: ErrorHandler;
}): Feature {
  const unsubscribes: (() => void)[] = [];
  return {
    id: "capture_cube",
    initialize() {
      services.localization.register("en", {
        "cube.saved":
          "Animal captured. Sneak and interact with a block to release it.",
        "cube.released": "Animal released.",
        "cube.occupied": "Your cube already contains an animal.",
        "cube.empty": "Your cube is empty.",
        "cube.near": "Move other entities away before capturing.",
        "cube.failed": "Capture Cube operation failed.",
      });
      services.localization.register("ja", {
        "cube.saved":
          "動物を保存しました。しゃがんでブロックを操作すると解放します。",
        "cube.released": "動物を解放しました。",
        "cube.occupied": "すでに動物を保存しています。",
        "cube.empty": "保存された動物はいません。",
        "cube.near": "ほかのエンティティを離してください。",
        "cube.failed": "キャプチャキューブを操作できませんでした。",
      });
      unsubscribes.push(
        services.events.subscribe(
          world.beforeEvents.playerInteractWithEntity,
          (event) => {
            const { player, target } = event;
            if (
              !player.isSneaking ||
              player.getGameMode() !== GameMode.Survival ||
              event.itemStack?.typeId !== "openessentials:capture_cube" ||
              !animals.has(target.typeId)
            )
              return;
            event.cancel = true;
            if (services.cooldowns.remaining(player.id, "capture_cube") > 0)
              return;
            services.cooldowns.start(player.id, "capture_cube", 20);
            system.run(() => {
              const t = (key: string) =>
                services.localization.translate("cube." + key, player);
              try {
                if (
                  !player.isValid ||
                  !target.isValid ||
                  !animals.has(target.typeId) ||
                  player.getGameMode() !== GameMode.Survival ||
                  player.dimension.id !== target.dimension.id
                )
                  return;
                const data = services.playerData.read(player, "capture_cube");
                if (!data) throw new Error("Invalid cube data");
                if (data.structure) {
                  player.sendMessage(t("occupied"));
                  return;
                }
                const location = target.location;
                const nearby = target.dimension.getEntities({
                  location,
                  maxDistance: 5,
                });
                if (
                  nearby.some(
                    (entity) =>
                      entity.id !== target.id &&
                      entity.typeId !== "minecraft:player",
                  )
                ) {
                  player.sendMessage(t("near"));
                  return;
                }
                const sequence = services.worldData.read("capture_sequence");
                const next = sequence?.next ?? 0;
                if (
                  !sequence ||
                  typeof next !== "number" ||
                  !Number.isSafeInteger(next) ||
                  next < 0 ||
                  next >= Number.MAX_SAFE_INTEGER ||
                  !services.worldData.write("capture_sequence", {
                    next: next + 1,
                  })
                )
                  throw new Error("Invalid capture sequence");
                const id = "openessentials:capture_" + next;
                const pos = {
                  x: Math.floor(location.x),
                  y: Math.floor(location.y),
                  z: Math.floor(location.z),
                };
                const manager = world.structureManager;
                manager.createFromWorld(id, target.dimension, pos, pos, {
                  includeBlocks: false,
                  includeEntities: true,
                  saveMode: StructureSaveMode.World,
                });
                try {
                  if (
                    !services.playerData.write(player, "capture_cube", {
                      structure: id,
                    })
                  )
                    throw new Error("Could not save cube");
                  target.remove();
                } catch (error) {
                  services.playerData.write(player, "capture_cube", {});
                  manager.delete(id);
                  throw error;
                }
                player.sendMessage(t("saved"));
              } catch (error) {
                services.errors.report("capture_cube", "capture", error);
                if (player.isValid) player.sendMessage(t("failed"));
              }
            });
          },
          "capture_cube",
        ),
      );
      unsubscribes.push(
        services.events.subscribe(
          world.beforeEvents.playerInteractWithBlock,
          (event) => {
            const player = event.player;
            if (
              !player.isSneaking ||
              player.getGameMode() !== GameMode.Survival ||
              event.itemStack?.typeId !== "openessentials:capture_cube"
            )
              return;
            event.cancel = true;
            if (
              !event.isFirstEvent ||
              services.cooldowns.remaining(player.id, "capture_cube") > 0
            )
              return;
            services.cooldowns.start(player.id, "capture_cube", 20);
            const dimension = player.dimension;
            const location = {
              x: event.block.location.x,
              y: event.block.location.y + 1,
              z: event.block.location.z,
            };
            system.run(() => {
              const t = (key: string) =>
                services.localization.translate("cube." + key, player);
              try {
                if (
                  !player.isValid ||
                  player.getGameMode() !== GameMode.Survival
                )
                  return;
                const data = services.playerData.read(player, "capture_cube");
                if (!data) throw new Error("Invalid cube data");
                const id = data.structure;
                if (
                  typeof id !== "string" ||
                  !/^openessentials:capture_[0-9]+$/.test(id)
                ) {
                  player.sendMessage(t("empty"));
                  return;
                }
                const block = dimension.getBlock(location);
                const above = dimension.getBlock({
                  ...location,
                  y: location.y + 1,
                });
                if (!block?.isAir || !above?.isAir)
                  throw new Error("Destination obstructed");
                const manager = world.structureManager;
                if (!manager.get(id)) throw new Error("Structure missing");
                if (!services.playerData.write(player, "capture_cube", {}))
                  throw new Error("Could not clear cube");
                try {
                  manager.place(id, dimension, location, {
                    includeBlocks: false,
                    includeEntities: true,
                  });
                } catch (error) {
                  services.playerData.write(player, "capture_cube", {
                    structure: id,
                  });
                  throw error;
                }
                try {
                  manager.delete(id);
                } catch (error) {
                  services.errors.report("capture_cube", "cleanup", error);
                }
                player.sendMessage(t("released"));
              } catch (error) {
                services.errors.report("capture_cube", "release", error);
                if (player.isValid) player.sendMessage(t("failed"));
              }
            });
          },
          "capture_cube",
        ),
      );
    },
    dispose() {
      for (const unsubscribe of unsubscribes.splice(0)) unsubscribe();
    },
  };
}

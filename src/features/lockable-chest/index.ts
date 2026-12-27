import {
  PlayerPermissionLevel,
  system,
  world,
  type Block,
} from "@minecraft/server";
import type { WorldDataManager, JsonObject } from "../../core/data.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { LocalizationManager } from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";

function chest(block: Block): boolean {
  return (
    block.typeId === "minecraft:chest" ||
    block.typeId === "minecraft:trapped_chest"
  );
}
function key(block: Block): string {
  const { x, y, z } = block.location;
  return block.dimension.id + "/" + x + "," + y + "," + z;
}
function adjacent(block: Block): Block[] {
  const { x, y, z } = block.location;
  const result: Block[] = [];
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    const other = block.dimension.getBlock({ x: x + dx, y, z: z + dz });
    if (other && chest(other)) result.push(other);
  }
  return result;
}

export function lockableChest(services: {
  events: EventManager;
  worldData: WorldDataManager;
  localization: LocalizationManager;
  errors: ErrorHandler;
}): Feature {
  const removals: (() => void)[] = [];
  function read(): JsonObject | undefined {
    return services.worldData.read("chest_owners");
  }
  return {
    id: "lockable_chest",
    initialize() {
      services.localization.register("en", {
        "chest.locked": "This chest is owned by another player.",
        "chest.on": "Chest claimed.",
        "chest.off": "Chest released.",
        "chest.adjacent": "Separate adjacent chests before claiming.",
        "chest.failed": "Could not update chest ownership.",
      });
      services.localization.register("ja", {
        "chest.locked": "このチェストは他のプレイヤーが所有しています。",
        "chest.on": "チェストを所有登録しました。",
        "chest.off": "チェストの所有登録を解除しました。",
        "chest.adjacent": "隣接するチェストを離してから登録してください。",
        "chest.failed": "所有登録を更新できませんでした。",
      });
      removals.push(
        services.events.subscribe(
          world.beforeEvents.playerInteractWithBlock,
          (event) => {
            const block = event.block;
            if (!chest(block)) return;
            const player = event.player;
            const owners = read();
            if (!owners) {
              event.cancel = true;
              return;
            }
            const id = key(block);
            const owner = owners[id];
            const neighbors = adjacent(block);
            const denied = [
              owner,
              ...neighbors.map((other) => owners[key(other)]),
            ].some((value) => typeof value === "string" && value !== player.id);
            const operator =
              player.playerPermissionLevel === PlayerPermissionLevel.Operator;
            const toggle =
              player.isSneaking &&
              event.itemStack?.typeId === "openessentials:chest_key";
            if (denied && !operator) {
              event.cancel = true;
              player.sendMessage(
                services.localization.translate("chest.locked", player),
              );
              return;
            }
            if (!toggle) return;
            event.cancel = true;
            if (!event.isFirstEvent) return;
            system.run(() => {
              try {
                if (!player.isValid || !block.isValid || !chest(block)) return;
                const latest = read();
                if (!latest) return;
                const current = latest[id];
                if (
                  typeof current === "string" &&
                  current !== player.id &&
                  player.playerPermissionLevel !==
                    PlayerPermissionLevel.Operator
                )
                  return;
                if (!current && adjacent(block).length) {
                  player.sendMessage(
                    services.localization.translate("chest.adjacent", player),
                  );
                  return;
                }
                const next = { ...latest };
                if (current) delete next[id];
                else {
                  if (Object.keys(next).length >= 200) {
                    player.sendMessage(
                      services.localization.translate("chest.failed", player),
                    );
                    return;
                  }
                  next[id] = player.id;
                }
                const saved = services.worldData.write("chest_owners", next);
                player.sendMessage(
                  services.localization.translate(
                    saved
                      ? current
                        ? "chest.off"
                        : "chest.on"
                      : "chest.failed",
                    player,
                  ),
                );
              } catch (error) {
                services.errors.report("lockable_chest", "claim", error);
              }
            });
          },
          "lockable_chest",
        ),
      );
      removals.push(
        services.events.subscribe(
          world.beforeEvents.playerBreakBlock,
          (event) => {
            if (!chest(event.block)) return;
            const owner = read()?.[key(event.block)];
            if (
              typeof owner === "string" &&
              owner !== event.player.id &&
              event.player.playerPermissionLevel !==
                PlayerPermissionLevel.Operator
            )
              event.cancel = true;
          },
          "lockable_chest",
        ),
      );
      removals.push(
        services.events.subscribe(
          world.afterEvents.playerBreakBlock,
          (event) => {
            if (
              !["minecraft:chest", "minecraft:trapped_chest"].includes(
                event.brokenBlockPermutation.type.id,
              )
            )
              return;
            const owners = read();
            const id = key(event.block);
            if (owners?.[id]) {
              delete owners[id];
              services.worldData.write("chest_owners", owners);
            }
          },
          "lockable_chest",
        ),
      );
    },
    dispose() {
      for (const remove of removals.splice(0)) remove();
    },
  };
}

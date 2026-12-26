import { isFeatureItem } from "../../core/feature-item.js";
import {
  PlayerPermissionLevel,
  system,
  world,
  type TickingAreaOptions,
} from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { WorldDataManager } from "../../core/data.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { LocalizationManager } from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";

type Anchor = {
  dimension: string;
  x: number;
  z: number;
};

const limit = 16;
const dimensions = [
  "minecraft:overworld",
  "minecraft:nether",
  "minecraft:the_end",
];

function identifier(anchor: Anchor): string {
  return `openessentials:anchor_${dimensions.indexOf(anchor.dimension)}_${anchor.x}_${anchor.z}`;
}

function options(anchor: Anchor): TickingAreaOptions {
  const dimension = world.getDimension(anchor.dimension);
  return {
    dimension,
    from: { x: anchor.x * 16, y: 0, z: anchor.z * 16 },
    to: { x: anchor.x * 16 + 15, y: 0, z: anchor.z * 16 + 15 },
  };
}

export function worldAnchor(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  worldData: WorldDataManager;
  localization: LocalizationManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  let active = false;
  let busy = false;
  const owned = new Set<string>();

  function read(): Anchor[] | undefined {
    const data = services.worldData.read("world_anchors");
    if (!data) return undefined;
    if (data.anchors === undefined) return [];
    if (!Array.isArray(data.anchors) || data.anchors.length > limit)
      return undefined;
    const anchors: Anchor[] = [];
    const seen = new Set<string>();
    for (const entry of data.anchors) {
      if (
        !entry ||
        typeof entry !== "object" ||
        Array.isArray(entry) ||
        typeof entry.dimension !== "string" ||
        !dimensions.includes(entry.dimension) ||
        typeof entry.x !== "number" ||
        !Number.isSafeInteger(entry.x) ||
        Math.abs(entry.x) > 1875000 ||
        typeof entry.z !== "number" ||
        !Number.isSafeInteger(entry.z) ||
        Math.abs(entry.z) > 1875000
      )
        return undefined;
      const anchor = { dimension: entry.dimension, x: entry.x, z: entry.z };
      if (seen.has(identifier(anchor))) return undefined;
      seen.add(identifier(anchor));
      anchors.push(anchor);
    }
    return anchors;
  }

  async function restore(): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      for (const anchor of read() ?? []) {
        if (!active) break;
        const id = identifier(anchor);
        const manager = world.tickingAreaManager;
        try {
          if (!manager.hasTickingArea(id)) {
            const area = options(anchor);
            if (!manager.hasCapacity(area))
              throw new Error("Ticking area capacity exceeded");
            await manager.createTickingArea(id, area);
          }
          if (active) owned.add(id);
          else if (manager.hasTickingArea(id)) manager.removeTickingArea(id);
        } catch (error) {
          services.errors.report("world_anchor", "restore", error);
        }
      }
    } finally {
      busy = false;
    }
  }

  return {
    id: "world_anchor",
    initialize() {
      active = true;
      services.localization.register("en", {
        "anchor.on": "World Anchor enabled for this chunk.",
        "anchor.off": "World Anchor removed from this chunk.",
        "anchor.failed": "Could not update the World Anchor.",
        "anchor.limit": "World Anchor limit reached.",
        "anchor.busy": "World Anchor is busy.",
      });
      services.localization.register("ja", {
        "anchor.on": "このチャンクの保持を開始しました。",
        "anchor.off": "このチャンクの保持を解除しました。",
        "anchor.failed": "ワールドアンカーを更新できませんでした。",
        "anchor.limit": "ワールドアンカーの上限に達しました。",
        "anchor.busy": "ワールドアンカーを処理中です。",
      });
      void restore().catch((error: unknown) =>
        services.errors.report("world_anchor", "restore", error),
      );
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !player.isSneaking ||
            player.playerPermissionLevel !== PlayerPermissionLevel.Operator ||
            !isFeatureItem(
              event.itemStack?.typeId,
              "world_anchor",
              "minecraft:lodestone",
            )
          )
            return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, "world_anchor") > 0
          )
            return;
          services.cooldowns.start(player.id, "world_anchor", 20);
          const anchor = {
            dimension: player.dimension.id,
            x: Math.floor(event.block.location.x / 16),
            z: Math.floor(event.block.location.z / 16),
          };
          system.run(() => {
            void (async () => {
              if (
                !active ||
                !player.isValid ||
                player.playerPermissionLevel !== PlayerPermissionLevel.Operator
              )
                return;
              const t = (key: string) =>
                services.localization.translate("anchor." + key, player);
              if (busy) {
                player.sendMessage(t("busy"));
                return;
              }
              if (!dimensions.includes(anchor.dimension)) {
                player.sendMessage(t("failed"));
                return;
              }
              busy = true;
              try {
                const anchors = read();
                if (!anchors) throw new Error("Invalid anchor data");
                const id = identifier(anchor);
                const index = anchors.findIndex(
                  (entry) => identifier(entry) === id,
                );
                const manager = world.tickingAreaManager;
                if (index >= 0) {
                  const remaining = anchors.filter((_, i) => i !== index);
                  if (
                    !services.worldData.write("world_anchors", {
                      anchors: remaining,
                    })
                  ) {
                    throw new Error("Could not save anchors");
                  }
                  try {
                    if (manager.hasTickingArea(id))
                      manager.removeTickingArea(id);
                  } catch (error) {
                    services.worldData.write("world_anchors", { anchors });
                    throw error;
                  }
                  owned.delete(id);
                  if (player.isValid) player.sendMessage(t("off"));
                } else {
                  if (
                    anchors.length >= limit ||
                    !manager.hasCapacity(options(anchor))
                  ) {
                    player.sendMessage(t("limit"));
                    return;
                  }
                  if (manager.hasTickingArea(id))
                    throw new Error("Anchor already exists");
                  await manager.createTickingArea(id, options(anchor));
                  if (
                    !active ||
                    !services.worldData.write("world_anchors", {
                      anchors: [...anchors, anchor],
                    })
                  ) {
                    if (manager.hasTickingArea(id))
                      manager.removeTickingArea(id);
                    throw new Error("Could not save anchor");
                  }
                  owned.add(id);
                  if (player.isValid) player.sendMessage(t("on"));
                }
              } catch (error) {
                services.errors.report("world_anchor", "toggle", error);
                if (player.isValid) player.sendMessage(t("failed"));
              } finally {
                busy = false;
              }
            })().catch((error: unknown) =>
              services.errors.report("world_anchor", "interaction", error),
            );
          });
        },
        "world_anchor",
      );
    },
    dispose() {
      active = false;
      unsubscribe?.();
      unsubscribe = undefined;
      for (const id of owned) {
        try {
          const manager = world.tickingAreaManager;
          if (manager.hasTickingArea(id)) manager.removeTickingArea(id);
        } catch (error) {
          services.errors.report("world_anchor", "dispose", error);
        }
      }
      owned.clear();
    },
  };
}

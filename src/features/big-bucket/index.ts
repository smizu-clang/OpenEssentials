import {
  BlockPermutation,
  Direction,
  GameMode,
  system,
  world,
} from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { PlayerDataManager } from "../../core/data.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import {
  fillTemplate,
  type LocalizationManager,
} from "../../core/localization.js";
import type { Feature } from "../../core/registry.js";
import { emptyBucket, fillBucket, readBucket, type Fluid } from "./storage.js";

export function bigBucket(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  playerData: PlayerDataManager;
  localization: LocalizationManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "big_bucket",
    initialize() {
      services.localization.register("en", {
        "bucket.amount": "Big bucket: {amount}/16 ({fluid})",
        "bucket.full": "Cannot transfer this fluid.",
      });
      services.localization.register("ja", {
        "bucket.amount": "大型バケツ: {amount}/16 ({fluid})",
        "bucket.full": "この液体は移動できません。",
      });
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !player.isSneaking ||
            event.itemStack?.typeId !== "minecraft:bucket"
          )
            return;
          const mode = player.getGameMode();
          if (mode !== GameMode.Survival && mode !== GameMode.Creative) return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, "big_bucket") > 0
          )
            return;
          services.cooldowns.start(player.id, "big_bucket", 10);
          const { x, y, z } = event.block.location;
          const dimension = event.block.dimension;
          const face = event.blockFace;
          system.run(() => {
            try {
              if (!player.isValid || player.dimension.id !== dimension.id)
                return;
              const block = dimension.getBlock({ x, y, z });
              const bucket = readBucket(
                services.playerData.read(player, "big_bucket"),
              );
              if (!block || !bucket) return;
              const t = (key: string) =>
                services.localization.translate(`bucket.${key}`, player);
              const type = block.typeId;
              if (type === "minecraft:water" || type === "minecraft:lava") {
                if (block.permutation.getAllStates().liquid_depth !== 0) return;
                const next = fillBucket(bucket, type as Fluid);
                if (!next) {
                  player.sendMessage(t("full"));
                  return;
                }
                if (
                  !services.playerData.write(player, "big_bucket", { ...next })
                )
                  return;
                try {
                  block.setType("minecraft:air");
                } catch (error) {
                  services.playerData.write(player, "big_bucket", {
                    ...bucket,
                  });
                  throw error;
                }
                player.sendMessage(
                  fillTemplate(t("amount"), {
                    amount: String(next.amount),
                    fluid: type,
                  }),
                );
                return;
              }
              const offsets = new Map<
                Direction,
                { x: number; y: number; z: number }
              >([
                [Direction.Up, { x: 0, y: 1, z: 0 }],
                [Direction.Down, { x: 0, y: -1, z: 0 }],
                [Direction.North, { x: 0, y: 0, z: -1 }],
                [Direction.South, { x: 0, y: 0, z: 1 }],
                [Direction.East, { x: 1, y: 0, z: 0 }],
                [Direction.West, { x: -1, y: 0, z: 0 }],
              ]);
              const offset = offsets.get(face);
              const next = emptyBucket(bucket);
              if (!offset || !next || !bucket.fluid) {
                player.sendMessage(t("full"));
                return;
              }
              const target = dimension.getBlock({
                x: x + offset.x,
                y: y + offset.y,
                z: z + offset.z,
              });
              if (!target?.isAir) return;
              const liquid = BlockPermutation.resolve(bucket.fluid);
              if (!services.playerData.write(player, "big_bucket", { ...next }))
                return;
              try {
                target.setPermutation(liquid);
              } catch (error) {
                services.playerData.write(player, "big_bucket", { ...bucket });
                throw error;
              }
              player.sendMessage(
                fillTemplate(t("amount"), {
                  amount: String(next.amount),
                  fluid: next.fluid ?? "-",
                }),
              );
            } catch (error) {
              services.errors.report("big_bucket", "transfer", error);
            }
          });
        },
        "big_bucket",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

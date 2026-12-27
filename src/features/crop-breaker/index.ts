import {
  EntityEquippableComponent,
  EquipmentSlot,
  GameMode,
  ItemDurabilityComponent,
  ItemEnchantableComponent,
  ItemStack,
  system,
  world,
} from "@minecraft/server";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { Feature, FeatureRegistry } from "../../core/registry.js";
import { matureCrop } from "../auto-replant/crops.js";
import { replantCrop } from "../auto-replant/plant.js";
import { neighbors, withinRange } from "../connected-breaker/positions.js";

export function cropBreaker(services: {
  events: EventManager;
  errors: ErrorHandler;
  features: FeatureRegistry;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  const jobs = new Set<number>();
  const hoe = (id: string) =>
    /^minecraft:(wooden|stone|iron|golden|gold|diamond|netherite)_hoe$/.test(
      id,
    );
  return {
    id: "crop_breaker",
    initialize() {
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerBreakBlock,
        (event) => {
          const player = event.player;
          const permutation = event.brokenBlockPermutation;
          const type = permutation.type.id;
          if (
            !player.isSneaking ||
            player.getGameMode() !== GameMode.Survival ||
            !hoe(event.itemStackBeforeBreak?.typeId ?? "") ||
            !matureCrop(type, permutation.getState("growth"))
          )
            return;
          const origin = { ...event.block.location };
          const dimension = event.dimension;
          let job = 0;
          const run = function* (): Generator<void, void, void> {
            try {
              const queue = neighbors(origin);
              const seen = new Set([`${origin.x},${origin.y},${origin.z}`]);
              let count = 0;
              while (queue.length && count < 16) {
                if (
                  !player.isValid ||
                  player.dimension.id !== dimension.id ||
                  player.getGameMode() !== GameMode.Survival
                )
                  return;
                const location = player.location;
                if (
                  Math.hypot(
                    location.x - origin.x,
                    location.y - origin.y,
                    location.z - origin.z,
                  ) > 12
                )
                  return;
                const p = queue.shift();
                if (!p || !withinRange(origin, p, 4)) continue;
                const key = `${p.x},${p.y},${p.z}`;
                if (seen.has(key)) continue;
                seen.add(key);
                const block = dimension.getBlock(p);
                if (!block || block.typeId !== type) continue;
                const states = block.permutation.getAllStates();
                const rule = matureCrop(type, states.growth);
                if (!rule) continue;
                const equipment = player.getComponent(
                  EntityEquippableComponent.componentId,
                ) as EntityEquippableComponent | undefined;
                const tool = equipment?.getEquipment(EquipmentSlot.Mainhand);
                if (!equipment || !tool || !hoe(tool.typeId)) return;
                const durability = tool.getComponent(
                  ItemDurabilityComponent.componentId,
                ) as ItemDurabilityComponent | undefined;
                if (!durability) return;
                const enchant = tool.getComponent(
                  ItemEnchantableComponent.componentId,
                ) as ItemEnchantableComponent | undefined;
                const unbreaking =
                  enchant?.getEnchantment("unbreaking")?.level ?? 0;
                let exhausted = false;
                if (
                  !durability.unbreakable &&
                  Math.random() < 1 / (1 + unbreaking)
                ) {
                  exhausted = durability.damage + 1 >= durability.maxDurability;
                  if (!exhausted) durability.damage++;
                  if (
                    !equipment.setEquipment(
                      EquipmentSlot.Mainhand,
                      exhausted ? undefined : tool,
                    )
                  )
                    return;
                }
                block.setType("minecraft:air");
                const dropAt = { x: p.x + 0.5, y: p.y + 0.5, z: p.z + 0.5 };
                const fortune = Math.max(
                  0,
                  Math.min(3, enchant?.getEnchantment("fortune")?.level ?? 0),
                );
                if (
                  type === "minecraft:wheat" ||
                  type === "minecraft:beetroot"
                ) {
                  const product =
                    type === "minecraft:wheat"
                      ? "minecraft:wheat"
                      : "minecraft:beetroot";
                  dimension.spawnItem(new ItemStack(product, 1), dropAt);
                  const seeds =
                    Math.floor(Math.random() * 4) +
                    (fortune ? Math.floor(Math.random() * (fortune + 1)) : 0);
                  if (seeds)
                    dimension.spawnItem(
                      new ItemStack(rule.seed, seeds),
                      dropAt,
                    );
                } else {
                  const amount =
                    2 +
                    Math.floor(Math.random() * 3) +
                    (fortune ? Math.floor(Math.random() * (fortune + 1)) : 0);
                  dimension.spawnItem(new ItemStack(rule.seed, amount), dropAt);
                }
                if (services.features.state("auto_replant") === "active")
                  replantCrop(player, dimension, p, type, states);
                count++;
                queue.push(...neighbors(p));
                if (exhausted) return;
                yield;
              }
            } catch (error) {
              services.errors.report("crop_breaker", "harvest", error);
            } finally {
              jobs.delete(job);
            }
          };
          job = system.runJob(run());
          jobs.add(job);
        },
        "crop_breaker",
      );
    },
    dispose() {
      unsubscribe?.();
      for (const job of jobs) system.clearJob(job);
      jobs.clear();
    },
  };
}

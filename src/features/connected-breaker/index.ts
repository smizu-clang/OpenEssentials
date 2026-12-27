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
import type { Feature } from "../../core/registry.js";
import { neighbors, withinRange } from "./positions.js";

export function connectedBreaker(
  config: {
    id: string;
    matches(type: string): boolean;
    tool(type: string): boolean;
    drop(type: string, silkTouch: boolean): string;
    amount?(type: string, silkTouch: boolean, fortune: number): number;
    canHarvest?(type: string, tool: string): boolean;
  },
  services: { events: EventManager; errors: ErrorHandler },
): Feature {
  let unsubscribe: (() => void) | undefined;
  const jobs = new Set<number>();
  return {
    id: config.id,
    initialize() {
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerBreakBlock,
        (event) => {
          const player = event.player;
          const type = event.brokenBlockPermutation.type.id;
          if (
            !player.isSneaking ||
            player.getGameMode() !== GameMode.Survival ||
            !config.matches(type) ||
            !event.itemStackBeforeBreak ||
            !config.tool(event.itemStackBeforeBreak.typeId)
          )
            return;
          const { x, y, z } = event.block.location;
          const origin = { x, y, z };
          const dimension = event.dimension;
          let job = 0;
          const run = function* (): Generator<void, void, void> {
            try {
              const queue = neighbors(origin);
              const seen = new Set([`${x},${y},${z}`]);
              let count = 0;
              while (queue.length && count < 16) {
                if (
                  !player.isValid ||
                  player.getGameMode() !== GameMode.Survival ||
                  player.dimension.id !== dimension.id
                )
                  return;
                const location = player.location;
                if (
                  Math.hypot(location.x - x, location.y - y, location.z - z) >
                  12
                )
                  return;
                const position = queue.shift();
                if (!position || !withinRange(origin, position, 4)) continue;
                const key = `${position.x},${position.y},${position.z}`;
                if (seen.has(key)) continue;
                seen.add(key);
                let block;
                try {
                  block = dimension.getBlock(position);
                } catch {
                  continue;
                }
                if (!block || block.typeId !== type) continue;
                const equipment = player.getComponent(
                  EntityEquippableComponent.componentId,
                ) as EntityEquippableComponent | undefined;
                const tool = equipment?.getEquipment(EquipmentSlot.Mainhand);
                if (!equipment || !tool || !config.tool(tool.typeId)) return;
                const durability = tool.getComponent(
                  ItemDurabilityComponent.componentId,
                ) as ItemDurabilityComponent | undefined;
                if (!durability) return;
                const enchantments = tool.getComponent(
                  ItemEnchantableComponent.componentId,
                ) as ItemEnchantableComponent | undefined;
                const unbreaking =
                  enchantments?.getEnchantment("unbreaking")?.level ?? 0;
                const silk =
                  (enchantments?.getEnchantment("silk_touch")?.level ?? 0) > 0;
                if (config.canHarvest && !config.canHarvest(type, tool.typeId))
                  return;
                const drop = new ItemStack(
                  config.drop(type, silk),
                  config.amount?.(
                    type,
                    silk,
                    enchantments?.getEnchantment("fortune")?.level ?? 0,
                  ) ?? 1,
                );
                let exhausted = false;
                if (
                  !durability.unbreakable &&
                  Math.random() < 1 / (1 + unbreaking)
                ) {
                  const damage = durability.damage + 1;
                  exhausted = damage >= durability.maxDurability;
                  if (!exhausted) durability.damage = damage;
                  if (
                    !equipment.setEquipment(
                      EquipmentSlot.Mainhand,
                      exhausted ? undefined : tool,
                    )
                  )
                    return;
                }
                block.setType("minecraft:air");
                dimension.spawnItem(drop, {
                  x: position.x + 0.5,
                  y: position.y + 0.5,
                  z: position.z + 0.5,
                });
                count++;
                queue.push(...neighbors(position));
                if (exhausted) return;
                yield;
              }
            } catch (error) {
              services.errors.report(config.id, "harvest", error);
            } finally {
              jobs.delete(job);
            }
          };
          job = system.runJob(run());
          jobs.add(job);
        },
        config.id,
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
      for (const job of jobs) system.clearJob(job);
      jobs.clear();
    },
  };
}

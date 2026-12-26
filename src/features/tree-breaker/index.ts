import {
  EntityEquippableComponent,
  EquipmentSlot,
  GameMode,
  ItemDurabilityComponent,
  ItemEnchantableComponent,
  ItemStack,
  system,
  world,
  type Player,
  type Dimension,
} from "@minecraft/server";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import type { Feature } from "../../core/registry.js";
import { featureSetting, type SettingsManager } from "../../core/settings.js";
import { isAxe, isTreeLog, logColumn, type Position } from "./column.js";

export const treeLimit = featureSetting(
  "tree_breaker",
  "limit",
  16,
  (value): value is number =>
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 32,
);

export function treeBreaker(services: {
  events: EventManager;
  settings: SettingsManager;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  const jobs = new Set<number>();

  function* harvest(
    player: Player,
    dimension: Dimension,
    origin: Position,
    type: string,
    limit: number,
  ): Generator<void, void, void> {
    const positions = logColumn(
      origin,
      type,
      limit,
      (position) => dimension.getBlock(position)?.typeId,
    );
    for (const position of positions) {
      if (
        !player.isValid ||
        player.getGameMode() !== GameMode.Survival ||
        player.dimension.id !== dimension.id
      )
        return;
      const location = player.location;
      if (
        (location.x - origin.x) ** 2 +
          (location.y - origin.y) ** 2 +
          (location.z - origin.z) ** 2 >
        144
      )
        return;
      const equipment = player.getComponent(
        EntityEquippableComponent.componentId,
      ) as EntityEquippableComponent | undefined;
      const axe = equipment?.getEquipment(EquipmentSlot.Mainhand);
      if (!equipment || !axe || !isAxe(axe.typeId)) return;
      const durability = axe.getComponent(
        ItemDurabilityComponent.componentId,
      ) as ItemDurabilityComponent | undefined;
      if (!durability) return;
      const enchantable = axe.getComponent(
        ItemEnchantableComponent.componentId,
      ) as ItemEnchantableComponent | undefined;
      const unbreaking = enchantable?.getEnchantment("unbreaking")?.level ?? 0;
      const block = dimension.getBlock(position);
      if (!block || block.typeId !== type) return;
      const drop = new ItemStack(type, 1);
      let exhausted = false;
      if (!durability.unbreakable && Math.random() < 1 / (1 + unbreaking)) {
        const damage = durability.damage + 1;
        exhausted = damage >= durability.maxDurability;
        if (!exhausted) durability.damage = damage;
        if (
          !equipment.setEquipment(
            EquipmentSlot.Mainhand,
            exhausted ? undefined : axe,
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
      if (exhausted) return;
      yield;
    }
  }

  return {
    id: "tree_breaker",
    initialize() {
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerBreakBlock,
        (event) => {
          const player = event.player;
          const type = event.brokenBlockPermutation.type.id;
          if (
            !isTreeLog(type) ||
            !player.isSneaking ||
            player.getGameMode() !== GameMode.Survival ||
            !event.itemStackBeforeBreak ||
            !isAxe(event.itemStackBeforeBreak.typeId)
          )
            return;
          const origin = { ...event.block.location };
          const dimension = event.dimension;
          const limit = services.settings.get(treeLimit);
          let job = 0;
          const run = function* (): Generator<void, void, void> {
            try {
              yield* harvest(player, dimension, origin, type, limit);
            } catch (error) {
              services.errors.report("tree_breaker", "harvest", error);
            } finally {
              jobs.delete(job);
            }
          };
          job = system.runJob(run());
          jobs.add(job);
        },
        "tree_breaker",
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

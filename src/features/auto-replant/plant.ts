import {
  BlockPermutation,
  EntityInventoryComponent,
  type Dimension,
  type Player,
  type Vector3,
} from "@minecraft/server";
import { matureCrop } from "./crops.js";

export function replantCrop(
  player: Player,
  dimension: Dimension,
  position: Vector3,
  type: string,
  states: Record<string, boolean | number | string>,
): boolean {
  const rule = matureCrop(type, states.growth);
  if (!rule || !player.isValid || player.dimension.id !== dimension.id)
    return false;
  const block = dimension.getBlock(position);
  const below = dimension.getBlock({ ...position, y: position.y - 1 });
  if (!block?.isAir || below?.typeId !== "minecraft:farmland") return false;
  const inventory = (
    player.getComponent(EntityInventoryComponent.componentId) as
      EntityInventoryComponent | undefined
  )?.container;
  if (!inventory) return false;
  for (let slot = 0; slot < inventory.size; slot++) {
    const seed = inventory.getItem(slot);
    if (
      !seed ||
      seed.typeId !== rule.seed ||
      seed.nameTag ||
      seed.getLore().length
    )
      continue;
    const planted = BlockPermutation.resolve<string>(type, {
      ...states,
      growth: 0,
    });
    const original = seed.clone();
    if (seed.amount === 1) inventory.setItem(slot);
    else {
      seed.amount--;
      inventory.setItem(slot, seed);
    }
    try {
      block.setPermutation(planted);
    } catch (error) {
      inventory.setItem(slot, original);
      throw error;
    }
    return true;
  }
  return false;
}

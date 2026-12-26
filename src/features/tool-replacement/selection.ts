import { paxelTier } from "../../core/mining-tool.js";
export function isMiningTool(type: string): boolean {
  return (
    paxelTier(type) !== undefined ||
    /^minecraft:(wooden|stone|iron|golden|gold|diamond|netherite)_(pickaxe|shovel|hoe)$/.test(
      type,
    ) ||
    type === "minecraft:shears"
  );
}

export function replacementSlot(
  type: string,
  selected: number,
  size: number,
  readType: (slot: number) => string | undefined,
): number | undefined {
  if (!isMiningTool(type) || readType(selected) !== undefined) return undefined;
  for (let slot = 0; slot < size; slot++) {
    if (slot !== selected && readType(slot) === type) return slot;
  }
  return undefined;
}

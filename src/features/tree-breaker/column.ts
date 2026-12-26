import { paxelTier } from "../../core/mining-tool.js";
export interface Position {
  x: number;
  y: number;
  z: number;
}

const logs = new Set([
  "minecraft:oak_log",
  "minecraft:spruce_log",
  "minecraft:birch_log",
  "minecraft:jungle_log",
  "minecraft:acacia_log",
  "minecraft:dark_oak_log",
  "minecraft:mangrove_log",
  "minecraft:cherry_log",
  "minecraft:pale_oak_log",
]);

export function isTreeLog(type: string): boolean {
  return logs.has(type);
}

export function* logColumn(
  origin: Position,
  type: string,
  limit: number,
  read: (position: Position) => string | undefined,
): Generator<Position> {
  if (!isTreeLog(type) || !Number.isInteger(limit) || limit < 1 || limit > 32)
    return;
  for (let offset = 1; offset <= limit; offset++) {
    const position = { x: origin.x, y: origin.y + offset, z: origin.z };
    if (read(position) !== type) return;
    yield position;
  }
}

export function isAxe(type: string): boolean {
  return (
    paxelTier(type) !== undefined ||
    /^minecraft:(wooden|stone|iron|golden|gold|diamond|netherite)_axe$/.test(
      type,
    )
  );
}

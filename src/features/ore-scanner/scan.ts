export interface Position {
  x: number;
  y: number;
  z: number;
}

const ores = new Set([
  "minecraft:coal_ore",
  "minecraft:deepslate_coal_ore",
  "minecraft:iron_ore",
  "minecraft:deepslate_iron_ore",
  "minecraft:copper_ore",
  "minecraft:deepslate_copper_ore",
  "minecraft:gold_ore",
  "minecraft:deepslate_gold_ore",
  "minecraft:redstone_ore",
  "minecraft:deepslate_redstone_ore",
  "minecraft:lapis_ore",
  "minecraft:deepslate_lapis_ore",
  "minecraft:diamond_ore",
  "minecraft:deepslate_diamond_ore",
  "minecraft:emerald_ore",
  "minecraft:deepslate_emerald_ore",
  "minecraft:nether_gold_ore",
  "minecraft:quartz_ore",
  "minecraft:ancient_debris",
]);

export function isOre(type: string): boolean {
  return ores.has(type);
}

export function* scanPositions(
  center: Position,
  radius: number,
): Generator<Position> {
  if (!Number.isInteger(radius) || radius < 1 || radius > 4) return;
  for (let x = -radius; x <= radius; x++)
    for (let y = -radius; y <= radius; y++)
      for (let z = -radius; z <= radius; z++)
        yield { x: center.x + x, y: center.y + y, z: center.z + z };
}

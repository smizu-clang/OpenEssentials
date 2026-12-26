const stages = [
  "minecraft:copper_block",
  "minecraft:exposed_copper",
  "minecraft:weathered_copper",
  "minecraft:oxidized_copper",
];

export function oxidized(type: string): string | undefined {
  const index = stages.indexOf(type);
  return index < 0 ? undefined : stages[index + 1];
}

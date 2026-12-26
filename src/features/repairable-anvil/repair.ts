export function repairedAnvil(type: string): string | undefined {
  if (type === "minecraft:damaged_anvil") return "minecraft:chipped_anvil";
  if (type === "minecraft:chipped_anvil") return "minecraft:anvil";
  return undefined;
}

export function repairedDamage(
  type: string,
  damage: unknown,
): number | undefined {
  if (
    type !== "minecraft:anvil" ||
    typeof damage !== "number" ||
    !Number.isInteger(damage) ||
    damage < 1 ||
    damage > 2
  )
    return undefined;
  return damage - 1;
}

export interface CropRule {
  seed: string;
  growth: number;
}

const crops: Record<string, CropRule> = {
  "minecraft:wheat": { seed: "minecraft:wheat_seeds", growth: 7 },
  "minecraft:carrots": { seed: "minecraft:carrot", growth: 7 },
  "minecraft:potatoes": { seed: "minecraft:potato", growth: 7 },
  "minecraft:beetroot": { seed: "minecraft:beetroot_seeds", growth: 7 },
};

export function matureCrop(
  type: string,
  growth: unknown,
): CropRule | undefined {
  const rule = crops[type];
  return rule && growth === rule.growth ? rule : undefined;
}

import { paxelTier } from "../../core/mining-tool.js";
interface OreRule {
  drop: string;
  tier: number;
  amount: number;
}

const rules = new Map<string, OreRule>();
for (const [ore, drop, tier, amount] of [
  ["coal", "coal", 0, 1],
  ["iron", "raw_iron", 1, 1],
  ["copper", "raw_copper", 1, 2],
  ["gold", "raw_gold", 2, 1],
  ["redstone", "redstone", 2, 4],
  ["lapis", "lapis_lazuli", 1, 4],
  ["diamond", "diamond", 2, 1],
  ["emerald", "emerald", 2, 1],
] as const) {
  const rule = { drop: `minecraft:${drop}`, tier, amount };
  rules.set(`minecraft:${ore}_ore`, rule);
  rules.set(`minecraft:deepslate_${ore}_ore`, rule);
}
rules.set("minecraft:nether_gold_ore", {
  drop: "minecraft:gold_nugget",
  tier: 0,
  amount: 2,
});
rules.set("minecraft:quartz_ore", {
  drop: "minecraft:quartz",
  tier: 0,
  amount: 1,
});
rules.set("minecraft:ancient_debris", {
  drop: "minecraft:ancient_debris",
  tier: 3,
  amount: 1,
});

const tiers: Record<string, number> = {
  wooden: 0,
  gold: 0,
  golden: 0,
  stone: 1,
  iron: 2,
  diamond: 3,
  netherite: 3,
};

export function isOreTarget(type: string): boolean {
  return rules.has(type);
}

export function canHarvest(type: string, tool: string): boolean {
  const rule = rules.get(type);
  const match = /^minecraft:([a-z]+)_pickaxe$/.exec(tool);
  const paxel = paxelTier(tool);
  const tier = paxel
    ? tiers[paxel]
    : match?.[1] === undefined
      ? undefined
      : tiers[match[1]];
  return rule !== undefined && tier !== undefined && tier >= rule.tier;
}

export function oreDrop(type: string, silk: boolean): string {
  return silk ? type : (rules.get(type)?.drop ?? type);
}

export function oreAmount(
  type: string,
  silk: boolean,
  fortune = 0,
  random = Math.random,
): number {
  if (silk) return 1;
  const base = rules.get(type)?.amount ?? 1;
  const level = Math.max(0, Math.min(3, Math.floor(fortune)));
  if (!level) return base;
  if (
    type.includes("iron_ore") ||
    type.includes("copper_ore") ||
    type.includes("gold_ore") ||
    type.includes("diamond_ore") ||
    type.includes("emerald_ore") ||
    type.includes("coal_ore") ||
    type === "minecraft:quartz_ore"
  ) {
    return base * (1 + Math.max(0, Math.floor(random() * (level + 2)) - 1));
  }
  if (type.includes("redstone_ore") || type.includes("lapis_ore"))
    return base + Math.floor(random() * (level + 1));
  return base;
}

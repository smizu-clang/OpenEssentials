import { paxelTier } from "../../core/mining-tool.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import { connectedBreaker } from "../connected-breaker/index.js";

const stones = new Set([
  "minecraft:stone",
  "minecraft:deepslate",
  "minecraft:granite",
  "minecraft:diorite",
  "minecraft:andesite",
]);

export function stoneDrop(type: string, silkTouch: boolean): string {
  if (!silkTouch && type === "minecraft:stone") return "minecraft:cobblestone";
  if (!silkTouch && type === "minecraft:deepslate")
    return "minecraft:cobbled_deepslate";
  return type;
}

export function stoneBreaker(services: {
  events: EventManager;
  errors: ErrorHandler;
}) {
  return connectedBreaker(
    {
      id: "stone_breaker",
      matches: (type) => stones.has(type),
      tool: (type) =>
        paxelTier(type) !== undefined ||
        /^minecraft:(wooden|stone|iron|golden|gold|diamond|netherite)_pickaxe$/.test(
          type,
        ),
      drop: stoneDrop,
    },
    services,
  );
}

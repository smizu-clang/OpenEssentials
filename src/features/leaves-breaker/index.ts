import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import { connectedBreaker } from "../connected-breaker/index.js";

const leaves = new Set([
  "minecraft:oak_leaves",
  "minecraft:spruce_leaves",
  "minecraft:birch_leaves",
  "minecraft:jungle_leaves",
  "minecraft:acacia_leaves",
  "minecraft:dark_oak_leaves",
  "minecraft:mangrove_leaves",
  "minecraft:cherry_leaves",
  "minecraft:azalea_leaves",
  "minecraft:azalea_leaves_flowered",
  "minecraft:pale_oak_leaves",
]);

export function isLeaves(type: string): boolean {
  return leaves.has(type);
}

export function leavesBreaker(services: {
  events: EventManager;
  errors: ErrorHandler;
}) {
  return connectedBreaker(
    {
      id: "leaves_breaker",
      matches: isLeaves,
      tool: (type) => type === "minecraft:shears",
      drop: (type) => type,
    },
    services,
  );
}

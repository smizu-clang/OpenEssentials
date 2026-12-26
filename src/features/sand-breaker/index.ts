import { paxelTier } from "../../core/mining-tool.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import { connectedBreaker } from "../connected-breaker/index.js";

export function sandBreaker(services: {
  events: EventManager;
  errors: ErrorHandler;
}) {
  return connectedBreaker(
    {
      id: "sand_breaker",
      matches: (type) =>
        type === "minecraft:sand" || type === "minecraft:red_sand",
      tool: (type) =>
        paxelTier(type) !== undefined ||
        /^minecraft:(wooden|stone|iron|golden|gold|diamond|netherite)_shovel$/.test(
          type,
        ),
      drop: (type) => type,
    },
    services,
  );
}

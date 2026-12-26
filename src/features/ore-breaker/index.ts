import { paxelTier } from "../../core/mining-tool.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import { connectedBreaker } from "../connected-breaker/index.js";
import { canHarvest, isOreTarget, oreAmount, oreDrop } from "./ores.js";

export function oreBreaker(services: {
  events: EventManager;
  errors: ErrorHandler;
}) {
  return connectedBreaker(
    {
      id: "ore_breaker",
      matches: isOreTarget,
      tool: (type) =>
        paxelTier(type) !== undefined ||
        /^minecraft:(wooden|stone|iron|golden|gold|diamond|netherite)_pickaxe$/.test(
          type,
        ),
      canHarvest,
      drop: oreDrop,
      amount: oreAmount,
    },
    services,
  );
}

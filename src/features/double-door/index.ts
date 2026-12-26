import { BlockPermutation, world, type Block } from "@minecraft/server";
import type { EventManager } from "../../core/events.js";
import type { Feature } from "../../core/registry.js";
import { isDoor, isPair } from "./pair.js";

function lower(block: Block): Block | undefined {
  const states = block.permutation.getAllStates();
  if (states.upper_block_bit !== true) return block;
  const { x, y, z } = block.location;
  const below = block.dimension.getBlock({ x, y: y - 1, z });
  return below?.typeId === block.typeId ? below : undefined;
}

function setOpen(block: Block, open: boolean): void {
  const states = block.permutation.getAllStates();
  block.setPermutation(
    BlockPermutation.resolve<string>(block.typeId, {
      ...states,
      open_bit: open,
    }),
  );
}

export function doubleDoor(services: { events: EventManager }): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "double_door_opening",
    initialize() {
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerInteractWithBlock,
        (event) => {
          if (!event.isFirstEvent || !isDoor(event.block.typeId)) return;
          const first = lower(event.block);
          if (!first) return;
          const states = first.permutation.getAllStates();
          if (typeof states.open_bit !== "boolean") return;
          const { x, y, z } = first.location;
          const dimension = first.dimension;
          const candidates: Block[] = [];
          for (const position of [
            { x: x + 1, y, z },
            { x: x - 1, y, z },
            { x, y, z: z + 1 },
            { x, y, z: z - 1 },
          ]) {
            const block = dimension.getBlock(position);
            if (
              block?.typeId === first.typeId &&
              isPair(states, block.permutation.getAllStates())
            )
              candidates.push(block);
          }
          if (candidates.length !== 1) return;
          const second = candidates[0];
          if (!second) return;
          const upper = dimension.getBlock({
            x: second.location.x,
            y: y + 1,
            z: second.location.z,
          });
          if (
            !upper ||
            upper.typeId !== second.typeId ||
            upper.permutation.getAllStates().upper_block_bit !== true
          )
            return;
          setOpen(second, states.open_bit);
          setOpen(upper, states.open_bit);
        },
        "double_door_opening",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

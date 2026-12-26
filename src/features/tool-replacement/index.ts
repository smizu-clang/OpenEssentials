import { EntityInventoryComponent, world } from "@minecraft/server";
import type { EventManager } from "../../core/events.js";
import type { Feature } from "../../core/registry.js";
import { replacementSlot } from "./selection.js";

export function toolReplacement(services: { events: EventManager }): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "tool_replacement",
    initialize() {
      unsubscribe = services.events.subscribe(
        world.afterEvents.playerBreakBlock,
        (event) => {
          const before = event.itemStackBeforeBreak;
          if (!before || event.itemStackAfterBreak) return;
          const player = event.player;
          const inventory = player.getComponent(
            EntityInventoryComponent.componentId,
          ) as EntityInventoryComponent | undefined;
          if (!inventory) return;
          const container = inventory.container;
          const selected = player.selectedSlotIndex;
          const slot = replacementSlot(
            before.typeId,
            selected,
            container.size,
            (index) => container.getItem(index)?.typeId,
          );
          if (slot !== undefined)
            container.swapItems(selected, slot, container);
        },
        "tool_replacement",
      );
    },
    dispose() {
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

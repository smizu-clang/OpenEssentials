
import { world } from "@minecraft/server";

export const OPEN_ESSENTIALS_VERSION = "0.1.0";

export function initialize(): void {
  console.log(
    `OpenEssentials v${OPEN_ESSENTIALS_VERSION} initialized.`,
  );

  world.afterEvents.worldLoad.subscribe(() => {
    console.log("OpenEssentials world loaded.");
  });
}

initialize();

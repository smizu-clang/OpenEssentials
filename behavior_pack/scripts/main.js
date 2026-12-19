// src/core/index.ts
import { world } from "@minecraft/server";
var OPEN_ESSENTIALS_VERSION = "0.1.0";
function initialize() {
  console.log(
    `OpenEssentials v${OPEN_ESSENTIALS_VERSION} initialized.`
  );
  world.afterEvents.worldLoad.subscribe(() => {
    console.log("OpenEssentials world loaded.");
  });
}
initialize();
export {
  OPEN_ESSENTIALS_VERSION,
  initialize
};

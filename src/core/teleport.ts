import { world, type Player } from "@minecraft/server";
import type { SavedLocation } from "./location.js";

export function teleportTo(player: Player, location: SavedLocation): boolean {
  try {
    const dimension = world.getDimension(location.dimension);
    const floor = dimension.getBlock({
      x: Math.floor(location.x),
      y: Math.floor(location.y - 0.1),
      z: Math.floor(location.z),
    });
    if (!floor || floor.isAir || floor.isLiquid) return false;
    return player.tryTeleport(
      { x: location.x, y: location.y, z: location.z },
      {
        dimension,
        checkForBlocks: true,
        forceProvidedPositionOnDimensionChange: true,
      },
    );
  } catch {
    return false;
  }
}

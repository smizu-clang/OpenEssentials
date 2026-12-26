import type { JsonObject } from "../../core/data.js";

export interface SavedLocation {
  dimension: string;
  x: number;
  y: number;
  z: number;
}

export function parseLocation(data: unknown): SavedLocation | undefined {
  if (typeof data !== "object" || data === null) return undefined;
  const value = data as Partial<SavedLocation>;
  if (
    typeof value.dimension !== "string" ||
    value.dimension.length === 0 ||
    typeof value.x !== "number" ||
    !Number.isFinite(value.x) ||
    typeof value.y !== "number" ||
    !Number.isFinite(value.y) ||
    typeof value.z !== "number" ||
    !Number.isFinite(value.z)
  )
    return undefined;
  return { dimension: value.dimension, x: value.x, y: value.y, z: value.z };
}

export function locationRecord(location: SavedLocation): JsonObject {
  return {
    dimension: location.dimension,
    x: location.x,
    y: location.y,
    z: location.z,
  };
}

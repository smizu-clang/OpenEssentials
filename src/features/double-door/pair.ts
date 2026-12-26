export type States = Record<string, boolean | number | string>;

export function isDoor(type: string): boolean {
  return (
    type.startsWith("minecraft:") &&
    type.endsWith("_door") &&
    !type.includes("iron")
  );
}

export function isPair(first: States, second: States): boolean {
  return (
    typeof first.open_bit === "boolean" &&
    typeof second.open_bit === "boolean" &&
    first.direction !== undefined &&
    first.direction === second.direction &&
    typeof first.door_hinge_bit === "boolean" &&
    typeof second.door_hinge_bit === "boolean" &&
    first.door_hinge_bit !== second.door_hinge_bit &&
    first.upper_block_bit === false &&
    second.upper_block_bit === false
  );
}

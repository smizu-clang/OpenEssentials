export interface Offset {
  x: number;
  z: number;
}

export function circleOffsets(radius: number): Offset[] {
  if (!Number.isInteger(radius) || radius < 1 || radius > 16) return [];
  const points = new Map<string, Offset>();
  let x = radius;
  let z = 0;
  let error = 1 - radius;
  while (x >= z) {
    for (const [dx, dz] of [
      [x, z],
      [z, x],
      [-z, x],
      [-x, z],
      [-x, -z],
      [-z, -x],
      [z, -x],
      [x, -z],
    ]) {
      if (dx === undefined || dz === undefined) continue;
      points.set(`${dx},${dz}`, { x: dx, z: dz });
    }
    z++;
    if (error < 0) error += 2 * z + 1;
    else {
      x--;
      error += 2 * (z - x) + 1;
    }
  }
  return [...points.values()];
}

export function chunkOrigin(coordinate: number): number {
  return Math.floor(coordinate / 16) * 16;
}

export function chunkBorder(x: number, z: number): { x: number; z: number }[] {
  const startX = chunkOrigin(x);
  const startZ = chunkOrigin(z);
  const points: { x: number; z: number }[] = [];
  for (let i = 0; i < 16; i++) {
    points.push(
      { x: startX + i, z: startZ },
      { x: startX + i, z: startZ + 15 },
    );
    if (i > 0 && i < 15)
      points.push(
        { x: startX, z: startZ + i },
        { x: startX + 15, z: startZ + i },
      );
  }
  return points;
}

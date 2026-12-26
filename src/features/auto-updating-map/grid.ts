export function mapGrid(
  x: number,
  z: number,
): { x: number; z: number } | undefined {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return undefined;
  return { x: Math.floor((x + 64) / 128), z: Math.floor((z + 64) / 128) };
}

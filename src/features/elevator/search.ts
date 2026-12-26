export function findElevator(
  y: number,
  direction: 1 | -1,
  read: (y: number) => boolean | undefined,
): number | undefined {
  for (let distance = 1; distance <= 32; distance++) {
    const candidate = y + direction * distance;
    const matches = read(candidate);
    if (matches === undefined) return undefined;
    if (matches) return candidate;
  }
  return undefined;
}

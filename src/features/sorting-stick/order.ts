export function sortSwaps(
  types: readonly (string | undefined)[],
): [number, number][] {
  const keys = types.map((type, index) => ({ type, index }));
  const target = [...keys].sort((a, b) => {
    if (a.type === undefined)
      return b.type === undefined ? a.index - b.index : 1;
    if (b.type === undefined) return -1;
    return a.type.localeCompare(b.type) || a.index - b.index;
  });
  const swaps: [number, number][] = [];
  for (let i = 0; i < keys.length; i++) {
    const desired = target[i];
    const current = keys[i];
    if (!desired || !current || desired.index === current.index) continue;
    const j = keys.findIndex((entry) => entry.index === desired.index);
    const other = keys[j];
    if (!other) continue;
    keys[i] = other;
    keys[j] = current;
    swaps.push([i, j]);
  }
  return swaps;
}

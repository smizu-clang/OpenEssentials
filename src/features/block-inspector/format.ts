export function formatStates(
  states: Record<string, boolean | number | string>,
): string {
  return Object.entries(states)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${String(value)}`)
    .join(", ");
}

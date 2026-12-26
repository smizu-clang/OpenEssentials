export type StateValue = boolean | number | string;

export function nextState(
  values: readonly StateValue[],
  current: StateValue,
): StateValue | undefined {
  if (values.length < 2) return undefined;
  const index = values.findIndex((value) => value === current);
  return index < 0 ? undefined : values[(index + 1) % values.length];
}

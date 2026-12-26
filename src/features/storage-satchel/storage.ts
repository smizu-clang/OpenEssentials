export const STORAGE_CAPACITY = 1728;
export const STORAGE_TYPES = 27;

export function parseStorage(
  value: unknown,
): Record<string, number> | undefined {
  if (value === undefined) return {};
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return undefined;
  const entries = Object.entries(value);
  if (entries.length > STORAGE_TYPES) return undefined;
  let total = 0;
  const result: Record<string, number> = {};
  for (const [type, amount] of entries) {
    if (
      !/^minecraft:[a-z0-9_]+$/.test(type) ||
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 1
    )
      return undefined;
    total += amount;
    if (total > STORAGE_CAPACITY) return undefined;
    result[type] = amount;
  }
  return result;
}

export function depositStack(
  storage: Record<string, number>,
  type: string,
  amount: number,
): Record<string, number> | undefined {
  if (
    !/^minecraft:[a-z0-9_]+$/.test(type) ||
    !Number.isSafeInteger(amount) ||
    amount < 1
  )
    return undefined;
  const next = { ...storage, [type]: (storage[type] ?? 0) + amount };
  return parseStorage(next);
}

export function withdrawStack(
  storage: Record<string, number>,
  type: string,
  amount: number,
): Record<string, number> | undefined {
  const count = storage[type];
  if (!count || !Number.isSafeInteger(amount) || amount < 1 || amount > count)
    return undefined;
  const next = { ...storage };
  if (count === amount) delete next[type];
  else next[type] = count - amount;
  return next;
}

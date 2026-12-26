export function removableEnchantments(ids: readonly string[]): string[] {
  return ids.filter((id) => !id.includes("curse"));
}

export function enchantmentSignature(
  entries: readonly { id: string; level: number }[],
): string {
  return entries
    .map(({ id, level }) => `${id}:${level}`)
    .sort()
    .join("|");
}

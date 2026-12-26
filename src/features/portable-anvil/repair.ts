export const REPAIR_XP = 5;

export function combinedToolDamage(
  damage: number,
  donorDamage: number,
  maximum: number,
): number | undefined {
  if (
    ![damage, donorDamage, maximum].every(Number.isSafeInteger) ||
    maximum < 1 ||
    damage < 1 ||
    damage > maximum ||
    donorDamage < 0 ||
    donorDamage >= maximum
  )
    return undefined;
  return Math.max(0, damage - (maximum - donorDamage));
}

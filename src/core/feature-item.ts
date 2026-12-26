export function isFeatureItem(
  actual: string | undefined,
  feature: string,
  vanilla: string,
): boolean {
  return actual === `openessentials:${feature}` || actual === vanilla;
}

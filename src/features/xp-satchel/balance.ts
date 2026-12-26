export const XP_CAP = 1_000_000;
export const XP_STEP = 100;

export function readBalance(value: unknown): number | undefined {
  if (value === undefined) return 0;
  return typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= XP_CAP
    ? value
    : undefined;
}

export function transferAmount(
  balance: number,
  playerXp: number,
  deposit: boolean,
): number {
  if (
    readBalance(balance) === undefined ||
    !Number.isSafeInteger(playerXp) ||
    playerXp < 0
  )
    return 0;
  return deposit
    ? Math.min(XP_STEP, playerXp, XP_CAP - balance)
    : Math.min(XP_STEP, balance);
}

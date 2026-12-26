export function activeVotes(
  votes: Map<string, number>,
  players: readonly string[],
  now: number,
): number {
  for (const [id, expiry] of votes)
    if (expiry <= now || !players.includes(id)) votes.delete(id);
  return votes.size;
}

export function isBed(type: string): boolean {
  return type === "minecraft:bed" || /^minecraft:[a-z_]+_bed$/.test(type);
}

export function isNight(time: number): boolean {
  return time >= 12541 && time <= 23458;
}

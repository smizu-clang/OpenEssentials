export class CooldownManager {
  private readonly expires = new Map<string, Map<string, number>>();

  constructor(private readonly tick: () => number) {}

  remaining(player: string, feature: string): number {
    return Math.max(
      0,
      (this.expires.get(player)?.get(feature) ?? 0) - this.tick(),
    );
  }

  start(player: string, feature: string, ticks: number): void {
    if (!Number.isSafeInteger(ticks) || ticks < 0)
      throw new RangeError("Invalid cooldown");
    let entries = this.expires.get(player);
    if (!entries) {
      entries = new Map();
      this.expires.set(player, entries);
    }
    entries.set(feature, this.tick() + ticks);
  }

  clear(player: string, feature?: string): void {
    if (feature === undefined) this.expires.delete(player);
    else {
      const entries = this.expires.get(player);
      entries?.delete(feature);
      if (entries?.size === 0) this.expires.delete(player);
    }
  }

  prune(): void {
    const now = this.tick();
    for (const [player, entries] of this.expires) {
      for (const [feature, expiry] of entries)
        if (expiry <= now) entries.delete(feature);
      if (entries.size === 0) this.expires.delete(player);
    }
  }
}

import {
  PlayerDataManager,
  type Json,
  type PropertyStore,
  WorldDataManager,
} from "./data.js";
import { ErrorHandler } from "./errors.js";

export interface Setting<T extends Json> {
  key: string;
  defaultValue: T;
  valid(value: unknown): value is T;
  scope: "world" | "player";
}

export interface SettingChange {
  key: string;
  scope: "world" | "player";
  player?: PropertyStore;
}

export class SettingsManager {
  private readonly listeners = new Set<(change: SettingChange) => void>();
  constructor(
    private readonly world: WorldDataManager,
    private readonly players: PlayerDataManager,
    private readonly errors: ErrorHandler,
  ) {}

  get<T extends Json>(setting: Setting<T>, player?: PropertyStore): T {
    const data = this.read(setting.scope, player);
    const value = data?.[setting.key];
    return setting.valid(value) ? value : setting.defaultValue;
  }

  set<T extends Json>(
    setting: Setting<T>,
    value: T,
    player?: PropertyStore,
  ): boolean {
    if (!setting.valid(value)) return false;
    const data = this.read(setting.scope, player);
    if (!data) return false;
    const next = { ...data, [setting.key]: value };
    const saved =
      setting.scope === "world"
        ? this.world.write("settings", next)
        : player !== undefined && this.players.write(player, "settings", next);
    if (saved) {
      const change: SettingChange = { key: setting.key, scope: setting.scope };
      if (player && setting.scope === "player") change.player = player;
      for (const listener of this.listeners)
        this.errors.run("settings", "change", () => listener(change));
    }
    return saved;
  }

  onChange(listener: (change: SettingChange) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private read(scope: SettingChange["scope"], player?: PropertyStore) {
    if (scope === "world") return this.world.read("settings");
    return player ? this.players.read(player, "settings") : undefined;
  }
}

export function featureSetting<T extends Json>(
  feature: string,
  name: string,
  defaultValue: T,
  valid: (value: unknown) => value is T,
  scope: Setting<T>["scope"] = "world",
): Setting<T> {
  if (!/^[a-z][a-z0-9_]*$/.test(feature) || !/^[a-z][a-z0-9_]*$/.test(name)) {
    throw new Error("Invalid feature setting name");
  }
  return { key: `feature.${feature}.${name}`, defaultValue, valid, scope };
}

export function featureEnabledSetting(
  feature: string,
  fallback = true,
): Setting<boolean> {
  return featureSetting(
    feature,
    "enabled",
    fallback,
    (value): value is boolean => typeof value === "boolean",
  );
}

import { ErrorHandler } from "./errors.js";

export type Json =
  null | boolean | number | string | Json[] | { [key: string]: Json };
export type JsonObject = { [key: string]: Json };

export interface PropertyStore {
  getDynamicProperty(key: string): unknown;
  setDynamicProperty(key: string, value?: string): void;
}

function utf8Length(value: string): number {
  let length = 0;
  for (const char of value) {
    const point = char.codePointAt(0) ?? 0;
    length += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
  }
  return length;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isJson(value: unknown): value is Json {
  if (value === null || typeof value === "string" || typeof value === "boolean")
    return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJson);
  return isObject(value) && Object.values(value).every(isJson);
}

class DataStore {
  constructor(
    private readonly errors: ErrorHandler,
    private readonly scope: string,
  ) {}

  read(store: PropertyStore, section: string): JsonObject | undefined {
    const key = this.key(section);
    try {
      const raw = store.getDynamicProperty(key);
      if (raw === undefined) return {};
      if (typeof raw !== "string") throw new Error("Expected JSON string");
      const data: unknown = JSON.parse(raw);
      if (
        !isObject(data) ||
        data.version !== 1 ||
        !isObject(data.data) ||
        !isJson(data.data)
      ) {
        throw new Error("Unsupported or invalid data");
      }
      return data.data as JsonObject;
    } catch (error) {
      this.errors.report(this.scope, `read ${section}`, error);
      return undefined;
    }
  }

  write(store: PropertyStore, section: string, data: JsonObject): boolean {
    const key = this.key(section);
    try {
      if (!isJson(data)) throw new Error("Invalid JSON data");
      const raw = JSON.stringify({ version: 1, data });
      if (utf8Length(raw) > 32767)
        throw new Error("Dynamic property exceeds 32767 bytes");
      store.setDynamicProperty(key, raw);
      return true;
    } catch (error) {
      this.errors.report(this.scope, `write ${section}`, error);
      return false;
    }
  }

  private key(section: string): string {
    if (!/^[a-z][a-z0-9_]{0,47}$/.test(section))
      throw new Error("Invalid data section");
    return `openessentials:${section}`;
  }
}

export class WorldDataManager {
  private readonly data: DataStore;
  constructor(
    private readonly world: PropertyStore,
    errors: ErrorHandler,
  ) {
    this.data = new DataStore(errors, "worldData");
  }
  read(section: string): JsonObject | undefined {
    return this.data.read(this.world, section);
  }
  write(section: string, value: JsonObject): boolean {
    return this.data.write(this.world, section, value);
  }
}

export class PlayerDataManager {
  private readonly data: DataStore;
  constructor(errors: ErrorHandler) {
    this.data = new DataStore(errors, "playerData");
  }
  read(player: PropertyStore, section: string): JsonObject | undefined {
    return this.data.read(player, section);
  }
  write(player: PropertyStore, section: string, value: JsonObject): boolean {
    return this.data.write(player, section, value);
  }
}

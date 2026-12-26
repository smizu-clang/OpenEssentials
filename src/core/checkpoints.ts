import type {
  PlayerDataManager,
  PropertyStore,
  WorldDataManager,
} from "./data.js";
import {
  locationRecord,
  parseLocation,
  type SavedLocation,
} from "./location.js";

export class CheckpointStore {
  constructor(
    private readonly players: PlayerDataManager,
    private readonly world: WorldDataManager,
  ) {}

  private generation(): number | undefined {
    const state = this.world.read("checkpoint_state");
    if (!state) return undefined;
    if (state.generation === undefined) return 0;
    return typeof state.generation === "number" &&
      Number.isSafeInteger(state.generation) &&
      state.generation >= 0
      ? state.generation
      : undefined;
  }

  read(player: PropertyStore): SavedLocation | undefined {
    const generation = this.generation();
    const record = this.players.read(player, "checkpoint");
    if (
      generation === undefined ||
      !record ||
      (record.generation ?? 0) !== generation
    )
      return undefined;
    return parseLocation(record);
  }

  save(player: PropertyStore, location: SavedLocation): boolean {
    const generation = this.generation();
    return (
      generation !== undefined &&
      this.players.write(player, "checkpoint", {
        ...locationRecord(location),
        generation,
      })
    );
  }

  clear(player: PropertyStore): boolean {
    return this.players.write(player, "checkpoint", {});
  }

  clearAll(): boolean {
    const generation = this.generation();
    return (
      generation !== undefined &&
      generation < Number.MAX_SAFE_INTEGER &&
      this.world.write("checkpoint_state", { generation: generation + 1 })
    );
  }
}

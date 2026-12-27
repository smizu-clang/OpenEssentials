import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

const bundle = await build({
  stdin: {
    contents: `
      export * from "./src/core/errors.ts";
      export * from "./src/core/events.ts";
      export * from "./src/core/registry.ts";
      export * from "./src/core/data.ts";
      export * from "./src/core/settings.ts";
      export * from "./src/core/cooldown.ts";
      export * from "./src/core/localization.ts";
      export * from "./src/core/ui.ts";
      export * from "./src/features/tree-breaker/column.ts";
      export * from "./src/features/block-inspector/format.ts";
      export * from "./src/features/measuring-tape/measurement.ts";
      export * from "./src/core/location.ts";
      export * from "./src/core/checkpoints.ts";
      export * from "./src/features/auto-updating-map/grid.ts";
      export * from "./src/features/tree-replant/rules.ts";
      export * from "./src/core/recipes.ts";
      export * from "./src/core/feature-item.ts";
      export * from "./src/core/mining-tool.ts";
      export * from "./src/features/auto-replant/crops.ts";
      export * from "./src/features/portable-anvil/repair.ts";
      export * from "./src/features/disenchanter/rules.ts";
      export * from "./src/features/sleeping-bag/votes.ts";
      export * from "./src/features/oxidant/stages.ts";
      export * from "./src/features/sorting-stick/order.ts";
      export * from "./src/features/storage-satchel/storage.ts";
      export * from "./src/features/big-bucket/storage.ts";
      export * from "./src/features/debug-stick/states.ts";
      export * from "./src/features/elevator/search.ts";
      export * from "./src/features/repairable-anvil/repair.ts";
      export * from "./src/features/double-door/pair.ts";
      export * from "./src/features/xp-satchel/balance.ts";
      export * from "./src/features/circle-template/circle.ts";
      export * from "./src/features/ore-scanner/scan.ts";
      export * from "./src/features/ore-breaker/ores.ts";
      export * from "./src/features/chunk-borders/borders.ts";
      export * from "./src/features/connected-breaker/positions.ts";
      export * from "./src/features/tool-replacement/selection.ts";
    `,
    resolveDir: process.cwd(),
  },
  plugins: [
    {
      name: "mock-minecraft-ui",
      setup(build) {
        build.onResolve({ filter: /^@minecraft\/server-ui$/ }, () => ({
          path: "ui",
          namespace: "mock",
        }));
        build.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
          contents:
            'export class ActionFormData {} export class ModalFormData {} export class MessageFormData {} export const FormCancelationReason = { UserBusy: "UserBusy" };',
        }));
      },
    },
  ],
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
});
const core = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`
);
function fixture() {
  const logs = [];
  const errors = new core.ErrorHandler((message) => logs.push(message));
  const values = new Map();
  const store = {
    getDynamicProperty: (key) => values.get(key),
    setDynamicProperty: (key, value) => values.set(key, value),
  };
  return { logs, errors, values, store };
}

test("registry orders dependencies and isolates failed features", () => {
  const { errors, logs } = fixture();
  const registry = new core.FeatureRegistry(errors);
  const order = [];
  registry.register({
    id: "child",
    dependencies: ["base"],
    initialize: () => order.push("child"),
  });
  registry.register({ id: "base", initialize: () => order.push("base") });
  registry.register({
    id: "bad",
    initialize: () => {
      throw new Error("failure");
    },
  });
  registry.register({
    id: "cycle_a",
    dependencies: ["cycle_b"],
    initialize() {},
  });
  registry.register({
    id: "cycle_b",
    dependencies: ["cycle_a"],
    initialize() {},
  });
  registry.register({
    id: "off",
    initialize() {
      throw new Error("disabled");
    },
  });
  registry.initialize((id) => id !== "off");
  assert.deepEqual(order, ["base", "child"]);
  assert.equal(registry.state("bad"), "failed");
  assert.equal(registry.state("cycle_a"), "failed");
  assert.equal(registry.state("off"), "disabled");
  assert.ok(logs.length >= 2);
  registry.stop();
  assert.equal(registry.state("base"), undefined);
});

test("settings isolate scopes, validate and preserve corrupt data", () => {
  const { errors, store, values } = fixture();
  const world = new core.WorldDataManager(store, errors);
  const players = new core.PlayerDataManager(errors);
  const settings = new core.SettingsManager(world, players, errors);
  const player = fixture().store;
  const setting = {
    key: "enabled",
    scope: "player",
    defaultValue: false,
    valid: (v) => typeof v === "boolean",
  };
  const changes = [];
  const unsubscribe = settings.onChange((change) => changes.push(change.key));
  assert.equal(settings.get(setting, player), false);
  assert.equal(settings.set(setting, true, player), true);
  assert.equal(settings.get(setting, player), true);
  assert.equal(settings.get(setting, store), false);
  assert.equal(settings.set(setting, "invalid", player), false);
  unsubscribe();
  values.set("openessentials:settings", "{broken");
  assert.equal(settings.get({ ...setting, scope: "world" }), false);
  assert.equal(settings.set({ ...setting, scope: "world" }, true), false);
  assert.equal(values.get("openessentials:settings"), "{broken");
  assert.deepEqual(changes, ["enabled"]);
  assert.equal(world.write("large", { text: "あ".repeat(12000) }), false);
});

test("events deduplicate and isolate synchronous and asynchronous errors", async () => {
  const { errors, logs } = fixture();
  const events = new core.EventManager(errors);
  const handlers = new Set();
  const signal = {
    subscribe(callback) {
      handlers.add(callback);
      return callback;
    },
    unsubscribe(callback) {
      handlers.delete(callback);
    },
  };
  const callback = async () => {
    throw new Error("async failure");
  };
  const remove = events.subscribe(signal, callback, "test");
  assert.equal(events.subscribe(signal, callback, "test"), remove);
  for (const handler of handlers) handler({});
  await Promise.resolve();
  assert.equal(logs.length, 1);
  events.clear();
  assert.equal(handlers.size, 0);
});

test("cooldowns use ticks and prune expired entries", () => {
  let tick = 10;
  const cooldowns = new core.CooldownManager(() => tick);
  cooldowns.start("p", "a", 5);
  cooldowns.start("p", "b", 10);
  tick = 16;
  cooldowns.prune();
  assert.equal(cooldowns.remaining("p", "a"), 0);
  assert.equal(cooldowns.remaining("p", "b"), 4);
  cooldowns.clear("p");
  assert.equal(cooldowns.remaining("p", "b"), 0);
  assert.throws(() => cooldowns.start("p", "a", -1));
});

test("localization uses player settings and falls back to keys", () => {
  const { errors, store } = fixture();
  const settings = new core.SettingsManager(
    new core.WorldDataManager(store, errors),
    new core.PlayerDataManager(errors),
    errors,
  );
  const localization = new core.LocalizationManager(settings);
  const player = fixture().store;
  assert.equal(localization.setLanguage("ja", player), true);
  assert.equal(
    localization.translate("ui.cancelled", player),
    "キャンセルしました",
  );
  assert.equal(localization.translate("missing", player), "missing");
  localization.register("en", { "test.only": "Fallback" });
  assert.equal(localization.translate("test.only", player), "Fallback");
});

test("UI prevents concurrent forms and releases locks after cancellation or failure", async () => {
  const { errors, logs } = fixture();
  const ui = new core.UIManager(errors);
  const player = { id: "player" };
  let finish;
  const pending = ui.show(
    player,
    {
      show: () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    },
    "test",
  );
  assert.equal(
    (await ui.show(player, { show: async () => ({ canceled: false }) }, "test"))
      .status,
    "busy",
  );
  finish({ canceled: true, cancelationReason: "UserBusy" });
  assert.equal((await pending).status, "busy");
  assert.equal(
    (await ui.show(player, { show: async () => ({ canceled: true }) }, "test"))
      .status,
    "cancelled",
  );
  assert.equal(
    (
      await ui.show(
        player,
        {
          show: async () => {
            throw new Error("closed");
          },
        },
        "test",
      )
    ).status,
    "error",
  );
  assert.equal(logs.length, 1);
  assert.equal(
    (
      await ui.show(
        player,
        { show: async () => ({ canceled: false, selection: 1 }) },
        "test",
      )
    ).status,
    "submitted",
  );
});

test("tree breaker only follows contiguous matching logs above the broken block", () => {
  const origin = { x: 3, y: 64, z: -2 };
  const type = "minecraft:oak_log";
  const read = (position) =>
    position.y === 67 ? "minecraft:spruce_log" : type;
  assert.deepEqual(
    [...core.logColumn(origin, type, 16, read)],
    [
      { x: 3, y: 65, z: -2 },
      { x: 3, y: 66, z: -2 },
    ],
  );
  assert.equal([...core.logColumn(origin, type, 2, () => type)].length, 2);
  assert.equal([...core.logColumn(origin, type, 33, () => type)].length, 0);
  assert.equal(
    [...core.logColumn(origin, "minecraft:oak_planks", 16, () => type)].length,
    0,
  );
  assert.equal(core.isAxe("minecraft:iron_axe"), true);
  assert.equal(core.isAxe("minecraft:iron_pickaxe"), false);
});

test("inspector formats states deterministically and preserves unknown placeholders", () => {
  assert.equal(core.formatStates({ z: true, a: 2 }), "a=2, z=true");
  assert.equal(core.formatStates({}), "");
  assert.equal(
    core.fillTemplate("{type} {missing}", { type: "minecraft:stone" }),
    "minecraft:stone {missing}",
  );
});

test("measurements isolate players and dimensions and reset after completion", () => {
  const measurements = new core.Measurements();
  const origin = { x: 0, y: 0, z: 0 };
  assert.equal(measurements.select("a", "overworld", origin), undefined);
  assert.equal(measurements.select("b", "overworld", origin), undefined);
  assert.deepEqual(
    measurements.select("a", "overworld", { x: 3, y: 4, z: 0 }),
    {
      x: 3,
      y: 4,
      z: 0,
      distance: 5,
    },
  );
  assert.equal(measurements.select("b", "nether", origin), undefined);
  measurements.clear("b");
  assert.equal(measurements.select("b", "nether", origin), undefined);
  assert.equal(measurements.select("a", "overworld", origin), undefined);
});

test("saved locations reject malformed data and preserve coordinates", () => {
  const location = { dimension: "minecraft:nether", x: -10, y: 64, z: 3 };
  assert.deepEqual(core.parseLocation(core.locationRecord(location)), location);
  assert.equal(core.parseLocation({ ...location, x: NaN }), undefined);
  assert.equal(core.parseLocation({ ...location, dimension: "" }), undefined);
  assert.equal(core.parseLocation(null), undefined);
});

test("circle templates are symmetric, unique and bounded", () => {
  for (let radius = 1; radius <= 16; radius++) {
    const points = core.circleOffsets(radius);
    const keys = new Set(points.map(({ x, z }) => `${x},${z}`));
    assert.equal(keys.size, points.length);
    assert.ok(keys.has(`${radius},0`));
    for (const { x, z } of points) {
      assert.ok(keys.has(`${-x},${z}`));
      assert.ok(keys.has(`${z},${x}`));
      assert.ok(Math.abs(x) <= radius && Math.abs(z) <= radius);
    }
  }
  assert.deepEqual(core.circleOffsets(17), []);
  assert.deepEqual(core.circleOffsets(1.5), []);
});

test("ore scan has bounded coverage and recognizes ore types", () => {
  const center = { x: 0, y: 64, z: 0 };
  assert.equal([...core.scanPositions(center, 4)].length, 729);
  assert.equal([...core.scanPositions(center, 5)].length, 0);
  assert.equal(core.isOre("minecraft:deepslate_diamond_ore"), true);
  assert.equal(core.isOre("minecraft:stone"), false);
});

test("chunk borders handle negative coordinates and contain 60 unique blocks", () => {
  assert.equal(core.chunkOrigin(-1), -16);
  assert.equal(core.chunkOrigin(-17), -32);
  assert.equal(core.chunkOrigin(16), 16);
  const points = core.chunkBorder(-1, 17);
  assert.equal(points.length, 60);
  assert.equal(new Set(points.map(({ x, z }) => `${x},${z}`)).size, 60);
  assert.ok(
    points.every(({ x, z }) => x >= -16 && x <= -1 && z >= 16 && z <= 31),
  );
});

test("tool replacement selects an identical tool only when the hand is empty", () => {
  const type = "minecraft:iron_pickaxe";
  const slots = [undefined, "minecraft:stone_pickaxe", type];
  assert.equal(
    core.replacementSlot(type, 0, slots.length, (i) => slots[i]),
    2,
  );
  assert.equal(
    core.replacementSlot(type, 1, slots.length, (i) => slots[i]),
    undefined,
  );
  assert.equal(
    core.replacementSlot("minecraft:stone", 0, slots.length, (i) => slots[i]),
    undefined,
  );
});

test("connected breaker uses six neighbors and a Manhattan distance limit", () => {
  const origin = { x: 0, y: 0, z: 0 };
  const adjacent = core.neighbors(origin);
  assert.equal(adjacent.length, 6);
  assert.ok(adjacent.every((point) => core.withinRange(origin, point, 1)));
  assert.equal(core.withinRange(origin, { x: 2, y: 2, z: 1 }, 4), false);
});

test("ore breaker checks tool tiers and silk touch drops", () => {
  assert.equal(
    core.canHarvest("minecraft:diamond_ore", "minecraft:stone_pickaxe"),
    false,
  );
  assert.equal(
    core.canHarvest("minecraft:diamond_ore", "minecraft:iron_pickaxe"),
    true,
  );
  assert.equal(
    core.canHarvest("minecraft:ancient_debris", "minecraft:iron_pickaxe"),
    false,
  );
  assert.equal(
    core.canHarvest("minecraft:ancient_debris", "minecraft:diamond_pickaxe"),
    true,
  );
  assert.equal(
    core.oreDrop("minecraft:deepslate_iron_ore", false),
    "minecraft:raw_iron",
  );
  assert.equal(
    core.oreDrop("minecraft:deepslate_iron_ore", true),
    "minecraft:deepslate_iron_ore",
  );
  assert.equal(core.oreAmount("minecraft:lapis_ore", true), 1);
});

test("XP satchel transfers respect balance and capacity", () => {
  assert.equal(core.readBalance(-1), undefined);
  assert.equal(core.readBalance(undefined), 0);
  assert.equal(core.transferAmount(999990, 100, true), 10);
  assert.equal(core.transferAmount(30, 0, false), 30);
  assert.equal(core.transferAmount(0, 25, true), 25);
  assert.equal(core.transferAmount(0, 0, false), 0);
});

test("debug state cycling respects value types and wraps", () => {
  assert.equal(core.nextState([false, true], false), true);
  assert.equal(core.nextState([0, 1, 2], 2), 0);
  assert.equal(core.nextState(["north", "south"], "east"), undefined);
  assert.equal(core.nextState([true], true), undefined);
});

test("double door pairing requires matching direction and opposite hinges", () => {
  const first = {
    direction: 2,
    door_hinge_bit: false,
    upper_block_bit: false,
    open_bit: true,
  };
  const second = { ...first, door_hinge_bit: true };
  assert.equal(core.isPair(first, second), true);
  assert.equal(core.isPair(first, first), false);
  assert.equal(core.isPair(first, { ...second, direction: 1 }), false);
  assert.equal(core.isPair(first, { ...second, upper_block_bit: true }), false);
  assert.equal(core.isDoor("minecraft:iron_door"), false);
});

test("elevator stops at unloaded blocks and searches within range", () => {
  assert.equal(
    core.findElevator(64, 1, (y) => y === 67),
    67,
  );
  assert.equal(
    core.findElevator(64, -1, (y) => y === 62),
    62,
  );
  assert.equal(
    core.findElevator(64, 1, (y) => (y === 65 ? undefined : y === 67)),
    undefined,
  );
  assert.equal(
    core.findElevator(64, 1, (y) => y === 97),
    undefined,
  );
  assert.equal(
    core.repairedAnvil("minecraft:damaged_anvil"),
    "minecraft:chipped_anvil",
  );
  assert.equal(
    core.repairedAnvil("minecraft:chipped_anvil"),
    "minecraft:anvil",
  );
  assert.equal(core.repairedAnvil("minecraft:anvil"), undefined);
  assert.equal(core.repairedDamage("minecraft:anvil", 2), 1);
  assert.equal(core.repairedDamage("minecraft:anvil", 0), undefined);
});

test("recipe planning handles split stacks and repeated ingredients", () => {
  const slots = [
    { type: "planks", amount: 2 },
    undefined,
    { type: "planks", amount: 3 },
  ];
  assert.deepEqual(
    [...core.planIngredients(slots, [{ type: "planks", amount: 4 }])],
    [
      [0, 2],
      [2, 2],
    ],
  );
  assert.equal(
    core.planIngredients(slots, [
      { type: "planks", amount: 3 },
      { type: "planks", amount: 3 },
    ]),
    undefined,
  );
});

test("big bucket validates capacity and never mixes fluids", () => {
  const empty = core.readBucket({});
  const water = core.fillBucket(empty, "minecraft:water");
  assert.deepEqual(water, { fluid: "minecraft:water", amount: 1 });
  assert.equal(core.fillBucket(water, "minecraft:lava"), undefined);
  assert.equal(
    core.fillBucket(
      { fluid: "minecraft:water", amount: 16 },
      "minecraft:water",
    ),
    undefined,
  );
  assert.deepEqual(core.emptyBucket(water), empty);
  assert.equal(
    core.readBucket({ fluid: "minecraft:water", amount: 17 }),
    undefined,
  );
});

test("sorting swaps preserve all slots and move empty slots last", () => {
  const types = ["z", undefined, "a", "a", "b"];
  for (const [a, b] of core.sortSwaps(types))
    [types[a], types[b]] = [types[b], types[a]];
  assert.deepEqual(types, ["a", "a", "b", "z", undefined]);
});

test("storage satchel validates capacity and preserves balances", () => {
  const stored = core.depositStack({}, "minecraft:stone", 64);
  assert.deepEqual(stored, { "minecraft:stone": 64 });
  assert.equal(core.depositStack(stored, "minecraft:stone", 2000), undefined);
  assert.equal(core.parseStorage({ "minecraft:stone": -1 }), undefined);
  assert.deepEqual(core.withdrawStack(stored, "minecraft:stone", 64), {});
  assert.equal(core.withdrawStack(stored, "minecraft:stone", 65), undefined);
});

test("portable anvil repairs from the remaining durability of a spare", () => {
  assert.equal(core.combinedToolDamage(80, 60, 100), 40);
  assert.equal(core.combinedToolDamage(10, 0, 100), 0);
  assert.equal(core.combinedToolDamage(10, 100, 100), undefined);
  assert.equal(core.combinedToolDamage(-1, 0, 100), undefined);
});

test("sleep votes expire and only count current players", () => {
  const votes = new Map([
    ["a", 20],
    ["b", 5],
    ["c", 30],
  ]);
  assert.equal(core.activeVotes(votes, ["a", "b"], 10), 1);
  assert.deepEqual([...votes.keys()], ["a"]);
  assert.equal(core.isNight(13000), true);
  assert.equal(core.isBed("minecraft:red_bed"), true);
});

test("oxidant advances only unwaxed copper", () => {
  assert.equal(
    core.oxidized("minecraft:copper_block"),
    "minecraft:exposed_copper",
  );
  assert.equal(core.oxidized("minecraft:oxidized_copper"), undefined);
  assert.equal(core.oxidized("minecraft:waxed_copper"), undefined);
});

test("disenchanter keeps curses and compares enchantments independent of order", () => {
  assert.deepEqual(
    core.removableEnchantments([
      "minecraft:efficiency",
      "minecraft:vanishing_curse",
    ]),
    ["minecraft:efficiency"],
  );
  assert.equal(
    core.enchantmentSignature([
      { id: "a", level: 1 },
      { id: "b", level: 2 },
    ]),
    core.enchantmentSignature([
      { id: "b", level: 2 },
      { id: "a", level: 1 },
    ]),
  );
});

test("feature items accept their custom identifier and the original control", () => {
  assert.equal(
    core.isFeatureItem(
      "openessentials:ore_scanner",
      "ore_scanner",
      "minecraft:spyglass",
    ),
    true,
  );
  assert.equal(
    core.isFeatureItem(
      "minecraft:spyglass",
      "ore_scanner",
      "minecraft:spyglass",
    ),
    true,
  );
  assert.equal(
    core.isFeatureItem(
      "openessentials:teleporter",
      "ore_scanner",
      "minecraft:spyglass",
    ),
    false,
  );
});

test("auto replant only recognizes mature supported crops", () => {
  assert.equal(
    core.matureCrop("minecraft:wheat", 7).seed,
    "minecraft:wheat_seeds",
  );
  assert.equal(core.matureCrop("minecraft:carrots", 6), undefined);
  assert.equal(core.matureCrop("minecraft:stone", 7), undefined);
});

test("paxels support mining tool and ore tier checks", () => {
  assert.equal(core.paxelTier("openessentials:iron_paxel"), "iron");
  assert.equal(core.isAxe("openessentials:diamond_paxel"), true);
  assert.equal(core.isMiningTool("openessentials:iron_paxel"), true);
  assert.equal(
    core.canHarvest("minecraft:diamond_ore", "openessentials:iron_paxel"),
    true,
  );
  assert.equal(
    core.canHarvest("minecraft:ancient_debris", "openessentials:iron_paxel"),
    false,
  );
});

test("clearing checkpoints invalidates offline players and permits new saves", () => {
  const { errors } = fixture();
  const properties = () => {
    const values = new Map();
    return {
      getDynamicProperty: (key) => values.get(key),
      setDynamicProperty: (key, value) => values.set(key, value),
    };
  };
  const world = properties();
  const player = properties();
  const players = new core.PlayerDataManager(errors);
  const store = new core.CheckpointStore(
    players,
    new core.WorldDataManager(world, errors),
  );
  const location = { dimension: "minecraft:overworld", x: 1, y: 64, z: 2 };
  assert.equal(players.write(player, "checkpoint", location), true);
  assert.deepEqual(store.read(player), location);
  assert.equal(store.clearAll(), true);
  assert.equal(store.read(player), undefined);
  assert.equal(store.save(player, location), true);
  assert.deepEqual(store.read(player), location);
  assert.equal(store.clear(player), true);
  assert.equal(store.read(player), undefined);
});

test("map grid handles positive and negative boundary crossings", () => {
  assert.deepEqual(core.mapGrid(-64, 63.99), { x: 0, z: 0 });
  assert.deepEqual(core.mapGrid(-64.01, 64), { x: -1, z: 1 });
  assert.deepEqual(core.mapGrid(192, -192), { x: 2, z: -1 });
  assert.equal(core.mapGrid(NaN, 0), undefined);
  assert.equal(core.mapGrid(0, Infinity), undefined);
});

test("tree replant maps supported logs to matching saplings", () => {
  assert.equal(core.saplingFor("minecraft:oak_log"), "minecraft:oak_sapling");
  assert.equal(
    core.saplingFor("minecraft:mangrove_log"),
    "minecraft:mangrove_propagule",
  );
  assert.equal(core.saplingFor("minecraft:stone"), undefined);
});

test("ore fortune increases eligible drops and respects silk touch", () => {
  assert.equal(
    core.oreAmount("minecraft:diamond_ore", false, 3, () => 0.99),
    4,
  );
  assert.equal(
    core.oreAmount("minecraft:diamond_ore", false, 3, () => 0),
    1,
  );
  assert.equal(
    core.oreAmount("minecraft:diamond_ore", true, 3, () => 0.99),
    1,
  );
  assert.equal(
    core.oreAmount("minecraft:redstone_ore", false, 3, () => 0.99),
    7,
  );
});

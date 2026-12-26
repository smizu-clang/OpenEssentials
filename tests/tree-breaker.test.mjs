import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

const bundle = await build({
  stdin: {
    contents: `
      export * from "./src/features/tree-breaker/index.ts";
      export * as api from "@minecraft/server";
    `,
    resolveDir: process.cwd(),
  },
  plugins: [
    {
      name: "mock-minecraft",
      setup(build) {
        build.onResolve({ filter: /^@minecraft\/server$/ }, () => ({
          path: "server",
          namespace: "mock",
        }));
        build.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
          contents: `
          export const EntityEquippableComponent = { componentId: "equipment" };
          export const ItemDurabilityComponent = { componentId: "durability" };
          export const ItemEnchantableComponent = { componentId: "enchantable" };
          export const EquipmentSlot = { Mainhand: "main" };
          export const GameMode = { Survival: "Survival" };
          export class ItemStack { constructor(typeId, amount) { this.typeId = typeId; this.amount = amount; } }
          export const world = { afterEvents: { playerBreakBlock: {} } };
          export const system = {
            jobs: new Map(), next: 0,
            runJob(job) { const id = ++this.next; this.jobs.set(id, job); return id; },
            clearJob(id) { this.jobs.delete(id); }
          };
        `,
        }));
      },
    },
  ],
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
});
const { treeBreaker, api } = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`
);

function fixture() {
  const blocks = new Map(
    [65, 66, 67].map((y) => [
      y,
      {
        typeId: "minecraft:oak_log",
        setType(type) {
          this.typeId = type;
        },
      },
    ]),
  );
  const drops = [];
  const dimension = {
    id: "overworld",
    getBlock: ({ y }) => blocks.get(y),
    spawnItem: (item) => drops.push(item.typeId),
  };
  const durability = { damage: 0, maxDurability: 10, unbreakable: false };
  const axe = {
    typeId: "minecraft:iron_axe",
    getComponent: (id) => (id === "durability" ? durability : undefined),
  };
  let held = axe;
  const equipment = {
    getEquipment: () => held,
    setEquipment: (_slot, item) => {
      held = item;
      return true;
    },
  };
  const player = {
    isValid: true,
    isSneaking: true,
    dimension,
    location: { x: 0, y: 64, z: 0 },
    getGameMode: () => "Survival",
    getComponent: () => equipment,
  };
  let listener;
  const services = {
    events: {
      subscribe: (_signal, callback) => {
        listener = callback;
        return () => {
          listener = undefined;
        };
      },
    },
    settings: { get: () => 16 },
    errors: {
      report: (_feature, _location, error) => {
        throw error;
      },
    },
  };
  const feature = treeBreaker(services);
  feature.initialize();
  const event = {
    player,
    dimension,
    block: { location: { x: 0, y: 64, z: 0 } },
    brokenBlockPermutation: { type: { id: "minecraft:oak_log" } },
    itemStackBeforeBreak: axe,
  };
  return {
    blocks,
    drops,
    player,
    durability,
    feature,
    event,
    trigger: () => listener?.(event),
  };
}

test("sneaking with an axe harvests the column and consumes durability", () => {
  const f = fixture();
  f.trigger();
  for (const job of api.system.jobs.values())
    while (!job.next().done) {
      /* advance */
    }
  api.system.jobs.clear();
  assert.equal(f.drops.length, 3);
  assert.equal(f.durability.damage, 3);
  assert.equal(f.blocks.get(65).typeId, "minecraft:air");
  f.feature.dispose();
});

test("ordinary breaks do not schedule jobs and moving away stops harvesting", () => {
  const f = fixture();
  f.player.isSneaking = false;
  f.trigger();
  assert.equal(api.system.jobs.size, 0);
  f.player.isSneaking = true;
  f.trigger();
  f.player.location.x = 50;
  for (const job of api.system.jobs.values())
    while (!job.next().done) {
      /* advance */
    }
  api.system.jobs.clear();
  assert.equal(f.drops.length, 0);
  f.feature.dispose();
});

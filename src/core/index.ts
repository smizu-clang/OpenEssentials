import { system, world } from "@minecraft/server";
import { teleporter } from "../features/teleporter/index.js";
import { playerTeleporter } from "../features/player-teleporter/index.js";
import { sleepingBag } from "../features/sleeping-bag/index.js";
import { oxidant } from "../features/oxidant/index.js";
import { rottenFleshSmoking } from "../features/rotten-flesh-smoking/index.js";
import { lightAid } from "../features/light-aid/index.js";
import { autoReplant } from "../features/auto-replant/index.js";
import { disenchanter } from "../features/disenchanter/index.js";
import { portableAnvil } from "../features/portable-anvil/index.js";
import { universalRemote } from "../features/universal-remote/index.js";
import { storageSatchel } from "../features/storage-satchel/index.js";
import { sortingStick } from "../features/sorting-stick/index.js";
import { incinerator } from "../features/incinerator/index.js";
import { doubleDoor } from "../features/double-door/index.js";
import { debugStick } from "../features/debug-stick/index.js";
import { airBladder } from "../features/air-bladder/index.js";
import { bigBucket } from "../features/big-bucket/index.js";
import { superSponge } from "../features/super-sponge/index.js";
import { portableCrafting } from "../features/portable-crafting/index.js";
import { portableFurnace } from "../features/portable-furnace/index.js";
import { elevator } from "../features/elevator/index.js";
import { repairableAnvil } from "../features/repairable-anvil/index.js";
import { xpSatchel } from "../features/xp-satchel/index.js";
import { sandBreaker } from "../features/sand-breaker/index.js";
import { stoneBreaker } from "../features/stone-breaker/index.js";
import { leavesBreaker } from "../features/leaves-breaker/index.js";
import { toolReplacement } from "../features/tool-replacement/index.js";
import { chunkBorders } from "../features/chunk-borders/index.js";
import { oreBreaker } from "../features/ore-breaker/index.js";
import { oreScanner } from "../features/ore-scanner/index.js";
import { circleTemplate } from "../features/circle-template/index.js";
import { checkpoint } from "../features/checkpoint/index.js";
import { deathWaypoint } from "../features/death-waypoint/index.js";
import { measuringTape } from "../features/measuring-tape/index.js";
import { blockInspector } from "../features/block-inspector/index.js";
import { treeBreaker } from "../features/tree-breaker/index.js";
import { CheckpointStore } from "./checkpoints.js";
import { magnet } from "../features/magnet/index.js";
import { lockableChest } from "../features/lockable-chest/index.js";
import { worldInspector } from "../features/world-inspector/index.js";
import { guidebook } from "../features/guidebook/index.js";
import { cropBreaker } from "../features/crop-breaker/index.js";
import { treeReplant } from "../features/tree-replant/index.js";
import { lowDurability, foodInfo } from "../features/player-info/index.js";
import { mobHealthBars, damageIndicators } from "../features/mob-info/index.js";
import { bribe } from "../features/bribe/index.js";
import { autoUpdatingMap } from "../features/auto-updating-map/index.js";
import { breakableSpawners } from "../features/breakable-spawners/index.js";
import { captureCube } from "../features/capture-cube/index.js";
import { portableEnderChest } from "../features/portable-ender-chest/index.js";
import { lavaReflow } from "../features/lava-reflow/index.js";
import { worldAnchor } from "../features/world-anchor/index.js";
import {
  adminRemote,
  clearCheckpoints,
} from "../features/admin-remote/index.js";
import { CooldownManager } from "./cooldown.js";
import { PlayerDataManager, WorldDataManager } from "./data.js";
import { ErrorHandler } from "./errors.js";
import { EventManager } from "./events.js";
import { LocalizationManager } from "./localization.js";
import { FeatureRegistry } from "./registry.js";
import { featureEnabledSetting, SettingsManager } from "./settings.js";
import { UIManager } from "./ui.js";

export const OPEN_ESSENTIALS_VERSION = "0.3.0";

const errors = new ErrorHandler();
const events = new EventManager(errors);
const worldData = new WorldDataManager(world, errors);
const playerData = new PlayerDataManager(errors);
const checkpoints = new CheckpointStore(playerData, worldData);
const settings = new SettingsManager(worldData, playerData, errors);
const cooldowns = new CooldownManager(() => system.currentTick);
const localization = new LocalizationManager(settings);
const ui = new UIManager(errors);
const features = new FeatureRegistry(errors);

export const services = {
  errors,
  events,
  worldData,
  playerData,
  settings,
  cooldowns,
  localization,
  ui,
  features,
};

features.register(
  portableEnderChest({ events, cooldowns, localization, ui, errors }),
);
features.register(lavaReflow({ events, errors }));
features.register(
  worldAnchor({ events, cooldowns, worldData, localization, errors }),
);
features.register(
  bribe({ events, cooldowns, settings, localization, ui, errors }),
);
features.register(autoUpdatingMap({ playerData, localization, errors }));
features.register(breakableSpawners({ events, errors, localization }));
features.register(
  captureCube({
    events,
    cooldowns,
    playerData,
    worldData,
    localization,
    errors,
  }),
);
features.register(clearCheckpoints());
features.register(
  adminRemote({
    events,
    cooldowns,
    checkpoints,
    localization,
    ui,
    errors,
    features,
    settings,
  }),
);
features.register(treeBreaker({ events, settings, errors }));
features.register(blockInspector({ events, cooldowns, localization }));
features.register(measuringTape({ events, cooldowns, localization }));
features.register(deathWaypoint({ events, playerData, localization }));
features.register(
  checkpoint({ events, cooldowns, checkpoints, localization, ui, errors }),
);

features.register(
  circleTemplate({ events, cooldowns, localization, ui, errors }),
);

features.register(
  oreScanner({ events, cooldowns, settings, localization, errors }),
);
features.register(chunkBorders({ events, cooldowns, localization }));

features.register(toolReplacement({ events }));

features.register(stoneBreaker({ events, errors }));
features.register(sandBreaker({ events, errors }));
features.register(leavesBreaker({ events, errors }));

features.register(oreBreaker({ events, errors }));

features.register(
  xpSatchel({ events, cooldowns, playerData, localization, ui, errors }),
);

features.register(debugStick({ events, cooldowns, localization, ui, errors }));
features.register(airBladder({ events, cooldowns, localization }));

features.register(doubleDoor({ events }));

features.register(elevator({ events, cooldowns, localization }));
features.register(repairableAnvil({ events, cooldowns }));

features.register(
  portableCrafting({ events, cooldowns, localization, ui, errors }),
);
features.register(
  portableFurnace({ events, cooldowns, localization, ui, errors }),
);

features.register(
  bigBucket({ events, cooldowns, playerData, localization, errors }),
);
features.register(superSponge({ events, cooldowns, localization, errors }));

features.register(sortingStick({ events, cooldowns, localization, errors }));
features.register(incinerator({ events, cooldowns, localization, ui, errors }));

features.register(
  storageSatchel({ events, cooldowns, playerData, localization, ui, errors }),
);

features.register(
  teleporter({ events, cooldowns, playerData, localization, ui, errors }),
);
features.register(
  playerTeleporter({ events, cooldowns, localization, ui, errors }),
);

features.register(
  universalRemote({
    events,
    cooldowns,
    playerData,
    checkpoints,
    localization,
    ui,
    errors,
  }),
);

features.register(
  portableAnvil({ events, cooldowns, localization, ui, errors }),
);

features.register(sleepingBag({ events, cooldowns, localization, errors }));
features.register(oxidant({ events, cooldowns, errors }));
features.register(
  rottenFleshSmoking({ events, cooldowns, localization, ui, errors }),
);

features.register(
  disenchanter({ events, cooldowns, localization, ui, errors }),
);

features.register(magnet(errors));
features.register(lockableChest({ events, worldData, localization, errors }));
features.register(
  worldInspector({ events, cooldowns, localization, ui, errors }),
);
features.register(
  guidebook({ events, cooldowns, localization, ui, features, errors }),
);
features.register(cropBreaker({ events, errors, features }));
features.register(treeReplant({ events, errors }));
features.register(lowDurability({ errors, localization }));
features.register(foodInfo({ events, localization }));
features.register(mobHealthBars(errors));
features.register(damageIndicators({ events }));
features.register(autoReplant({ events, errors }));

features.register(lightAid("mining_helmet", errors));
features.register(lightAid("flashlight", errors));

let initialized = false;

export function initialize(): void {
  if (initialized) return;
  initialized = true;
  events.subscribe(
    world.afterEvents.worldLoad,
    () => {
      features.initialize((id, fallback) =>
        settings.get(featureEnabledSetting(id, fallback)),
      );
      // Cleanup is periodic and does not require a per-tick callback.
      system.runInterval(() => cooldowns.prune(), 1200);
      console.log(`OpenEssentials v${OPEN_ESSENTIALS_VERSION} initialized.`);
    },
    "core",
  );
}

initialize();

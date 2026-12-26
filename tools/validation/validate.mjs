import { validateBuildingAssets } from "./building-assets.mjs";
import { validateUtilityAssets } from "./utility-assets.mjs";
import { readFileSync, existsSync } from "node:fs";
import { resolve, isAbsolute } from "node:path";

const root = process.cwd();

const errors = [];
const warnings = [];

errors.push(...validateUtilityAssets(root));
errors.push(...validateBuildingAssets(root));

function fail(message) {
  errors.push(message);
}

function loadManifest(path) {
  try {
    return JSON.parse(readFileSync(resolve(root, path), "utf8"));
  } catch (error) {
    fail(`${path}: ${error.message}`);
    return null;
  }
}

function isUuid(value) {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

function validatePack(name, manifest) {
  if (!manifest) return;

  if (manifest.format_version !== 2) {
    fail(`${name}: unsupported format_version`);
  }

  if (!manifest.header?.name) {
    fail(`${name}: header.name is missing`);
  }

  if (!isUuid(manifest.header?.uuid)) {
    fail(`${name}: invalid header UUID`);
  }

  if (
    !Array.isArray(manifest.header?.version) ||
    manifest.header.version.length !== 3 ||
    !manifest.header.version.every(Number.isInteger)
  ) {
    fail(`${name}: invalid header.version`);
  }

  if (!Array.isArray(manifest.modules) || manifest.modules.length === 0) {
    fail(`${name}: modules are missing`);
    return;
  }

  for (const [index, module] of manifest.modules.entries()) {
    if (!isUuid(module.uuid)) {
      fail(`${name}: module ${index} has invalid UUID`);
    }

    if (
      !Array.isArray(module.version) ||
      module.version.length !== 3 ||
      !module.version.every(Number.isInteger)
    ) {
      fail(`${name}: module ${index} has invalid version`);
    }
  }
}

const bp = loadManifest("behavior_pack/manifest.json");
const rp = loadManifest("resource_pack/manifest.json");

validatePack("Behavior Pack", bp);
validatePack("Resource Pack", rp);

if (bp && rp) {
  const uuids = [
    bp.header?.uuid,
    ...(bp.modules ?? []).map((module) => module.uuid),
    rp.header?.uuid,
    ...(rp.modules ?? []).map((module) => module.uuid),
  ].filter(isUuid);

  if (new Set(uuids).size !== uuids.length) {
    fail("UUID collision detected");
  }

  const rpDependency = bp.dependencies?.find(
    (dependency) => dependency.uuid === rp.header.uuid,
  );

  if (!rpDependency) {
    fail("Behavior Pack does not depend on Resource Pack");
  } else if (
    JSON.stringify(rpDependency.version) !== JSON.stringify(rp.header.version)
  ) {
    fail("Resource Pack dependency version mismatch");
  }

  const expectedApis = {
    "@minecraft/server": "2.12.0",
    "@minecraft/server-ui": "2.4.0",
  };

  for (const [moduleName, version] of Object.entries(expectedApis)) {
    const dependency = bp.dependencies?.find(
      (item) => item.module_name === moduleName,
    );

    if (!dependency) {
      fail(`Missing dependency: ${moduleName}`);
    } else if (dependency.version !== version) {
      fail(`${moduleName}: expected ${version}, got ${dependency.version}`);
    }
  }

  const scriptModule = bp.modules?.find((module) => module.type === "script");

  if (!scriptModule) {
    fail("Script module is missing");
  } else {
    const entry = scriptModule.entry;

    if (
      typeof entry !== "string" ||
      isAbsolute(entry) ||
      entry.split(/[\\/]/).includes("..")
    ) {
      fail("Invalid script entry path");
    } else if (!existsSync(resolve(root, "behavior_pack", entry))) {
      fail(`Script entry does not exist: ${entry}`);
    }
  }
}

console.log("OpenEssentials manifest validation\n");

for (const warning of warnings) {
  console.warn(`WARNING: ${warning}`);
}

for (const error of errors) {
  console.error(`ERROR: ${error}`);
}

if (errors.length > 0) {
  console.error(`\nValidation failed: ${errors.length} error(s).`);
  process.exit(1);
}

console.log("All manifest checks passed.");

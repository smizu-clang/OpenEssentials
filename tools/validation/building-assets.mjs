import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

export function validateBuildingAssets(root) {
  const errors = [];
  const read = (path) => JSON.parse(readFileSync(resolve(root, path), "utf8"));
  try {
    const atlas = read(
      "resource_pack/textures/terrain_texture.json",
    ).texture_data;
    const geometry = read(
      "resource_pack/models/blocks/openessentials_slabs.geo.json",
    );
    const models = new Set(
      geometry["minecraft:geometry"].map((g) => g.description.identifier),
    );
    for (const file of readdirSync(resolve(root, "behavior_pack/blocks"))) {
      if (!file.endsWith(".json")) continue;
      const block = read("behavior_pack/blocks/" + file)["minecraft:block"];
      const id = block.description.identifier;
      const texture =
        block.components["minecraft:material_instances"]["*"].texture;
      const path = atlas[texture]?.textures;
      if (
        typeof path !== "string" ||
        !existsSync(resolve(root, "resource_pack", path + ".png"))
      ) {
        errors.push("Missing block texture: " + id);
      } else {
        const png = readFileSync(resolve(root, "resource_pack", path + ".png"));
        if (
          png.length < 24 ||
          png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" ||
          png.readUInt32BE(16) !== 16 ||
          png.readUInt32BE(20) !== 16
        )
          errors.push("Invalid block PNG: " + id);
      }
      for (const components of [
        block.components,
        ...(block.permutations ?? []).map((p) => p.components),
      ]) {
        const model = components["minecraft:geometry"];
        if (
          model &&
          model !== "minecraft:geometry.full_block" &&
          !models.has(model)
        )
          errors.push("Missing block geometry: " + model);
      }
      const recipe = read("behavior_pack/recipes/" + file)[
        "minecraft:recipe_shapeless"
      ];
      if (recipe?.result?.item !== id)
        errors.push("Block recipe mismatch: " + id);
      for (const lang of ["en_US", "ja_JP"]) {
        const text = readFileSync(
          resolve(root, "resource_pack/texts/" + lang + ".lang"),
          "utf8",
        );
        if (!text.includes("tile." + id + ".name="))
          errors.push("Missing block translation: " + id);
      }
    }
  } catch (error) {
    errors.push("Building assets: " + error.message);
  }
  return errors;
}

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

export function validateUtilityAssets(root) {
  const errors = [];
  const readJson = (path) =>
    JSON.parse(readFileSync(resolve(root, path), "utf8"));
  try {
    const atlas = readJson(
      "resource_pack/textures/item_texture.json",
    ).texture_data;
    for (const file of readdirSync(resolve(root, "behavior_pack/items"))) {
      if (!file.endsWith(".json")) continue;
      const item = readJson(`behavior_pack/items/${file}`)["minecraft:item"];
      const id = item?.description?.identifier;
      const icon = item?.components?.["minecraft:icon"]?.textures?.default;
      if (
        typeof id !== "string" ||
        !id.startsWith("openessentials:") ||
        !atlas[icon]
      ) {
        errors.push(`Invalid item or icon: ${file}`);
        continue;
      }
      const texture = atlas[icon].textures;
      const path = resolve(root, "resource_pack", `${texture}.png`);
      if (!existsSync(path)) {
        errors.push(`Missing texture: ${texture}`);
        continue;
      }
      const png = readFileSync(path);
      if (
        png.length < 24 ||
        png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" ||
        png.readUInt32BE(16) !== 32 ||
        png.readUInt32BE(20) !== 32
      )
        errors.push(`Invalid 32x32 PNG: ${texture}`);
      const recipe = readJson(`behavior_pack/recipes/${file}`)[
        "minecraft:recipe_shapeless"
      ];
      if (recipe?.result?.item !== id)
        errors.push(`Recipe result mismatch: ${file}`);
      for (const language of ["en_US", "ja_JP"]) {
        const text = readFileSync(
          resolve(root, `resource_pack/texts/${language}.lang`),
          "utf8",
        );
        if (!text.includes(`item.${id}.name=`))
          errors.push(`Missing ${language} name: ${id}`);
      }
    }
  } catch (error) {
    errors.push(`Utility assets: ${error.message}`);
  }
  return errors;
}

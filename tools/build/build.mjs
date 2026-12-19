
import { build } from "esbuild";

await build({
  entryPoints: ["src/core/index.ts"],
  outfile: "behavior_pack/scripts/main.js",
  bundle: true,
  platform: "browser",
  format: "esm",
  target: "es2022",
  external: [
    "@minecraft/server",
    "@minecraft/server-ui"
  ],
  sourcemap: false,
  minify: false
});

console.log("OpenEssentials build completed.");

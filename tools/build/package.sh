
#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DIST="$ROOT/dist"
TEMP="$(mktemp -d)"

cleanup() {
  rm -rf "$TEMP"
}
trap cleanup EXIT

cd "$ROOT"

# 古い成果物を削除
rm -rf "$DIST"
mkdir -p "$DIST"

# Behavior Pack
(
  cd behavior_pack
  zip -qr "$TEMP/OpenEssentials_BP.mcpack" .
)

# Resource Pack
(
  cd resource_pack
  zip -qr "$TEMP/OpenEssentials_RP.mcpack" .
)

# Add-on bundle
cp "$TEMP/OpenEssentials_BP.mcpack" "$DIST/"
cp "$TEMP/OpenEssentials_RP.mcpack" "$DIST/"

(
  cd "$DIST"
  zip -q OpenEssentials.mcaddon \
    OpenEssentials_BP.mcpack \
    OpenEssentials_RP.mcpack
)

echo "OpenEssentials packaging completed."
ls -lh "$DIST"

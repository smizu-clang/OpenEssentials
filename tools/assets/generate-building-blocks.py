#!/usr/bin/env python3
"""Generate original side slabs and pass-through decorative blocks."""
import json
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BP, RP = ROOT / "behavior_pack", ROOT / "resource_pack"


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


def tile(kind):
    pixels = []
    for y in range(16):
        row = []
        for x in range(16):
            if kind == "slate":
                noise = ((x * 13 + y * 7 + x * y * 3) % 11) - 5
                base = (78, 101, 113)
                if y in (0, 15) or x in (0, 15):
                    base = (49, 69, 82)
                elif (x + 2 * y) % 13 == 0:
                    base = (102, 126, 137)
            else:
                noise = ((x * 7 + y * 11) % 9) - 4
                base = (154, 101, 62)
                if y in (0, 7, 8, 15):
                    base = (92, 57, 41)
                elif (x + (y // 8) * 8) % 16 == 0:
                    base = (112, 70, 44)
            row.append(tuple(max(0, min(255, c + noise)) for c in base) + (255,))
        pixels.append(row)
    return pixels


def png(path, pixels):
    path.parent.mkdir(parents=True, exist_ok=True)
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    rows = b"".join(b"\0" + bytes(v for pixel in row for v in pixel) for row in pixels)
    size = len(pixels)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
                     + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


def main():
    atlas = {}
    names = []
    for kind, english, japanese in (("slate", "Slate", "スレート"), ("timber", "Timber", "木材")):
        texture = "openessentials_" + kind
        path = "textures/blocks/openessentials/" + kind
        png(RP / (path + ".png"), tile(kind))
        atlas[texture] = {"textures": path}
        for suffix, label, ja, slab in (
            ("side_slab", english + " Side Slab", japanese + "の縦ハーフブロック", True),
            ("fake_block", "Fake " + english, "偽装" + japanese, False),
        ):
            key = kind + "_" + suffix
            identifier = "openessentials:" + key
            material = {"*": {"texture": texture, "render_method": "opaque"}}
            components = {
                "minecraft:material_instances": material,
                "minecraft:destructible_by_mining": {"seconds_to_destroy": 1.5},
                "minecraft:geometry": "geometry.openessentials.slab.west" if slab else "minecraft:geometry.full_block",
                "minecraft:collision_box": {"origin": [-8, 0, -8], "size": [8, 16, 16]} if slab else False,
                "minecraft:selection_box": {"origin": [-8, 0, -8], "size": [8, 16, 16]} if slab else True,
            }
            description = {"identifier": identifier, "menu_category": {"category": "construction"}}
            block = {"description": description, "components": components}
            if slab:
                description["traits"] = {"minecraft:placement_direction": {"enabled_states": ["minecraft:cardinal_direction"]}}
                boxes = {
                    "north": ([-8, 0, -8], [16, 16, 8]), "south": ([-8, 0, 0], [16, 16, 8]),
                    "east": ([0, 0, -8], [8, 16, 16]), "west": ([-8, 0, -8], [8, 16, 16]),
                }
                block["permutations"] = [{
                    "condition": "q.block_state('minecraft:cardinal_direction') == '" + direction + "'",
                    "components": {
                        "minecraft:geometry": "geometry.openessentials.slab." + direction,
                        "minecraft:collision_box": {"origin": origin, "size": size},
                        "minecraft:selection_box": {"origin": origin, "size": size},
                    },
                } for direction, (origin, size) in boxes.items()]
            write(BP / "blocks" / (key + ".json"), {"format_version": "1.21.80", "minecraft:block": block})
            ingredient = "minecraft:stone" if kind == "slate" else "minecraft:oak_planks"
            write(BP / "recipes" / (key + ".json"), {
                "format_version": "1.21.80", "minecraft:recipe_shapeless": {
                    "description": {"identifier": "openessentials:craft_" + key},
                    "tags": ["crafting_table"], "ingredients": [{"item": ingredient}] * 3,
                    "result": {"item": identifier, "count": 6 if slab else 3},
                },
            })
            names.append((key, label, ja))
    write(RP / "textures/terrain_texture.json", {
        "resource_pack_name": "openessentials", "texture_name": "atlas.terrain", "texture_data": atlas,
    })
    boxes = {
        "north": ([-8, 0, -8], [16, 16, 8]), "south": ([-8, 0, 0], [16, 16, 8]),
        "east": ([0, 0, -8], [8, 16, 16]), "west": ([-8, 0, -8], [8, 16, 16]),
    }
    geometries = []
    for direction, (origin, size) in boxes.items():
        uv = {face: {"uv": [0, 0], "uv_size": [16, 16]} for face in ("north", "south", "east", "west", "up", "down")}
        geometries.append({
            "description": {"identifier": "geometry.openessentials.slab." + direction,
                            "texture_width": 16, "texture_height": 16,
                            "visible_bounds_width": 2, "visible_bounds_height": 2, "visible_bounds_offset": [0, 0.5, 0]},
            "bones": [{"name": "slab", "pivot": [0, 0, 0], "cubes": [{"origin": origin, "size": size, "uv": uv}]}],
        })
    write(RP / "models/blocks/openessentials_slabs.geo.json", {"format_version": "1.12.0", "minecraft:geometry": geometries})
    for language, index in (("en_US", 1), ("ja_JP", 2)):
        path = RP / "texts" / (language + ".lang")
        text = "\n".join(line for line in path.read_text(encoding="utf8").splitlines() if not line.startswith("tile.openessentials:")) + "\n"
        # Keep the item generator's translations and append block names.
        path.write_text(text + "".join("tile.openessentials:" + row[0] + ".name=" + row[index] + "\n" for row in names), encoding="utf8")


if __name__ == "__main__":
    main()

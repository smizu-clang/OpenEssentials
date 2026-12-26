#!/usr/bin/env python3
"""Generate original OpenEssentials pixel icons and their Bedrock definitions."""
import json
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BP = ROOT / "behavior_pack"
RP = ROOT / "resource_pack"
PALETTE = {
    "ink": (30, 37, 54, 255), "dark": (50, 65, 84, 255),
    "metal": (105, 134, 151, 255), "light": (180, 212, 219, 255),
    "shine": (231, 248, 228, 255), "gold": (229, 167, 65, 255),
    "amber": (255, 214, 111, 255), "teal": (46, 177, 168, 255),
    "mint": (118, 233, 201, 255), "blue": (68, 112, 196, 255),
    "violet": (133, 91, 185, 255), "pink": (220, 133, 188, 255),
    "leather": (130, 76, 53, 255), "tan": (194, 125, 76, 255),
    "red": (201, 72, 58, 255),
}


class Canvas:
    def __init__(self):
        self.pixels = {}

    def dot(self, x, y, color):
        if 0 <= x < 16 and 0 <= y < 16:
            self.pixels[x, y] = PALETTE[color]

    def rect(self, x1, y1, x2, y2, color):
        for y in range(y1, y2 + 1):
            for x in range(x1, x2 + 1):
                self.dot(x, y, color)

    def line(self, x1, y1, x2, y2, color):
        steps = max(abs(x2 - x1), abs(y2 - y1), 1)
        for i in range(steps + 1):
            self.dot(round(x1 + (x2 - x1) * i / steps),
                     round(y1 + (y2 - y1) * i / steps), color)

    def gem(self, x, y, color, highlight):
        for dy, width in enumerate((0, 1, 2, 1, 0)):
            self.rect(x - width, y + dy, x + width, y + dy, color)
        self.dot(x - 1, y + 1, highlight)
        self.dot(x, y + 1, highlight)

    def outlined(self):
        original = dict(self.pixels)
        for x, y in original:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if (x + dx, y + dy) not in original:
                    self.dot(x + dx, y + dy, "ink")
        self.pixels.update(original)


def draw(kind):
    c = Canvas()
    if kind in ("universal_remote", "teleporter", "player_teleporter"):
        c.line(10, 3, 12, 1, "gold")
        c.rect(4, 4, 11, 13, "dark")
        c.rect(5, 3, 10, 12, "metal")
        c.rect(6, 4, 9, 7, "dark")
        c.rect(6, 5, 9, 6, "teal")
        c.dot(6, 5, "mint")
        if kind == "universal_remote":
            c.rect(6, 9, 7, 10, "gold")
            c.rect(9, 9, 9, 10, "red")
        elif kind == "teleporter":
            c.gem(8, 8, "violet", "pink")
        else:
            c.dot(7, 8, "amber")
            c.rect(6, 10, 8, 11, "gold")
    elif kind == "ore_scanner":
        c.line(3, 13, 8, 8, "leather")
        c.line(4, 13, 9, 8, "tan")
        c.rect(6, 3, 12, 9, "metal")
        c.rect(7, 2, 11, 10, "metal")
        c.rect(8, 4, 11, 8, "dark")
        c.gem(9, 4, "teal", "mint")
    elif kind in ("storage_satchel", "xp_satchel"):
        c.rect(5, 3, 10, 5, "gold")
        c.rect(6, 2, 9, 3, "amber")
        c.rect(3, 6, 12, 12, "leather")
        c.rect(4, 5, 11, 11, "tan")
        c.rect(4, 12, 11, 13, "leather")
        c.line(4, 7, 11, 7, "leather")
        if kind == "xp_satchel":
            c.gem(8, 7, "teal", "mint")
        else:
            c.rect(7, 7, 8, 10, "gold")
            c.dot(7, 8, "amber")
    elif kind in ("portable_crafting", "portable_furnace", "portable_anvil"):
        c.rect(3, 6, 12, 12, "dark")
        c.rect(4, 5, 11, 11, "metal")
        c.rect(4, 12, 11, 13, "dark")
        c.rect(3, 4, 12, 6, "gold")
        c.line(4, 4, 11, 4, "amber")
        if kind == "portable_crafting":
            for x in (5, 8):
                for y in (7, 10):
                    c.rect(x, y, x + 1, y + 1, "leather")
        elif kind == "portable_furnace":
            c.rect(5, 8, 10, 11, "ink")
            c.rect(6, 10, 9, 11, "red")
            c.dot(7, 9, "amber")
        else:
            c.rect(2, 4, 13, 6, "light")
            c.rect(6, 7, 9, 9, "metal")
            c.rect(4, 10, 11, 11, "light")
    return c


ITEMS = {
    "universal_remote": ("nether_star", "Universal Remote", "ユニバーサルリモート"),
    "ore_scanner": ("spyglass", "Ore Scanner", "鉱石スキャナー"),
    "storage_satchel": ("chest", "Storage Satchel", "収納サッチェル"),
    "xp_satchel": ("amethyst_shard", "XP Satchel", "経験値サッチェル"),
    "portable_crafting": ("crafting_table", "Portable Crafting Table", "携帯作業台"),
    "portable_furnace": ("furnace", "Portable Furnace", "携帯かまど"),
    "portable_anvil": ("anvil", "Portable Anvil", "携帯金床"),
    "teleporter": ("ender_eye", "Teleporter", "テレポーター"),
    "player_teleporter": ("ender_pearl", "Player Teleporter", "プレイヤーテレポーター"),
}


def png(canvas, scale=2):
    size = 16 * scale
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            rows.extend(canvas.pixels.get((x // scale, y // scale), (0, 0, 0, 0)))

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(bytes(rows), 9)) + chunk(b"IEND", b""))


def preview():
    size = 224
    pixels = [[(36, 43, 57, 255)] * size for _ in range(size)]
    for index, kind in enumerate(ITEMS):
        canvas = draw(kind)
        canvas.outlined()
        for (x, y), color in canvas.pixels.items():
            for dy in range(4):
                for dx in range(4):
                    pixels[(index // 3) * 72 + 8 + y * 4 + dy][(index % 3) * 72 + 8 + x * 4 + dx] = color

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    rows = b"".join(b"\0" + bytes(v for pixel in row for v in pixel) for row in pixels)
    image = (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
             + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))
    (ROOT / "docs" / "utility-icons.png").write_bytes(image)


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main():
    preview()
    atlas = {}
    en, ja = [], []
    for key, (base, english, japanese) in ITEMS.items():
        texture_key = "openessentials_" + key
        texture_path = "textures/items/openessentials/" + key
        atlas[texture_key] = {"textures": texture_path}
        canvas = draw(key)
        canvas.outlined()
        image = RP / (texture_path + ".png")
        image.parent.mkdir(parents=True, exist_ok=True)
        image.write_bytes(png(canvas))
        write_json(BP / "items" / (key + ".json"), {
            "format_version": "1.21.80",
            "minecraft:item": {
                "description": {"identifier": "openessentials:" + key, "menu_category": {"category": "items"}},
                "components": {
                    "minecraft:icon": {"textures": {"default": texture_key}},
                    "minecraft:display_name": {"value": "item.openessentials:" + key + ".name"},
                    "minecraft:max_stack_size": 1,
                },
            },
        })
        write_json(BP / "recipes" / (key + ".json"), {
            "format_version": "1.21.80",
            "minecraft:recipe_shapeless": {
                "description": {"identifier": "openessentials:craft_" + key},
                "tags": ["crafting_table"],
                "ingredients": [{"item": "minecraft:" + base}, {"item": "minecraft:iron_nugget"}],
                "result": {"item": "openessentials:" + key, "count": 1},
            },
        })
        en.append("item.openessentials:" + key + ".name=" + english)
        ja.append("item.openessentials:" + key + ".name=" + japanese)
    write_json(RP / "textures" / "item_texture.json", {
        "resource_pack_name": "openessentials", "texture_name": "atlas.items", "texture_data": atlas,
    })
    write_json(RP / "texts" / "languages.json", ["en_US", "ja_JP"])
    for language, lines in (("en_US", en), ("ja_JP", ja)):
        (RP / "texts" / (language + ".lang")).write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()

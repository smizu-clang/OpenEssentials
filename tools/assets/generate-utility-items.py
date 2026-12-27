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
    elif kind == "magnet":
        c.rect(4, 4, 11, 10, "red")
        c.rect(6, 4, 9, 9, "dark")
        c.rect(4, 9, 5, 12, "light")
        c.rect(10, 9, 11, 12, "light")
    elif kind == "chest_key":
        c.gem(7, 2, "gold", "amber")
        c.line(7, 6, 11, 12, "gold")
        c.line(10, 10, 13, 10, "amber")
        c.line(11, 12, 13, 12, "gold")
    elif kind == "world_inspector":
        c.rect(4, 4, 11, 11, "metal")
        c.rect(5, 5, 10, 10, "dark")
        c.line(6, 9, 9, 6, "red")
        c.dot(7, 7, "shine")
    elif kind == "guidebook":
        c.rect(4, 3, 11, 13, "leather")
        c.rect(5, 3, 12, 11, "teal")
        c.line(6, 12, 11, 12, "light")
        c.gem(9, 5, "gold", "amber")
    elif kind == "auto_updating_map":
        c.rect(3, 3, 12, 12, "tan")
        c.rect(4, 4, 11, 11, "amber")
        c.line(5, 6, 9, 9, "teal")
        c.line(8, 5, 10, 7, "blue")
        c.dot(7, 8, "red")
    elif kind == "capture_cube":
        c.rect(3, 4, 12, 12, "teal")
        c.rect(4, 5, 11, 11, "dark")
        c.line(4, 5, 11, 5, "mint")
        c.gem(8, 6, "teal", "mint")
        c.line(3, 4, 6, 2, "light")
        c.line(6, 2, 13, 2, "light")
        c.line(13, 2, 12, 4, "metal")
    elif kind in ("admin_remote", "world_anchor"):
        c.rect(4, 3, 11, 13, "metal")
        c.rect(5, 4, 10, 8, "dark")
        c.gem(8, 4, "red" if kind == "admin_remote" else "teal", "amber")
        c.rect(6, 10, 9, 11, "gold")
    elif kind == "portable_ender_chest":
        c.rect(3, 6, 12, 12, "dark")
        c.rect(4, 4, 11, 7, "violet")
        c.rect(4, 9, 11, 11, "teal")
        c.rect(7, 7, 8, 10, "gold")
    elif kind == "spawner":
        c.rect(3, 3, 12, 12, "dark")
        c.rect(4, 4, 11, 11, "violet")
        for x in (4, 7, 10):
            c.line(x, 4, x, 11, "metal")
        c.line(4, 7, 11, 7, "light")
        c.dot(8, 9, "amber")
    elif kind == "mining_helmet":
        c.rect(4, 7, 11, 12, "metal")
        c.rect(5, 5, 10, 8, "light")
        c.rect(3, 10, 12, 12, "dark")
        c.line(5, 6, 9, 6, "shine")
        c.rect(7, 8, 11, 11, "gold")
        c.rect(8, 9, 10, 10, "mint")
    elif kind == "flashlight":
        c.line(3, 13, 9, 7, "dark")
        c.line(4, 13, 10, 7, "metal")
        c.line(4, 12, 8, 8, "light")
        c.rect(8, 4, 12, 8, "gold")
        c.rect(9, 3, 13, 5, "amber")
        c.dot(11, 4, "shine")
    elif kind in ("iron_paxel", "diamond_paxel"):
        head = "metal" if kind == "iron_paxel" else "teal"
        edge = "light" if kind == "iron_paxel" else "mint"
        c.line(3, 13, 10, 5, "leather")
        c.line(4, 13, 11, 5, "tan")
        c.line(6, 3, 12, 3, edge)
        c.rect(7, 4, 12, 5, head)
        c.rect(11, 5, 13, 8, head)
        c.dot(12, 6, edge)
    return c


ITEMS = {
    "magnet": ("iron_ingot", "Magnet", "マグネット"),
    "chest_key": ("gold_ingot", "Chest Key", "チェストキー"),
    "world_inspector": ("compass", "World Inspector", "ワールドインスペクター"),
    "guidebook": ("book", "OpenEssentials Guide", "OpenEssentials ガイド"),
    "auto_updating_map": ("paper", "Auto Updating Map", "自動更新地図"),
    "capture_cube": ("slime_ball", "Capture Cube", "キャプチャキューブ"),
    "admin_remote": ("command_block", "Admin Remote", "管理用リモート"),
    "world_anchor": ("lodestone", "World Anchor", "ワールドアンカー"),
    "portable_ender_chest": ("ender_chest", "Portable Ender Chest", "携帯エンダーチェスト"),
    "spawner": ("iron_bars", "Spawner", "スポナー"),
    "universal_remote": ("nether_star", "Universal Remote", "ユニバーサルリモート"),
    "ore_scanner": ("spyglass", "Ore Scanner", "鉱石スキャナー"),
    "storage_satchel": ("chest", "Storage Satchel", "収納サッチェル"),
    "xp_satchel": ("amethyst_shard", "XP Satchel", "経験値サッチェル"),
    "portable_crafting": ("crafting_table", "Portable Crafting Table", "携帯作業台"),
    "portable_furnace": ("furnace", "Portable Furnace", "携帯かまど"),
    "portable_anvil": ("anvil", "Portable Anvil", "携帯金床"),
    "teleporter": ("ender_eye", "Teleporter", "テレポーター"),
    "player_teleporter": ("ender_pearl", "Player Teleporter", "プレイヤーテレポーター"),
    "mining_helmet": ("iron_helmet", "Mining Helmet", "採掘ヘルメット"),
    "flashlight": ("torch", "Flashlight", "懐中電灯"),
    "iron_paxel": ("iron_pickaxe", "Iron Paxel", "鉄のパクセル"),
    "diamond_paxel": ("diamond_pickaxe", "Diamond Paxel", "ダイヤモンドのパクセル"),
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
    columns = 4
    size = max(304, ((len(ITEMS) + columns - 1) // columns) * 72 + 8)
    pixels = [[(36, 43, 57, 255)] * size for _ in range(size)]
    for index, kind in enumerate(ITEMS):
        canvas = draw(kind)
        canvas.outlined()
        for (x, y), color in canvas.pixels.items():
            for dy in range(4):
                for dx in range(4):
                    pixels[(index // columns) * 72 + 8 + y * 4 + dy][(index % columns) * 72 + 8 + x * 4 + dx] = color

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    rows = b"".join(b"\0" + bytes(v for pixel in row for v in pixel) for row in pixels)
    image = (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
             + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))
    (ROOT / "docs" / "utility-icons.png").write_bytes(image)


def helmet_assets():
    # Two original 8x8 panels for the worn helmet and its lamp.
    width, height = 32, 16
    pixels = [[(0, 0, 0, 0)] * width for _ in range(height)]
    for y in range(8):
        for x in range(8):
            color = "metal" if 0 < x < 7 and 0 < y < 7 else "dark"
            if y == 1 and 1 < x < 6:
                color = "light"
            pixels[y][x] = PALETTE[color]
            lamp = "gold" if 0 < x < 7 and 0 < y < 7 else "ink"
            if 2 <= x <= 5 and 2 <= y <= 5:
                lamp = "mint" if y < 4 else "teal"
            pixels[y][x + 8] = PALETTE[lamp]
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    rows = b"".join(b"\0" + bytes(v for pixel in row for v in pixel) for row in pixels)
    image = (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
             + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))
    path = RP / "textures/models/armor/openessentials_helmet.png"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(image)

    def cube(origin, size, lamp=False):
        uv = {face: {"uv": [8 if lamp and face == "north" else 0, 0], "uv_size": [8, 8]}
              for face in ("north", "south", "east", "west", "up", "down")}
        return {"origin": origin, "size": size, "uv": uv}

    write_json(RP / "models/entity/openessentials_helmet.geo.json", {
        "format_version": "1.12.0", "minecraft:geometry": [{
            "description": {"identifier": "geometry.openessentials.helmet", "texture_width": width,
                            "texture_height": height, "visible_bounds_width": 2,
                            "visible_bounds_height": 2, "visible_bounds_offset": [0, 1, 0]},
            "bones": [{"name": "head", "binding": "q.item_slot_to_bone_name(c.item_slot)",
                       "pivot": [0, 24, 0], "cubes": [
                cube([-4.5, 30, -4.5], [9, 2, 9]),
                cube([-4.5, 24, 3.5], [9, 6, 1]),
                cube([-4.5, 24, -4.5], [1, 6, 8]),
                cube([3.5, 24, -4.5], [1, 6, 8]),
                cube([-4.5, 29, -5], [9, 2, 1]),
                cube([-1.5, 28.5, -5.5], [3, 3, 1], True),
            ]}],
        }],
    })
    write_json(RP / "attachables/openessentials_helmet.json", {
        "format_version": "1.10.0", "minecraft:attachable": {"description": {
            "identifier": "openessentials:mining_helmet", "materials": {"default": "armor"},
            "textures": {"default": "textures/models/armor/openessentials_helmet"},
            "geometry": {"default": "geometry.openessentials.helmet"},
            "render_controllers": ["controller.render.armor"],
        }},
    })


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main():
    preview()
    helmet_assets()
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
        components = {
            "minecraft:icon": {"textures": {"default": texture_key}},
            "minecraft:display_name": {"value": "item.openessentials:" + key + ".name"},
            "minecraft:max_stack_size": 1,
        }
        ingredients = [{"item": "minecraft:" + base}, {"item": "minecraft:iron_nugget"}]
        if key == "mining_helmet":
            components["minecraft:wearable"] = {"slot": "slot.armor.head", "protection": 2}
            ingredients.append({"item": "minecraft:torch"})
        if key in ("iron_paxel", "diamond_paxel"):
            tier = key.split("_")[0]
            components["minecraft:hand_equipped"] = True
            components["minecraft:durability"] = {
                "max_durability": 250 if tier == "iron" else 1561,
                "damage_chance": {"min": 100, "max": 100},
            }
            components["minecraft:tags"] = {"tags": [
                "minecraft:is_pickaxe", "minecraft:is_shovel", "minecraft:is_axe",
                "minecraft:" + tier + "_tier",
            ]}
            components["minecraft:digger"] = {
                "use_efficiency": True,
                "destroy_speeds": [{"block": "minecraft:" + block, "speed": 6 if tier == "iron" else 8}
                    for block in ("stone", "cobblestone", "deepslate", "dirt", "grass_block",
                                  "sand", "gravel", "oak_log", "spruce_log", "birch_log",
                                  "jungle_log", "acacia_log", "dark_oak_log", "mangrove_log",
                                  "cherry_log", "pale_oak_log", "coal_ore", "iron_ore",
                                  "copper_ore", "gold_ore", "diamond_ore", "redstone_ore",
                                  "lapis_ore", "emerald_ore")],
            }
            ingredients.extend([{"item": "minecraft:" + tier + "_shovel"},
                                {"item": "minecraft:" + tier + "_axe"}])
        write_json(BP / "items" / (key + ".json"), {
            "format_version": "1.21.80",
            "minecraft:item": {
                "description": {"identifier": "openessentials:" + key, "menu_category": {"category": "items"}},
                "components": components,
            },
        })
        write_json(BP / "recipes" / (key + ".json"), {
            "format_version": "1.21.80",
            "minecraft:recipe_shapeless": {
                "description": {"identifier": "openessentials:craft_" + key},
                "tags": ["crafting_table"],
                "ingredients": ingredients,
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

# Building and world utilities

## Horizontal Slabs and Fake Blocks

Craft slate or timber side slabs and fake blocks at a crafting table. Side slabs
occupy half of a block horizontally along a vertical plane and orient with
placement direction. Fake blocks have selection outlines and no collision.
The four blocks use original textures and are defined by the behavior and
resource packs. Their availability follows pack activation.

Regenerate the building assets with `python3 tools/assets/generate-building-blocks.py`.
The asset validator checks textures, geometry references, recipes and names.
Placement orientation, collision and rendering require in-game verification.

## World Anchor

Operators can sneak and interact with a World Anchor or lodestone to toggle the chunk containing
the selected block. Up to 16 chunks are retained per world, subject to the
Script API ticking-area capacity. Anchors are saved in world dynamic properties
and restored when the feature initializes. Restoration can fail when capacity
is unavailable; errors are logged and the saved entry can be toggled again.
Removing the pack releases its ticking areas.

## Admin Remote and Clear Checkpoints

Operators can sneak and interact with a block while holding an Admin Remote or command block.
The confirmation dialog invalidates all personal checkpoints, including those
of offline players. Existing death waypoints and teleporter destinations remain
unchanged. The `clear_checkpoints` setting controls this action.

## Portable Ender Chest

In survival, sneak and interact with a block while holding a Portable Ender Chest or ender chest.
Select a direction and a stack to move it between the inventory and the
player's actual ender inventory. The destination needs an empty slot.
Item metadata is retained by the native container move operation.

## Lava Reflow

When a survival player breaks a block into air beside at least two horizontal
lava source blocks, the empty position is filled with lava. This can damage
nearby builds and entities. Disable `lava_reflow` in world settings if desired.

All interactions and block behavior require in-game verification.

## Capture Cube

In survival, sneak and interact with a supported animal while holding the
Capture Cube. Sneak and interact with a block to release it above that block.
One animal can be stored per player. Cows, pigs, sheep, chickens, rabbits,
goats and mooshrooms are supported. Other entities must be at least five
blocks away, excluding players. The stored animal belongs to the player's
saved data and does not travel with the item. The implementation uses world
structures and requires in-game verification of entity persistence.

## Breakable Spawners

Break a spawner with a Silk Touch pickaxe to obtain a Spawner item. Sneak and
interact with a block to place it above that block. The original mob type and
spawner settings cannot be retained by this implementation. A placed spawner
uses the game's default settings. Verify its behavior in game before using it
in an established world.

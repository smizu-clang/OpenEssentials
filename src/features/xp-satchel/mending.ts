import {
  EntityEquippableComponent,
  EntityInventoryComponent,
  EquipmentSlot,
  ItemDurabilityComponent,
  ItemEnchantableComponent,
  type Player,
  type ItemStack,
} from "@minecraft/server";
import type { ErrorHandler } from "../../core/errors.js";

export function mendFromXp(
  player: Player,
  amount: number,
  errors: ErrorHandler,
): number {
  let remaining = amount;
  const repair = (
    item: ItemStack | undefined,
    save: (item: ItemStack) => void,
  ) => {
    if (!item || remaining <= 0) return;
    const tool =
      /^minecraft:(wooden|stone|iron|golden|gold|diamond|netherite)_(pickaxe|shovel|axe|hoe)$/.test(
        item.typeId,
      ) ||
      [
        "openessentials:iron_paxel",
        "openessentials:diamond_paxel",
        "openessentials:mining_helmet",
      ].includes(item.typeId);
    const armor =
      /^minecraft:(leather|chainmail|iron|golden|diamond|netherite)_(helmet|chestplate|leggings|boots)$/.test(
        item.typeId,
      );
    if (!tool && !armor) return;
    const enchant = item.getComponent(ItemEnchantableComponent.componentId) as
      ItemEnchantableComponent | undefined;
    const durability = item.getComponent(
      ItemDurabilityComponent.componentId,
    ) as ItemDurabilityComponent | undefined;
    if (
      !enchant?.getEnchantment("mending") ||
      !durability ||
      durability.damage <= 0
    )
      return;
    const xp = Math.min(remaining, Math.ceil(durability.damage / 2));
    durability.damage = Math.max(0, durability.damage - xp * 2);
    save(item);
    remaining -= xp;
  };
  try {
    const inventory = (
      player.getComponent(EntityInventoryComponent.componentId) as
        EntityInventoryComponent | undefined
    )?.container;
    if (inventory)
      for (let i = 0; i < Math.min(9, inventory.size); i++)
        repair(inventory.getItem(i), (item) => inventory.setItem(i, item));
    const equipment = player.getComponent(
      EntityEquippableComponent.componentId,
    ) as EntityEquippableComponent | undefined;
    if (equipment)
      for (const slot of [
        EquipmentSlot.Head,
        EquipmentSlot.Chest,
        EquipmentSlot.Legs,
        EquipmentSlot.Feet,
      ])
        repair(equipment.getEquipment(slot), (item) => {
          if (!equipment.setEquipment(slot, item))
            throw new Error("Could not update equipment");
        });
  } catch (error) {
    errors.report("xp_satchel", "mending", error);
  }
  return amount - remaining;
}

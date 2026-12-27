import { system, world } from "@minecraft/server";
import type { CooldownManager } from "../../core/cooldown.js";
import type { ErrorHandler } from "../../core/errors.js";
import type { EventManager } from "../../core/events.js";
import { isFeatureItem } from "../../core/feature-item.js";
import type { LocalizationManager } from "../../core/localization.js";
import type { Feature, FeatureRegistry } from "../../core/registry.js";
import type { UIManager } from "../../core/ui.js";

const descriptions: Record<string, [string, string]> = {
  admin_remote: [
    "Operators can sneak and use the Admin Remote to configure features.",
    "管理者は管理用リモートで機能設定を変更できます。",
  ],
  air_bladder: [
    "Use the Air Bladder underwater to replenish air.",
    "水中でエアブラダーを使うと空気を補給できます。",
  ],
  auto_updating_map: [
    "Hold the map controller in the Overworld and carry paper to receive a new empty map when crossing a grid.",
    "オーバーワールドで地図コントローラーと紙を持つと区画移動時に空の地図を補充します。",
  ],
  big_bucket: [
    "Sneak and interact with a liquid source using a bucket to store liquid.",
    "バケツを持ってしゃがみ、液体源を操作すると液体を保存します。",
  ],
  block_inspector: [
    "Sneak with an empty hand and interact with a block to inspect its states.",
    "空の手でしゃがみ、ブロックを操作すると状態を表示します。",
  ],
  breakable_spawners: [
    "A Silk Touch pickaxe can recover a Spawner item. Sneak and use it on a block to place it.",
    "シルクタッチのツルハシでスポナーを回収し、しゃがんで設置できます。",
  ],
  bribe: [
    "When enabled by an operator, sneak and interact with a villager holding an emerald to replace it.",
    "管理者が有効にすると、エメラルドを持って村人を操作し入れ替えできます。",
  ],
  capture_cube: [
    "Sneak and interact with a supported animal using the cube. Use it on a block to release the animal.",
    "キューブでしゃがんで対応動物を操作すると保存し、ブロック操作で解放します。",
  ],
  checkpoint: [
    "Sneak and interact with a block using a clock to save or visit a checkpoint.",
    "時計を持ってしゃがみ、ブロックを操作すると地点を保存・移動できます。",
  ],
  chunk_borders: [
    "Sneak and interact with a block using a feather to display its chunk border.",
    "羽根を持ってしゃがみ、ブロックを操作するとチャンク境界を表示します。",
  ],
  circle_template: [
    "Sneak and interact with a block using paper to preview a circle.",
    "紙を持ってしゃがみ、ブロックを操作すると円を表示します。",
  ],
  clear_checkpoints: [
    "Operators can clear all checkpoints from the Admin Remote.",
    "管理者は管理用リモートから全員のチェックポイントを削除できます。",
  ],
  damage_indicators: [
    "When enabled, displays damage and remaining mob health in the action bar.",
    "有効にするとモブへのダメージと残り体力を表示します。",
  ],
  death_waypoint: [
    "Your last death coordinates are saved and shown after respawning.",
    "死亡地点を保存し、復活後に座標を表示します。",
  ],
  debug_stick: [
    "Sneak and interact with a block using the Debug Stick to edit its states.",
    "デバッグスティックでしゃがんでブロックを操作すると状態を編集します。",
  ],
  disenchanter: [
    "Sneak and interact with a block using a grindstone to open the Disenchanter.",
    "砥石でしゃがんでブロックを操作するとエンチャント除去画面を開きます。",
  ],
  double_door_opening: [
    "Opening a door also opens its matching neighboring door.",
    "対応する隣のドアを一緒に開閉します。",
  ],
  elevator: [
    "Use a blaze rod on a quartz block to move upward. Sneak to move downward.",
    "石英ブロックをブレイズロッドで操作すると上へ、しゃがむと下へ移動します。",
  ],
  incinerator: [
    "Sneak and interact with a block using the Incinerator to discard selected items after confirmation.",
    "焼却炉でしゃがんでブロックを操作し、確認して選んだアイテムを廃棄します。",
  ],
  lockable_chest: [
    "Sneak and interact with a single chest using a Chest Key to claim or release it.",
    "チェストキーでしゃがんで単独のチェストを操作すると所有登録を切り替えます。",
  ],
  low_durability_warning: [
    "Warns when the held mining tool reaches low durability.",
    "手持ちの採掘用道具の耐久値が低下すると通知します。",
  ],
  magnet: [
    "Hold the Magnet to attract nearby dropped items.",
    "マグネットを持つと近くのドロップアイテムを引き寄せます。",
  ],
  measuring_tape: [
    "Sneak and interact with two blocks using a compass to measure distance.",
    "コンパスでしゃがんで2つのブロックを操作すると距離を測ります。",
  ],
  mining_helmet: [
    "Equip the Mining Helmet for a night vision effect.",
    "採掘ヘルメットを装備すると暗視効果を得ます。",
  ],
  flashlight: [
    "Hold the Flashlight for a night vision effect.",
    "懐中電灯を持つと暗視効果を得ます。",
  ],
  ore_breaker: [
    "Sneak and mine ore with a suitable pickaxe to collect connected ore.",
    "しゃがんで適切なツルハシで鉱石を壊すと接続した鉱石を採取します。",
  ],
  ore_scanner: [
    "Sneak and use the Ore Scanner to scan in the viewing direction.",
    "鉱石スキャナーでしゃがんで操作すると視線方向を調べます。",
  ],
  oxidant: [
    "Use Oxidant on copper to advance its oxidation.",
    "銅に酸化剤を使うと酸化を進めます。",
  ],
  player_teleporter: [
    "Sneak and interact with a block using the Player Teleporter to send a request.",
    "プレイヤーテレポーターでしゃがんでブロックを操作すると移動を申請します。",
  ],
  portable_anvil: [
    "Sneak and interact using the Portable Anvil to repair eligible tools.",
    "携帯金床でしゃがんで操作すると対応する道具を修理します。",
  ],
  portable_crafting: [
    "Sneak and interact using the Portable Crafting Table to open its recipes.",
    "携帯作業台でしゃがんで操作するとレシピを開きます。",
  ],
  portable_ender_chest: [
    "Sneak and interact using the Portable Ender Chest to transfer items.",
    "携帯エンダーチェストでしゃがんで操作するとアイテムを移動できます。",
  ],
  portable_furnace: [
    "Sneak and interact using the Portable Furnace to select a smelting recipe.",
    "携帯かまどでしゃがんで操作すると精錬レシピを選べます。",
  ],
  repairable_anvil: [
    "Sneak and interact with an anvil using an iron ingot to repair the block.",
    "鉄インゴットでしゃがんで金床を操作すると金床を修復します。",
  ],
  rotten_flesh_smoking: [
    "Use the supported smoker recipe to process rotten flesh.",
    "対応する燻製器レシピで腐った肉を加工します。",
  ],
  sand_breaker: [
    "Sneak and use a shovel on sand to collect connected sand.",
    "しゃがんでシャベルで砂を壊すと接続した砂を採取します。",
  ],
  sleeping_bag: [
    "Sneak and interact using a bed to vote for morning.",
    "ベッドでしゃがんで操作すると朝への投票を行います。",
  ],
  sorting_stick: [
    "Sneak and interact using a stick to sort your inventory.",
    "棒でしゃがんで操作すると所持品を整理します。",
  ],
  stone_breaker: [
    "Sneak and mine stone with a pickaxe to collect connected stone.",
    "しゃがんでツルハシで石を壊すと接続した石を採取します。",
  ],
  storage_satchel: [
    "Sneak and interact using the Storage Satchel to deposit or withdraw stacks.",
    "収納サッチェルでしゃがんで操作するとアイテムを出し入れできます。",
  ],
  super_sponge: [
    "Use the Super Sponge near water to absorb it.",
    "水の近くでスーパースポンジを使うと吸水します。",
  ],
  teleporter: [
    "Sneak and interact using the Teleporter to save or visit points A and B.",
    "テレポーターでしゃがんで操作すると地点A・Bを保存・移動できます。",
  ],
  tool_replacement: [
    "A broken mining tool is replaced by a matching inventory tool when available.",
    "採掘用道具が壊れると所持品の同種の道具で補充します。",
  ],
  tree_breaker: [
    "Sneak and use an axe on a log to collect the log column above it.",
    "しゃがんで斧で原木を壊すと上の原木を採取します。",
  ],
  universal_remote: [
    "Sneak and interact using the Universal Remote to open its menu.",
    "ユニバーサルリモートでしゃがんで操作するとメニューを開きます。",
  ],
  world_anchor: [
    "Operators can sneak and interact with the World Anchor to retain a chunk.",
    "管理者はワールドアンカーでしゃがんで操作するとチャンクを保持できます。",
  ],
  xp_satchel: [
    "Sneak and interact using the XP Satchel to deposit or withdraw experience.",
    "経験値サッチェルでしゃがんで操作すると経験値を出し入れできます。",
  ],
  leaves_breaker: [
    "Sneak and use shears on leaves to collect connected leaves.",
    "しゃがんではさみで葉を壊すと接続した葉を採取します。",
  ],
  crop_breaker: [
    "Sneak and harvest a mature crop with a hoe to collect nearby mature crops.",
    "しゃがんでクワで成熟した作物を収穫すると周囲も収穫します。",
  ],
  tree_replant: [
    "Sneak and break a log with an axe. A matching sapling in your inventory is planted on suitable soil.",
    "しゃがんで斧で原木を壊すと、所持している苗木を適切な土に植えます。",
  ],
  auto_replant: [
    "Harvest mature crops with a hoe to replant from your inventory.",
    "クワで成熟した作物を収穫すると、所持品から植え直します。",
  ],
  mob_health_bars: [
    "Sneak while holding a spyglass and look at a mob.",
    "望遠鏡を持ってしゃがみ、モブを見ると体力を表示します。",
  ],
  food_info: [
    "Sneak and interact with a block while holding food to see its values.",
    "食べ物を持ってしゃがみ、ブロックを操作すると食料情報を表示します。",
  ],
  world_inspector: [
    "Sneak and interact with a block using the World Inspector to inspect and search biomes.",
    "ワールドインスペクターでしゃがんでブロックを操作するとバイオームを調べられます。",
  ],
  lava_reflow: [
    "Collect lava with a bucket from a source next to two other sources.",
    "隣接する溶岩源が2つ以上ある溶岩源をバケツで回収できます。",
  ],
};

export function guidebook(services: {
  events: EventManager;
  cooldowns: CooldownManager;
  localization: LocalizationManager;
  ui: UIManager;
  features: FeatureRegistry;
  errors: ErrorHandler;
}): Feature {
  let unsubscribe: (() => void) | undefined;
  return {
    id: "guidebook",
    initialize() {
      services.localization.register("en", {
        "guide.language": "en",
        "guide.title": "OpenEssentials Guide",
        "guide.body": "Select a feature to view its status.",
        "guide.active": "Active",
        "guide.disabled": "Disabled",
        "guide.details":
          "See the feature documents for controls and limitations.",
      });
      services.localization.register("ja", {
        "guide.language": "ja",
        "guide.title": "OpenEssentials ガイド",
        "guide.body": "機能を選ぶと状態を確認できます。",
        "guide.active": "有効",
        "guide.disabled": "無効",
        "guide.details":
          "操作方法と制約は機能別ドキュメントを参照してください。",
      });
      unsubscribe = services.events.subscribe(
        world.beforeEvents.playerInteractWithBlock,
        (event) => {
          const player = event.player;
          if (
            !player.isSneaking ||
            !isFeatureItem(
              event.itemStack?.typeId,
              "guidebook",
              "minecraft:book",
            )
          )
            return;
          event.cancel = true;
          if (
            !event.isFirstEvent ||
            services.cooldowns.remaining(player.id, "guidebook") > 0
          )
            return;
          services.cooldowns.start(player.id, "guidebook", 20);
          system.run(() => {
            void (async () => {
              if (!player.isValid) return;
              const t = (key: string) =>
                services.localization.translate("guide." + key, player);
              const entries = services.features.list();
              const menu = services.ui
                .action()
                .title(t("title"))
                .body(t("body"));
              for (const entry of entries) menu.button(entry.id);
              const result = await services.ui.show(player, menu, "guidebook");
              if (
                !player.isValid ||
                result.status !== "submitted" ||
                result.response.selection === undefined
              )
                return;
              const entry = entries[result.response.selection];
              if (!entry) return;
              const description = descriptions[entry.id];
              const japanese = t("language") === "ja";
              const state = services.features.state(entry.id);
              const body =
                (state === "active" ? t("active") : t("disabled")) +
                "\n" +
                (description ? description[japanese ? 1 : 0] : t("details"));
              await services.ui.show(
                player,
                services.ui.action().title(entry.id).body(body).button("OK"),
                "guidebook",
              );
            })().catch((error: unknown) =>
              services.errors.report("guidebook", "form", error),
            );
          });
        },
        "guidebook",
      );
    },
    dispose() {
      unsubscribe?.();
    },
  };
}

# OpenEssentials

A free, open-source utility add-on for Minecraft Bedrock Edition.

OpenEssentials is independently developed with modular TypeScript features and the stable Bedrock Script API. The project is in active development. In-game compatibility testing remains pending.

## Features

The current implementation includes the following utilities. See [docs](docs/) for controls, limitations, and verification notes.

| Category        | Implemented                                                                                                                                                                                                                                                                                                      |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mining          | Ore Breaker, Stone Breaker, Sand Breaker, Tree Breaker, Leaves Breaker, Ore Scanner, Tool Replacement, Mining Helmet, Paxels                                                                                                                                                                                     |
| Items           | Portable Crafting Table, Portable Furnace, Portable Anvil, Disenchanter, Storage Satchel, XP Satchel, Sorting Stick, Incinerator, Air Bladder, Big Bucket, Super Sponge, Sleeping Bag, Oxidant, Rotten Flesh Smoking                                                                                             |
| Travel          | Death Waypoint, Checkpoint, Universal Remote, Portable Ender Chest, Player Teleporter, Teleporter, Elevator, Measuring Tape, Circle Template                                                                                                                                                                     |
| Building        | Chunk Borders, Block Inspector, Debug Stick, Repairable Anvil, Flashlight, Horizontal Slabs, Fake Blocks                                                                                                                                                                                                         |
| World utilities | Double Door Opening, Auto Replant, Crop Breaker, Tree Replant, Magnet, Lockable Chest, Mob Health Bars, Damage Indicators, Low Durability Warning, Food Info, World Inspector, Guidebook, World Anchor, Lava Reflow, Admin Remote, Clear Checkpoints, Capture Cube, Breakable Spawners, Bribe, Auto Updating Map |

These are initial implementations. Twenty-three custom items have original craftable icons. Standard Minecraft items remain usable as controls. Portable crafting and smelting support a limited recipe set. Ore Breaker approximates Fortune and does not yet generate experience drops. See the feature documents for details.

See [extended utilities](docs/extended-utilities.md) for controls and limitations. Bribe and Auto Updating Map have API limitations. See [their usage and limitations](docs/trades-and-maps.md).

![Original utility item icons](docs/utility-icons.png)

## Compatibility

- Minecraft Bedrock Edition, target 26.71
- `@minecraft/server` 2.12.0
- `@minecraft/server-ui` 2.4.0

Game behavior has not yet been verified on Windows, Android, or iOS.

## Build and install

Use Node.js 26.14.0 and npm. From the repository root:

```bash
nvm use
npm ci
npm run check
```

The build creates `dist/OpenEssentials.mcaddon` and separate Behavior and Resource Pack archives. Open the `.mcaddon` with Minecraft Bedrock and enable the packs for a test world. Back up existing worlds before testing.

## Development

| Command                | Purpose                            |
| ---------------------- | ---------------------------------- |
| `npm run typecheck`    | TypeScript checking                |
| `npm run lint`         | ESLint                             |
| `npm run format:check` | Prettier check                     |
| `npm run validate`     | Manifest validation                |
| `npm test`             | Automated tests                    |
| `npm run build`        | Bundle the script                  |
| `npm run package`      | Package the current packs          |
| `npm run check`        | Run all checks, build, and package |

`src/core/` contains shared services, `src/features/` contains feature modules, and `tests/` contains automated tests. Pack manifests live in `behavior_pack/` and `resource_pack/`. Build tools are in `tools/`.

## License

Apache-2.0. See [LICENSE](LICENSE).

---

# OpenEssentials（日本語）

Minecraft Bedrock Edition 向けの無料・オープンソースの便利機能アドオンです。

TypeScript と安定版 Script API を使い、独立したモジュールとして開発しています。実機での動作確認は今後まとめて実施します。

## 実装状況

| 分類     | 実装済み                                                                                                                                                                                                                                                                                                         |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 採掘     | Ore Breaker、Stone Breaker、Sand Breaker、Tree Breaker、Leaves Breaker、Ore Scanner、Tool Replacement、Mining Helmet、Paxels                                                                                                                                                                                     |
| アイテム | Portable Crafting Table、Portable Furnace、Portable Anvil、Disenchanter、Storage Satchel、XP Satchel、Sorting Stick、Incinerator、Air Bladder、Big Bucket、Super Sponge、Sleeping Bag、Oxidant、Rotten Flesh Smoking                                                                                             |
| 移動     | Death Waypoint、Checkpoint、Universal Remote、Portable Ender Chest、Player Teleporter、Teleporter、Elevator、Measuring Tape、Circle Template                                                                                                                                                                     |
| 建築     | Chunk Borders、Block Inspector、Debug Stick、Repairable Anvil、Flashlight、Horizontal Slabs、Fake Blocks                                                                                                                                                                                                         |
| ワールド | Double Door Opening、Auto Replant、Crop Breaker、Tree Replant、Magnet、Lockable Chest、Mob Health Bars、Damage Indicators、Low Durability Warning、Food Info、World Inspector、Guidebook、World Anchor、Lava Reflow、Admin Remote、Clear Checkpoints、Capture Cube、Breakable Spawners、Bribe、Auto Updating Map |

各機能の操作方法と制約は [docs](docs/) を参照してください。23種類の専用アイテムに独自アイコンとクラフトレシピがあります。標準アイテムでの操作も利用できます。携帯作業台とかまどのレシピは限定されています。Ore Breaker の幸運は簡易計算で、経験値には未対応です。

### 取引と地図

Bribe と Auto Updating Map の操作方法と制約は [取引と地図](docs/trades-and-maps.md) を参照してください。

## 対応環境

- Minecraft Bedrock Edition 開発対象 26.71
- `@minecraft/server` 2.12.0
- `@minecraft/server-ui` 2.4.0

Windows・Android・iOS での実機互換性は未確認です。

## ビルドと導入

Node.js 26.14.0 と npm を使用します。リポジトリのルートで実行してください。

```bash
nvm use
npm ci
npm run check
```

`dist/OpenEssentials.mcaddon` と個別のパックが生成されます。`.mcaddon` を Minecraft Bedrock で開き、テスト用ワールドでパックを有効にしてください。既存ワールドのテスト前にはバックアップを取ってください。

## 開発

| コマンド               | 内容                           |
| ---------------------- | ------------------------------ |
| `npm run typecheck`    | 型チェック                     |
| `npm run lint`         | ESLint                         |
| `npm run format:check` | Prettier の確認                |
| `npm run validate`     | manifest 検証                  |
| `npm test`             | 自動テスト                     |
| `npm run build`        | スクリプトのビルド             |
| `npm run package`      | パック生成                     |
| `npm run check`        | 全検証とビルド、パッケージング |

共通基盤は `src/core/`、機能は `src/features/`、自動テストは `tests/` にあります。パックは `behavior_pack/` と `resource_pack/`、開発ツールは `tools/` にあります。

## ライセンス

Apache-2.0。[LICENSE](LICENSE) を参照してください。

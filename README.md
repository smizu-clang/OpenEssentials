# OpenEssentials

**A free and open utility add-on for Minecraft Bedrock Edition.**

OpenEssentials is an independent utility add-on project designed to make Minecraft Bedrock Edition more convenient, flexible, and enjoyable.

The project aims to provide useful gameplay utilities in one integrated add-on, with a modular architecture and a focus on compatibility and maintainability.

**Development Status: Early Development**

This project is currently under active development. Features and compatibility are subject to change.

## Features

Planned features:

| Feature                   | Status  |
| ------------------------- | ------- |
| Repairable Anvil          | Planned |
| Horizontal Slabs          | Planned |
| Storage Satchel           | Planned |
| Automatic Crop Replanting | Planned |
| Portable Utilities        | Planned |
| Ore Breaker               | Planned |
| Tree Breaker              | Planned |
| Ore Scanner               | Planned |
| Mining Helmet             | Planned |
| Universal Remote          | Planned |
| Death Waypoint            | Planned |
| Fake Blocks               | Planned |
| Teleporter                | Planned |

More features may be added in the future.

## Platform and Compatibility

- Minecraft Bedrock Edition
- Development target: Minecraft 26.71
- Script API: `@minecraft/server` 2.12.0
- Script API UI: `@minecraft/server-ui` 2.4.0

Compatibility with the target game version has not yet been verified on a physical device.

## Installation

Pre-release builds are not available yet.

Installation instructions will be added when the first test release is ready.

## Development

### Requirements

- Node.js 26.14.0
- npm
- TypeScript
- Minecraft Bedrock Script API

### Setup

```bash
git clone <repository-url>
cd open-essentials
npm install
```

### Available Commands

| Command             | Description                      |
| ------------------- | -------------------------------- |
| `npm run typecheck` | Run TypeScript type checking     |
| `npm run validate`  | Validate pack manifests          |
| `npm run build`     | Build the add-on scripts         |
| `npm run package`   | Generate Minecraft pack archives |
| `npm run check`     | Run the complete build pipeline  |

The packaged add-on is generated in the `dist/` directory.

## Project Structure

```text
behavior_pack/    Minecraft Behavior Pack
resource_pack/    Minecraft Resource Pack
src/
  core/           Core systems
  features/       Feature modules
  shared/         Shared utilities and types
tools/
  build/          Build and packaging tools
  validation/     Validation tools
docs/             Project documentation
tests/            Tests
```

## Design Principles

- Modular and maintainable architecture
- Stable APIs whenever possible
- No unnecessary experimental dependencies
- Compatibility with Minecraft Bedrock Edition
- Clear documentation
- Independent implementation and original assets

## Contributing

Contribution guidelines will be published before accepting external contributions.

## License

License information will be announced separately.

---

# OpenEssentials（日本語）

**Minecraft Bedrock Edition向けの無料・オープンな便利機能アドオン。**

OpenEssentialsは、Minecraft Bedrock Editionをより便利に、自由に、楽しく遊べるようにすることを目指す独立したアドオンプロジェクトです。

複数の便利機能を一つのアドオンに統合し、拡張性・保守性・互換性を重視したモジュール構造で開発します。

**開発状況：初期開発段階**

現在開発中です。機能や対応バージョンは変更される可能性があります。

## 機能

実装予定の機能：

| 機能                 | 状態 |
| -------------------- | ---- |
| 修理可能な金床       | 予定 |
| 横向きハーフブロック | 予定 |
| 収納サッチェル       | 予定 |
| 作物の自動植え直し   | 予定 |
| 携帯型ユーティリティ | 予定 |
| 鉱石採掘補助         | 予定 |
| 一括伐採             | 予定 |
| 鉱石スキャナー       | 予定 |
| 採掘用ヘルメット     | 予定 |
| ユニバーサルリモコン | 予定 |
| 死亡地点記録         | 予定 |
| 偽装ブロック         | 予定 |
| テレポーター         | 予定 |

今後、新しい機能を追加する可能性があります。

## 対応環境

- Minecraft Bedrock Edition
- 開発対象：Minecraft 26.71
- Script API：`@minecraft/server` 2.12.0
- Script API UI：`@minecraft/server-ui` 2.4.0

対象バージョンとの互換性は、実機での検証がまだ完了していません。

## インストール

現在、一般向けの配布ビルドはありません。

最初のテスト版の準備ができ次第、インストール方法を公開します。

## 開発環境

### 必要な環境

- Node.js 26.14.0
- npm
- TypeScript
- Minecraft Bedrock Script API

### セットアップ

```bash
git clone <repository-url>
cd open-essentials
npm install
```

### コマンド

| コマンド            | 説明                       |
| ------------------- | -------------------------- |
| `npm run typecheck` | TypeScriptの型チェック     |
| `npm run validate`  | パックのmanifest検証       |
| `npm run build`     | アドオンスクリプトのビルド |
| `npm run package`   | Minecraft用パックの生成    |
| `npm run check`     | 全工程の一括実行           |

生成されたアドオンは `dist/` に出力されます。

## プロジェクト構成

```text
behavior_pack/    Minecraft Behavior Pack
resource_pack/    Minecraft Resource Pack
src/
  core/           コアシステム
  features/       各機能のモジュール
  shared/         共通ユーティリティ・型定義
tools/
  build/          ビルド・パッケージング
  validation/     検証ツール
docs/             プロジェクト仕様書
tests/            テスト
```

## 開発方針

- モジュール化された保守しやすい設計
- 可能な限り安定版APIを使用
- 不必要な実験的依存関係を避ける
- Minecraft Bedrock Editionとの互換性を重視
- 明確なドキュメント
- 独立した実装とオリジナルの素材

## コントリビューション

外部からの開発参加に関するガイドラインは、受付開始前に公開します。

## ライセンス

ライセンスは別途発表予定です。

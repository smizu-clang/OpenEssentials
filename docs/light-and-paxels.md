# Mining Helmet、Flashlight、Paxels

## Mining Helmet と Flashlight

専用の採掘ヘルメットを頭に装備するか、懐中電灯を手に持つと暗所での視認性を補助します。
100 tick ごとに装備を確認し、短時間の暗視効果を更新します。
装備を外した後も効果は最大12秒残ります。周囲のブロックの光レベルは変わりません。
ヘルメットには専用の装着モデルがあります。

## Paxels

鉄とダイヤモンドのパクセルを追加します。
石、土、砂、原木、主要鉱石などの指定ブロックに掘削速度を設定しています。
Tree、Stone、Sand、Ore Breaker と Tool Replacement はパクセルを認識します。
掘削速度、ドロップ段階、耐久値の実機確認が必要です。

専用アイコンと装着モデルは `tools/assets/generate-utility-items.py` で生成します。
設定 ID は `mining_helmet` と `flashlight` です。パクセルはアイテム定義で動作します。

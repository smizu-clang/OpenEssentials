# 専用アイテムとテクスチャ

Universal Remote、Ore Scanner、Storage Satchel、XP Satchel、Portable Crafting Table、
Portable Furnace、Portable Anvil、Teleporter、Player Teleporter に専用アイテムがあります。

各アイテムは対応する標準アイテムと鉄塊で作成できます。
従来の標準アイテムによる操作も引き続き利用できます。
アイコンは本プロジェクト用に描いた32×32のピクセル画像です。

原画とアイテム定義は `tools/assets/generate-utility-items.py` で再生成できます。
実行には Python 3 の標準ライブラリを使用します。生成物は Behavior Pack と Resource Pack に含まれます。
`npm run validate` はアイテム、レシピ、画像、翻訳名の参照を確認します。
ゲーム内の表示、クラフト、操作イベントは実機確認が必要です。

Universal Remote はオペレーターに時刻と天候の変更項目を表示します。
天候操作の対象はオーバーワールドです。

## Auto Replant

サバイバルでクワを使って成熟した小麦、ニンジン、ジャガイモ、ビートルートを収穫すると、
所持品の種または作物を1個使って植え直します。耕地が残り、収穫位置が空気の場合に実行します。
設定 ID は `auto_replant` です。成長状態と収穫後の挙動は実機確認が必要です。

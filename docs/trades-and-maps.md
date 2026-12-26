# Bribe and Auto Updating Map

## Bribe

An operator can enable villager trade reset in the Admin Remote. It is disabled
by default. In survival, sneak and interact with a villager while holding an
emerald. Confirm to spend one emerald and replace the villager.

The replacement is a newly spawned villager. Its name and rotation are copied,
but its profession, trades, experience, and other entity data may be lost.
It can acquire a profession again through normal village mechanics. This
approach cannot reroll individual offers while retaining the villager's progress.

## Auto Updating Map

Craft and select the Auto Updating Map controller in the Overworld. The first
selection records the current level-zero map grid. Carry paper and leave an
empty inventory slot. When the player enters another grid, the controller
consumes one paper and supplies a native empty map. Use that empty map to
activate it in the game.

The controller generates maps for 128-block grids and checks every two
seconds. It does not read a native map's ID, zoom level, or locked state.
Existing maps are kept in the inventory. The controller tracks the last grid
per player and can produce another map when returning to a previous grid.
The native map activation and villager replacement require in-game testing.

## 日本語

Bribe は管理用リモートからオペレーターが有効にできます。初期状態は無効です。
サバイバルでエメラルドを持ってしゃがみ、村人を操作して確認すると、
エメラルド1個を消費して村人を新しく生成します。職業、取引、経験値などの
情報が失われる場合があります。名前と向きは引き継ぎます。

Auto Updating Map はオーバーワールドで専用アイテムを手に持つと追跡を開始します。
紙と所持品の空き枠を用意して地図の区画を越えると、紙1個を空の地図に変換します。
受け取った地図を使用して有効化してください。128ブロック単位で追跡し、
既存の地図の ID や縮尺は読み取りません。戻った区画でも地図を補充します。
両機能の実機動作は確認が必要です。

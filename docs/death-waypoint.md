# Death Waypoint

プレイヤーの死亡時に、その地点の整数座標とディメンションを個人の Dynamic Properties に保存します。
リスポーン後、本人のチャットに前回の死亡地点を表示します。
初回ログイン時には表示しません。

設定 ID は `death_waypoint` です。保存先は `openessentials:death_waypoint` です。
死亡イベント時のプレイヤー情報の取得と再起動後の保存は Minecraft 実機で確認が必要です。

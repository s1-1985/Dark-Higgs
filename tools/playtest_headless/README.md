# playtest_headless — ブラウザなしの検証プレイ (第257弾)

Playwright のブラウザが入らない環境でも COM 対戦・台本どおりの「人の操作」を回して数値を取るための道具。
jsdom で index.html を読み、Canvas・音は空の代用品、`Math.random` は種で固定、`window.__simSteps(n)` で描画なしに進める。

準備 (リポジトリの外に入れる):
```
mkdir -p /tmp/dhenv && cd /tmp/dhenv && npm i jsdom@26
export JSDOM_DIR=/tmp/dhenv/node_modules/jsdom
```

使い方:
```
# COM対戦1試合: 出力 モード 自機艦 敵艦 自機性格 敵性格 種 分
node tools/playtest_headless/run1.cjs /tmp/dhout/x.json core assault assault standard aggressive 601 15
# 8性格ペア×種2 を4並列 (OUT で出力先)
OUT=/tmp/dhout bash tools/playtest_headless/batch.sh core core 15
# 表と平均 (聞こえた/見えた/初弾/占有の秒・最長の無風時間・双方が何も知らない割合・最接近)
node tools/playtest_headless/analyze.cjs core /tmp/dhout
# 台本の人: 最寄りのコロニーへ指定の構えで行き、着いたら惰性で居座る
node tools/playtest_headless/human1.cjs /tmp/dhout/h.json aggressive 701 cruise core 15
```
速さの目安: 1フレーム約1.2ms。コア試作15分の試合で30〜45秒、通常20分で約90秒。
限界: 描画・音・タッチ操作は確かめられない (手触りは実機で)。

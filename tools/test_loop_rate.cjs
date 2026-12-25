// python3 -m http.server 8099 → node tools/test_loop_rate.cjs
// 画面の更新回数 (30〜144Hz) によらず、ゲームが実時間どおり (1倍 = 毎秒60歩) に進むか
const { chromium } = require('playwright'), assert = require('node:assert/strict');
(async () => {
    const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
    const p = await b.newPage();
    await p.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await p.goto((process.env.TEST_BASE_URL || 'http://127.0.0.1:8099') + '/prototype/index.html');
    const rows = await p.evaluate(() => {
        let t = 1000, n = 0, d = 0; performance.now = () => t;
        player = { hp: 100 }; stepWorld = () => { n++; }; renderWorld = () => { d++; }; updateRecenterChip = () => {};
        const out = [];
        for (const hz of [20, 30, 50, 60, 90, 120, 144]) for (const speed of [0.5, 1, 4]) {
            gameSpeed = speed; _loopNext = _loopLast = 0; _speedAcc = 0; n = d = 0; let max = 0;
            for (let i = 0; i < hz * 20; i++) { t += 1000 / hz + (i % 2 ? 0.8 : -0.8); const a = n; gameLoop(); max = Math.max(max, n - a); }
            out.push({ hz, speed, steps: n / 20, draws: d / 20, max });
        }
        // 画面を30秒離れて戻った時に、溜まった分を一気に進めない
        gameSpeed = 1; n = 0; t += 30000; gameLoop(); out.push({ away: n });
        return out;
    });
    for (const r of rows) {
        if (r.away !== undefined) { assert.ok(r.away <= 4, 'catch-up ' + r.away); continue; }
        console.log(`${r.hz}Hz x${r.speed}: ${r.steps.toFixed(1)}歩/秒 ${r.draws.toFixed(0)}描画/秒 1描画の最大${r.max}歩`);
        assert.ok(Math.abs(r.steps / (60 * r.speed) - 1) < 0.02, 'rate');
        assert.ok(r.draws <= 61);
        if (r.speed === 1 && r.hz >= 60) assert.equal(r.max, 1, 'judder');
    }
    await b.close(); console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });

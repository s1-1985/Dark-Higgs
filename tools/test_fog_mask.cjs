// python3 -m http.server 8099 → node tools/test_fog_mask.cjs
// 通常モードの霧の板: 自艦の居る所は晴れ・視界の外は暗い。艦やカメラが動いた後の描画でも同じ (前の板が残らない)
const { chromium } = require('playwright'), assert = require('node:assert/strict');
(async () => {
    const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
    const p = await b.newPage({ viewport: { width: 844, height: 390 } });
    await p.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await p.goto((process.env.TEST_BASE_URL || 'http://127.0.0.1:8099') + '/prototype/index.html');
    const rows = await p.evaluate(() => {
        comCfg = { ...comDefaultCfg(), ship: 'assault', enemy: 'assault', mode: 'br', pCtl: 'com', cap: false, think: false, higgsView: true };
        window.__rpSeed = 501; startComDemo(); window.__simSteps(120); cameraFollowPlayer = false; higgsGrid.fill(0);
        const alpha = (sx, sy) => { const x = Math.round(sx / cssW * _fogCv.width), y = Math.round(sy / cssH * _fogCv.height); return _fogCv.getContext('2d').getImageData(x, y, 1, 1).data[3]; };
        const out = [];
        for (const [zoom, dx, dy] of [[0.08, 0, 0], [0.08, 250, 60], [0.12, -200, -50], [0.05, 150, -80], [0.05, 0, 0]]) { // 画面の中で自艦の位置をずらす
            camera.zoom = zoom; camera.x = player.x - (cssW / 2 + dx) / zoom; camera.y = player.y - (cssH / 2 + dy) / zoom;
            window.__simSteps(1); renderWorld();
            const s = worldToScreen(player.x, player.y), far = s.sx > cssW / 2 ? 20 : cssW - 20;
            out.push({ zoom, dx, dy, ship: alpha(s.sx, s.sy), far: alpha(far, cssH - 10) });
        }
        return out;
    });
    console.log(rows);
    for (const r of rows) { assert.ok(r.ship < 60, 'fog over own ship'); assert.ok(r.far > 230, 'clear outside vision'); }
    await b.close(); console.log('ok');
})().catch(e => { console.error(e.message); process.exit(1); });

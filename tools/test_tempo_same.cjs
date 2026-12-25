// 第270弾: 「展開: じっくり」とコア試作の試合が、別の版 (REF のサーバー) と同じ種で完全に一致するかを比べる。node tools/test_tempo_same.cjs   env: REF=http://127.0.0.1:8098 NEW=http://127.0.0.1:8099 F=歩数
const { chromium } = require('playwright');
const REF = process.env.REF || 'http://127.0.0.1:8098', NEW = process.env.NEW || 'http://127.0.0.1:8099', F = +process.env.F || 18000;
const CASES = [['carrier', 'carrier', 'br', 'commander', 'aggressive', 1], ['stealth', 'assault', 'br', 'aggressive', 'aggressive', 2], ['carrier', 'stealth', 'sd', 'commander', 'hunter', 3], ['assault', 'assault', 'core', 'standard', 'aggressive', 4]];
(async () => {
    const b = await chromium.launch(); let bad = 0;
    async function run(base, c) {
        const p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
        await p.addInitScript(s => { let a = s >>> 0; window.__R = () => { a = s >>> 0; }; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; window.requestAnimationFrame = () => 0; window.__spawnMin = 7000; window.__spawnVar = 1000; }, 40 + c[5]);
        await p.route(/\.(webp|png|jpg|mp3|glb|svg)(\?|$)/, r => r.abort());
        await p.goto(base + '/prototype/index.html');
        const r = await p.evaluate(({ c, F }) => {
            window.__R(); comCfg = Object.assign(comDefaultCfg(), { ship: c[0], enemy: c[1], mode: c[2], pPreset: c[3], ePreset: c[4], pCtl: 'com', cap: false, think: false, map: { ...MAP_DEF, tempo: 0 } });
            Object.assign(comCfg.pp, COM_PRESETS[c[3]].p); Object.assign(comCfg.ep, COM_PRESETS[c[4]].p); window.__rpSeed = 3000 + c[5]; startComDemo();
            const o = []; let drones = 0;
            while (_frameCount < F) { __simSteps(300); drones = Math.max(drones, playerDrones.length + enemies.filter(e => e.type === 'fighter').length);
                o.push([_frameCount, player && player.x, player && player.y, player && player.hp, enemies.map(e => [e.x, e.y, e.hp]), playerDrones.map(d => [d.x, d.y, d.hp]), matchRec.ev.length]); if (!player || player.hp <= 0 || sectorCleared) break; }
            return { o: JSON.stringify(o), n: o.length, f: _frameCount, drones, ev: matchRec.ev.length };
        }, { c, F });
        await p.close(); if (errs.length) { bad++; console.log('ERR', base, errs[0]); } return r;
    }
    await Promise.all(CASES.map(async c => { const [x, y] = await Promise.all([run(REF, c), run(NEW, c)]); const ok = x.o === y.o; if (!ok) bad++; console.log(ok ? '一致' : '不一致', c.join('/'), '歩数', y.f, '最大ドローン', y.drones, '出来事', y.ev); }));
    await b.close(); process.exitCode = bad ? 1 : 0;
})();

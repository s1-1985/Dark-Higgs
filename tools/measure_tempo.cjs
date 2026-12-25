// 通常モードの「試合の展開」を比べる。ルートで python3 -m http.server 8099 → node tools/measure_tempo.cjs out.json
//   env: T="28000,10000,1;18000,4000,1.4" (開始距離の最小,幅,速さ倍率) MIN=分 SEEDS=1,2 W=並列
const fs = require('fs'), { chromium } = require('playwright');
const MIN = +process.env.MIN || 15, W = +process.env.W || 4, SEEDS = (process.env.SEEDS || '1,2').split(',').map(Number);
const TT = (process.env.T || '28000,10000,1;18000,4000,1.4').split(';').map(x => x.split(',').map(Number));
const PAIRS = [['assault', 'assault', 'standard', 'standard'], ['assault', 'assault', 'aggressive', 'cautious'], ['stealth', 'assault', 'stealthy', 'standard'], ['carrier', 'assault', 'commander', 'aggressive'], ['stealth', 'stealth', 'hunter', 'hunter'], ['carrier', 'carrier', 'standard', 'standard']];
(async () => {
    const b = await chromium.launch(), jobs = [], res = [];
    TT.forEach((t, ti) => PAIRS.forEach((c, ci) => SEEDS.forEach(s => jobs.push({ t, ti, c, ci, s }))));
    async function one(j) {
        const p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
        await p.addInitScript(s => { let a = s >>> 0; window.__R = () => { a = s >>> 0; }; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; window.requestAnimationFrame = () => 0; }, 100 + j.s);
        await p.route(/\.(webp|png|jpg|mp3|glb|svg)(\?|$)/, r => r.abort());
        await p.goto('http://127.0.0.1:' + (process.env.PORT || 8099) + '/prototype/index.html');
        const r = await p.evaluate(({ t, c, s, F }) => {
            window.__R(); TEMPO[1] = { min: t[0], var: t[1], spd: t[2] };
            comCfg = Object.assign(comDefaultCfg(), { ship: c[0], enemy: c[1], mode: 'br', pPreset: c[2], ePreset: c[3], pCtl: 'com', cap: false, think: false, map: { ...MAP_DEF, tempo: 1 } });
            Object.assign(comCfg.pp, COM_PRESETS[c[2]].p); Object.assign(comCfg.ep, COM_PRESETS[c[3]].p);
            window.__rpSeed = 7000 + s; startComDemo();
            const o = { heardP: 0, heardE: 0, sight: 0, dmin: 1e9, near: 0 }; const d0 = Math.hypot(enemies[0].x - player.x, enemies[0].y - player.y);
            while (_frameCount < F) {
                __simSteps(30); const e = enemies.find(q => q.type !== 'fighter'); if (!e || !player || player.hp <= 0 || sectorCleared) break;
                const d = Math.hypot(e.x - player.x, e.y - player.y); o.dmin = Math.min(o.dmin, d); if (d < 6000) o.near += 30;
                if (!o.heardP && passiveBearings.some(q => q.sourceId === 'e-' + e.uid)) o.heardP = _frameCount;
                if (!o.sight && e.inVision) o.sight = _frameCount;
            }
            const ev = matchRec.ev, first = ev.find(q => /^fire/.test(q.k || q[1] || ''));
            const e = enemies.find(q => q.type !== 'fighter');
            return Object.assign(o, { d0, f: _frameCount, end: !player || player.hp <= 0 ? 'e' : sectorCleared ? 'p' : '-', hpP: player ? player.hp / player.maxHp : 0, hpE: e ? e.hp / e.maxHp : 0, kinds: ev.reduce((a, q) => { const k = q.k || q[1]; a[k] = (a[k] || 0) + 1; return a; }, {}), fire: first ? (first.t ?? first[0]) : null });
        }, { ...j, F: MIN * 3600 }).catch(e => ({ err: e.message }));
        await p.close(); Object.assign(r, { ti: j.ti, ci: j.ci, s: j.s, errs }); res.push(r);
    }
    await Promise.all(Array.from({ length: W }, async () => { while (jobs.length) await one(jobs.shift()); }));
    await b.close(); fs.writeFileSync(process.argv[2] || '/dev/null', JSON.stringify(res));
    const med = a => { a = a.filter(x => x != null && x).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };
    TT.forEach((t, ti) => { const R = res.filter(r => r.ti === ti && !r.err), n = R.length; const hit = R.filter(r => r.hpP < 0.999 || r.hpE < 0.999 || r.end !== '-');
        console.log(t.join('/'), 'n' + n, '開始', (R.reduce((a, r) => a + r.d0, 0) / n / 1000).toFixed(1) + 'km', '聴いた', R.filter(r => r.heardP).length, '(中央' + ((med(R.map(r => r.heardP)) || 0) / 60 | 0) + 's)', '目視', R.filter(r => r.sight).length, '(' + ((med(R.map(r => r.sight)) || 0) / 60 | 0) + 's)', '損傷あり', hit.length, '決着', R.filter(r => r.end === 'p').length + '/' + R.filter(r => r.end === 'e').length, '最接近中央', (med(R.map(r => r.dmin)) / 1000).toFixed(1) + 'km', '6km以内の時間', (R.reduce((a, r) => a + r.near / r.f, 0) / n * 100).toFixed(0) + '%', '例外', res.filter(r => r.ti === ti && (r.err || r.errs.length)).length); });
    const bad = res.find(r => r.err || r.errs.length); if (bad) console.log('ERR', bad.err || bad.errs[0]);
})();

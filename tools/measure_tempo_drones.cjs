// 第270弾: 「展開」の2つで、艦とドローンの関係が同じかを見る。ルートで python3 -m http.server 8099 → node tools/measure_tempo_drones.cjs
//   敵艦を台本どおりに動かし (射撃・迎撃は敵のロジックのまま)、自機のドローンに攻撃を命じる。霧なし。env: N=試行数 PORT=
const { chromium } = require('playwright');
const N = +process.env.N || 8, PORT = process.env.PORT || 8099;
const CASES = [ // [名前, 敵の艦種, 出すドローン, 機数, 敵の動き (巡航の何倍で遠ざかるか), 秒]
    ['戦闘機5機→止まった攻撃型', 'assault', 'attack', 5, 0, 60], ['戦闘機5機→全速で逃げる攻撃型', 'assault', 'attack', 5, 1.5, 60],
    ['戦闘機5機→全速で逃げる潜航型', 'stealth', 'attack', 5, 1.5, 60], ['Tech1機→止まった攻撃型', 'assault', 'mech', 1, 0, 90],
    ['突撃艇を単独→止まった攻撃型', 'assault', 'boarder', 1, 0, 60], ['突撃艇を単独→巡航で逃げる潜航型', 'stealth', 'boarder', 1, 1, 60]];
(async () => {
    const b = await chromium.launch(), rows = {}; let bad = 0;
    const jobs = []; for (const T of [0, 1]) CASES.forEach((c, ci) => { for (let s = 0; s < N; s++) jobs.push({ T, c, ci, s }); });
    async function one(j) {
        const p = await b.newPage(); p.on('pageerror', e => { bad++; console.log('ERR', e.message); });
        await p.addInitScript(s => { let a = s >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; window.requestAnimationFrame = () => 0; }, 500 + j.s);
        await p.route(/\.(webp|png|jpg|mp3|glb|svg)(\?|$)/, r => r.abort());
        await p.goto('http://127.0.0.1:' + PORT + '/prototype/index.html');
        const r = await p.evaluate(({ T, c, s }) => {
            comCfg = Object.assign(comDefaultCfg(), { ship: 'carrier', enemy: c[1], mode: 'br', pCtl: 'com', cap: false, think: false, map: { ...MAP_DEF, tempo: T } });
            window.__rpSeed = 9000 + s; startComDemo(); comPilotStep = () => {}; autoAttackEnabled = false; higgsGrid.fill(0);
            const e = enemies.find(q => q.type !== 'fighter'), cx = MAP_CX - 9000, cy = MAP_CY, a = 0;
            const v = shipCruiseSpeed(c[1], GEN_FOCUS.balance.engine, 1) * c[4], d0 = c[2] === 'boarder' ? 3000 : 1300; let ex = cx + d0;
            e.enemyMat = 0; const hp0 = e.maxHp; let taken = 0, last = e.hp = hp0, latch = 0;
            for (let i = 0; i < c[3]; i++) _spawnDrone(c[2]);
            const D = playerDrones.slice(), dead = [];
            if (c[4] > 0) D.forEach((d, i) => { d.x = ex - 700 - 60 * i; d.y = cy + (i - 2) * 60; d.angle = 0; }); // 逃げる相手: すぐ後ろから追い始める
            let f = 0; for (; f < c[5] * 60; f++) {
                ex += v; e.x = ex; e.y = cy; e._v = v; e.angle = a; e.currentSpeed = v; e.inVision = true; e.visible = true;
                player.x = c[4] > 0 ? ex - 2500 : cx; player.y = cy; player.angle = 0; player.hp = player.maxHp; player.currentSpeed = 0; projectiles.forEach(q => { if (!q.isPlayer && q.target === player) q.active = false; });
                if (f % 60 === 0) { if (c[2] === 'boarder') D.forEach(d => { d._bo = { x: ex, y: cy, ent: e, f: _frameCount }; }); else droneOrders[c[2]] = { kind: 'attack', x: ex, y: cy }; }
                __simSteps(1);
                if (e.hp < last) taken += last - e.hp; e.hp = hp0; last = hp0; e._dying = 0;
                if (e._board && !latch) latch = f; if (latch) break;
                D.forEach((d, i) => { if (d.hp <= 0 && !dead[i]) dead[i] = f; });
                if (D.every(d => d.hp <= 0)) break;
            }
            return { taken: taken / hp0, latch: latch ? 1 : 0, t: f / 60, alive: D.filter(d => d.hp > 0).length };
        }, j).catch(e => ({ err: e.message.slice(0, 200) }));
        await p.close(); if (r.err) { bad++; console.log('ERR', r.err); return; } (rows[j.ci + '|' + j.T] = rows[j.ci + '|' + j.T] || []).push(r);
    }
    await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await one(jobs.shift()); }));
    await b.close(); const m = (R, k) => R.reduce((a, r) => a + r[k], 0) / R.length;
    CASES.forEach((c, ci) => { for (const T of [0, 1]) { const R = rows[ci + '|' + T] || []; if (R.length) console.log((T ? '早め    ' : 'じっくり'), c[0], c[2] === 'boarder' ? '取り付き ' + R.filter(r => r.latch).length + '/' + R.length : '与えた損害 ' + (m(R, 'taken') * 100).toFixed(1) + '%', '残り', m(R, 'alive').toFixed(1) + '/' + c[3], '時間', m(R, 't').toFixed(0) + 's'); } });
    if (bad) process.exitCode = 1;
})();

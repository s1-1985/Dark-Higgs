// 第259弾 (計測のみ): 気付いていない相手に当てたのに奇襲にならない理由を調べる。
// 'alerted' にする全ての箇所に番号を付け、撃った瞬間・当たった瞬間の相手の状態と「最後に警戒にした箇所」を記録する。
// 準備: python3 -m http.server 8099 / 使い方: node tools/diag_ambush.cjs out.json prototype/game.js
const fs = require('fs'), { chromium } = require('playwright');
const out = process.argv[2]; let src = fs.readFileSync(process.argv[3], 'utf8');
const F = (+process.env.MIN || 15) * 3600, W = +process.env.W || 4;
const SEEDS = (process.env.SEEDS || '501,502').split(',').map(Number);
// 箇所番号 → 行番号
const lines = src.split('\n'); const site = {}; let n = 0;
for (let i = 0; i < lines.length; i++) lines[i] = lines[i].replace(/([A-Za-z_$][\w$]*(?:\.[\w$]+)*)\.detectionState = 'alerted'/g, (m, o) => { n++; site[n] = i + 1; return `(${o}._dsSite = ${n}, ${o}._dsF = _frameCount, ${o}.detectionState = 'alerted')`; });
src = lines.join('\n');
const pairs = [['standard', 'standard'], ['aggressive', 'aggressive'], ['stealthy', 'stealthy'], ['hunter', 'hunter'], ['cautious', 'cautious'], ['aggressive', 'stealthy'], ['hunter', 'aggressive'], ['schemer', 'standard']];
const cases = []; for (const [a, b] of pairs) for (const sd of SEEDS) cases.push([a + '-' + b + '-' + sd, sd + a.length * 13 + b.length, a, b]);
(async () => {
    const br = await chromium.launch(); const res = []; let i = 0;
    async function one(c) {
        const p = await br.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
        await p.addInitScript(s => { let a = s >>> 0; window.__R = () => { a = s >>> 0 }; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }; window.requestAnimationFrame = () => 0 }, c[1]);
        await p.route('**/prototype/game.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: src }));
        await p.goto('http://127.0.0.1:8099/prototype/index.html');
        const r = await p.evaluate(([name, seed, pP, eP, F, MODE]) => {
            localStorage.setItem('darkEchoBriefed', '1'); comCfg = comDefaultCfg();
            Object.assign(comCfg, { ship: 'assault', enemy: 'assault', mode: MODE, pPreset: pP, ePreset: eP, pp: { ...COM_PRESETS[pP].p }, ep: { ...COM_PRESETS[eP].p }, pCtl: 'com', higgsView: true, think: false, cap: false, lo: null });
            window.__R(); window.__rpSeed = seed; gameLoopRunning = true; startComDemo();
            const E0 = () => enemies.find(e => e.type !== 'fighter');
            const lastObs = sa => { if (!sa || !sa.obs || !sa.obs.length) return -1e9; let m = -1e9; for (const o of sa.obs) m = Math.max(m, o.f || 0); return m; };
            const ev = []; let amb0 = huntStats ? huntStats.ambushes || 0 : 0;
            const _mre = matchRecEvent;
            window.matchRecEvent = function (kind, x, y, text) {
                try {
                    const E = E0();
                    if (E && player && ['fireP', 'fireE', 'hitE', 'hitP'].includes(kind) && ev.length < 60) {
                        const f = _frameCount, D = Math.round(Math.hypot(E.x - player.x, E.y - player.y));
                        const o = { k: kind, f, d: D, tx: String(text || '').slice(0, 40) };
                        // 撃たれる側 = 敵 (fireP/hitE) / 自機 (fireE/hitP)
                        if (kind === 'fireP' || kind === 'hitE') {
                            o.st = E.detectionState; o.site = E._dsSite || 0; o.ago = E._dsF != null ? f - E._dsF : null;
                            o.alertLeft = (E._alertUntil || 0) - f; o.heardAgo = f - lastObs(E._sa); o.seen = E.detectionTimer > 60;
                            o.amb = (huntStats ? huntStats.ambushes || 0 : 0) - amb0;
                        } else {
                            const sa = _signalAnalysis[enemySid(E)];
                            o.heardAgo = f - Math.max(lastObs(sa), sa && sa.ping ? sa.ping.f : -1e9); o.seen = !!E.inVision;
                            o.palertLeft = (player._alertUntil || 0) - f; o.arm = !!E._armUnseen; o.armAgo = E._armF != null ? f - E._armF : null;
                            o.amb = /奇襲/.test(o.tx);
                        }
                        ev.push(o);
                    }
                } catch (e) { }
                return _mre.apply(this, arguments);
            };
            while (_frameCount < F) { window.__simSteps(30); const E = E0(); if (!E || !player || player.hp <= 0 || sectorCleared) break; }
            return { name, frames: _frameCount, ev, amb: (huntStats ? huntStats.ambushes || 0 : 0) - amb0 };
        }, [...c, F, process.env.MODE || 'core']);
        r.errors = errs.slice(0, 3); await p.close(); return r;
    }
    async function wk() { while (i < cases.length) { const c = cases[i++]; try { const r = await one(c); res.push(r); console.log(r.name, r.frames, r.ev.length, r.errors[0] || '') } catch (e) { console.log('ERR', c[0], e.message) } fs.writeFileSync(out, JSON.stringify({ site, res }, null, 1)) } }
    await Promise.all(Array.from({ length: W }, wk)); await br.close();
})();

// python3 -m http.server 8099  →  node tools/test_core_cloud.cjs
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
(async () => {
    const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
    try {
        const p = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
        const errors = [];
        p.on('pageerror', e => errors.push(e.message));
        await p.addInitScript(() => { window.requestAnimationFrame = () => 0; });
        await p.goto((process.env.TEST_BASE_URL || 'http://127.0.0.1:8099') + '/prototype/index.html');
        const result = await p.evaluate(() => {
            const check = (cond, message) => { if (!cond) throw Error(message); };
            localStorage.setItem('darkEchoBriefed', '1');
            comCfg = { ...comDefaultCfg(), ship: 'assault', enemy: 'assault', mode: 'core',
                pCtl: 'com', cap: false, think: false, higgsView: true };
            window.__rpSeed = 501;
            gameLoopRunning = true; startComDemo(); window.__simSteps(30);
            const e = enemies.find(q => q.type !== 'fighter');
            check(coreMode && e, 'コア試作起動');
            renderWorld();
            const sky = b => coreSkyRange({ opticalSig: b, heatSig: 0 });
            check(sky(0) === 450 && sky(0.05) === 12000 && sky(1) === 12000, 'C上限と下限');
            const x = MAP_CX, y = MAP_CY;
            player.x = x; player.y = e.y = y; e.x = x + 5000;
            isBottomed = false; e._hiding = e._coreQuiet = false;
            const bright = { optic: 0.049, heat: 0 }, dark = { optic: 0.013, heat: 0 };
            player._sigPk = dark; e._sigPk = bright;
            higgsGrowth = 0; higgsGrid.fill(0);
            check(coreSightPair(e, 5000, 0) && !e._coreSees, '暗い艦が先に発見');
            player._sigPk = bright; e._sigPk = dark;
            check(!coreSightPair(e, 5000, 0) && e._coreSees, '陣営を逆転');
            e._sigPk = bright; higgsGrid.fill(0.3);
            check(Math.abs(coreCloudDepth(player, e, 5000) - 1.5) < 1e-5, '薄い雲の積分');
            check(!coreSightPair(e, 5000, 0) && !e._coreSees, '長い雲で双方遮蔽');
            e.x = x + 450; higgsGrid.fill(1);
            check(coreSightPair(e, 450, 0) && e._coreSees, '至近');
            player._opticBlind = 1;
            check(!coreSightPair(e, 450, 0) && e._coreSees, '光学妨害');
            player._opticBlind = 0;
            const load = kind => coreTrailLoad(kind, 1, 0);
            check(load('photon') < load('pulse') && load('photon') < load('higgs'), 'フォトンの痕跡');
            const emission = engine => emitSigs({engine, engineOn: true, thrust: 0.04, hHere: 0});
            check(emission('photon').optic > emission('higgs').optic, '低推力でも光る');
            wakeRibbons = []; higgsGrid.fill(0);
            recordWake('player', x, y, 1, 1, true, 'higgs');
            coreMissileWake({ x, y, isPlayer: false });
            check(!wakeRibbons.length, '晴れ間は記録しない');
            higgsGrid.fill(1);
            const m = {x, y, isPlayer: false}, m2 = {x, y, isPlayer: true};
            coreMissileWake(m); coreMissileWake(m2);
            _frameCount += WAKE_SAMPLE; m.x += HG_CELL; m2.x -= HG_CELL;
            coreMissileWake(m); coreMissileWake(m2);
            check(wakeRibbons.length === 2 && wakeRibbons.every(w => w.pts.length === 2), '弾の混線なし');
            for (const [observer, side] of [[player,false],[e,true]]) {
                analyzeCoreWake(observer, side, BANDS);
                check(!coreTraceJobs.has(observer), '未成熟は読めない');
            }
            _frameCount += TRAIL_SETTLE;
            analyzeCoreWake(player, false, ['em']);
            check(!coreTraceJobs.has(player), '帯域外');
            analyzeCoreWake(e, true, BANDS);
            check(coreTraceJobs.get(e)?.dir === 4, '敵の観測も西行きを読む');
            // 描画も各席の持ち物だけ。敵の生の航跡を線で追えない。
            const strokes = [], brush = { save(){}, restore(){}, beginPath(){}, moveTo(){},
                lineTo(x){strokes.push(x);}, stroke(){} };
            const cam = [camera.x,camera.y]; camera.x = x; camera.y = y;
            drawCoreWakes(brush, 1);
            check(strokes.length === 2 && strokes.every(v => v === m2.x), '自席には自分の線だけ');
            strokes.length = 0;
            drawCoreWakes(brush, 1, true);
            check(strokes.length === 2 && strokes.every(v => v === m.x), '敵席には敵の線だけ');
            [camera.x,camera.y] = cam;
            // 同じ採取周期内に雲を出て戻っても、線をつながない。
            const crossing = {x,y,isPlayer:true};
            coreMissileWake(crossing);
            higgsGrid.fill(0); crossing.x += HG_CELL; coreMissileWake(crossing);
            higgsGrid.fill(1); crossing.x += HG_CELL; coreMissileWake(crossing);
            check(wakeRibbons.length === 4 && wakeRibbons[2].closed, '雲の切れ目');
            const run = (gain, change) => {
                setGenMT('ai', gain);
                _frameCount += WAKE_SAMPLE;
                wakeRibbons = []; player._cloudClue = null; coreTraceJobs.delete(player);
                const record = () => recordCoreWake('e-test', x + 100, y, 'missile', 1);
                recordCoreWake('e-test', x, y, 'missile', 1); _frameCount += WAKE_SAMPLE; record();
                _frameCount += TRAIL_SETTLE; const start = _frameCount;
                analyzeCoreWake(player, false, BANDS);
                check(!coreTraceHint(player) && coreTraceReport(player).includes('解析中'), '解析中に方位を出さない');
                while (!coreTraceHint(player) && _frameCount - start < TRAIL_LIFE.heat) {
                    _frameCount += WAKE_SAMPLE;
                    if (change && _frameCount - start === 300) setGenMT('ai', 2);
                    analyzeCoreWake(player, false, BANDS);
                }
                const clue = coreTraceHint(player);
                check(clue && clue.dir === 0 && clue.missile && coreTraceText(clue).includes('西 → 東'), '解析後の進行方向');
                check(Object.keys(clue).sort().join() === 'band,dir,missile,until', '座標・速度・真の船体への参照なし');
                return (_frameCount - start) / 60;
            };
            const low = run(0.5), normal = run(1), high = run(2), changed = run(0.5,true);
            check(high < normal && normal < low && high < changed && changed < low, 'AI出力変更');
            coreHudUpdate(); renderWorld();
            check(document.querySelector('.cs-trace')?.textContent.includes('西 → 東'), '解析結果HUD');
            _frameCount += TRAIL_LIFE.heat + WAKE_SAMPLE;
            check(!coreTraceHint(player), '手掛かりの失効');
            const bench = h => {
                higgsGrid.fill(h);
                const t = performance.now();
                for (let n = 0; n < 100; n++) { _frameCount += 6; coreLightRays(player); }
                return +((performance.now()-t)/100).toFixed(3);
            };
            return {low, normal, high, changed, rayMsClear: bench(0), rayMsCloud: bench(0.3)};
        });
        console.log(result);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

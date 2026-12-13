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
        const result = await p.evaluate(async () => {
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
            delete player._coreHull; delete e._coreHull;
            player._sigPk = dark; e._sigPk = bright;
            higgsGrowth = 0; higgsGrid.fill(0);
            // 第264弾。まず実際の抽選結果。以下の独立した場面では地形を明示する。
            check(debrisField.length===4 && wreckField.length===2 && coreSolids.length>0, '岩石4・残骸2');
            const realBelts = [debrisField, wreckField];
            const bank = {x:x+2000,y,r:1000,density:0.85,st:[{x:x+2000,y,s:1600}]};
            const cameraBefore = {...camera};
            camera.zoom = .05;
            camera.x=x-370/camera.zoom;
            camera.y=y-185/camera.zoom;
            const testCanvas=document.createElement('canvas');
            testCanvas.width=844; testCanvas.height=390;
            const pen=testCanvas.getContext('2d',{willReadFrequently:true});
            const pixel=(x,y)=>[...pen.getImageData(x,y,1,1).data].join(',');
            const paint=()=>{
                _frameCount++;
                pen.fillStyle='#ff1199';pen.fillRect(0,0,844,390);
                drawFogOfWar(pen);
            };
            for(const kind of ['rock','wreck']) {
                debrisField=kind==='rock'?[bank]:[];
                wreckField=kind==='wreck'?[bank]:[];
                indexCoreSolids();
                check(!coreSightPair(e,5000,0)&&!e._coreSees,kind+' 双方向の視線遮断');
                check(!coreFlashVisible(e,player,5000,0)&&!coreFlashVisible(player,e,5000,0),kind+' 発光の遮断');
                check(coreLightRays(player)[0]<2000 && coreLightRays(player)[48]===12000,kind+' 片側の影');
                paint();
                check(pixel(620,185)==='0,0,0,255' && pixel(320,185)!=='0,0,0,255',kind+' 影だけ黒');
                player.y=e.y=y+1000;
                check(coreSightPair(e,5000,0) && !e._coreSees && coreLightRays(player)[0]===12000,kind+' 横に動いて視線が通る');
                player.y=e.y=y;
            }
            debrisField=[];wreckField=[];indexCoreSolids();
            higgsGrid.fill(.3);paint();
            check(pixel(620,185)==='0,0,0,255','長い雲の先は黒');
            higgsGrid.fill(0);
            player.x=MAP_CX+MAP_RADIUS-1000;
            camera.x=player.x-370/camera.zoom;
            paint();
            check(pixel(500,185)==='0,0,0,255' && pixel(320,185)!=='0,0,0,255','円の外は黒');
            player.x=x;
            Object.assign(camera,cameraBefore);
            enterMapMode();
            const pad=uiInsets(), r=MAP_RADIUS*camera.zoom, center=worldToScreen(MAP_CX,MAP_CY);
            check(center.sx-r>pad.left && center.sx+r<cssW-pad.right &&
                center.sy-r>pad.top && center.sy+r<cssH,'全体図の円が画面に収まる');
            exitMapMode();
            check(camera.zoom===cameraBefore.zoom,'全体図から復帰');
            // 雲単体の試験。シード501では中央の視線に地形が重なる。
            check(coreSightPair(e, 5000, 0) && !e._coreSees, '暗い艦が先に発見');
            player._sigPk = bright; e._sigPk = dark;
            check(!coreSightPair(e, 5000, 0) && e._coreSees, '陣営を逆転');
            e._sigPk = bright; higgsGrid.fill(0.3);
            check(Math.abs(coreCloudDepth(player, e, 5000) - 1.5) < 1e-5, '薄い雲の積分');
            check(!coreSightPair(e, 5000, 0) && !e._coreSees, '長い雲で双方遮蔽');
            higgsGrid.fill(0.2);
            check(!coreSightPair(e, 5000, 0) && !e._coreSees &&
                coreFlashVisible(player, e, 5000, 0) && coreFlashVisible(e, player, 5000, 0),
                '濃度20%が5,000u続く場合、艦影は消えても光が届く');
            e.x = x + 450; higgsGrid.fill(1);
            check(coreSightPair(e, 450, 0) && e._coreSees, '至近');
            player._opticBlind = 1;
            check(!coreSightPair(e, 450, 0) && e._coreSees, '光学妨害');
            player._opticBlind = 0;
            // 明るい艦を置いても、12,000uを超えると発射地点だけが分かる。
            higgsGrid.fill(0);
            e.x = x + 18001;
            check(!coreRecordShot(e) && !coreRecordShot(player), '18,000uを超えると光も届かない');
            e.x = x + 18000;
            check(!coreSightPair(e, 18000, 0) && !e._coreSees, '遠方の艦影は見えない');
            e.inVision = false;
            const f = _frameCount;
            check(coreRecordShot(e) && coreRecordShot(player), '両陣営の発砲光が18,000uまで届く');
            coreReceiveShot(player, e, false); coreReceiveShot(e, player, false);
            check(!coreFlashMark(player) && !coreFlashMark(e), '同フレームには先読みしない');
            e.x -= 900; player.y += 500;
            _frameCount++;
            updateVisionLockOn();
            const seenP = coreFlashMark(player), seenE = coreFlashMark(e);
            check(seenP?.x === x + 18000 && seenE?.y === y && seenE.f === f, '発射位置を双方が記憶');
            check(Object.keys(seenP).sort().join() === 'f,x,y' && !playerLockInfo(e).full &&
                !e._coreSees && !e.detectionTimer, '光から現在地・速度・完全ロックは得られない');
            check(_signalAnalysis[enemySid(e)].ping.x === seenP.x && e._sa.ping.y === seenE.y &&
                e._B.est && e._B.est.vx === 0 && e._B.est.vy === 0, '双方の推定に同じ発光記録を使用');
            e.x -= 900; player.y += 500;
            _frameCount++;
            updateVisionLockOn(); renderWorld();
            check(coreFlashMark(player).x === x + 18000 && coreFlashMark(e).y === y &&
                _signalAnalysis[enemySid(e)].ping.f === f, '発光点は艦の移動に追随しない');
            _frameCount = f + TMA_KEEP;
            check(!coreFlashMark(player) && !coreFlashMark(e), '古い記録は消える');
            player.y = y; e.x = x + 5000;
            higgsGrid.fill(0.3);
            check(!coreRecordShot(e) && !coreRecordShot(player), '濃度30%が5,000u続けば発光も遮られる');
            higgsGrid.fill(0); player._opticBlind = 1;
            check(!coreRecordShot(e), '光学無効時は発光を観測しない');
            player._opticBlind = 0;
            coreRecordShot(e); _frameCount++; coreReceiveShot(player, e, true);
            check(!coreFlashMark(player), '新しい目視を優先');
            for (const ft of ['kinetic', 'missile']) {
                const ship = {};
                const base = {engine:'higgs',engineOn:false,still:true,ft};
                const quiet = emitSigs(base), shot = shipSignals(ship, {...base,ff:1});
                check(coreSkyRange(ship) === coreRangeForLight(quiet.optic + quiet.heat * 0.5) &&
                    shot.heat > quiet.heat && shot.optic === quiet.optic, ft + 'の閃光と排熱が分離する');
            }
            e.x = x + 450; _frameCount = f;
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
            [debrisField,wreckField]=realBelts;indexCoreSolids();
            const oldRng=_simRng;
            const skies=new Set();
            const drawImage=pen.drawImage.bind(pen);
            let skyRect;
            pen.drawImage=(img,...args)=>{
                if(img===matchSky.image) skyRect=args;
                drawImage(img,...args);
            };
            for(const seed of [501,502,503,501]){
                selectMatchSky(seed);await matchSky.image.decode();
                check(matchSky.image.naturalWidth>0,'遠景の読込');
                skyRect=null;
                drawMatchSky(pen);
                const [sx,sy,sw,sh]=skyRect;
                check(Math.abs(sw/sh-matchSky.image.naturalWidth/matchSky.image.naturalHeight)<1e-8,'天体の縦横比');
                check(sx<=pad.left+.01 && sy<=pad.top+.01 && sx+sw>=cssW-pad.right-.01 && sy+sh>=cssH-.01,'遠景の四隅');
                enterMapMode();
                drawMatchSky(pen);
                check(skyRect.join() === [sx,sy,sw,sh].join(), '全体図でも天体を伸縮しない');
                exitMapMode();
                skies.add(matchSky.key);
            }
            check(skies.size===3 && matchSky.key===[...skies][0] && _simRng===oldRng,'3背景と同シードの再現');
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

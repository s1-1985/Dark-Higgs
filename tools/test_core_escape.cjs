// python3 -m http.server 8099 → node tools/test_core_escape.cjs
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
(async () => {
    const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
    try {
      for(const [width,height] of [[667,320],[844,390]]) {
        const page = await browser.newPage({viewport:{width,height},hasTouch:true});
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.addInitScript(() => {window.requestAnimationFrame=()=>0;});
        await page.goto('http://127.0.0.1:8099/prototype/index.html');
        await page.evaluate(()=>{
            localStorage.setItem('darkEchoBriefed','1');
            comCfg = {...comDefaultCfg(), ship:'assault', enemy:'assault', mode:'core', pCtl:'human', cap:false, think:false,
                lo:{e:{assault:{...CORE.loadout, v:{missile:'heavy'}}}}};
            window.__rpSeed=501; gameLoopRunning=true; startHumanFromCfg(); __simSteps(30);
        });
        await page.waitForSelector('#cb-ok',{state:'attached'});
        await page.evaluate(()=>document.getElementById('cb-ok').click());
        await page.evaluate(async ()=>{
            await matchSky.image.decode();
            const e=enemies.find(q=>q.type!=='fighter');
            const check=(ok,label)=>{if (!ok) throw Error(label);};
            setCombatMode('range','auto');
            player.x=camera.x=44000; player.y=camera.y=43500; camera.zoom=.067;
            e.x=player.x+4000; e.y=player.y;
            for(const me of [e,player]) {
                const other=me===player?e:player;
                const reload=me===player?'missileReloading':'_mReload';
                me[reload]=me===player?true:MISSILE_RELOAD_TIME;
                me._lastFireType='missile'; me._lastFireF=_frameCount;
                me.angle=Math.PI/2; me.currentSpeed=1;
                coreWatch(me,null);
                check(!coreReloadCoast(me),'発砲光の観測なし');
                me._pendingFlash={x:other.x,y:other.y,f:_frameCount};
                coreReceiveShot(me,other,true);
                check(!coreRecentShot(me),'発射と同じフレームに反応しない');
                _frameCount++;
                coreReceiveShot(me,other,true);
                coreWatch(me,other);
                check(!coreFlashMark(me) && coreRecentShot(me),'目視中の光は時刻だけ');
                const move=coreWaitManeuver(me);
                check(move?.why==='slip','双方の発砲で即座に推進を切る');
                coreDrift(me,move.ang);
                _frameCount++; coreWatch(me,null);
                const x=me.x, y=me.y, a=me.angle;
                check(coreReloadCoast(me) && me.x===x && me.y>y && me.angle===a,'失探後も進路を保つ');
                _frameCount++;
                const incoming=incomingMissile;
                try {
                    incomingMissile=()=>({});
                    check(!coreReloadCoast(me),'飛来弾の回避を優先');
                } finally { incomingMissile=incoming; }
                me[reload]=0;
                check(!coreReloadCoast(me),'装填終了');
                me[reload]=me===player?true:MISSILE_RELOAD_TIME;
                _frameCount+=MISSILE_RELOAD_TIME;
                check(!coreReloadCoast(me),'発光の記録が古い');
            }
            player.missileReloading=true; player.missileReloadTimer=MISSILE_RELOAD_TIME;
            player._lastFireF=_frameCount; player.angle=0; player.currentSpeed=1;
            e.inVision=false; player.targetEntity=null;
            player._pendingFlash={x:player.x+4000,y:player.y,f:_frameCount};
            _frameCount++;coreReceiveShot(player,e,true);
            coreWatch(player,null);
            setCombatMode('mode','manual');
            check(!coreReloadCoast(player),'手動');
            setCombatMode('range','auto');
            for(let i=0;i<60;i++) { _frameCount++; player.update(); }
            check(coreSlipping(player) && !player._signalInput.engineOn && player._signalInput.mslReload,'推進だけを停止');
            // 目視を失った後で艦首を回しても、手動への移行で進路を変えない。
            player.angle=Math.PI/2;
            renderWorld();updateCombatBar();updateTacStrip();
        });
        const tap=async selector=>{
            const b=await page.locator(selector).boundingBox();
            assert.ok(b && b.width>0 && b.x>=0 && b.x+b.width<=width && b.y+b.height<=height,selector);
            await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
        };
        assert.match(await page.textContent('#cb-course'),/機関停止.*090°.*装填 9秒/);
        assert.equal(await page.textContent('#cb-keep'),'停止を維持');
        if(width===844 && process.env.SHOT) await page.screenshot({path:process.env.SHOT});
        await tap('#cb-keep');
        assert.equal(await page.textContent('#cb-keep'),'再点火');
        assert.ok(await page.evaluate(()=>{
            const x=player.x, y=player.y;
            const remaining=player.missileReloadTimer;
            for (let i=0;i<=remaining;i++) { _frameCount++; player.update(); }
            renderWorld();updateCombatBar();updateTacStrip();
            return playerCoasting && !player.missileReloading && player.x>x && player.y===y;
        }),'再装填後も艦首ではなく惰性の進路を引き継ぐ');
        assert.match(await page.textContent('#cb-course'),/停止維持.*装填完了/);
        assert.match(await page.textContent('#xo-text'),/機関停止を維持中/);
        if(width===844 && process.env.HELD_SHOT) await page.screenshot({path:process.env.HELD_SHOT});
        await tap('#cb-keep');
        assert.equal(await page.evaluate(()=>playerCoasting),false);
        assert.equal(await page.isVisible('#cb-keep'),false);
        await page.evaluate(()=>{coreMode=false;updateCombatBar();});
        assert.equal(await page.isVisible('#cb-coast'),false);
        assert.deepEqual(errors,[]);
        console.log('PASS core escape / hold / restart',width,height);
        await page.close();
      }
    } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});

// python3 -m http.server 8099 → node tools/test_core_watch.cjs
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
            const check = (ok,msg)=>{ if(!ok) throw Error(msg); };
            const e=enemies.find(q=>q.type!=='fighter');
            check(e.wvar.missile==='std','敵だけ通常戦の長射程型が残った');
            for (const me of [player,e]) {
                check(actorWeaponRange(me,'missile')===6000,'標準射程');
                const target={x:me.x+4000,y:me.y};
                const start=_frameCount;
                coreWatch(me,null); coreWatch(me,target);
                check(coreAutoReviewed(me)===(me===player),'人の操作はCOMの周期を待たない');
                comDemo=true;
                const tick=Math.ceil(start/COM_TICK)*COM_TICK;
                for(;_frameCount<=tick;_frameCount++){
                    coreWatch(me,target);
                    check(!coreVisualWeapon(me,4000,0,'missile'),'両COMとも初回判断前に自動で発射しない');
                }
                coreWatch(me,target);
                check(coreAutoReviewed(me),'判断後は自動射撃可');
                comDemo=false;
                check(coreVisualWeapon(me,5999,0,'kinetic')==='missile','近距離用の選択中にも射程内を判定');
                check(!coreVisualWeapon(me,6000,0,'missile'),'射程境界');
                check(!coreVisualWeapon(me,5000,Math.PI,'missile'),'射角外');
                const obs={x:me.x+6601,y:me.y};
                coreWatch(me,null);coreWatch(me,obs);
                check(!coreWaitManeuver(me),'単発の観測から進路を読まない');
                _frameCount++;obs.x--;coreWatch(me,obs);
                check(coreWaitManeuver(me)?.why==='watch' && corePassLabel(me).includes('10秒'),'接近して射程を横切る');
                _frameCount++;obs.x++;coreWatch(me,obs);
                check(!coreWaitManeuver(me),'離れていく相手');
                _frameCount++;obs.y++;coreWatch(me,obs);
                check(!coreWaitManeuver(me),'射程外を通過');
                _frameCount++;obs.x=me.x+4000;coreWatch(me,obs);
                check(coreWaitManeuver(me)?.spd===0,'射程内で減速');
                const fire=me._lastFireType, reload=me===player?'missileReloading':'_mReload', old=me[reload];
                me[reload]=1;me._lastFireType='missile';
                check(!coreVisualWeapon(me,4000,0,'missile') && coreWaitManeuver(me)?.why==='slip','再装填で離脱');
                check(combatManeuver(me,obs.x,obs.y,null,1800,'face','evade',null,obs,true).why==='dodge','緊急回避を優先');
                me[reload]=old;me._lastFireType=fire;
                coreWatch(me,null);
                check(!coreWaitManeuver(me) && !corePassLabel(me),'失探後に現在地を読まない');
            }
            check(!enemyHunterStep(e,false,true),'完全目視を索敵任務が上書き');
            await matchSky.image.decode();
            player.x=44000; player.y=43500; e.y=player.y; e.x=player.x+6601;
            camera.zoom=.043; e._sigPk={optic:.05,heat:0}; delete e._coreHull;
            e.inVision=true; player.targetEntity=e;
            coreWatch(player,e);_frameCount++;e.x--;coreWatch(player,e);
            applyContact(e,1,90);renderWorld();updateCombatBar();updateTacStrip();
        });
        const auto='#combat-bar [data-v="auto"]';
        assert.equal(await page.textContent(auto),'待伏');
        assert.match(await page.textContent('#cb-state'),/10秒/);
        const autoAttack=await page.evaluate(()=>autoAttackEnabled);
        const tap=async selector=>{
            const b=await page.locator(selector).boundingBox();
            assert.ok(b && b.width>0 && b.height>0,selector);
            await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
        };
        await tap(auto);
        assert.equal(await page.evaluate(()=>combatMode.mode),'face');
        assert.equal(await page.evaluate(()=>autoAttackEnabled),autoAttack);

        assert.ok(await page.evaluate(()=>{
            const r=document.getElementById('cb-state').getBoundingClientRect();
            const b=document.getElementById('combat-bar').getBoundingClientRect();
            return r.width>0 && r.left>=b.left && r.right<=b.right && b.bottom<=innerHeight;
        }),'進路予測が戦闘バーに収まる');
        if(process.env.SHOT && width===844) await page.screenshot({path:process.env.SHOT});
        await tap('#combat-bar [data-v="manual"]');
        assert.equal(await page.evaluate(()=>combatMode.mode),'manual');
        await page.evaluate(()=>{coreMode=false;syncCombatBar();});
        assert.equal(await page.textContent(auto),'兵装');
        assert.deepEqual(errors,[]);
        console.log('PASS core watch / loadout / both seats / touch', width,height);
        await page.close();
      }
    } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});

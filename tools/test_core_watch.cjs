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
                _frameCount++;obs.x=me.x+4000;obs.y=me.y;coreWatch(me,obs);
                check(coreWaitManeuver(me)?.spd===0,'射程内で減速');
                const fire=me._lastFireType, reload=me===player?'missileReloading':'_mReload', old=me[reload];
                const prev={angle:me.angle,x:me.x,y:me.y,currentSpeed:me.currentSpeed,speed:me.speed,
                    _v:me._v,_driftF:me._driftF,_driftA:me._driftA,_lastFireF:me._lastFireF};
                me[reload]=1;me._lastFireType='missile';me._lastFireF=_frameCount;
                me.angle=0;
                check(!coreVisualWeapon(me,4000,0,'missile') && coreWaitManeuver(me)?.why==='break','再装填で離脱転舵');
                check(combatManeuver(me,obs.x,obs.y,null,1800,'face','evade',null,obs,true).why==='dodge','緊急回避を優先');
                check(!['break','slip'].includes(combatManeuver(me,obs.x,obs.y,null,1800,'face','attack',null,null,false).why),'間合い指定を優先');
                me.angle=Math.PI/2;me.currentSpeed=1;
                me._lastFireF=_frameCount-FIRE_FLASH_FRAMES+1;
                check(coreWaitManeuver(me)?.why==='break','両席とも信号の最終フレームまで転舵');
                _frameCount++;coreWatch(me,obs);
                const fog=getHiggsIntensity;
                try {
                    me.angle=0;
                    getHiggsIntensity=()=>0;
                    check(coreWaitManeuver(me)?.why==='break','晴れ間では敵に向かっている間に推進を切らない');
                    getHiggsIntensity=()=>0.3;
                    check(coreWaitManeuver(me)?.why==='slip','雲では先に機関を切る');
                } finally {getHiggsIntensity=fog;}
                me.angle=Math.PI/2;
                const m=coreWaitManeuver(me);
                check(m.why==='slip' && m.spd===0,'惰性に移る');
                coreDrift(me,m.ang);
                const y=me.y, v=me.currentSpeed;
                check(coreSlipping(me) && me.angle<Math.PI/2 && me.x===prev.x && y>prev.y && v<1,'進路を保って減速し艦首だけ戻す');
                _frameCount++;coreWatch(me,obs);
                check(coreWaitManeuver(me)?.why==='slip','再加速しない');
                coreDrift(me,0);
                check(me.x===prev.x && me.y>y && me.currentSpeed<v,'雲の抵抗と惰性');
                if(me!==player) {
                    const pos=me.y;me._coastIfIdle();
                    check(pos===me.y && me._v===me.currentSpeed,'二重移動なし');
                }
                _frameCount++;coreWatch(me,{x:me.x+100,y:me.y});
                check(!coreWaitManeuver(me),'近接戦を優先');
                me[reload]=old;me._lastFireType=fire;
                Object.assign(me,prev);
                _frameCount++;coreWatch(me,obs);
                check(!coreSlipping(me) && coreWaitManeuver(me)?.why==='watch','再装填後に待伏へ戻る');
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
        await page.evaluate(()=>{
            const e=player.targetEntity;
            // シード501の雲の中で、周囲にも雲のある場所を選ぶ。
            let site;
            for (let y=MAP_CY-6000; y<MAP_CY+6000 && !site; y+=250)
                for (let x=MAP_CX-6000; x<MAP_CX+6000; x+=250)
                    if (getHiggsIntensity(x,y)>=0.15 && getHiggsIntensity(x+150,y)>0 &&
                        getHiggsIntensity(x+700,y)===0 && getHiggsIntensity(x+2000,y)===0 &&
                        coreOpticalLimit(CORE.visMax,corePathDepth({x,y},{x:x+2000,y},2000))>4000) {site={x,y};break;}
            if (!site) throw Error('試験地点に雲がない');
            player.x=camera.x=site.x;player.y=camera.y=site.y;
            e.x=player.x+2000;e.y=player.y;camera.zoom=.09;
            e.inVision=coreSightPair(e,2000,0);
            if (!e.inVision) throw Error('試験地点から目視できない');
            player.currentSpeed=1;player.angle=0;
            player._lastFireType='missile';player._lastFireF=_frameCount;
            player.missileReloading=true;player.missileReloadTimer=MISSILE_RELOAD_TIME;
            for(let i=1;i<=120;i++){
                _frameCount++;
                e.inVision=coreSightPair(e,Math.hypot(e.x-player.x,e.y-player.y),0);
                coreWatch(player,e.inVision?e:null);player.update();
                if(coreSlipping(player)!==(i>=FIRE_FLASH_FRAMES)) throw Error('機関停止時刻 '+i);
                if(i===1){
                    updateCombatBar();
                    if(!document.getElementById('cb-state').textContent.includes('離脱転舵')) throw Error('初動の表示');
                }
            }
            if(!coreSlipping(player) || player._signalInput.engineOn || playerCoasting || !player._signalInput.mslReload)
                throw Error('機関だけを自動停止して再装填の信号を残す');
            renderWorld();updateCombatBar();updateTacStrip();
        });
        assert.match(await page.textContent('#cb-state'),/機関停止・惰性航行 [0-9]{3}°.*あと8秒/);
        assert.ok(await page.evaluate(()=>{
            const r=document.getElementById('cb-state').getBoundingClientRect();
            return r.width>0 && r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight;
        }),'離脱の表示が画面に収まる');
        if(process.env.DRIFT_SHOT && width===844) await page.screenshot({path:process.env.DRIFT_SHOT});
        await tap('#combat-bar [data-v="manual"]');
        assert.equal(await page.evaluate(()=>combatMode.mode),'manual');
        assert.ok(await page.evaluate(()=>{
            _frameCount++;coreWatch(player,player.targetEntity);player.update();
            return !coreSlipping(player) && !playerCoasting;
        }),'手動で解除');
        await page.evaluate(()=>{coreMode=false;syncCombatBar();});
        assert.equal(await page.textContent(auto),'兵装');
        assert.deepEqual(errors,[]);
        console.log('PASS core watch / loadout / both seats / touch', width,height);
        await page.close();
      }
    } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});

// python3 -m http.server 8099 → node tools/test_core_flash.cjs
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
            const e=enemies.find(s=>s.type!=='fighter');
            player.x=camera.x=44000; player.y=camera.y=43500; camera.zoom=.055;
            player.angle=0; player.currentSpeed=0;
            e.x=player.x-3000; e.y=player.y+1900; e.inVision=false;
            player.targetEntity=null;
            coreWatch(player,null); coreWatch(e,null);
            // 試験専用。非目視の本体と、過去に観測した発射点は意図的に別の場所。
            window.injectFlash=(me,x,y)=>{
                me._pendingFlash={x,y,f:_frameCount};
                _frameCount++;
                coreReceiveShot(me,me===player?e:player,false);
            };
            injectFlash(player,player.x+3000,player.y);
            renderWorld();updateCombatBar();updateTacStrip();
        });
        const btn='#cb-reply';
        assert.match(await page.textContent('#cb-light'),/発砲光.*090°/);
        assert.equal(await page.isVisible(btn),false);
        const tap=async q=>{
            const b=await page.locator(q).boundingBox();
            assert.ok(b && b.width>0 && b.x>=0 && b.x+b.width<=width && b.y+b.height<=height,q);
            await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
        };
        await tap('#combat-bar [data-v="auto"]');
        await tap('#combat-bar [data-v="manual"]');
        assert.equal(await page.evaluate(()=>coreRespond(player)),false);
        await tap('#combat-bar [data-v="auto"]');
        const ammo=await page.evaluate(()=>{
            const check=(ok,label)=>{if(!ok) throw Error(label);};
            const p=coreFlashMark(player);
            check(coreRespond(player) && !p.repeat && !coreReply(player,p),'単発光で自動射撃しない');
            const x=player.x,y=player.y;
            injectFlash(player,x-3000,y);
            check(!coreFlashMark(player).repeat,'離れた発光は別');
            injectFlash(player,x+3000,y);
            check(!coreFlashMark(player).repeat,'別の発光を挟んだ');
            _frameCount+=COM_TICK;
            injectFlash(player,x+3200,y-500);
            const last=coreFlashMark(player);
            check(last.repeat && !coreReply(player,p),'古い点への入力は無効');
            player.angle=Math.PI;
            check(coreReplyBlock(player,last)==='射角外','射角');
            player.angle=0;
            player.missileReloading=true;
            check(coreReplyBlock(player,last)==='装填中','再装填');
            player.missileReloading=false;
            const before=cargo.ammoM;
            autoAttackEnabled=true;
            check(coreRespond(player) && before===cargo.ammoM,'人の自動攻撃ONでも光点への発射は手動');
            renderWorld();updateCombatBar();updateTacStrip();
            return before;
        });
        assert.equal(await page.isEnabled(btn),true);
        assert.match(await page.textContent('#cb-light'),/再発光.*見張り/);
        assert.match(await page.textContent('#xo-text'),/過去の発射地点/);
        if (width===844 && process.env.SHOT) await page.screenshot({path:process.env.SHOT});
        await page.evaluate(()=>{ _recOn=true; _inputLog=[]; });
        await tap(btn);
        await page.evaluate(()=>{ // 人の試合の記録に残り、再生で同じ地点へ撃つ
            const check=(ok,label)=>{if(!ok) throw Error(label);};
            const p=coreFlashMark(player), log=_inputLog.filter(x=>x[1]==='coreReplyShot');
            check(log.length===1 && log[0][2][0]===p.f && _inputLog.length===1,'光点への発射を1回だけ記録');
            const n=projectiles.length, ammo=cargo.ammoM, fired=player._lastFireF, replyF=player._replyF;
            player._lastFireF=-1e9; player.missileReloading=false; player.fireCooldown=0;
            playReplay={inp:[[_frameCount,'coreReplyShot',[p.f]]],live:true,ii:0}; prpApplyInputs(); playReplay=null;
            const pr=projectiles.at(-1);
            check(projectiles.length===n+1 && pr.target.x===p.x && pr.target.y===p.y,'再生でも発射');
            projectiles.pop(); cargo.ammoM=ammo; player._lastFireF=fired; player._replyF=replyF; _recOn=false;
        });
        await page.evaluate(before=>{
            const check=(ok,label)=>{if(!ok) throw Error(label);};
            const e=enemies.find(s=>s.type!=='fighter'),last=coreFlashMark(player);
            const pr=projectiles.at(-1);
            check(cargo.ammoM===before-1 && player.missileReloading && pr?.target?.x===last.x &&
                pr.target.y===last.y && !pr._locked && pr.target!==e,'プレイヤーは観測点だけを使用');
            check(!coreReply(player,last) && !coreFreshFlash(player),'同じ記録から二重発射しない');
            injectFlash(player,last.x,last.y);
            check(!coreFlashMark(player).repeat,'発射で再発光の判定をリセット');
            coreReceiveShot(player,e,true);
            check(!coreFlashMark(player),'艦影を捉えたら解除');
            e.x=player.x-7000; e.y=player.y; e.angle=0;
            const x=e.x+3000,y=e.y;
            injectFlash(e,x,y);
            _frameCount+=TMA_KEEP;
            injectFlash(e,x,y);
            check(!coreFlashMark(e).repeat,'古い記録は使わない');
            injectFlash(e,x,y);
            const p=coreFlashMark(e);
            check(p.repeat && !coreRespond(e),'COMの判断周期');
            check(coreReplyBlock(e,p)==='','有効な点');
            _frameCount+=MISSILE_RELOAD_TIME;
            check(!coreFreshFlash(e) && coreFlashMark(e) && !coreReply(e,p),'時間切れは地図だけ');
            injectFlash(e,x,y);
            _frameCount+=COM_TICK+1;
            e.detectionTimer=120; // 旧ロックが残っても過去の点だけ。
            check(coreRespond(e) && e._replyF===_frameCount,'敵席も同じ条件で応答');
            const q=projectiles.at(-1);
            check(q.target!==player && !q._locked && Math.abs(q.target.x-x)<1e-6 && Math.abs(q.target.y-y)<1e-6,'敵側の座標');
            _frameCount+=MISSILE_RELOAD_TIME;
            check(!coreFreshFlash(e) && coreFlashMark(e),'古い地点は地図のみ');
            coreMode=false;
            check(!coreRespond(e) && !coreRespond(player),'通常戦には介入しない');
        },ammo);
        assert.deepEqual(errors,[]);
        console.log('PASS flash-only watch / repeat / touch / both seats',width,height);
        await page.close();
      }
    } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

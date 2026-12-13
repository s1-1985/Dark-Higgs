// python3 -m http.server 8099  →  node tools/test_signals.cjs
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
(async () => {
    const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
    try {
        const p = await browser.newPage({viewport:{width:844,height:390},hasTouch:true});
        const errors = [];
        p.on('pageerror', e => errors.push(e.message));
        await p.addInitScript(() => { window.requestAnimationFrame = () => 0; });
        for (const mode of ['core', 'sd']) {
            await p.goto((process.env.TEST_BASE_URL || 'http://127.0.0.1:8099') + '/prototype/index.html');
            await p.evaluate(mode => {
                localStorage.setItem('darkEchoBriefed','1');
                comCfg = {...comDefaultCfg(), ship:'assault', enemy:'assault', mode, pCtl:'com', cap:false, think:false};
                window.__rpSeed = 501;
                gameLoopRunning = true; startComDemo(); window.__simSteps(600); renderWorld(); updateTacStrip();
            },mode);
            if (mode === 'core') {
                await p.waitForSelector('#cb-ok',{state:'attached'});
                await p.evaluate(()=>document.querySelector('#cb-ok').click());
            }
            const tap = async sel => {
                const b = await p.locator(sel).boundingBox();
                assert.ok(b, sel);
                await p.touchscreen.tap(b.x + b.width/2, b.y + b.height/2);
            };
            await tap('#hud-expo');
            assert.ok(await p.locator('#sig-audit').isVisible());
            assert.match(await p.locator('#sig-audit-body').innerText(), /合計/);
            assert.ok(await p.locator('#sig-audit').evaluate(el=>el.scrollWidth <= el.clientWidth));
            await tap('#sig-audit-close');
            assert.ok(await p.locator('#sig-audit').isHidden());
            const out = await p.evaluate(mode => {
                let n=0;
                function test(ok, msg) { if(!ok) throw Error(mode+' '+msg); n++; }
                const near=(a,b)=>Math.abs(a-b)<1e-8;
                test(coreMode === (mode === 'core'), 'mode');
                const e=enemies.find(s=>s.type!=='fighter');
                for(const ship of [player,e]) {
                    const {total,rows}=signalAudit(ship);
                    for(const [i,b] of BANDS.entries()) {
                        test(near(total[b],sensorConfig[b].sig(ship)), 'HUD '+b);
                        test(near(total[b],rows.reduce((sum,r)=>sum+r.delta[i],0)), 'sum '+b);
                    }
                }
                const off={engineOn:false,alloc:{sensors:0,ai:0}};
                const by=o=>emitSigs({...off,...o});
                for(const k of Object.keys(ENGINE_SIG)) {
                    const t={engine:k, engineOn:true, thrust:1, frame:0};
                    const v=by(t);
                    test(BANDS.every(b=>v[ENGINE_MAIN[k]]>=v[b]), k);
                    test(BANDS.every(b=>!by({...t,engineOn:false})[b]), 'cut '+k);
                }
                const cases={
                    comms:['em'], mslReload:['em'], engSwitch:['em'], sysEngine:['heat'], links:['heat','em'],
                    jam:['em'], charge:BANDS, launch:['optic','em'], beamCool:['heat','em'], assemble:['heat','em'],
                    hackPulse:['heat','em'], hackLink:['em'], repair:['heat','optic'], regen:BANDS, build:BANDS
                };
                for(const [key,mask] of Object.entries(cases)) {
                    const v=by({[key]:1});
                    test(BANDS.every(b=> (v[b]>0)===mask.includes(b)),key);
                }
                const leak=by({leak:SENSOR_LEAK});
                test(BANDS.every(b=>leak[b]===(coreMode?0:SENSOR_LEAK[b])),'leak');
                for (const ft of ['kinetic','missile','beam']) {
                    const ship={}, v=shipSignals(ship,{...off,ft,ff:1});
                    test((v.optic===0)===coreMode && (v.em>0 || v.heat>0),ft);
                    test(signalAudit(ship).total.optic===v.optic,'flash audit');
                }
                const dr={type:'scout',hp:1}, fighter={type:'fighter',_kind:'scout',hp:1,_home:e};
                test(signalLinks(player,[dr],true)===1 && signalLinks(e,[fighter],false)===1,'links');
                test(!signalLinks(e,[{...fighter,_home:{}}],false) && !signalLinks(player,[{...dr,_auto:true}],true),'isolation');
                test(droneEmission({...dr,_auto:true},'scout','em',false)>droneEmission(dr,'scout','em',false),'auto');
                const x=MAP_CX,y=MAP_CY;
                _frameCount++;
                higgsGrid.fill(0); higgsGrowth=0; stormField=[]; thermalField=[]; debrisField=[]; wreckField=[]; fieldSignals=[];
                player.x=x; player.y=y; e.x=x+1000; e.y=y; e.gen={...genAlloc};
                const src={x:x+1000,y,_sigPk:{heat:0,optic:0,em:1,higgs:0}};
                const post={x,y,R:PASSIVE_BASE};
                test(postObservation(post,src).band==='em','post EM');
                const levels={heat:0,optic:0,em:0,higgs:0};
                const a=[src,'p',x,y,src.x,y,b=>src._sigPk[b],PASSIVE_BASE];
                hearLevels(...a,levels,BANDS);
                test(near(hearSource(...a,BANDS).sig,levels.em*sensorConfig.em.threshold),'levels');
                test(!hearSource(...a,['heat']),'off');
                e._sigPk=src._sigPk; e._jamP=1; e.x=player.x+1;
                test(!listenFromPlayer(e,PASSIVE_BASE,BANDS),'jam');
                const blank={heat:0,optic:0,em:0,higgs:0};
                listenFromPlayer(e,PASSIVE_BASE,BANDS,blank);
                test(blank.em===0,'jam HUD'); e._jamP=0; e.x=x+1000;
                const t={...src,kind:'storm',b:src._sigPk,on:true,age:FIELD_FADE,life:Infinity};
                fieldSignals=[t];
                test(signalBackground(x,y,'em') && !signalBackground(x,y,'heat'),'matching only');
                t.on=false;
                test(!signalBackground(x,y,'em') && !fieldResponds(t,'em'),'inactive');
                const wreck={...t,on:true,kind:'wreck',b:{heat:WRECK_SIG,em:WRECK_SIG,optic:0.02,higgs:0.02}};
                test(BANDS.filter(b=>fieldResponds(wreck,b)).join()==='heat,em','wreck');
                player._sigPk=e._sigPk={heat:1,em:0,optic:0,higgs:0};
                const rand=Math.random;
                try {
                    Math.random=()=>0.25;
                    const obs=sonarObservation(player,e,'heat',6000,false);
                    const rev=sonarObservation(e,player,'heat',6000,false);
                    test(obs.ping.r===rev.ping.r && obs.ping.y!==y && near(obs.ping.y,rev.ping.y),'mirrored echo');
                    test(Object.keys(rev.ping).sort().join()==='f,r,x,y','point only');
                    test(sonarObservation(player,e,'em',6000,false).miss==='quiet','wrong band');
                    higgsGrid.fill(1);
                    test(sonarObservation(e,player,'heat',6000,false).miss==='fog','opaque');
                } finally {Math.random=rand;}
                return n;
            },mode);
            console.log(mode, out, 'checks + HUD touch');
        }
        assert.deepEqual(errors,[]);
    } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

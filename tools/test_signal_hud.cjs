// python3 -m http.server 8099 → node tools/test_signal_hud.cjs
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

(async () => {
    const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
    const errors = [];
    try {
        for (const [width,height,mode] of [[844,390,'core'],[667,320,'sd'],[1366,768,'core']]) {
            const p = await browser.newPage({viewport:{width,height},hasTouch:true});
            p.on('pageerror', e => errors.push(e.message));
            await p.addInitScript(() => { window.requestAnimationFrame = () => 0; });
            await p.goto((process.env.TEST_BASE_URL || 'http://127.0.0.1:8099') + '/prototype/index.html');
            await p.evaluate(mode => {
                localStorage.setItem('darkEchoBriefed','1');
                comCfg = {...comDefaultCfg(), ship:'assault', enemy:'assault', mode, pCtl:'com', cap:false, think:false, higgsView:true};
                window.__rpSeed = 501;
                gameLoopRunning = true; startComDemo(); window.__simSteps(600); renderWorld(); updateTacStrip();
            }, mode);
            if (mode === 'core') {
                await p.waitForSelector('#cb-ok',{state:'attached'});
                await p.evaluate(()=>document.querySelector('#cb-ok').click());
            }
            const tap = async sel => {
                const b = await p.locator(sel).boundingBox();
                assert.ok(b,sel);
                await p.touchscreen.tap(b.x+b.width/2, b.y+b.height/2);
            };
            const checkPanel = async page => {
                assert.equal(await p.locator('#sig-'+page).isVisible(),true,page);
                assert.ok(await p.evaluate(()=>{
                    const panel=document.querySelector('#sig-audit');
                    const cx=(document.querySelector('#hud-left').getBoundingClientRect().right+
                        document.querySelector('#hud-right').getBoundingClientRect().left)/2;
                    return panel.scrollWidth<=panel.clientWidth && panel.getBoundingClientRect().right<cx;
                }),page+' panel intrudes');
            };
            const heat='.band-btn[data-band=heat]';
            const setting=()=>p.locator(heat+' b').textContent();
            const btn=await p.locator(heat).boundingBox();
            console.log(width,height,mode,'band',btn.width,btn.height);
            assert.ok(btn.width>=90 && btn.height>=30);
            if (mode==='core') {
                const before=await p.evaluate(()=>camera.zoom);
                await tap('#zoom-fab');
                await tap('#zoom-fit');
                assert.equal(await p.evaluate(()=>mapMode),true);
                assert.equal(await p.locator('#zoom-fit').innerText(),'戻る');
                await tap('#zoom-fit');
                assert.equal(await p.evaluate(()=>camera.zoom),before);
                assert.equal(await p.evaluate(()=>mapMode),false);
            } else assert.equal(await p.locator('#zoom-fit').isVisible(),false);
            const initial=await setting();
            await tap(heat);
            assert.equal(await setting(),initial,'observer input');
            await tap('#band-legend');
            await checkPanel('rx');
            assert.equal((await p.locator('#sig-rx-note').innerText()).includes('漏れなし'),mode==='core');
            assert.match(await p.locator('#sig-gain').innerText(),/1.35.*1.3/);
            await p.evaluate(()=>{
                comDemo=false;
                setBandLevel('heat',0,true);
                paintBands(player,{heat:0.51,optic:0.5,higgs:0.51},['higgs'],{higgs:3});
                updateSignalPanel();
            });
            assert.deepEqual(await p.locator('.band-btn small').allTextContents(),['◇','','','◆']);
            assert.deepEqual(await p.locator('.rx-line em').allTextContents(),['未同調','OFF','OFF','基準超']);
            for (const level of ['弱','中','強','OFF']) {
                await tap(heat);
                assert.equal(await setting(),level);
                assert.equal(await p.locator('.rx-line[data-band=heat] span').first().innerText(),level);
            }
            const ai=await p.locator('.ai-val').innerText();
            await tap('#btn-ai-level');
            assert.notEqual(await p.locator('.ai-val').innerText(),ai);
            await tap('#sig-audit [data-page=tx]');
            await checkPanel('tx');
            assert.ok(await p.evaluate(()=>BANDS.every(b=>{
                const meter=document.querySelector('.band-btn[data-band='+b+'] .bt-tx');
                return parseFloat(meter.querySelector('i').style.width)===Math.round(signalAudit(player).total[b]*100)
                    && parseFloat(meter.querySelector('em').style.left)===Math.round(sigPeak(player,b)*100);
            })));
            await p.evaluate(()=>{
                passiveBearings.push({sourceId:'hud-test',life:60,sensor:'em',relay:true,bearingDeg:43,halfWidthDeg:7});
            });
            await tap('#sig-audit [data-page=list]');
            await checkPanel('list');
            const row='.sl-row[data-sid=hud-test]';
            assert.match(await p.locator(row).innerText(),/局・電磁波[\s\S]*043° ±7°/);
            await tap(row);
            assert.equal(await p.evaluate(()=>lockedSignalId),'hud-test');
            await tap(row);
            assert.equal(await p.evaluate(()=>lockedSignalId),null);
            await p.evaluate(()=>{
                playReplay={view:'e'};
                const e=prpPov();
                e._rxLv={optic:0.8}; e._rxOn=['optic']; e._lv={optic:3};
                prpRestoreHud();
            });
            assert.equal(await p.locator('#siglist-n').textContent(),'');
            assert.equal(await p.locator('.sl-row').count(),0);
            assert.equal(await p.locator('.band-btn[data-band=optic] b').innerText(),'強');
            await tap('#sig-audit [data-page=rx]');
            assert.equal(await p.locator('.rx-line[data-band=optic] strong').innerText(),'1.60倍');
            await p.evaluate(()=>{playReplay.view='p';prpRestoreHud();});
            await tap('#sig-audit-close');
            await tap('#btn-siglist');
            assert.equal(await p.locator(row).isDisabled(),true);
            await tap('#sig-audit-close');
            assert.equal(await p.locator('#sig-audit').isVisible(),false);
            assert.deepEqual(errors,[]);
            await p.close();
        }
    } finally { await browser.close(); }
})().catch(e=>{ console.error(e);process.exitCode=1; });

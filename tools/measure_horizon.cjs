// python3 -m http.server 8099 → node tools/measure_horizon.cjs before.js prototype/game.js
// 直前の版も同じページで読み、各地図の同じ座標から明るい艦の見通しを測る。
const { chromium } = require('playwright');
const fs = require('node:fs');
(async () => {
    const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
    try {
        for (const path of process.argv.slice(2)) {
            const p = await browser.newPage({viewport:{width:844,height:390}});
            const src=fs.readFileSync(path,'utf8');
            await p.route('**/prototype/game.js*',r=>r.fulfill({contentType:'application/javascript',body:src}));
            await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
            const bySeed=[];
            for(const seed of [501,502,503,504,505,506]){
                await p.goto('http://127.0.0.1:8099/prototype/index.html');
                bySeed.push(await p.evaluate(seed=>{
                    comCfg={...comDefaultCfg(),mode:'core',ship:'assault',enemy:'assault',pCtl:'com',cap:false,think:false,higgsView:true};
                    window.__rpSeed=seed;gameLoopRunning=true;startComDemo();
                    const rays=[],clear=[],dense=[];
                    let nodes=0,cloud=0,empty=0;
                    for(let j=0;j<HG_N;j++) for(let i=0;i<HG_N;i++){
                        if(Math.hypot((i+.5)*HG_CELL-MAP_CX,(j+.5)*HG_CELL-MAP_CY)>MAP_RADIUS) continue;
                        const h=higgsGrid[j*HG_N+i];nodes++;cloud+=h>=.22;empty+=h===0;
                    }
                    for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
                        const x=MAP_CX+i*4000,y=MAP_CY+j*4000;
                        if(Math.hypot(x-MAP_CX,y-MAP_CY)>MAP_RADIUS-CORE.visMax)continue;
                        const a=Array.from(coreLightRays({x,y}));
                        rays.push(...a);
                        const h=getHiggsIntensity(x,y);
                        if(h<.22)clear.push(...a);
                        if(h>=.7)dense.push(...a);
                    }
                    return {seed,rays,clear,dense,cloud:cloud/nodes,empty:empty/nodes,sites:rays.length/VIS_RAYS};
                },seed));
            }
            const pct=x=>+(x*100).toFixed(2);
            const avg=k=>pct(bySeed.reduce((s,r)=>s+r[k],0)/bySeed.length);
            const summarize=k=>{
                const a=bySeed.flatMap(r=>r[k]).sort((x,y)=>x-y);
                return {n:a.length,median:Math.round(a[a.length>>1]),p90:Math.round(a[Math.floor(.9*a.length)]),
                    over8k:pct(a.filter(v=>v>=8000).length/a.length),full:pct(a.filter(v=>v>=12000).length/a.length)};
            };
            console.log(path,JSON.stringify({sites:bySeed.reduce((s,x)=>s+x.sites,0),cloud:avg('cloud'),empty:avg('empty'),
                all:summarize('rays'),clear:summarize('clear'),dense:summarize('dense')}));
            await p.close();
        }
    } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

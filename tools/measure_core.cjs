// 第255弾: コア試作のCOM同士の計測。Root: python3 -m http.server 8099 ; node tools/measure_core.cjs <out.json> prototype/game.js  env: MIN=分 W=並列
const fs=require('fs'),{chromium}=require('playwright');
const out=process.argv[2],src=fs.readFileSync(process.argv[3],'utf8');const F=(+process.env.MIN||13)*3600,W=+process.env.W||4;
const pairs=[['standard','standard'],['aggressive','aggressive'],['stealthy','stealthy'],['hunter','hunter'],['cautious','cautious'],['aggressive','stealthy'],['hunter','aggressive'],['schemer','standard']];
const cases=[];for(const [a,b] of pairs)for(const sd of [501,502])cases.push([a+'-'+b+'-'+sd,sd+a.length*13+b.length,a,b]);
(async()=>{const br=await chromium.launch();const res=[];let i=0;
async function one(c){const p=await br.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(s=>{let a=s>>>0;window.__R=()=>{a=s>>>0};Math.random=()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};window.requestAnimationFrame=()=>0},c[1]);
await p.route('**/prototype/game.js*',r=>r.fulfill({status:200,contentType:'application/javascript',body:src}));
await p.goto('http://127.0.0.1:8099/prototype/index.html');
const r=await p.evaluate(([name,seed,pP,eP,F])=>{localStorage.setItem('darkEchoBriefed','1');comCfg=comDefaultCfg();Object.assign(comCfg,{ship:'assault',enemy:'assault',mode:'core',pPreset:pP,ePreset:eP,pp:{...COM_PRESETS[pP].p},ep:{...COM_PRESETS[eP].p},pCtl:'com',higgsView:true,think:false,cap:false,lo:null});window.__R();window.__rpSeed=seed;gameLoopRunning=true;startComDemo();
const T={hearP:null,hearE:null,seeP:null,seeE:null,firstDmg:null,ambush:0,shotsP:0,shotsE:0};let ph=player.hp,eh=null;const E0=()=>enemies.find(e=>e.type!=='fighter');eh=E0().hp;const dist=[];
const stepN=30;while(_frameCount<F){window.__simSteps(stepN);const E=E0();if(!E||!player||player.hp<=0||sectorCleared)break;const f=_frameCount;
if(T.hearP==null&&_signalAnalysis[enemySid(E)]&&_signalAnalysis[enemySid(E)].obs.length)T.hearP=f;
if(T.hearE==null&&E._B.est&&!E._B.guess)T.hearE=f;
if(T.seeP==null&&E.inVision)T.seeP=f;if(T.seeE==null&&E.detectionTimer>60)T.seeE=f;
if(T.firstDmg==null){if(E.hp<eh)T.firstDmg={by:'p',f,d:Math.round(eh-E.hp),seenByVictim:E.detectionTimer>60||!!(E._B.est&&!E._B.guess)};else if(player.hp<ph)T.firstDmg={by:'e',f,d:Math.round(ph-player.hp),seenByVictim:E.inVision||!!(_signalAnalysis[enemySid(E)]&&_signalAnalysis[enemySid(E)].obs.length)}}
ph=player.hp;eh=E.hp;if(f%600<stepN)dist.push(Math.round(Math.hypot(E.x-player.x,E.y-player.y)));}
const rr=matchRecordData();const ev={};for(const q of rr.ev)ev[q.kind]=(ev[q.kind]||0)+1;
const own={p:0,e:0};for(const q of structures)if(q.type==='colony'){if(q.owner==='player')own.p++;else if(q.owner==='enemy')own.e++}
return{name,frames:_frameCount,winner:rr.result.winner,score:coreScore,own,T,ev,dmed:dist.slice().sort((a,b)=>a-b)[dist.length>>1],pHp:Math.round(Math.max(0,player.hp)),eHp:E0()?Math.round(E0().hp):0,cause:player._defeat||null}},[...c,F]);
r.errors=errs.slice(0,3);await p.close();return r}
async function wk(){while(i<cases.length){const c=cases[i++];try{const r=await one(c);res.push(r);console.log(r.name,r.frames,r.winner,'score',r.score.p,r.score.e,'own',r.own.p,r.own.e,'hear',r.T.hearP,r.T.hearE,'see',r.T.seeP,r.T.seeE,'first',JSON.stringify(r.T.firstDmg),'hp',r.pHp,r.eHp,'dmed',r.dmed,r.errors.length?'ERR '+r.errors[0]:'')}catch(e){console.log('ERR',c[0],e.message)}fs.writeFileSync(out,JSON.stringify(res,null,1))}}
await Promise.all(Array.from({length:W},wk));await br.close()})();

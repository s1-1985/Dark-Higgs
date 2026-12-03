// 第255弾: コア試作の対照実験 — 自艦を敵の通り道の脇に置き、潜航で聴いて推定が絞れたら魚雷を撃つ。node tools/measure_core_ambush.cjs prototype/game.js <out.json>  env: MOVE=1(横へ動いて聴く) OFF=距離 N=シード数 RMAX=撃つ推定半径
const fs=require('fs'),{chromium}=require('playwright');const src=fs.readFileSync(process.argv[2],'utf8');const OFF=+(process.env.OFF||3500),N=+(process.env.N||10),RMAX=+(process.env.RMAX||1200);
(async()=>{const br=await chromium.launch();const res=[];let i=0;const seeds=Array.from({length:N},(_,k)=>700+k);
async function one(seed){const p=await br.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(s=>{let a=s>>>0;Math.random=()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};window.requestAnimationFrame=()=>0},seed);
await p.route('**/prototype/game.js*',r=>r.fulfill({status:200,contentType:'application/javascript',body:src}));
await p.goto('http://127.0.0.1:8099/prototype/index.html');
const r=await p.evaluate(([seed,OFF,RMAX,MOVE])=>{localStorage.setItem('darkEchoBriefed','1');comCfg=comDefaultCfg();Object.assign(comCfg,{ship:'assault',enemy:'assault',mode:'core',pPreset:'standard',ePreset:'standard',pp:{...COM_PRESETS.standard.p},ep:{...COM_PRESETS.standard.p},pCtl:'human',lo:null});window.__rpSeed=seed;gameLoopRunning=true;startHumanFromCfg();
const E=enemies.find(e=>e.type!=='fighter');let C=null,bd=1e9;for(const q of structures)if(q.type==='colony'){const d=Math.hypot(q.x-E.x,q.y-E.y);if(d<bd){bd=d;C=q}}
const mx=(E.x+C.x)/2,my=(E.y+C.y)/2,a=Math.atan2(C.y-E.y,C.x-E.x)+Math.PI/2;player.x=mx+Math.cos(a)*OFF;player.y=my+Math.sin(a)*OFF;player.targetX=player.x;player.targetY=player.y;player.angle=a+Math.PI;
for(const b of ['heat','optic','em','higgs'])if(!sensorsOn[b])switchBand(b,true);setStance('silent',true);if(MOVE){const b=Math.atan2(C.y-E.y,C.x-E.x);player.setTarget(player.x+Math.cos(b)*12000,player.y+Math.sin(b)*12000);}else toggleCoast(true);
const T={minR:1e9,minErr:1e9,hearP:null,hearE:null,seeP:null,seeE:null,shot:null,dmg:0,ambush:null};const sid=enemySid(E);let lastD=0;let h0=E.hp;
while(_frameCount<12*3600&&E.hp>0&&player.hp>0&&!sectorCleared){window.__simSteps(30);const f=_frameCount;
 const sa=_signalAnalysis[sid];if(T.hearP==null&&sa&&sa.obs.length)T.hearP=f;
 if(T.hearE==null&&E._B.est&&!E._B.guess)T.hearE=f;if(T.seeP==null&&E.inVision)T.seeP=f;if(T.seeE==null&&E.detectionTimer>60)T.seeE=f;
 if(sa&&sa.fix){const e2=trackEstimate(sa,0);T.minR=Math.min(T.minR,Math.round(e2.r));T.minErr=Math.min(T.minErr,Math.round(Math.hypot(E.x-e2.x,E.y-e2.y)));}
 if(!T.shot&&sa&&sa.fix){const est=trackEstimate(sa,0);const d=Math.hypot(est.x-player.x,est.y-player.y);if(est.r<=RMAX&&d<=5800){const lp=trackEstimate(sa,weaponFlightFrames('missile',d))||est;_curWeapon='missile';player.angle=Math.atan2(lp.y-player.y,lp.x-player.x);const unaware=!(E.detectionTimer>60)&&!(E._B.est&&!E._B.guess&&(E._B.fresh||0)>0.2);if(fireAtPoint(lp.x,lp.y))T.shot={f,d:Math.round(d),r:Math.round(est.r),err:Math.round(Math.hypot(E.x-est.x,E.y-est.y)),unaware}}}
 if(E.hp<h0){T.dmg+=h0-E.hp;h0=E.hp;if(T.ambush==null)T.ambush=!!(E._ambushedF||E._staggerT>0||E._weaponJamTimer>0)}
 if(T.shot&&f-T.shot.f>2400)break;}
return{seed,T,eHp:Math.round(E.hp),pHp:Math.round(player.hp),f:_frameCount}},[seed,OFF,RMAX,+(process.env.MOVE||0)]);r.err=errs[0]||null;await p.close();return r}
async function wk(){while(i<seeds.length){const s=seeds[i++];try{const r=await one(s);res.push(r);console.log(JSON.stringify(r))}catch(e){console.log('ERR',s,e.message.slice(0,300))}}}
await Promise.all(Array.from({length:4},wk));fs.writeFileSync(process.argv[3]||'amb.json',JSON.stringify(res));await br.close()})();

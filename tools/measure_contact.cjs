// 第254弾: 接触までの距離・停止・方針の分布を採る。Root: python3 -m http.server 8099 ; node tools/measure_contact.cjs <out.json> [game.js]  env: MIN=分 W=並列 SET2=1 (攻撃型・空母×4性格×2シード) CASES=名前,...
const fs=require('fs'),{chromium}=require('playwright');
const out=process.argv[2], src=fs.readFileSync(process.argv[3]||'prototype/game.js','utf8');
const MIN=+process.env.MIN||20, F=MIN*3600;
const cases=[];const P=['standard','aggressive','cautious','stealthy','hunter','schemer'];const S=['assault','stealth','carrier'];
let seed=900;if(process.env.SET2){for(const pr of ['standard','aggressive','cautious','hunter'])for(const sh of ['assault','carrier'])for(const sd of [3101,3102])cases.push([pr+'-'+sh+'-'+sd,sd+(pr.length*7),sh,sh,pr,pr]);}else for(const pr of P)for(const sh of S)cases.push([pr+'-'+sh,seed++,sh,sh,pr,pr]);
const ONLY=(process.env.CASES||"").split(",").filter(Boolean);if(ONLY.length){for(let k=cases.length-1;k>=0;k--)if(!ONLY.includes(cases[k][0]))cases.splice(k,1)}
const W=+process.env.W||4;
(async()=>{const b=await chromium.launch();const res=[];let i=0;
async function one(cfg){const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(s=>{let a=s>>>0;window.__R=()=>{a=s>>>0};Math.random=()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};window.requestAnimationFrame=()=>0},cfg[1]);
await p.route('**/prototype/game.js*',r=>r.fulfill({status:200,contentType:'application/javascript',body:src}));
await p.goto('http://127.0.0.1:8099/prototype/index.html');
const r=await p.evaluate(([name,seed,ship,enemy,pP,eP,F])=>{localStorage.setItem('darkEchoBriefed','1');comCfg=comDefaultCfg();Object.assign(comCfg,{ship,enemy,mode:'br',pPreset:pP,ePreset:eP,pp:{...COM_PRESETS[pP].p},ep:{...COM_PRESETS[eP].p},pCtl:'com',higgsView:true,think:false,cap:false,lo:null});window.__R();window.__rpSeed=seed;window.__pickDbg={};gameLoopRunning=true;startComDemo();
const acc={p:{doc:{},st:{},odds:{},ph:{},prin:{},n:0},e:{doc:{},st:{},odds:{},ph:{},prin:{},n:0}};const inc=(o,k)=>o[k]=(o[k]||0)+1;let firstSeen=null;const dist=[];const stop={p:0,e:0};let ns=0;
while(_frameCount<F){window.__simSteps(60);const d=window.__trunkDbg();
for(const [s,h,J] of [['p',d.p,_com&&_com._sitJ],['e',d.e[0],enemies[0]&&enemies[0]._sitJ]]){if(!h)continue;const A=acc[s];A.n++;if(h.doc)inc(A.doc,h.doc.id);if(h.outlook)inc(A.st,h.outlook.stance);if(J){inc(A.odds,J.odds);inc(A.ph,J.phase)}for(const k in h.prin)A.prin[k]=(A.prin[k]||0)+h.prin[k];}
if(firstSeen==null&&enemies.some(e=>e.inVision))firstSeen=_frameCount;const E0=enemies.find(e=>e.type!=='fighter');if(E0&&player){dist.push(Math.round(Math.hypot(E0.x-player.x,E0.y-player.y)));ns++;if((player.currentSpeed||0)<0.3)stop.p++;if(Math.hypot(E0.vx||0,E0.vy||0)<0.3&&(E0.currentSpeed==null||E0.currentSpeed<0.3))stop.e++;}
if(!player||player.hp<=0||sectorCleared)break}
for(const s of ['p','e'])for(const k in acc[s].prin)acc[s].prin[k]=+(acc[s].prin[k]/acc[s].n).toFixed(2);
const rr=matchRecordData();let t10=null;for(let q=0;q<dist.length;q++)if(dist[q]<10000){t10=q;break}const dmean=Math.round(dist.reduce((a,b)=>a+b,0)/dist.length);const ds=dist.slice().sort((a,b)=>a-b);return{t10,dmean,picks:window.__pickDbg,dmin:ds[0],dmed:ds[ds.length>>1],stopP:+(stop.p/ns).toFixed(2),stopE:+(stop.e/ns).toFixed(2),name,frames:_frameCount,winner:rr.result.winner,stats:rr.result.stats,firstSeen,acc,pHp:player?Math.round(player.hp/player.maxHp*100):0,eHp:enemies[0]?Math.round(enemies[0].hp/enemies[0].maxHp*100):0}},[...cfg,F]);
r.errors=errs;await p.close();return r}
async function worker(){while(i<cases.length){const c=cases[i++];try{const r=await one(c);res.push(r);console.log(r.name,r.frames,r.winner,'dmin',r.dmin,'dmean',r.dmean,'t10',r.t10,'dmed',r.dmed,'stop',r.stopP,r.stopE,'firstSeen',r.firstSeen,'hp',r.pHp,r.eHp,JSON.stringify(r.acc.p.odds),JSON.stringify(r.acc.p.doc),r.errors.length)}catch(e){console.log('ERR',c[0],e.message)}fs.writeFileSync(out,JSON.stringify(res,null,1))}}
await Promise.all(Array.from({length:W},worker));await b.close()})();

// usage: node analyze.cjs <prefix> [dir]
const fs=require('fs');const pre=process.argv[2],dir=process.argv[3]||process.env.OUT||'/tmp/dhout';
const files=fs.readdirSync(dir).filter(f=>f.startsWith(pre+'_')&&f.endsWith('.json')).sort();
const rows=[];const sec=f=>f==null?null:Math.round(f/60);
for(const f of files){const r=JSON.parse(fs.readFileSync(dir+'/'+f));const S=r.S;const ev=r.ev.map(e=>({...e,f:e.f??e.t}));
 const first=(k)=>{const e=ev.find(e=>e.kind===k);return e?sec(e.f):null};
 const fs_=(pred)=>{const s=S.find(pred);return s?sec(s.f):null};
 const hearP=fs_(s=>s.pObs>0),hearE=fs_(s=>s.eHear),seeP=fs_(s=>s.pSee),seeE=fs_(s=>s.eSee);
 const fire=Math.min(first('fireP')??1e9,first('fireE')??1e9);const hit=Math.min(first('hitP')??1e9,first('hitE')??1e9);
 // "activity" moments: contact changes, fire, hits, captures
 const act=new Set();let prev=null;for(const s of S){if(prev){if(s.pObs>prev.pObs||s.pSee!==prev.pSee||s.eSee!==prev.eSee||s.eHear!==prev.eHear||s.pHp!==prev.pHp||s.eHp!==prev.eHp)act.add(sec(s.f))}prev=s}
 for(const e of ev)if(/fire|hit|colony|kill|death|launch/.test(e.kind))act.add(sec(e.f));
 const end=sec(r.frames);const pts=[0,...[...act].sort((a,b)=>a-b),end];let gap=0;for(let i=1;i<pts.length;i++)gap=Math.max(gap,pts[i]-pts[i-1]);
 // fraction of 5s samples where both ships have no info about each other
 const blind=S.filter(s=>s.pObs===0&&!s.pSee&&!s.eSee&&!s.eHear).length/Math.max(1,S.length);
 const minD=Math.min(...S.map(s=>s.d));
 const last=S[S.length-1]||{};
 rows.push({m:f.replace(pre+'_','').replace('.json',''),end,win:r.result.winner,sc:last.score?last.score.p+'/'+last.score.e:'',hp:last.pHp+'/'+last.eHp,hearP,hearE,seeP,seeE,fire:fire<1e9?fire:null,hit:hit<1e9?hit:null,colP:first('colonyP'),colE:first('colonyE'),firesP:ev.filter(e=>e.kind==='fireP').length,firesE:ev.filter(e=>e.kind==='fireE').length,maxGap:gap,blind:Math.round(blind*100),minD})}
console.table(rows);
const avg=k=>{const v=rows.map(r=>r[k]).filter(x=>x!=null);return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length)+' (n='+v.length+')':'-'};
console.log('avg end',avg('end'),'hearP',avg('hearP'),'hearE',avg('hearE'),'seeP',avg('seeP'),'seeE',avg('seeE'),'fire',avg('fire'),'hit',avg('hit'),'colP',avg('colP'),'colE',avg('colE'),'maxGap',avg('maxGap'),'blind%',avg('blind'));

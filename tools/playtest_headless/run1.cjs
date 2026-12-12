// usage: node run1.cjs <out.json> <mode> <pShip> <eShip> <pPreset> <ePreset> <seed> <minutes> [root]
const {load}=require('./env.cjs');const fs=require('fs');
const [out,mode,ps,es,pp,ep,seed,min,root]=process.argv.slice(2);
(async()=>{const {w,errs}=await load({seed:+seed,root:root||undefined});
 w.eval(`comCfg=comDefaultCfg();Object.assign(comCfg,{ship:'${ps}',enemy:'${es}',mode:'${mode}',pPreset:'${pp}',ePreset:'${ep}',pp:{...COM_PRESETS['${pp}'].p},ep:{...COM_PRESETS['${ep}'].p},pCtl:'com',higgsView:true,think:true,cap:false,lo:null});window.__R();window.__rpSeed=${+seed};gameLoopRunning=true;startComDemo();`);
 const F=(+min)*3600;const t0=Date.now();
 const res=w.eval(`(function(){const S=[];const E0=()=>enemies.find(e=>e.type!=='fighter');let lastPh=player.hp,lastEh=E0()?E0().hp:0;
  while(_frameCount<${F}){__simSteps(60);const E=E0();if(!E||!player||player.hp<=0||sectorCleared)break;
   if(_frameCount%300===0){const sa=_signalAnalysis[enemySid(E)];S.push({f:_frameCount,d:Math.round(Math.hypot(E.x-player.x,E.y-player.y)),
    pSpd:+((player.currentSpeed||0)*60).toFixed(0),eSpd:+((E.currentSpeed||Math.hypot(E.vx||0,E.vy||0))*60).toFixed(0),
    pStance:typeof playerStance!=='undefined'?playerStance:null,pCoast:!!playerCoasting,
    pObs:sa?sa.obs.length:0,pSee:!!E.inVision,eSee:E.detectionTimer>60,eHear:!!(E._B&&E._B.est&&!E._B.guess),
    pHp:Math.round(player.hp),eHp:Math.round(E.hp),score:typeof coreScore!=='undefined'&&coreScore?{p:Math.round(coreScore.p),e:Math.round(coreScore.e)}:null,
    proj:projectiles.length,eState:E.aiState||null,eHu:E._hunt?E._hunt.kind+':'+(E._hunt.ph||''):null})}}
  const rr=matchRecordData();return {frames:_frameCount,S,result:rr.result,ev:rr.ev,th:rr.th,meta:{mode:rr.meta&&rr.meta.mode}}})()`);
 res.errs=errs.slice(0,10);res.wall=Date.now()-t0;res.cfg={mode,ps,es,pp,ep,seed:+seed};
 fs.writeFileSync(out,JSON.stringify(res));console.log(out,res.frames,res.result.winner,'wall',res.wall,'errs',errs.length);process.exit(0)})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});

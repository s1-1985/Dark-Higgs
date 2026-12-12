// scripted "human": core mode, go to nearest colony at <stance>, then coast at it. usage: node human1.cjs out ePreset seed stance [mode] [min]
const {load}=require('./env.cjs');const fs=require('fs');
const [out,ep,seed,stance,mode,min]=process.argv.slice(2);
(async()=>{const {w,errs}=await load({seed:+seed});
 w.eval(`comCfg=comDefaultCfg();Object.assign(comCfg,{ship:'assault',enemy:'assault',mode:'${mode||'core'}',ePreset:'${ep}',ep:{...COM_PRESETS['${ep}'].p},pCtl:'human',higgsView:true,think:true,cap:false,lo:null});window.__R();window.__rpSeed=${+seed};gameLoopRunning=true;
 _frameCount=0;_simSeed=${+seed};_simRng=_mulberry(_simSeed);startHumanFromCfg();try{togglePause(false)}catch(e){};userPaused=false;gamePaused=false;`);
 const F=(+(min||15))*3600;
 const res=w.eval(`(function(){const S=[];const E0=()=>enemies.find(e=>e.type!=='fighter');setStance('${stance}',true);
  const cols=structures.filter(q=>q.type==='colony');let tgt=cols.sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y))[0];orderMove(tgt.x,tgt.y);let phase='go',capF=null;
  while(_frameCount<${F}){__simSteps(60);const E=E0();if(!E||!player||player.hp<=0||sectorCleared)break;
   if(phase==='go'&&tgt.owner==='player'){phase='hold';capF=_frameCount;if(!playerCoasting)toggleCoast(true)}
   if(_frameCount%300===0){S.push({f:_frameCount,d:Math.round(Math.hypot(E.x-player.x,E.y-player.y)),dCol:Math.round(Math.hypot(tgt.x-player.x,tgt.y-player.y)),phase,eSpd:Math.round((E.currentSpeed||0)*60),eSee:E.detectionTimer>60,eHear:!!(E._B&&E._B.est&&!E._B.guess),pSee:!!E.inVision,pHp:Math.round(player.hp),eHp:Math.round(E.hp),score:{p:coreScore.p,e:coreScore.e},own:[coloniesOwned('player'),coloniesOwned('enemy')],eState:E.aiState,
     pHeard:!!(huntStats&&huntStats.firstContact>=0)})}}
  const rr=matchRecordData();return{frames:_frameCount,capF,S,result:rr.result,ev:rr.ev,th:rr.th.filter(t=>t[1]==='e')}})()`);
 res.errs=errs.slice(0,5);fs.writeFileSync(out,JSON.stringify(res));console.log(out,res.frames,res.result.winner,'cap',res.capF&&Math.round(res.capF/60),errs.length);process.exit(0)})();

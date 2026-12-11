// jsdom harness for Dark-Higgs headless sims (no real browser available here)
// jsdom は別のフォルダに入れて JSDOM_DIR で場所を渡す (例: mkdir /tmp/dhenv && cd /tmp/dhenv && npm i jsdom@26 → JSDOM_DIR=/tmp/dhenv/node_modules/jsdom)
const {JSDOM,ResourceLoader,VirtualConsole}=require(process.env.JSDOM_DIR||'jsdom');
const fs=require('fs');
function mkCtx(){const noop=()=>{};const grad={addColorStop:noop};
 const h={get(t,k){if(k in t)return t[k];if(k==='createLinearGradient'||k==='createRadialGradient'||k==='createConicGradient')return()=>grad;if(k==='createPattern')return()=>({setTransform:noop});
  if(k==='measureText')return s=>({width:(s||'').length*6,actualBoundingBoxAscent:8,actualBoundingBoxDescent:2});
  if(k==='getImageData'||k==='createImageData')return(x,y,w,hh)=>{w=w||1;hh=hh||1;if(typeof x==='object'){w=x.width;hh=x.height}return{width:w,height:hh,data:new Uint8ClampedArray(Math.max(4,w*hh*4))}};
  if(k==='getTransform')return()=>({a:1,b:0,c:0,d:1,e:0,f:0,inverse(){return this},multiply(){return this}});
  if(k==='isPointInPath'||k==='isPointInStroke')return()=>false;
  if(k==='getLineDash')return()=>[];
  return noop},set(t,k,v){t[k]=v;return true}};
 return new Proxy({canvas:null,globalAlpha:1,lineWidth:1,font:'10px sans'},h)}
class LocalLoader extends ResourceLoader{constructor(root,override){super();this.root=root;this.ov=override}
 fetch(url,opts){const u=new URL(url);if(opts.element&&opts.element.localName!=='script')return null;
  let p=decodeURIComponent(u.pathname);if(this.ov&&this.ov[p.split('/').pop()])return Promise.resolve(Buffer.from(this.ov[p.split('/').pop()]));
  const f=this.root+p;try{return Promise.resolve(fs.readFileSync(f))}catch(e){return Promise.resolve(Buffer.from(''))}}}
async function load(opts={}){const root=opts.root||require('path').resolve(__dirname,'../..');const seed=opts.seed>>>0;
 const errs=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e).slice(0,300)));vc.on('error',e=>errs.push('console.error '+String(e).slice(0,200)));
 if(opts.log)vc.on('log',(...a)=>console.log('[page]',...a));
 const html=fs.readFileSync(root+'/prototype/index.html','utf8');
 const dom=new JSDOM(html,{url:'http://localhost/prototype/index.html',runScripts:'dangerously',resources:new LocalLoader(root,opts.override),pretendToBeVisual:false,virtualConsole:vc,
  beforeParse(w){w.HTMLCanvasElement.prototype.getContext=function(){const c=mkCtx();c.canvas=this;return c};w.HTMLCanvasElement.prototype.toDataURL=()=>'data:,';
   w.AudioContext=function(){const node=()=>new Proxy({},{get(t,k){if(k in t)return t[k];if(k==='connect')return(x)=>x||node();if(['gain','frequency','detune','playbackRate','Q','pan','delayTime','threshold','ratio','knee','attack','release'].includes(k)){return t[k]={value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){}}}if(k==='then')return undefined;return()=>node()},set(t,k,v){t[k]=v;return true}});const ctx=node();ctx.currentTime=0;ctx.sampleRate=44100;ctx.state='running';ctx.destination=node();ctx.resume=()=>Promise.resolve();ctx.createBuffer=(c,l)=>({getChannelData:()=>new Float32Array(l||1),duration:1});ctx.decodeAudioData=()=>Promise.reject(new Error('no'));return ctx};w.requestAnimationFrame=()=>0;w.CanvasRenderingContext2D=class{};w.OffscreenCanvas=class{constructor(a,b){this.width=a;this.height=b}getContext(){const c=mkCtx();c.canvas=this;return c}};w.Path2D=class{moveTo(){}lineTo(){}arc(){}closePath(){}rect(){}ellipse(){}bezierCurveTo(){}quadraticCurveTo(){}addPath(){}};w.cancelAnimationFrame=()=>{};
   let a=seed;w.__R=()=>{a=seed};w.Math.random=()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};
   w.matchMedia=()=>({matches:false,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){}});
   w.ResizeObserver=class{observe(){}unobserve(){}disconnect(){}};w.IntersectionObserver=class{observe(){}unobserve(){}disconnect(){}};
   w.Image=class{constructor(){this.complete=false;this.naturalWidth=0;this.width=0;this.height=0}set src(v){this._s=v}get src(){return this._s}addEventListener(){}decode(){return Promise.resolve()}};
   w.HTMLMediaElement.prototype.play=function(){return Promise.resolve()};w.HTMLMediaElement.prototype.pause=function(){};w.HTMLMediaElement.prototype.load=function(){};
   w.fetch=()=>Promise.reject(new Error('no fetch'));w.scrollTo=()=>{};w.navigator.vibrate=()=>{};
   w.localStorage.setItem('darkEchoBriefed','1');
   if(opts.before)opts.before(w);
 }});
 await new Promise(r=>{dom.window.addEventListener('load',r);setTimeout(r,20000)});
 return {dom,w:dom.window,errs}}
module.exports={load};

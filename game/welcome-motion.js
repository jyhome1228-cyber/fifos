(() => {
 "use strict";
 const HOLD_MS=9000, FADE_MS=1200;
 const app=document.getElementById("game-app");
 if(!app)return;
 const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
 const motionDisabled=()=>reduced.matches||document.documentElement.dataset.forzaReduceMotion==="true";
 const list=Array.isArray(window.FORZA_WELCOME_BACKGROUNDS)?window.FORZA_WELCOME_BACKGROUNDS:[];
 const sources=[...new Set(list.filter(src=>typeof src==="string"&&src.trim()).map(src=>new URL(src,document.baseURI).href))];
 let controller=null;
 function mount(stage){
  let ended=false, timer=null, fadeTimer=null, current=null, incoming=null, pending=null, nextIndex=0, sequence=0, prepared=null, first=true;
  const failed=new Set();
  const alive=()=>!ended&&stage.isConnected;
  // A live match in a second window shares the browser compositor. Keep
  // the original full-resolution still and skip the pan and next decode
  // until the pitch is released. Never reserve the pitch from this screen.
  const locks=window.navigator?.locks;
  let pitchBusy=!!locks?.query,checkTimer=null,checking=false;
  const active=()=>alive()&&!document.hidden&&!motionDisabled()&&!pitchBusy;
  async function checkPitch(){
   if(!locks?.query||checking||!alive()||document.hidden)return;
   clearTimeout(checkTimer);checking=true;
   let busy=false;
   try{busy=(await locks.query()).held.some(lock=>lock.name==="forza.pitch.0");}catch{}
   checking=false;
   if(!alive()||document.hidden)return;
   if(pitchBusy!==busy){pitchBusy=busy;sync();}
   checkTimer=setTimeout(checkPitch,3000);
  }
  function clearTimer(){clearTimeout(timer);timer=null;}
  function layer(img,entering=false){
   const el=document.createElement("div");
   el.className="welcome-motion-layer"+(entering?" is-incoming":"");
   el.dataset.pan=sequence++%2?"reverse":"forward";
   img.classList.add("welcome-stadium");
   el.append(img);
   stage.append(el);
   return el;
  }
  const fallback=stage.querySelector("img.welcome-stadium");
  if(fallback){
   // Start with the approved title artwork instead of briefly showing a club stadium.
   if(sources.length){
    const original=fallback.src;
    const initial=sources[0];
    first=false;nextIndex=1;
    fallback.addEventListener("error",()=>{
     if(!alive())return;
     failed.add(initial);
     if(fallback.src!==original)fallback.src=original;
    },{once:true});
    fallback.src=initial;
   }
   current=layer(fallback);
  }
  function finish(){
   clearTimeout(fadeTimer);fadeTimer=null;
   if(!incoming)return;
   current?.remove();
   current=incoming;incoming=null;
   current.classList.remove("is-incoming","is-visible");
   stage.classList.remove("welcome-image-fallback");
   for(const child of [...stage.children])if(child!==current)child.remove();
  }
  function schedule(){
   clearTimer();
   if(!active()||!current||incoming||!prepared)return;
   timer=setTimeout(advance,HOLD_MS);
  }
  function preload(){
   if(!alive()||(!active()&&current)||pending||prepared||!sources.length)return;
   const displayed=current?.querySelector("img")?.src;
   let candidate=null;
   for(let i=0;i<sources.length;i++){
    const src=sources[nextIndex++%sources.length];
    if(src!==displayed&&!failed.has(src)){candidate=src;break;}
   }
   if(!candidate)return;
   const img=new Image();
   img.alt="";img.decoding="async";img.draggable=false;
   pending=img;
   const unavailable=()=>{
    if(pending!==img)return;
    pending=null;failed.add(candidate);preload();
   };
   img.onerror=unavailable;
   img.onload=async()=>{
    try{if(img.decode)await img.decode();}catch{unavailable();return;}
    if(!alive()||pending!==img)return;
    pending=null;prepared=img;
    // The first verified artwork replaces the temporary stadium immediately.
    if(first&&!document.hidden){first=false;advance(true);}
    else schedule();
   };
   img.src=candidate;
  }
  function advance(initial=false){
   clearTimer();
   if(!alive()||!prepared||incoming||document.hidden||(!initial&&!active()))return;
   const img=prepared;prepared=null;
   incoming=layer(img,true);
   if(!current||motionDisabled()){
    finish();preload();return;
   }
   // Commit the hidden layer before revealing it, even on fast image-cache hits.
   void incoming.offsetWidth;
   incoming.classList.add("is-visible");
   fadeTimer=setTimeout(()=>{if(alive()){finish();preload();}},FADE_MS+50);
  }
  function sync(){
   if(!alive())return;
   stage.dataset.welcomePaused=String(!active());
   clearTimer();
   if(!active()&&incoming)finish();
   if(!active()&&current){
    if(pending){pending.onload=pending.onerror=null;pending.removeAttribute("src");pending=null;nextIndex--;}
    if(prepared){prepared.removeAttribute("src");prepared=null;nextIndex--;}
    return;
   }
   if(!document.hidden&&first&&prepared){first=false;advance(true);}
   else if(active())schedule();
   preload();
  }
  sync();checkPitch();
  return {stage,sync,visibility(){
   clearTimeout(checkTimer);
   if(!document.hidden&&locks?.query)pitchBusy=true;
   sync();checkPitch();
  },destroy(){
   ended=true;clearTimer();clearTimeout(fadeTimer);clearTimeout(checkTimer);
   if(pending){pending.onload=null;pending.onerror=null;pending=null;}
  }};
 }
 function refresh(){
  const stage=app.querySelector(".career-launch-scene .welcome-image");
  if(stage===controller?.stage)return;
  controller?.destroy();
  controller=stage?mount(stage):null;
 }
 new MutationObserver(refresh).observe(app,{childList:true});
 new MutationObserver(()=>controller?.sync()).observe(document.documentElement,{attributes:true,attributeFilter:["data-forza-reduce-motion"]});
 document.addEventListener("visibilitychange",()=>controller?.visibility());
 reduced.addEventListener?.("change",()=>controller?.sync());
 refresh();
})();

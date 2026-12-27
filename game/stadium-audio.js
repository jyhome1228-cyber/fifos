(()=>{
 const root=new URL("audio/",document.currentScript.src);
 let on=true,ctx,started=false,loop,session,last=-Infinity;
 try{on=localStorage.getItem("fe-stadium")!=="off"}catch{}
 const decoded={},buffers={},seen=new WeakSet(),active=new Set();
 const allowed=()=>on&&!document.hidden;
 function load(id){
  return buffers[id]??=fetch(new URL(id+".mp3",root)).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(b=>decoded[id]=b).catch(()=>{delete buffers[id]});
 }
 function unlock(){
  if(!allowed()||!window.AudioContext)return;
  try{
   ctx??=new AudioContext();
   if(ctx.state!=="running")ctx.resume().catch(()=>{});
   if(!started){started=true;play("intro",.38);load("entry")}
  }catch{}
 }
 let cheer,epoch=0,page,samples,cursor=0,lastRelease,lastPass=-Infinity;
 async function play(id,level,rate=1){
  if(!allowed()||!ctx)return;
  const stamp=epoch,time=performance.now(),buffer=decoded[id]||await load(id);
  if(id==="entry"&&page?.()!=="prematch")return;
  if(!buffer||stamp!==epoch||!allowed()||ctx.state!=="running")return;
  const bed=id==="crowd"||id==="lobby";
  if(bed?loop||id!==background():performance.now()-time>(id==="entry"?2600:["pass","post","kick"].includes(id)?100:900))return;
  const source=ctx.createBufferSource(),gain=ctx.createGain();
  source.playbackRate.value=rate;source.buffer=buffer;source.loop=bed;
  gain.gain.value=level;
  if(bed){loop=source;loop.track=id;loop.volume=gain.gain;gain.gain.value=0;gain.gain.linearRampToValueAtTime(level,ctx.currentTime+.6)}
  const t=ctx.currentTime;
  if(id==="goal"){
   if(cheer){
    cheer.volume.cancelScheduledValues(t);
    cheer.volume.setTargetAtTime(0,t,.045);
    cheer.stop(t+.22);
   }
   cheer=source;source.volume=gain.gain;
   gain.gain.setValueAtTime(level,t+2.4);
   gain.gain.linearRampToValueAtTime(0,t+5.65);
  }
  if((id==="goal"||id==="post")&&loop?.track==="crowd"){
   const v=loop.volume;
   v.cancelScheduledValues(t);
   v.setValueAtTime(v.value,t);
   v.linearRampToValueAtTime(id==="goal"?.075:.105,t+.09);
   v.linearRampToValueAtTime(.14,t+(id==="goal"?4.6:.75));
  }
  source.connect(gain).connect(ctx.destination);
  active.add(source);source.onended=()=>{active.delete(source);if(source===cheer)cheer=null};
  // At fast playback a shot and its impact can land in the same render frame.
  const separation=id==="post"?Math.max(0,42-(performance.now()-last))/1000:0;
  source.start(t+separation,({final:.16,goal:.105,kick:.041,pass:.025,post:.032})[id]||0);
 }
 function stop(){
  epoch++;for(const source of active)source.stop();active.clear();loop=cheer=null;
 }
 function playing(){
  const s=session?.();
  return s&&!s.paused&&!s.finished&&!s.quick&&allowed();
 }
 function background(){
  if(!ctx||!allowed()||ctx.state!=="running")return "";
  if(playing())return "crowd";
  return page?.()==="dashboard"?"lobby":"";
 }
 function sync(){
  const id=background();
  if(loop&&loop.track!==id){
   const t=ctx.currentTime;
   loop.volume.cancelScheduledValues(t);
   loop.volume.setValueAtTime(loop.volume.value,t);
   loop.volume.linearRampToValueAtTime(0,t+.25);
   loop.stop(t+.26);loop=null;
  }
  if(id&&!loop)play(id,id==="lobby"?.115:.14);
 }
 function frame(s){
  const list=s.frames?.[s.minute-1];
  if(!list?.length||!allowed())return;
  const step=s.spatialProgress*list.at(-1).step;
  if(samples!==list){samples=list;cursor=0}
  // Match the interpolated release used by match-view.js, including swept hits.
  while(cursor<list.length){
   const sample=list[cursor],r=sample.release||sample.goalContact?.release;
   const early=r?.early&&Math.round(r.age*10)%(window.FIFOSSpatial?.STRIDE||2)?r.early:0;
   const hit=sample.step-((r?.age||0)+early)*10;
   if(hit>step+.001)break;
   cursor++;
   if(!r||lastRelease?.time===r.time&&lastRelease?.playerId===r.playerId)continue;
   lastRelease=r;
   if(step-hit>Math.max(3,(s.speed||1)*1.5)||r.restart==="throw"||r.header||r.aerial)continue;
   const now=performance.now();
   if(r.kind==="shot"){play("kick",.32);last=now}
   else if(r.kind==="pass"&&now-lastPass>Math.min(320,155+35*(s.speed||1))&&now-last>120){
    const level=r.cross?.175:r.through?.145:.12;
    play("pass",level,1+.035*Math.sin((r.time||0)*17));lastPass=now;
   }
  }
 }
 // Goal line coordinates are normalized, height is in quarter metres.
 function woodwork(e){
  const p=e.end;
  if(!Number.isFinite(p?.height)||e.type!=="miss"||e.blocked||!(p.x===0||p.x===1))return false;
  const y=Math.abs(p.y-.5)*68,z=p.height/4;
  return Math.hypot(Math.max(0,y-3.66),Math.max(0,z-2.44))<=.17&&(y>=3.66||z>=2.44);
 }
 function event(e){
  if(!e||seen.has(e)||!["goal","save","shot","miss","wide","post","blocked"].includes(e.type))return;
  seen.add(e);
  if(!session?.()?.frames?.length&&performance.now()-last>240){play("kick",.36);last=performance.now()}
  if(e.type==="goal")play("goal",e.side==="home"?.46:.39);
  if(e.type==="post"||woodwork(e))play("post",.29,e.end?.height>=9.76?.96:1.02);
 }
 function label(){return "사운드 "+(on?"켬":"끔")}
 const setting=document.getElementById("stadium-enabled");
 if(setting){
  setting.checked=on;
  setting.addEventListener("change",()=>setSound(setting.checked));
 }
 function setSound(value){
  on=value;
  if(setting)setting.checked=on;
  try{localStorage.setItem("fe-stadium",on?"on":"off")}catch{}
  for(const b of document.querySelectorAll("[data-stadium-sound]")){
   b.textContent=label();b.setAttribute("aria-pressed",String(on));
  }
  if(on){started=true;unlock();sync()}else stop();
 }
 document.addEventListener("click",e=>{
  const b=e.target.closest?.("[data-stadium-sound]");
  if(!b){unlock();return}
  e.stopPropagation();setSound(!on);
 },true);
 document.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" ")unlock()},true);
 document.addEventListener("visibilitychange",()=>document.hidden?stop():sync());
 window.addEventListener("pagehide",stop);
 window.ForzaStadium={
  watch(fn,screen){page=screen;session=fn;let previous;setInterval(()=>{const current=fn();if(previous&&previous!==current)stop();previous=current;sync()},250)},
  button:()=>'<button type="button" data-stadium-sound aria-pressed="'+on+'">'+label()+'</button>',
  prepare(){if(on&&ctx)for(const id of ["whistle","crowd","kick","goal","pass","post","final"])load(id)},
  entry(){stop();play("entry",.32);this.prepare()},
  kickoff(){stop();sync();play("whistle",.24)},
  final(){sync();play("final",.27)},frame,event,stop
 };
})();

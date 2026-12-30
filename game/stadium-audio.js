(()=>{
 const root=new URL("audio/",document.currentScript.src);
 let on=true,ctx,started=false,loop,session;
 try{on=localStorage.getItem("fe-stadium")!=="off"}catch{}
 const decoded={},buffers={},seen=new WeakSet(),active=new Set();
 const CROWD_LEVEL=.155;
 const tracks={kickoff:"offside",pip:"pip8",crowd:"stands8"};
 const allowed=()=>on&&!document.hidden;
 // Background sync runs every 250ms. A missing sound must not trigger
 // a download and decoder submission on each tick.
 const retryAt=new Map(),delays=new Map();
 function load(id){
  if(performance.now()<(retryAt.get(id)||0))return;
  return buffers[id]??=fetch(new URL((tracks[id]||id)+".mp3",root)).then(r=>{
   if(r.ok===false)throw Object.assign(Error("Sound unavailable"),{status:r.status});
   return r.arrayBuffer();
  }).then(b=>ctx.decodeAudioData(b)).then(b=>{
   delays.delete(id);retryAt.delete(id);return decoded[id]=b;
  }).catch(error=>{
   const wait=error?.status===404?60000:Math.min(60000,(delays.get(id)||2500)*2);
   delays.set(id,wait);retryAt.set(id,performance.now()+wait);delete buffers[id];
  });
 }
 function unlock(){
  if(!allowed()||!window.AudioContext)return;
  try{
   ctx??=new AudioContext();
   if(ctx.state!=="running")ctx.resume().catch(()=>{});
   if(!started){started=true;play("intro",.38);for(const id of ["kickoff","pip","ref-long","crowd","goal"])load(id)}
  }catch{}
 }
 // A decision must coincide with the play even if pip8 is still decoding
 // or offline. Keep the fallback close to the short sample's duration and peak.
 let sparePip;
 function pipBuffer(){
  if(decoded.pip||!ctx.createBuffer)return decoded.pip;
  load("pip");
  if(!sparePip){
   const rate=ctx.sampleRate;
   sparePip=ctx.createBuffer(1,Math.ceil(rate*.15),rate);
   const samples=sparePip.getChannelData(0),tau=Math.PI*2;
   for(let i=0;i<samples.length;i++){
    const t=i/rate,fade=Math.min(1,t/.009,(.15-t)/.035);
    samples[i]=fade*(.079*Math.sin(tau*(2910*t-350*t*t))+.042*Math.sin(tau*3060*t));
   }
  }
  return sparePip;
 }
 let cheer,epoch=0,page,tailUntil=0;
 async function play(id,level,rate=1,delay=0,length=0,anchor=null){
  if(!allowed()||!ctx)return;
  const stamp=epoch,time=performance.now(),buffer=(id==="pip"?pipBuffer():decoded[id])||await load(id);
  if(!buffer||stamp!==epoch||!allowed()||ctx.state!=="running")return;
  const bed=id==="crowd"||id==="lobby"||id==="matchday";
  if(bed?loop||id!==background():performance.now()-time>(id==="kickoff"||id==="pip"||length?140:id==="goal"?350:800))return;
  const source=ctx.createBufferSource(),gain=ctx.createGain(),t=ctx.currentTime;
  source.playbackRate.value=rate;source.buffer=buffer;source.loop=bed;gain.gain.value=level;
  if(bed){
   loop=source;loop.track=id;loop.volume=gain.gain;
   gain.gain.setValueAtTime(0,t);
   if(id==="crowd")gain.gain.linearRampToValueAtTime(level*.52,t+.28);
   gain.gain.linearRampToValueAtTime(level,t+(id==="crowd"?1.08:id==="matchday"?.58:.6));
  }
  const at=(anchor??t)+delay;
  if(length){
   const start=at,end=start+length;
   gain.gain.setValueAtTime(0,start);
   gain.gain.linearRampToValueAtTime(level,start+.029);
   gain.gain.linearRampToValueAtTime(level*.88,end-.14);
   gain.gain.linearRampToValueAtTime(0,end);
   source.playbackRate.setValueAtTime(rate,start);
   source.playbackRate.setValueAtTime(rate,end-.12);
   source.playbackRate.linearRampToValueAtTime(rate*.96,end);
  }
  if(id==="kickoff"){
   gain.gain.setValueAtTime(0,t);
   gain.gain.linearRampToValueAtTime(level,t+.025);
   gain.gain.setValueAtTime(level*.93,t+.40);
   gain.gain.linearRampToValueAtTime(0,t+.74);
  }
  if(id==="goal"){
   if(loop?.track==="crowd"){
    const v=loop.volume,current=v.value;
    v.cancelScheduledValues(t);
    v.setValueAtTime(current,t);
    v.linearRampToValueAtTime(.099,t+.26);
    v.linearRampToValueAtTime(CROWD_LEVEL,t+4.05);
   }
   if(cheer){
    const current=cheer.volume.value;
    cheer.volume.cancelScheduledValues(t);
    cheer.volume.setValueAtTime(current,t);
    cheer.volume.setTargetAtTime(0,t,.045);
    cheer.stop(t+.22);
   }
   cheer=source;source.volume=gain.gain;
   gain.gain.setValueAtTime(0,t);
   gain.gain.linearRampToValueAtTime(level,t+.34);
   gain.gain.linearRampToValueAtTime(level*.88,t+1.52);
   gain.gain.linearRampToValueAtTime(level*.42,t+3.05);
   gain.gain.linearRampToValueAtTime(0,t+4.65);
  }
  source.connect(gain).connect(ctx.destination);
  active.add(source);
  source.onended=()=>{active.delete(source);if(source===cheer)cheer=null};
  source.start(at,id==="goal"?.08:id==="kickoff"?.258:0);
  if(length)source.stop(at+length+.01);
 }
 function stop(){
  epoch++;tailUntil=0;for(const source of active)source.stop();active.clear();loop=cheer=null;
 }
 function playing(){
  const s=session?.();
  return s&&(!s.finished||!s.fulltimeShown||ctx.currentTime<tailUntil)&&!s.quick&&allowed();
 }
 function background(){
  if(!ctx||!allowed()||ctx.state!=="running")return "";
  if(playing()||ctx.currentTime<tailUntil)return "crowd";
  const scene=page?.();
  if(scene==="prematch"||scene==="match-loading")return "matchday";
  return scene==="dashboard"?"lobby":"";
 }
 function sync(){
  const id=background();
  if(loop&&loop.track!==id){
   const t=ctx.currentTime,current=loop.volume.value;
   const fade=loop.track==="matchday"?.72:loop.track==="crowd"?.95:.32;
   loop.volume.cancelScheduledValues(t);
   loop.volume.setValueAtTime(current,t);
   if(loop.track==="matchday"&&id==="crowd")loop.volume.linearRampToValueAtTime(current*.26,t+.13);
   loop.volume.linearRampToValueAtTime(0,t+fade);
   loop.stop(t+fade+.01);loop=null;
  }
  if(id==="lobby"&&!buffers.matchday)load("matchday");
  if(id&&!loop)play(id,id==="lobby"?.115:id==="matchday"?.157:CROWD_LEVEL);
 }
 const fouls=new Set();
 let pipEnd=-Infinity,quietUntil=0;
 function whistle(count,signal=false,important=false){
  if(ctx?.state!=="running"||!allowed())return false;
  const now=ctx.currentTime;
  if(count===1){
   if(session?.()?.quick||now<tailUntil)return false;
   // Routine calls can be crowded out at high speed. Cards and dangerous
   // set pieces get their own short slot after the preceding whistle.
   if(!important&&(now<quietUntil||now<pipEnd+(signal?.16:.6)))return false;
   const at=important?Math.max(now,quietUntil,pipEnd+.08):now;
   const rate=important?.94:signal?1:.96;
   play("pip",important?.235:signal?.148:.102,rate,0,0,at);
   const duration=decoded.pip?.duration||sparePip?.duration;
   pipEnd=at+(duration?duration/rate:.14);
   if(important&&loop?.track==="crowd"){
    const v=loop.volume;
    v.cancelScheduledValues(now);v.setValueAtTime(v.value,now);
    v.linearRampToValueAtTime(.09,at+.025);
    v.setValueAtTime(.09,pipEnd);
    v.linearRampToValueAtTime(CROWD_LEVEL,pipEnd+.25);
   }
   return true;
  }
  // Schedule the complete phrase on one audio clock, after the foul has ended.
  const anchor=Math.max(now,pipEnd+.30);
  const pattern=count===2?[[0,.58,1.02,.156],[.84,.78,.99,.166]]:
   [[0,.52,1.035,.153],[.75,.61,1.01,.161],[1.65,.92,.98,.168]];
  const end=anchor+(count===3?2.57:1.62);
  for(const [at,length,rate,level] of pattern)play("ref-long",level,rate,at,length,anchor);
  quietUntil=end+.18;
  if(count===3)tailUntil=end+.28;
  if(loop?.track==="crowd"){
   const v=loop.volume,current=v.value;
   v.cancelScheduledValues(now);
   v.setValueAtTime(current,now);
   v.linearRampToValueAtTime(.103,anchor+.1);
   v.setValueAtTime(.103,end);
   v.linearRampToValueAtTime(CROWD_LEVEL,end+.26);
  }
  if(cheer){
   const v=cheer.volume,current=v.value;
   v.cancelScheduledValues(now);
   v.setValueAtTime(current,now);
   v.linearRampToValueAtTime(Math.min(current,.115),anchor+.14);
   v.linearRampToValueAtTime(0,anchor+1.2);
  }
 }
 // Layered broadband cord flutter: soft onset, no pitched impact or hard transient.
 let snap;const heardNet=new WeakSet();
 function netHit(event,power=1,delay=0){
  if(!event||typeof event!=="object"||heardNet.has(event)||!allowed()||ctx?.state!=="running"||!ctx.createBuffer)return;
  heardNet.add(event);
  if(!snap){
   const rate=ctx.sampleRate;
   snap=ctx.createBuffer(1,Math.ceil(rate*.46),rate);
   const samples=snap.getChannelData(0);
   let fast=0,slow=0,mid=0;
   const pulses=[[.032,.74],[.086,.55],[.145,.36],[.215,.20]];
   for(let i=0;i<samples.length;i++){
    const t=i/rate,n=2*Math.random()-1;
    fast+=.55*(n-fast);slow+=.065*(fast-slow);mid+=.18*(n-mid);
    const onset=Math.min(1,t/.018),tail=Math.min(1,(.46-t)/.055);
    let flutter=.55*Math.exp(-9*t);
    for(const [at,v] of pulses){const d=t-at;if(d>0)flutter+=v*Math.min(1,d/.012)*Math.exp(-23*d);}
    samples[i]=Math.tanh(((fast-slow)*1.55+mid*.45)*flutter*onset*tail);
   }
  }
  power=Math.max(.65,Math.min(1.1,Number(power)||1));
  const source=ctx.createBufferSource(),gain=ctx.createGain();
  source.buffer=snap;source.playbackRate.value=.93+.10*power;gain.gain.value=.66*power;
  source.connect(gain).connect(ctx.destination);
  active.add(source);source.onended=()=>active.delete(source);source.start(ctx.currentTime+delay);
 }
 // A restrained boot/ball impact. Cache two tiny buffers and
 // attach sound only to actual releases and receptions, not prediction,
 // tactics resimulation or a paused replay. No new assets or network calls.
 const strikes={};
 let lastRelease=-Infinity,lastTouch=-Infinity,lastKick=-Infinity,lastReaction=-Infinity;
 function action(s,model){
  const release=model?.release,touch=model?.passTouch;
  const hard=release&&release.age>=0&&release.age<=.56&&release.restart!=="throw"&&
   Number.isFinite(release.time)&&release.time>lastRelease&&(release.kind==="shot"||release.kind==="clearance");
  const received=Number.isFinite(touch)&&touch>lastTouch;
  if(!hard&&!received)return;
  if(received)lastTouch=touch;
  if(s.paused||s.finished||s.quick||s.ruling||
     s.goalScene||s.medicalScene||!allowed()||ctx?.state!=="running"||!ctx.createBuffer)return;
  if(hard)lastRelease=release.time;
  const now=ctx.currentTime,shot=hard&&release.kind==="shot";
  if(!shot&&now-lastKick<(hard?.27:.38))return;
  if(now<pipEnd+.04||!hard&&now<quietUntil)return;
  lastKick=now;
  const style=hard?"hard":"soft";
  if(!strikes[style]){
   const rate=ctx.sampleRate,length=hard?.125:.084;
   const buf=ctx.createBuffer(1,Math.ceil(rate*length),rate),samples=buf.getChannelData(0);
   let low=0,mid=0;
   for(let i=0;i<samples.length;i++){
    const t=i/rate,n=Math.random()*2-1;
    low+=.045*(n-low);mid+=.22*(n-mid);
    const fade=Math.min(1,t/.003)*Math.min(1,(length-t)/.022);
    const contact=low*2.1+mid*.8+(n-mid)*.21;
    // A short, falling thud under the leather contact on a cushioned take.
    const impact=hard?contact:contact*.72+.38*Math.sin(2*Math.PI*t*(185-520*t));
    samples[i]=impact*Math.exp(-t*(hard?37:53))*fade;
   }
   strikes[style]=buf;
  }
  const src=ctx.createBufferSource(),gain=ctx.createGain();
  src.buffer=strikes[style];src.playbackRate.value=hard?(release.header?1.13:1):1+.045*Math.sin(touch*19);
  gain.gain.value=hard?(release.header?.14:.35):.09;
  src.connect(gain).connect(ctx.destination);active.add(src);
  src.onended=()=>active.delete(src);src.start(now);
 }
 function reaction(e){
  if(!allowed()||ctx?.state!=="running"||loop?.track!=="crowd"||cheer)return;
  const t=ctx.currentTime;
  if(t-lastReaction<1.1||t<quietUntil)return;
  lastReaction=t;
  const v=loop.volume;
  v.cancelScheduledValues(t);v.setValueAtTime(v.value,t);
  v.linearRampToValueAtTime(CROWD_LEVEL*(e.type==="save"?1.40:1.20),t+.20);
  v.linearRampToValueAtTime(CROWD_LEVEL,t+1.25);
 }
 function event(e,stage=e?.stage){
  // Cards and restarts share the incident ID. A penalty review can come first.
  if(e&&(["foul","yellow","red","freekick","penalty"].includes(e.type)||
    (e.type==="var"&&e.subject==="penalty"&&stage==="checking"))){
   const key=e.decisionId||[e.minute,e.at].join(":");
   const important=e.type==="yellow"||e.type==="red"||e.challengeKind==="slide"||
    e.type==="penalty"||e.type==="var"||e.type==="freekick";
   if(!fouls.has(key)&&whistle(1,false,important))fouls.add(key);
   return;
  }
  if(e&&["save","miss"].includes(e.type)&&!seen.has(e)){seen.add(e);reaction(e);return;}
  if(e?.type!=="goal"||seen.has(e))return;
  seen.add(e);
  play("goal",e.side==="home"?.315:.285);
  if(session?.()?.matchViewStatus!=="3d")netHit(e,.82,.10);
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
  watch(fn,screen){page=screen;session=fn;let previous;setInterval(()=>{const current=fn();if(previous&&previous!==current&&(current||!ctx||ctx.currentTime>=tailUntil))stop();previous=current;sync()},250)},
  button:()=>'<button type="button" data-stadium-sound aria-pressed="'+on+'">'+label()+'</button>',
  prepare(){sync();if(on&&ctx)for(const id of ["kickoff","pip","ref-long","crowd","goal"])load(id)},
  entry(){fouls.clear();tailUntil=0;pipEnd=-Infinity;quietUntil=0;lastRelease=lastTouch=lastKick=lastReaction=-Infinity;this.prepare()},
  kickoff(){sync();if(ctx&&allowed()){quietUntil=ctx.currentTime+.82;play("kickoff",.17,.86)}},
  penaltyWhistle(){whistle(1,true)},halftime(){whistle(2)},
  final(){whistle(3);sync()},frame(){},action,event,netHit,stop(){if(!ctx||ctx.currentTime>=tailUntil)stop()}
 };
})();

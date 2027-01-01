(()=>{
 const root=new URL("audio/",document.currentScript.src);
 let on=true,ctx,started=false,loop,session;
 try{on=localStorage.getItem("fe-stadium")!=="off"}catch{}
 const decoded={},buffers={},seen=new WeakSet(),active=new Map();
 const CROWD_LEVEL=.155;
 const tracks={pip:"referee-short12","ref-long":"referee-long12",crowd:"stands8"};
 const matchSounds=["pip","ref-long","crowd","goal","groan","post"];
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
   if(!started){started=true;play("intro",.38);for(const id of matchSounds)load(id)}
  }catch{}
 }
 // Don't miss the restart while a recording is still decoding. Reuse a
 // short or sustained whistle only until the actual sample is ready.
 const spare={};
 function whistleBuffer(id){
  if(decoded[id]||!ctx.createBuffer)return decoded[id];
  load(id);
  if(id==="kickoff"&&decoded["ref-long"])return decoded["ref-long"];
  const short=id==="pip",key=short?"pip":"long";
  if(!spare[key]){
   const rate=ctx.sampleRate,duration=short?.15:1;
   spare[key]=ctx.createBuffer(1,Math.ceil(rate*duration),rate);
   const samples=spare[key].getChannelData(0),tau=Math.PI*2;
   for(let i=0;i<samples.length;i++){
    const t=i/rate,fade=Math.min(1,t/.009,(duration-t)/.035);
    const warp=short?350*t*t:80*t*t+.75*Math.sin(tau*16*t);
    samples[i]=fade*(.079*Math.sin(tau*(2910*t-warp))+.042*Math.sin(tau*3060*t));
   }
  }
  return spare[key];
 }
 let cheer,groan,epoch=0,page,tailUntil=0;
 // Discard the per-play graph as soon as playback ends. A hidden page
 // can suspend the audio clock before it delivers any remaining events.
 function release(source){
  const gain=active.get(source);
  if(!gain)return;
  active.delete(source);
  source.onended=null;
  source.disconnect?.();gain.disconnect?.();
  if(source===cheer)cheer=null;
  if(source===groan)groan=null;
  if(source===loop)loop=null;
 }
 function ended(){release(this)}
 function connect(source,gain){
  source.connect(gain).connect(ctx.destination);
  active.set(source,gain);source.onended=ended;
 }
 function fadeReaction(source,t){
  if(!source)return;
  const v=source.volume,level=v.value;
  v.cancelScheduledValues(t);v.setValueAtTime(level,t);
  v.linearRampToValueAtTime(0,t+.16);source.stop(t+.17);
 }
 async function play(id,level,rate=1,delay=0,length=0,anchor=null){
  if(!allowed()||!ctx)return;
  const referee=id==="pip"||id==="kickoff"||id==="ref-long";
  const stamp=epoch,time=performance.now(),buffer=(referee?whistleBuffer(id):decoded[id])||await load(id);
  if(!buffer||stamp!==epoch||!allowed()||ctx.state!=="running")return;
  const bed=id==="crowd"||id==="lobby"||id==="matchday";
  if(bed?loop||id!==background():performance.now()-time>(id==="kickoff"||id==="pip"||id==="post"||length?140:id==="goal"||id==="groan"?350:800))return;
  const t=ctx.currentTime;
  if(id==="groan"&&(cheer||t<quietUntil))return;
  const source=ctx.createBufferSource(),gain=ctx.createGain();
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
  if(id==="groan"){
   fadeReaction(groan,t);
   groan=source;source.volume=gain.gain;
   gain.gain.setValueAtTime(0,at);
   gain.gain.linearRampToValueAtTime(level,at+.15);
   gain.gain.linearRampToValueAtTime(level*.72,at+.76);
   gain.gain.linearRampToValueAtTime(0,at+1.63);
  }
  if(id==="goal"){
   if(loop?.track==="crowd"){
    const v=loop.volume,current=v.value;
    v.cancelScheduledValues(t);
    v.setValueAtTime(current,t);
    v.linearRampToValueAtTime(.099,t+.26);
    v.linearRampToValueAtTime(CROWD_LEVEL,t+4.05);
   }
   fadeReaction(groan,t);
   fadeReaction(cheer,t);
   cheer=source;source.volume=gain.gain;
   gain.gain.setValueAtTime(0,t);
   gain.gain.linearRampToValueAtTime(level,t+.18);
   gain.gain.linearRampToValueAtTime(level*.88,t+1.52);
   gain.gain.linearRampToValueAtTime(level*.42,t+3.05);
   gain.gain.linearRampToValueAtTime(0,t+4.65);
  }
  connect(source,gain);
  source.start(at,id==="goal"?.18:0);
  if(length)source.stop(at+length+.01);
  else if(id==="goal")source.stop(at+4.66);
 }
 function stop(){
  epoch++;tailUntil=quietUntil=0;pipEnd=-Infinity;phase=null;
  for(const source of active.keys()){source.stop();release(source);}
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
 let pipEnd=-Infinity,quietUntil=0,phase=null;
 // Offset, sounding time, playback rate and gain. Use one audio clock for
 // every blast in the phrase so rendering stalls cannot alter the cadence.
 const phrases={
  kickoff:[[0,.74,.98,.46]],
  halftime:[[0,.58,1.02,.41],[.84,.78,.99,.44]],
  final:[[0,.52,1.035,.41],[.75,.61,1.01,.43],[1.65,.92,.98,.46]],
  serious:[[0,.48,1.04,.49]]
 };
 function lowerCrowd(now,at,end){
  if(loop?.track!=="crowd")return;
  const v=loop.volume,current=v.value;
  v.cancelScheduledValues(now);
  v.setValueAtTime(current,now);
  v.linearRampToValueAtTime(.07,at+.045);
  v.setValueAtTime(.07,end);
  v.linearRampToValueAtTime(CROWD_LEVEL,end+.26);
 }
 function whistle(kind){
  if(!ctx||!allowed()||session?.()?.quick)return false;
  const phrase=phrases[kind],boundary=phrase&&kind!=="serious";
  if(boundary&&phase===kind)return false;
  if(ctx.state!=="running"){
   // A mobile browser may still be resuming on the very first frame.
   // Never replay an old decision after returning to the tab or unmuting.
   if(!ctx.resume||ctx.state==="closed")return false;
   const stamp=epoch,time=performance.now(),match=session?.();
   ctx.resume().then(()=>{
    if(ctx.state==="running"&&stamp===epoch&&performance.now()-time<350&&session?.()===match)whistle(kind);
   }).catch(()=>{});
   return true;
  }
  const now=ctx.currentTime;
  if(now<tailUntil)return false;
  if(!phrase){
   const signal=kind==="signal",restart=kind==="freekick";
   if(!restart&&(now<quietUntil||now<pipEnd+(signal?.16:.6)))return false;
   const at=restart?Math.max(now,quietUntil,pipEnd+.08):now;
   const rate=restart?.94:signal?1:.96;
   play("pip",restart?.235:signal?.19:.102,rate,0,0,at);
   const duration=decoded.pip?.duration||spare.pip?.duration;
   pipEnd=at+(duration?duration/rate:.14);
   if(restart)lowerCrowd(now,at,pipEnd);
   return true;
  }
  if(boundary)phase=kind;
  const anchor=Math.max(now,quietUntil,pipEnd+(boundary?.30:.08));
  const last=phrase[phrase.length-1],end=anchor+last[0]+last[1];
  for(const [delay,length,rate,level] of phrase)
   play("ref-long",level,rate,delay,length,anchor);
  if(kind==="serious")pipEnd=end;
  quietUntil=end+(kind==="kickoff"||!boundary?.08:.18);
  if(kind==="final")tailUntil=end+.28;
  lowerCrowd(now,anchor,end);
  fadeReaction(groan,now);
  if(boundary&&cheer){
   const v=cheer.volume,current=v.value;
   v.cancelScheduledValues(now);
   v.setValueAtTime(current,now);
   v.linearRampToValueAtTime(Math.min(current,.115),anchor+.14);
   v.linearRampToValueAtTime(0,anchor+1.2);
  }
  return true;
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
  connect(source,gain);source.start(ctx.currentTime+delay);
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
  connect(src,gain);src.start(now);
 }
 function reaction(e){
  if(!allowed()||ctx?.state!=="running"||session?.()?.quick)return;
  const t=ctx.currentTime;
  const frame=e.type==="miss"&&!e.blocked&&e.woodwork;
  const close=e.type==="miss"&&!e.blocked&&(frame||e.nearMiss);
  if(frame)play("post",.29,frame==="bar"?.88:1.04);
  if(cheer||t<quietUntil||!close&&t-lastReaction<1.1)return;
  if(close)play("groan",frame?.34:.245,e.side==="away"?.96:1,frame?.09:.025);
  if(loop?.track!=="crowd")return;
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
   const serious=e.type==="yellow"||e.type==="red"||e.challengeKind==="slide"||e.deniedBreakaway||
    e.type==="penalty"||e.type==="var"||e.type==="freekick"&&e.direct;
   if(!fouls.has(key)&&whistle(serious?"serious":e.type==="freekick"?"freekick":"foul"))fouls.add(key);
   return;
  }
  if(e?.type==="var"&&e.subject==="goal"&&stage==="checking"&&cheer){
   fadeReaction(cheer,ctx.currentTime);return;
  }
  if(e&&["save","miss"].includes(e.type)&&!seen.has(e)){seen.add(e);reaction(e);return;}
  if(e?.type!=="goal"||seen.has(e)||session?.()?.quick)return;
  seen.add(e);
  play("goal",e.side==="home"?.47:.41);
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
  prepare(){sync();if(on&&ctx)for(const id of matchSounds)load(id)},
  entry(){fouls.clear();phase=null;tailUntil=0;pipEnd=-Infinity;quietUntil=0;lastRelease=lastTouch=lastKick=lastReaction=-Infinity;this.prepare()},
  kickoff(){sync();whistle("kickoff")},
  penaltyWhistle(){whistle("signal")},halftime(){whistle("halftime")},
  final(){whistle("final");sync()},frame(){},action,event,netHit,stop(){if(!ctx||ctx.currentTime>=tailUntil)stop()}
 };
})();

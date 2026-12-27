(()=>{
 const root=new URL("audio/",document.currentScript.src);
 let on=true,ctx,started=false,loop,session;
 try{on=localStorage.getItem("fe-stadium")!=="off"}catch{}
 const decoded={},buffers={},seen=new WeakSet(),active=new Set();
 const tracks={kickoff:"offside",pip:"pip8",crowd:"stands8"};
 const allowed=()=>on&&!document.hidden;
 function load(id){
  return buffers[id]??=fetch(new URL((tracks[id]||id)+".mp3",root)).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(b=>decoded[id]=b).catch(()=>{delete buffers[id]});
 }
 function unlock(){
  if(!allowed()||!window.AudioContext)return;
  try{
   ctx??=new AudioContext();
   if(ctx.state!=="running")ctx.resume().catch(()=>{});
   if(!started){started=true;play("intro",.38)}
  }catch{}
 }
 let cheer,epoch=0,page,tailUntil=0;
 async function play(id,level,rate=1,delay=0,length=0){
  if(!allowed()||!ctx)return;
  const stamp=epoch,time=performance.now(),buffer=decoded[id]||await load(id);
  if(!buffer||stamp!==epoch||!allowed()||ctx.state!=="running")return;
  const bed=id==="crowd"||id==="lobby"||id==="matchday";
  if(bed?loop||id!==background():performance.now()-time>(id==="kickoff"||id==="pip"||length?140:id==="goal"?350:800))return;
  const source=ctx.createBufferSource(),gain=ctx.createGain(),t=ctx.currentTime;
  source.playbackRate.value=rate;source.buffer=buffer;source.loop=bed;gain.gain.value=level;
  if(bed){
   loop=source;loop.track=id;loop.volume=gain.gain;
   gain.gain.setValueAtTime(0,t);
   gain.gain.linearRampToValueAtTime(level,t+(id==="crowd"?.92:id==="matchday"?.32:.6));
  }
  if(length){
   const start=t+delay,end=start+length;
   gain.gain.setValueAtTime(0,start);
   gain.gain.linearRampToValueAtTime(level,start+.022);
   gain.gain.linearRampToValueAtTime(level*.91,end-.105);
   gain.gain.linearRampToValueAtTime(0,end);
   source.playbackRate.setValueAtTime(rate,start);
   source.playbackRate.setValueAtTime(rate,end-.12);
   source.playbackRate.linearRampToValueAtTime(rate*.94,end);
  }
  if(id==="kickoff"){
   gain.gain.setValueAtTime(0,t);
   gain.gain.linearRampToValueAtTime(level,t+.025);
   gain.gain.setValueAtTime(level,t+.44);
   gain.gain.linearRampToValueAtTime(0,t+.69);
  }
  if(id==="goal"){
   if(loop?.track==="crowd"){
    const v=loop.volume,current=v.value;
    v.cancelScheduledValues(t);
    v.setValueAtTime(current,t);
    v.linearRampToValueAtTime(.099,t+.26);
    v.linearRampToValueAtTime(.133,t+3.1);
   }
   if(cheer){
    const current=cheer.volume.value;
    cheer.volume.cancelScheduledValues(t);
    cheer.volume.setValueAtTime(current,t);
    cheer.volume.setTargetAtTime(0,t,.045);
    cheer.stop(t+.22);
   }
   cheer=source;source.volume=gain.gain;
   gain.gain.setValueAtTime(level*.22,t);
   gain.gain.linearRampToValueAtTime(level,t+.36);
   gain.gain.linearRampToValueAtTime(level*.86,t+1.44);
   gain.gain.linearRampToValueAtTime(0,t+4.1);
  }
  source.connect(gain).connect(ctx.destination);
  active.add(source);
  source.onended=()=>{active.delete(source);if(source===cheer)cheer=null};
  source.start(t+delay,id==="goal"?.08:id==="kickoff"?.258:0);
  if(length)source.stop(t+delay+length+.01);
 }
 function stop(){
  epoch++;for(const source of active)source.stop();active.clear();loop=cheer=null;
 }
 function playing(){
  const s=session?.();
  return s&&(!s.finished||!s.fulltimeShown||ctx.currentTime<tailUntil)&&!s.quick&&allowed();
 }
 function background(){
  if(!ctx||!allowed()||ctx.state!=="running")return "";
  if(playing())return "crowd";
  const scene=page?.();
  if(scene==="prematch"||scene==="match-loading")return "matchday";
  return scene==="dashboard"?"lobby":"";
 }
 function sync(){
  const id=background();
  if(loop&&loop.track!==id){
   const t=ctx.currentTime,current=loop.volume.value;
   const fade=loop.track==="matchday"?1.2:loop.track==="crowd"?.95:.32;
   loop.volume.cancelScheduledValues(t);
   loop.volume.setValueAtTime(current,t);
   loop.volume.linearRampToValueAtTime(0,t+fade);
   loop.stop(t+fade+.01);loop=null;
  }
  if(id==="lobby"&&!buffers.matchday)load("matchday");
  if(id&&!loop)play(id,id==="lobby"?.115:id==="matchday"?.185:.133);
 }
 const fouls=new Set();
 let lastPip=-Infinity;
 function whistle(count){
  if(!ctx||!allowed())return;
  const now=ctx.currentTime;
  if(count===1){play("pip",.195);lastPip=now;return}
  // Leave a breath between blows and sustain the last one.
  const gap=Math.max(0,.36-(now-lastPip));
  const pattern=count===2?[[0,.58,1.02],[.84,.78,.99]]:
   [[0,.52,1.035],[.75,.61,1.01],[1.65,.92,.98]];
  for(const [at,length,rate] of pattern)play("ref-long",.215,rate,gap+at,length);
  if(count===3)tailUntil=now+gap+2.85;
 }
 function event(e,stage=e?.stage){
  // Cards and restarts share the incident ID. A penalty review can come first.
  if(e&&(["foul","yellow","red","freekick","penalty"].includes(e.type)||
    (e.type==="var"&&e.subject==="penalty"&&stage==="checking"))){
   const key=e.decisionId||[e.minute,e.at].join(":");
   if(!fouls.has(key)){fouls.add(key);whistle(1)}
   return;
  }
  if(e?.type!=="goal"||seen.has(e))return;
  seen.add(e);
  play("goal",e.side==="home"?.34:.305);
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
  prepare(){sync();if(on&&ctx)for(const id of ["kickoff","pip","ref-long","crowd","goal"])load(id)},
  entry(){fouls.clear();tailUntil=0;lastPip=-Infinity;this.prepare()},
  kickoff(){sync();play("kickoff",.222,.86)},
  halftime(){whistle(2)},
  final(){whistle(3);sync()},frame(){},event,stop
 };
})();

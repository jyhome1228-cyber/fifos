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
 const calls=new Set();
 let tackleCursor=0,lastChallenge,lastTackle=-Infinity,lastImpact=-Infinity;
 let murmur,cheer,epoch=0,page,samples,cursor=0,lastRelease,lastPass=-Infinity;
 async function play(id,level,rate=1,delay=0){
  if(!allowed()||!ctx)return;
  const reaction=["penalty","freekick","corner","groan"].includes(id);
  const stamp=epoch,time=performance.now(),buffer=decoded[id]||await load(id);
  if(id==="entry"&&page?.()!=="prematch")return;
  if(!buffer||stamp!==epoch||!allowed()||ctx.state!=="running")return;
  const elapsed=(performance.now()-time)/1000;
  if((reaction||["foul","offside","var"].includes(id))&&elapsed>.28)return;
  const bed=id==="crowd"||id==="lobby";
  if(bed?loop||id!==background():performance.now()-time>(id==="entry"?2600:["pass","post","kick","tackle","save"].includes(id)?100:900))return;
  const source=ctx.createBufferSource(),gain=ctx.createGain();
  source.playbackRate.value=rate;source.buffer=buffer;source.loop=bed;
  gain.gain.value=level;
  if(bed){loop=source;loop.track=id;loop.volume=gain.gain;gain.gain.value=0;gain.gain.linearRampToValueAtTime(level,ctx.currentTime+.6)}
  const t=ctx.currentTime;
  const start=t+Math.max(0,delay-elapsed);
  if(murmur&&(reaction||["goal","kick","save","final","var"].includes(id))){
   const v=murmur.volume;
   const current=v.value;
   v.cancelScheduledValues(t);
   v.setValueAtTime(current,t);
   v.linearRampToValueAtTime(0,t+.15);
   murmur.stop(t+.16);murmur=null;
  }
  if(reaction){
   murmur=source;source.volume=gain.gain;
   source.track=id;
   const [rise,hold,end]={
    penalty:[.4,1.48,3.24],freekick:[.28,.66,1.83],
    corner:[.28,1.05,2.45],groan:[.13,.49,1.68]
   }[id];
   gain.gain.setValueAtTime(0,t);
   gain.gain.setValueAtTime(0,start);
   gain.gain.linearRampToValueAtTime(level,start+rise);
   gain.gain.linearRampToValueAtTime(level*.64,start+hold);
   gain.gain.linearRampToValueAtTime(0,start+end);
  }
  if(id==="goal"){
   if(cheer){
    cheer.volume.cancelScheduledValues(t);
    cheer.volume.setTargetAtTime(0,t,.045);
    cheer.stop(t+.22);
   }
   cheer=source;source.volume=gain.gain;
   gain.gain.setValueAtTime(level*.32,t);
   gain.gain.linearRampToValueAtTime(level,t+.56);
   gain.gain.setValueAtTime(level,t+1.55);
   gain.gain.linearRampToValueAtTime(0,t+4.95);
  }
  // A parry or a shot against the frame gets a brief crowd swell.
  if(loop?.track==="crowd"&&(id==="goal"||!cheer&&(id==="post"||id==="save"))){
   const v=loop.volume;
   const current=v.value;
   v.cancelScheduledValues(t);
   v.setValueAtTime(current,t);
   v.linearRampToValueAtTime(id==="goal"?.075:.105,t+.09);
   if(id!=="goal")v.linearRampToValueAtTime(id==="post"?.205:level>.17?.193:.151,t+.41);
   v.linearRampToValueAtTime(.14,t+(id==="goal"?4.6:1.25));
  }
  source.connect(gain).connect(ctx.destination);
  active.add(source);source.onended=()=>{active.delete(source);if(source===cheer)cheer=null;if(source===murmur)murmur=null};
  // At fast playback a shot and its impact can land in the same render frame.
  const impact=id==="post"||id==="save";
  const separation=impact?Math.max(0,(id==="post"?42:22)-(performance.now()-last))/1000:0;
  if(impact)lastImpact=performance.now()+separation*1000;
  source.start(start+separation,({final:.16,goal:.105,kick:.041,pass:.025,post:.027,tackle:.059,save:.05,foul:.12,offside:.094,var:.064})[id]||0);
 }
 function stop(){
  epoch++;for(const source of active)source.stop();active.clear();loop=cheer=murmur=null;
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
  if(samples!==list){samples=list;cursor=tackleCursor=0}
  // A challenge persists across samples. Trigger once at contact, never on a missed lunge.
  while(tackleCursor<list.length){
   const sample=list[tackleCursor],c=sample.challenge;
   const hit=sample.step-(c?.age||0)*10;
   if(hit>step+.001)break;
   tackleCursor++;
   if(!c||c.time===lastChallenge?.time&&c.id===lastChallenge?.id)continue;
   lastChallenge=c;
   if(c.kind!=="tackle"&&c.kind!=="slide"||step-hit>Math.max(3,(s.speed||1)*1.5))continue;
   const now=performance.now();
   if(now-lastTackle<235||now-lastImpact<65)continue;
   lastTackle=now;
   play("tackle",c.kind==="slide"?.15:.102,c.kind==="slide"?.94:1.055);
  }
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
   if(r.restart==="corner"&&murmur?.track==="corner"){
    const v=murmur.volume,t=ctx.currentTime,current=v.value;
    v.cancelScheduledValues(t);
    v.setValueAtTime(current,t);
    v.linearRampToValueAtTime(.235,t+.22);
    v.linearRampToValueAtTime(0,t+1.42);
   }
   if(r.kind==="shot"){play("kick",.32);last=now}
   else if(r.kind==="pass"&&now-lastPass>Math.min(320,155+35*(s.speed||1))&&now-last>120&&now-lastTackle>85&&now-lastImpact>115){
    const level=r.cross?.157:r.through?.135:.105;
    const strength=now-lastPass<430?.82:1;
    play("pass",level*strength,1+.045*Math.sin((r.time||0)*17));lastPass=now;
   }
  }
 }
 // Goal line coordinates are normalized, height is in quarter metres.
 function missDistance(e){
  const p=e.end;
  if(!Number.isFinite(p?.height)||e.type!=="miss"||e.blocked||!(p.x===0||p.x===1))return Infinity;
  const y=Math.abs(p.y-.5)*68,z=p.height/4;
  return y>=3.66||z>=2.44?Math.hypot(Math.max(0,y-3.66),Math.max(0,z-2.44)):Infinity;
 }
 // A card, foul and set piece can all describe the same stoppage.
 function call(e,stage=e.stage){
  if(e.type==="corner"){
   const key="corner:"+(e.decisionId||[e.minute,e.at,e.side].join(":"));
   if(!calls.has(key)){
    calls.add(key);
    play("corner",e.side==="home"?.192:.157,1+.025*Math.sin(e.minute||0),.065);
   }
   return true;
  }
  const review=e.type==="var";
  const foul=["foul","yellow","red","freekick","penalty"].includes(e.type);
  if(!review&&!foul&&e.type!=="offside")return false;
  if(review&&stage!=="result"&&e.subject!=="penalty")return true;
  const id=review&&stage==="result"?"var":e.type==="offside"?"offside":"foul";
  const token=e.decisionId||[e.minute,e.at,e.side].join(":");
  const key=id+":"+token;
  if(!calls.has(key)){
   calls.add(key);
   if(id==="var")play(id,.17,e.result==="confirmed"?1.03:.94);
   else if(id==="offside")play(id,.156,1.015,.09/Math.sqrt(Math.max(1,session?.()?.speed||1)));
   else play(id,.183,e.type==="penalty"?1:1.065);
   if(loop?.track==="crowd"&&!cheer){
    const v=loop.volume,t=ctx.currentTime,current=v.value;
    v.cancelScheduledValues(t);v.setValueAtTime(current,t);
    v.linearRampToValueAtTime(review&&stage==="checking"?.078:.1,t+.11);
    if(id==="offside"||id==="var")v.linearRampToValueAtTime(id==="var"?.186:.158,t+.46);
    v.linearRampToValueAtTime(.14,t+1.25);
   }
  }
  // A booking can precede the award. Only the actual restart selects the crowd cue.
  if((e.type==="penalty"||e.type==="freekick")&&!calls.has("crowd:"+token)){
   calls.add("crowd:"+token);
   const pk=e.type==="penalty";
   play(e.type,pk?.218:e.direct?.158:.087,pk?.98:.98+.035*Math.sin(e.minute||0),pk?.115:e.direct?.14:.165);
  }
  return true;
 }
 function event(e,stage){
  if(e&&call(e,stage))return;
  if(!e||seen.has(e)||!["goal","save","shot","miss","wide","post","blocked"].includes(e.type))return;
  seen.add(e);
  if(!session?.()?.frames?.length&&performance.now()-last>240){play("kick",.36);last=performance.now()}
  if(e.type==="save"){
   const c=e.contact;
   play("save",c?.parry?.19:c?.gather?.119:.152,c?.parry?1.07:c?.gather?.94:1);
  }
  if(e.type==="goal"){
   const intensity=(e.side==="home"?.43:.36)*(e.minute>=80?1.08:1);
   play("goal",intensity,1+.018*Math.sin(e.minute||0));
  }
  const distance=missDistance(e);
  if(e.type==="post"||distance<=.17)play("post",e.end?.height>=9.76?.265:.245,e.end?.height>=9.76?.93:1.045);
  else if(distance<=1)play("groan",.285-.108*distance,e.side==="home"?.98:1.025,.095);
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
  prepare(){if(on&&ctx)for(const id of ["whistle","crowd","kick","goal","pass","post","final","tackle","save","var","foul","offside","penalty","freekick","corner","groan"])load(id)},
  entry(){calls.clear();stop();play("entry",.32);this.prepare()},
  kickoff(){stop();sync();play("whistle",.24)},
  final(){sync();play("final",.27)},frame,event,stop
 };
})();

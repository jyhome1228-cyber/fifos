(()=>{
 const root=new URL("audio/",document.currentScript.src);
 let on=true,ctx,started=false,loop,session;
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
   if(!started){started=true;play("intro",.38)}
  }catch{}
 }
 let cheer,epoch=0,page;
 async function play(id,level){
  if(!allowed()||!ctx)return;
  const stamp=epoch,time=performance.now(),buffer=decoded[id]||await load(id);
  if(!buffer||stamp!==epoch||!allowed()||ctx.state!=="running")return;
  const bed=id==="crowd"||id==="lobby";
  if(bed?loop||id!==background():performance.now()-time>(id==="kickoff"?140:800))return;
  const source=ctx.createBufferSource(),gain=ctx.createGain(),t=ctx.currentTime;
  source.buffer=buffer;source.loop=bed;gain.gain.value=level;
  if(bed){
   loop=source;loop.track=id;loop.volume=gain.gain;
   gain.gain.setValueAtTime(0,t);
   gain.gain.linearRampToValueAtTime(level,t+.6);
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
  source.connect(gain).connect(ctx.destination);
  active.add(source);
  source.onended=()=>{active.delete(source);if(source===cheer)cheer=null};
  source.start(t,id==="goal"?.145:0);
 }
 function stop(){
  epoch++;for(const source of active)source.stop();active.clear();loop=cheer=null;
 }
 function playing(){
  const s=session?.();
  return s&&!s.finished&&!s.quick&&allowed();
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
 function event(e){
  if(e?.type!=="goal"||seen.has(e))return;
  seen.add(e);
  play("goal",e.side==="home"?.43:.36);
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
  prepare(){if(on&&ctx)for(const id of ["kickoff","crowd","goal"])load(id)},
  entry(){stop();this.prepare()},
  kickoff(){sync();play("kickoff",.24)},
  final(){sync()},frame(){},event,stop
 };
})();

(()=>{
 const root=new URL("audio/",document.currentScript.src);
 let on=true,ctx,started=false,loop,session,last=-Infinity;
 try{on=localStorage.getItem("fe-stadium")!=="off"}catch{}
 const buffers={},seen=new WeakSet(),active=new Set();
 const allowed=()=>on&&!document.hidden;
 function load(id){
  return buffers[id]??=fetch(new URL(id+".mp3",root)).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).catch(()=>{delete buffers[id]});
 }
 function unlock(){
  if(!allowed()||!window.AudioContext)return;
  try{
   ctx??=new AudioContext();
   if(ctx.state!=="running")ctx.resume().catch(()=>{});
   if(!started){started=true;play("intro",.52)}
  }catch{}
 }
 let epoch=0;
 async function play(id,level){
  if(!allowed()||!ctx)return;
  const stamp=epoch,time=performance.now(),buffer=await load(id);
  if(!buffer||stamp!==epoch||!allowed()||ctx.state!=="running")return;
  const bed=id==="crowd";
  if(bed?loop||!playing():performance.now()-time>900)return;
  const source=ctx.createBufferSource(),gain=ctx.createGain();
  source.buffer=buffer;source.loop=bed;
  gain.gain.value=level;
  if(bed){loop=source;gain.gain.value=0;gain.gain.linearRampToValueAtTime(level,ctx.currentTime+.6)}
  source.connect(gain).connect(ctx.destination);
  active.add(source);source.onended=()=>active.delete(source);source.start();
 }
 function stop(){
  epoch++;for(const source of active)source.stop();active.clear();loop=null;
 }
 function playing(){
  const s=session?.();
  return s&&!s.paused&&!s.finished&&!s.quick&&allowed();
 }
 function sync(){
  if(playing()){if(!loop)play("crowd",.17)}
  else if(loop){loop.stop();loop=null}
 }
 function event(e){
  if(!e||seen.has(e)||!["goal","save","shot","miss","wide","post","blocked"].includes(e.type))return;
  seen.add(e);
  if(performance.now()-last>240){play("kick",.4);last=performance.now()}
  if(e.type==="goal")play("goal",.76);
 }
 function label(){return "경기음 "+(on?"켬":"끔")}
 document.addEventListener("click",e=>{
  const b=e.target.closest?.("[data-stadium-sound]");
  if(!b){unlock();return}
  e.stopPropagation();on=!on;
  try{localStorage.setItem("fe-stadium",on?"on":"off")}catch{}
  b.textContent=label();b.setAttribute("aria-pressed",String(on));
  if(on){started=true;unlock();sync()}else stop();
 },true);
 document.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" ")unlock()},true);
 document.addEventListener("visibilitychange",()=>document.hidden?stop():sync());
 window.addEventListener("pagehide",stop);
 window.ForzaStadium={
  watch(fn){session=fn;let previous;setInterval(()=>{const current=fn();if(previous&&previous!==current)stop();previous=current;sync()},250)},
  button:()=>'<button type="button" data-stadium-sound aria-pressed="'+on+'">'+label()+'</button>',
  prepare(){if(on&&ctx)for(const id of ["whistle","crowd","kick","goal"])load(id)},
  kickoff(){sync();play("whistle",.32)},event,stop
 };
})();

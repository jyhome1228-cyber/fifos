// Keep only the last pair of terraces for a quick camera/view remount.
// The underlying canvas preserves Three's regular colour and flipY paths.
let job;
function pixels(bitmap){
 const surface=document.createElement('canvas');
 surface.width=bitmap.width;surface.height=bitmap.height;
 const transfer=surface.getContext('bitmaprenderer');
 if(transfer)transfer.transferFromImageBitmap(bitmap);
 else surface.getContext('2d').drawImage(bitmap,0,0);
 return surface;
}
export function prepareStadium(colors,compact){
 if(!colors||typeof Worker!=='function'||typeof OffscreenCanvas!=='function'||
    !OffscreenCanvas.prototype.transferToImageBitmap)return;
 const {home,away}=colors;
 if(![home,away].every(c=>/^#[a-f0-9]{6}$/i.test(c)))return;
 const key=home+away+compact;
 if(job?.key===key)return job.ready;
 job?.cancel();
 let worker,unclaimed;
 try{worker=new Worker(new URL('./stadium-worker.mjs?v=stadium18',import.meta.url),{type:'module'});}
 catch{return;}
 let resolve;
 const ready=new Promise(done=>{resolve=done;});
 const finish=maps=>{
  if(!worker)return;
  worker.terminate();worker=null;unclaimed=maps;resolve(maps);
 };
 // The deadline applies to completed, unclaimed surfaces too. A skipped
 // intro or a failed WebGL context may never call takeStadium().
 const cancel=()=>{
  clearTimeout(timer);
  if(job?.ready===ready)job=undefined;
  finish();
  // An abandoned prewarm still owns its backing stores until claimed.
  if(unclaimed)for(const surface of Object.values(unclaimed))surface.width=0;
  unclaimed=null;
 };
 job={key,ready,cancel,claim(){unclaimed=null;}};
 const timer=setTimeout(cancel,10000);
 worker.onmessage=({data})=>{
  try{
   if(worker)finish({grass:pixels(data.grass),lower:pixels(data.lower),visitors:pixels(data.visitors)});
  }catch{cancel();}
  finally{for(const bitmap of Object.values(data))bitmap?.close?.();}
 };
 worker.onerror=e=>{e.preventDefault();cancel();};
 worker.onmessageerror=cancel;
 try{worker.postMessage({home,away,compact});}catch{cancel();}
 return ready;
}
// Do not let a slow network, unsupported worker canvas or blocked module
// hold up the first frame. The same painters run locally in that case.
export async function takeStadium(pending,timeout=360){
 if(!pending)return;
 let timer;
 try{
  const maps=await Promise.race([pending,new Promise(done=>{timer=setTimeout(done,timeout);})]);
  if(job?.ready!==pending)return;
  if(maps)job.claim();
  return maps;
 }
 finally{
  clearTimeout(timer);
  // Transfer ownership to this mount. Cancel a late worker on timeout,
  // but never evict a newer warmup for a different fixture.
  if(job?.ready===pending)job.cancel();
 }
}

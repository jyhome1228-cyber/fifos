"use strict";
// Load the same versions as the match that is already on screen.
self.packedOrderReplay=true;
// Keep the active replay and the latest preview local. Eviction is safe:
// the deterministic simulation recomputes a missing prefix on demand.
const replays=new Map();
let nextKey=0,forecast=null;
self.onmessage=({data})=>{
 if(data.releaseReplays){
  // Preserve nextKey. A stale reference must never match a new fixture.
  replays.clear();
  return;
 }
 if(data.versions){
  const modules=["player-trait-index","player-traits","referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","mindset","career-development"];
  importScripts(...modules.map(name=>name+".js"+(data.versions[name+".js"]||"")));
  return;
 }
 if(data.abortPreview){
  if(forecast?.id===data.abortPreview){
   clearTimeout(forecast.timer);
   forecast=null;
   self.postMessage({aborted:data.abortPreview});
  }
  return;
 }
 const cached=replays.get(data.cacheKey);
 if(cached&&cached.seed===data.seed){
  data.segments=cached.segments;
  // Multiple alternative previews may branch from the same live replay.
  replays.delete(data.cacheKey);
  replays.set(data.cacheKey,cached);
 }
 const action=data.args[7].at(-1);
 let cursor=action.minute-(action.step?1:0);
 function emit(frames,progress){
  while(cursor<frames.length){
   const start=cursor,buffers=new Set();
   // Keep an extended 45th/90th minute separate from adjacent packets.
   while(cursor<frames.length&&cursor-start<3&&cursor!==44&&cursor!==89)cursor++;
   if(cursor===start)cursor++;
   const batch=frames.slice(start,cursor);
   // Only a minute's own position buffer is private to this batch.
   // A goal or overturned shot carries its contact pose through the
   // restart, possibly across two messages and a world checkpoint.
   // Structured-clone that small shared pose: transferring it here
   // detaches it from the next batch and aborts the entire order.
   for(const minute of batch)for(const sample of minute)buffers.add(sample.players.motion.buffer);
   self.postMessage({start,batch},[...buffers]);
   frames.fill(null,start,cursor);
  }
  if(progress)self.postMessage({progress});
 }
 // Yield only during speculative work. This lets a real command cancel
 // the wrong future without retiring the worker or losing its checkpoints.
 if(data.previewId){
  const steps=FIFOSAI.orderSteps(data,emit);
  const task=forecast={id:data.previewId};
  function slice(){
   if(forecast!==task)return;
   const until=performance.now()+22;
   do{
    const next=steps.next();
    if(next.done){forecast=null;finish(next.value);return;}
   }while(performance.now()<until);
   task.timer=setTimeout(slice,0);
  }
  slice();
 }else finish(FIFOSAI.simulateOrder(data,emit));
 function finish({run,seed,segments}){
  emit(run.frames);
  run.frames=null;
  const cacheKey=++nextKey;
  replays.set(cacheKey,{seed,segments});
  if(replays.size>2)replays.delete(replays.keys().next().value);
  self.postMessage({run,seed,cacheKey,streamed:true});
 }
};

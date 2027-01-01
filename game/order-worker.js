"use strict";
// Load the same versions as the match that is already on screen.
self.packedOrderReplay=true;
// Keep the active replay and the latest preview local. Eviction is safe:
// the deterministic simulation recomputes a missing prefix on demand.
const replays=new Map();
let nextKey=0;
self.onmessage=({data})=>{
 if(data.clearReplays===true){replays.clear();return;}
 if(data.versions){
  const modules=["player-trait-index","player-traits","referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","mindset","career-development"];
  importScripts(...modules.map(name=>name+".js"+(data.versions[name+".js"]||"")));
  return;
 }
 // A different fixture cannot reuse either preview. Drop both before
 // the new simulation reaches its peak, even if the previous tab view
 // disappeared without calling its normal disposal hook.
 if(data.seed!=null)for(const [key,entry] of replays){
  if(entry.seed!==data.seed)replays.delete(key);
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
   for(const minute of batch){
    // Adjacent samples normally share a whole regulation-minute buffer.
    // Added minutes can introduce more buffers within the same packet.
    let prior;
    for(const sample of minute){
     const buffer=sample.players.motion.buffer;
     if(buffer!==prior){buffers.add(buffer);prior=buffer;}
    }
   }
   // The final batch and its progress describe exactly the same prefix.
   // Keep the data and the permission to play it in one message.
   const packet={start,batch};
   if(progress&&cursor===frames.length){packet.progress=progress;progress=null;}
   self.postMessage(packet,[...buffers]);
   frames.fill(null,start,cursor);
  }
  if(progress)self.postMessage({progress});
 }
 const {run,seed,segments}=FIFOSAI.simulateOrder(data,emit);
 emit(run.frames);
 run.frames=null;
 const cacheKey=++nextKey;
 replays.set(cacheKey,{seed,segments});
 if(replays.size>2)replays.delete(replays.keys().next().value);
 self.postMessage({run,seed,cacheKey,streamed:true});
};

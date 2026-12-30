"use strict";
// Load the same versions as the match that is already on screen.
self.packedOrderReplay=true;
self.onmessage=({data})=>{
 if(data.versions){
  const modules=["player-trait-index","player-traits","referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","mindset","career-development"];
  importScripts(...modules.map(name=>name+".js"+(data.versions[name+".js"]||"")));
  return;
 }
 const result=FIFOSAI.simulateOrder(data);
 const frames=result.run.frames;
 const action=data.args[7].at(-1);
 const played=action.minute-(action.step?1:0);
 // Release ownership of each transferred chunk before serializing the next.
 for(let start=played;start<frames.length;start+=3){
  const batch=frames.slice(start,start+3),buffers=new Set();
  for(const minute of batch)for(const sample of minute){
   buffers.add(sample.players.motion.buffer);
   if(sample.goalContact?.players?.motion)buffers.add(sample.goalContact.players.motion.buffer);
  }
  self.postMessage({start,batch},[...buffers]);
  frames.fill(null,start,start+batch.length);
 }
 result.run.frames=null;
 self.postMessage({...result,streamed:true});
};

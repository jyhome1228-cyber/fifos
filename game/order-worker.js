"use strict";
// Load the same versions as the match that is already on screen.
self.packedOrderReplay=true;
self.onmessage=({data})=>{
 if(data.versions){
  const modules=["player-trait-index","player-traits","referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","mindset","career-development"];
  importScripts(...modules.map(name=>name+".js"+(data.versions[name+".js"]||"")));
  return;
 }
 const result=FIFOSAI.simulateOrder(data),buffers=new Set();
 for(const minute of result.run.frames)if(minute)for(const sample of minute){
  buffers.add(sample.players.motion.buffer);
 }
 self.postMessage(result,[...buffers]);
};

"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const workerSource=fs.readFileSync(require.resolve("../game/order-worker.js"),"utf8");

test("a restart spanning a transfer boundary keeps the shot contact available to the next batch and checkpoint",()=>{
 const sent=[],primary=[];
 const self={postMessage(msg,transfer){sent.push(structuredClone(msg,{transfer}));}};
 const motion=(x)=>({motion:new Float64Array([x,2,3,4])});
 const contact={players:motion(91)};
 const frames=Array.from({length:4},(_,m)=>{
  const players=motion(m);
  primary.push(players.motion.buffer);
  return [{players,...(m>=2?{goalContact:contact}:{})}];
 });
 const FIFOSAI={simulateOrder(data,emit){
  emit(frames);
  assert.equal(structuredClone(contact).players.motion[0],91);
  return {run:{frames},seed:7,segments:new Map()};
 }};
 vm.runInNewContext(workerSource,{self,FIFOSAI});
 self.onmessage({data:{args:[,,,,,,,[{minute:0}]]}});
 assert.deepEqual(sent.filter(x=>x.batch).map(b=>b.start),[0,3]);
 for(const i of [0,1])assert.deepEqual([...sent[i].batch.at(-1)[0].goalContact.players.motion],[91,2,3,4]);
 assert.ok(primary.every(buffer=>buffer.byteLength===0),"private motion buffers still transfer");
 assert.ok(sent.at(-1).streamed);
});

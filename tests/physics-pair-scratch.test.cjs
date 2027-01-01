"use strict";
const assert=require("node:assert/strict"),test=require("node:test");
const fs=require("node:fs"),vm=require("node:vm");
const context={};
const source=fs.readFileSync(require.resolve("../game/spatial-engine.js"),"utf8");
// Exercise the exact contact solver without exporting a new runtime API.
vm.runInNewContext(source.replace("root.FIFOSSpatial={","root.FIFOSSpatial={separate,"),context);
const {separate}=context.FIFOSSpatial;
const makePlayers=()=>Array.from({length:22},(_,id)=>({id:String(id),side:id<11?"home":"away",
 x:3+4*id,y:30,vx:0,vy:0,row:id%11?1:0,physical:77,dir:id<11?1:-1}));
const world=()=>({time:0,ball:{x:49,y:29,z:0,owner:"2"}});
test("long-axis rejection only reads each runner once when no pair is close",()=>{
 const players=makePlayers(),xs=new Float64Array(22);
 let reads=0;
 for(const p of players){
  const value=p.x;
  Object.defineProperty(p,"x",{get(){reads++;return value;}});
 }
 separate(players,world(),xs);
 assert.equal(reads,players.length);
});
test("packed contacts retain pair order, full precision and active membership on the next tick",()=>{
 const xs=new Float64Array(22);
 let seed=23;
 const draw=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 for(let tick=0;tick<75;tick++){
  const a=makePlayers().slice(0,22-tick%3),w=world(),other=world();
  const spread=(tick%7)**2+5;
  for(const p of a){
   p.x=49+(draw()-.5)*spread;p.y=29+(draw()-.5)*spread;
   p.vx=draw()*10-5;p.vy=draw()*10-5;
  }
  const b=structuredClone(a);
  // The unbuffered reference reads each updated coordinate straight from
  // its player, including displacements caused by any earlier pair.
  const direct=b.map(()=>0);
  b.forEach((p,i)=>Object.defineProperty(direct,i,{get:()=>p.x,set:()=>{}}));
  const ka=separate(a,w,xs),kb=separate(b,other,direct);
  assert.equal(ka?.id,kb?.id);
  assert.deepEqual(a,b);assert.deepEqual(w,other);
 }
});

"use strict";
const assert=require("node:assert/strict"),test=require("node:test");
require("../game/penalty-sequence.js");
const PK=globalThis.FIFOSPenalty;
function fixture(dir){
 const side=dir===1?"home":"away",takerId=side+"9";
 const make=(side,i)=>({id:side+i,side,index:i,row:i?1:0,active:true,vx:0,vy:0,
   x:(side==="home"?.61:.39)+i*.004,y:.32+i*.018,number:i+1,profile:{heightCm:177+i}});
 const players=["home","away"].flatMap(side=>Array.from({length:11},(_,i)=>make(side,i)));
 const spot={x:.5+dir*(.5-11/105),y:.5};
 const prior={players,ball:{x:spot.x-dir*.056,y:.37},official:{x:.47,y:.39}};
 const end={players:players.map(p=>({...p,x:p.id===takerId?spot.x-dir*.03:p.x})),ball:spot,
  restart:{kind:"penalty",takerId},protest:{ids:[(dir===1?"away":"home")+"3"],age:.35,duration:2}};
 globalThis.FIFOSPitch={spatialFrame:(_s,_m,progress)=>progress>.5?end:prior};
 const scene=PK.create({frames:[[]]},{minute:1,progress:.5,steps:50,event:{side,playerId:takerId}});
 PK.advance(scene,0);
 return scene;
}
for(const dir of [-1,1])test("PK setup samples remain identical through the whistle and on redraw, dir "+dir,async()=>{
 const {worldFrame}=await import("../game/match-3d.mjs");
 const scene=fixture(dir),take=PK.createSampler(scene),initial=structuredClone(scene.end);
 const used=new Set(),worlds=new Set(),cache=new WeakMap(),stages=new Set();
 let last,previous,previousWorld;
 for(let n=0;n<=200;n++){
  scene.elapsedMs=0;PK.advance(scene,scene.durationMs*n/200);
  const a=take(),b=PK.sample(scene),w=worldFrame(a,cache);
  assert.deepEqual(a,b);assert.deepEqual(w,worldFrame(b));
  assert.notEqual(a.players,b.players);assert.notEqual(w.players,a.players);
  if(last){
   assert.notEqual(a.players,last.a.players);
   assert.deepEqual(last.a,previous);
   assert.deepEqual(last.w,previousWorld);
  }
  used.add(a.players);worlds.add(w.players);stages.add(scene.phase);
  previous=structuredClone(b);previousWorld=structuredClone(w);last={a,w};
 }
 assert.equal(used.size,2);assert.equal(worlds.size,2);
 assert.deepEqual([...stages],Object.keys(scene.timings));
 assert.deepEqual(scene.end,initial);
 const paused=PK.sample(scene),before=structuredClone(paused);
 const next=PK.createSampler(scene);
 scene.elapsedMs=0;PK.advance(scene,80);
 assert.deepEqual(next(),PK.sample(scene));assert.deepEqual(paused,before);
 assert.deepEqual(take(),PK.sample(scene));
});

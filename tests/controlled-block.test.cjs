"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
require("../game/spatial-engine.js");
require("../game/match-view.js");
const metres=ball=>[ball.x*105,ball.y*68,ball.height/4];
function scene(){
 // Round-one free kick, 48th minute. The high wall contact occurred just
 // 18 ms before the engine assigned the ball to the defender's feet.
 const hit={minute:1,type:"miss",at:.3963251696309842,blocked:true,blockerId:"D",side:"away",restart:"freekick",
  origin:{x:.7897914819572317,y:.4977127267338504},end:{x:.8768807004040934,y:.5191475110632959,height:6.268213373784417}};
 const boot={x:.8717844281135,y:.5183254915112117,height:0,carrierId:"D",side:"home"};
 const samples=Array.from({length:26},(_,k)=>({step:k*2,players:[],ball:{...boot}}));
 samples[9].ball={x:.8205506822390899,y:.5080590161952258,height:2.9017095369624104,carrierId:null,side:"away"};
 const s={fixture:{report:{timeline:[hit]}},frames:[samples],ownHome:true};
 const read=sec=>FIFOSPitch.spatialFrame(s,1,sec/5,{}).ball;
 return {hit,boot,samples,read};
}
test("a controlled block lands at the recorded foot without dropping to the turf in one frame",()=>{
 const {hit,boot,read}=scene(),start=hit.at*5;
 let prev=metres(read(start));
 assert.deepEqual(prev,metres(hit.end));
 for(let j=1;j<=22;j++){
  const sample=read(Math.min(start+j*.01,2.2)),point=metres(sample);
  assert.ok(point[2]<=prev[2]&&point[2]>=0);
  assert.ok(Math.hypot(...point.map((x,k)=>x-prev[k]))<.10);
  prev=point;
 }
 assert.deepEqual(prev,metres(boot));assert.equal(read(2.2).carrierId,"D");
 assert.equal(read(2).carrierId,null);
 assert.ok(read(2).height/4>1.35);
 assert.deepEqual(metres(read(start)),metres(hit.end));
});
test("a loose deflection or early turnover keeps the original rebound",()=>{
 const {hit,boot,samples,read}=scene();
 samples[11].ball.carrierId=null;
 assert.deepEqual(metres(read(2)),metres(boot));
 samples[11].ball.carrierId="D";hit.slidingBlock=true;
 assert.deepEqual(metres(read(2)),metres(boot));
});

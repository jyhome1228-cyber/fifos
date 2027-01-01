"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs");
const source=fs.readFileSync(require.resolve("../game/spatial-engine.js"),"utf8");
function movementProbe(){
 const scope={scans:0};
 vm.runInNewContext(source.replace("function secondDefender(players,side,d){",
  "function secondDefender(players,side,d){root.scans++;")
  .replace("root.FIFOSSpatial={","root.FIFOSSpatial={movement,movePlayers,"),scope);
 return scope;
}

for(const dir of [1,-1])test("teammates share a support line until a defender moves, direction "+dir,()=>{
 const scope=movementProbe(),{movement,movePlayers}=scope.FIFOSSpatial;
 const x=depth=>dir===1?depth:105-depth;
 const make=(id,side,depth)=>({
  id,side,active:true,dir:side==="home"?dir:-dir,row:2,position:"CM",
  x:x(depth),y:34,tx:x(62),ty:34,ax:x(84),ay:34,vx:0,vy:0,
  think:side==="home"?0:1,role:"normal",tactic:"ultraAttacking",
  detail:{direction:"free",approach:"mixed",line:"normal",fullbacks:"normal"},
  fatigue:90,pace:72,pass:70,def:75,burst:6,[movement]:{lane:0,think:.4}
 });
 const a=make("a","home",46),b=make("b","home",48),c=make("c","home",50);
 const marker=make("marker","away",68),keeper=make("keeper","away",99);
 const players=[a,b,marker,c,keeper];
 const world={players,time:2,ball:{side:"home",x:x(52),y:34}};
 movePlayers(world,players,{minute:1,chasers:{support:{}}});
 assert.equal(scope.scans,2);
 assert.equal(a.tx,x(67));
 assert.equal(b.tx,a.tx);
 assert.notEqual(marker.x,x(68));
 assert.equal(c.tx,marker.x-dir);
 // A new movement pass must see the new line, even with the same XI.
 marker.x=x(71);a.think=b.think=c.think=0;
 movePlayers(world,players,{minute:1,chasers:{support:{}}});
 assert.equal(scope.scans,4);
 assert.equal(a.tx,x(70));
});

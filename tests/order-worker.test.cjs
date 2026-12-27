"use strict";
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const C=FIFOSCore,L=FIFOSLineup,A=FIFOSAI,V=FIFOSLive,league=C.world([require("../data/france-division-1.json")])[0],home=league.teams[0],away=league.teams[1],plan=L.defaultPlan(home),fixture={round:1,home:home.id,away:away.id};
const test=require("node:test");
test("packed tactical transfers preserve every score, incident and sampled player position",async()=>{
 const c=C.createCareer("전술 검수",league,home.id,"press-0");
 const detail=FIFOSTactics.normalize({tempo:"fast",pressing:"high"});
 const action={step:0,minute:31,plan,tactic:"balanced",detail,change:{minute:31,type:"tactics",tactic:"balanced",detail}};
 const args=[home,away,c,fixture,plan,"balanced",{},[action],true];
 const expected=A.run(...args);
 const previous=A.run(...args.slice(0,7),[],true).frames;
 let received;
 try{
  globalThis.packedOrderReplay=true;
  received=structuredClone(A.simulateOrder({args:[...args,new Array(previous.length)]})).run;
 }finally{delete globalThis.packedOrderReplay;}
 for(let i=0;i<received.frames.length;i++){
  if(i<action.minute)received.frames[i]=previous[i];
  else for(const sample of received.frames[i])FIFOSSpatial.restoreSample(sample);
 }
 assert.deepEqual(received.result,expected.result);
 assert.deepEqual(received.frames,expected.frames);
});

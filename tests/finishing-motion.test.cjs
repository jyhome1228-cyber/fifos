"use strict";
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const S=FIFOSSpatial,league=FIFOSCore.world([require('../data/england-division-1.json')])[0], [home,away]=league.teams;
const detail=FIFOSTactics.normalize(),options={seed:'flag',homeDetails:detail,awayDetails:detail,homeTactic:'balanced',awayTactic:'balanced',endMinute:1,captureFrames:true};
const world=()=>S.run(home,away,{...options,endMinute:0}).world;
require("../game/decision-overlay.js");
for(const dir of [1,-1]){
 for(const ball of [true,false]){
  const e={type:'offside',runnerX:.5+dir*.004,lineX:.5,ballX:ball?.5:.5-dir*.16,marginM:.42};
  const ribbon=ForzaDecisionOverlay.ribbon(e);
  assert.ok(ribbon.includes((ball?"공":"수비")+" 기준선"));
  assert.match(ribbon,/42cm 앞섬/);
  const [line,run]=[...ribbon.matchAll(/circle cx="([\d.]+)"/g)].map(m=>Number(m[1]));
  assert.ok((run-line)*dir>0);
  assert.doesNotMatch(ForzaDecisionOverlay.ribbon({...e,type:"var",subject:"goal",stage:"checking"}),/fe-line-check/);
 }
}
for(const z of [.74,1.92]){
 const w=world(),[p,r]=w.players.filter(q=>q.side==="home"&&q.row>=2);
 w.restart=null;
 Object.assign(r,{x:94,y:34,vx:5,runIn:4,vy:0,yaw:Math.PI/2});
 w.ball={owner:null,side:"home",x:94.15,y:33.6,z,vx:1,vy:8,vz:-1,flight:{
  kind:"pass",side:"home",playerId:p.id,origin:{x:86,y:14},point:{x:94.3,y:34},receiver:r.id,age:1,cross:true,loft:true,travelTime:1.1}};
 const {frames,timeline}=S.run(home,away,{...options,previous:w});
 const hit=frames[0][1].release;
 const kind=z>1?"header":"volley";
 assert.equal(hit.kind,"shot");
 assert.equal(hit[kind],true);
 assert.equal(timeline[0][kind],true);
 assert.ok(hit.height<z&&hit.height>z-.3);
 assert.equal(timeline[0].origin.height,hit.height*4);
}

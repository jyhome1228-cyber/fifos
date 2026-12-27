"use strict";
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const S=FIFOSSpatial,league=FIFOSCore.world([require('../data/england-division-1.json')])[0], [home,away]=league.teams;
const detail=FIFOSTactics.normalize(),options={seed:'flag',homeDetails:detail,awayDetails:detail,homeTactic:'balanced',awayTactic:'balanced',endMinute:1,captureFrames:true};
const world=()=>S.run(home,away,{...options,endMinute:0}).world;
for(const [x,y,range] of [[80,33.38,18],[92,33.38,18],[92,34,18],[92,33.38,4]]){
 const w=world(),p=w.players.find(q=>q.side==="home"&&q.row===2),o=w.players.find(q=>q.side==="away"&&q.row===1);
 w.restart=null;
 Object.assign(o,{x,y,vx:-4,vy:0,think:1,tx:x-4,ty:y});
 w.ball={owner:null,side:"home",x:x-1.95,y:34,z:1.18,vx:16,vy:0,vz:-1,flight:{
  kind:"pass",side:"home",playerId:p.id,origin:{x:x-range,y:34},point:{x:x+5,y:34},age:1,cross:true,loft:true,travelTime:1.4}};
 const r=S.run(home,away,{...options,previous:w});
 const call=r.decisions.find(e=>e.type!=="var");
 if(y===34||range<5){assert.notEqual(call?.challengeKind,"handball");continue;}
 assert.equal(call.challengeKind,"handball");
 assert.equal(call.type,x>88.5?"penalty":"freekick");
 assert.equal(call.offenderId,o.id);
 assert.equal(r.frames[0][1].challenge.kind,"handball");
 assert.ok(r.incidents.some(e=>e.foul&&e.decisionId===call.decisionId));
}

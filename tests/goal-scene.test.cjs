"use strict";
const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
require("../game/match-view.js");
const source=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
const moment=vm.runInNewContext(source.slice(source.indexOf("function goalMoment("),source.indexOf("function showPitchGoal("))+"\ngoalMoment");
const goals=["away","home","home","home","away"].map(side=>({side}));
assert.deepEqual(goals.map((_,i)=>moment(goals.slice(0,i+1)).label),["선제골","동점골","역전골","추가골","추격골"]);
assert.equal(moment(goals.slice(0,3)).score,"2 : 1");
for(const side of ["home","away"]){
 const end={x:side==="home"?1:0,y:.49},event={end,side,playerId:1,type:"goal"};
 const model={ball:{...end,height:4},players:[{id:1,side,x:.48,y:.34},{id:2,side,x:.51,y:.5}]};
 const saved=structuredClone(model);
 const render=(elapsedMs,reduce=false)=>FIFOSPitch.goalFrame(model,{event,elapsedMs,durationMs:1450},reduce);
 const contact=render(0),run=render(850);
 assert.equal(contact.ball.x,end.x);
 assert.equal(contact.players[0].x,model.players[0].x);
 assert.deepEqual(render(850,true),contact);
 assert.ok(run.players[0].y<contact.players[0].y);
 assert.ok(run.players[1].y<contact.players[1].y);
 assert.ok(run.players.every(p=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1));
 assert.ok(Math.abs(run.ball.x-.5)>.5);
 assert.equal(run.ball.height,0);
 assert.deepEqual(render(2000),render(1450));
 assert.deepEqual(model,saved);
}
console.log("PASS: score progression, two goal directions, reduced motion and immutable playback");

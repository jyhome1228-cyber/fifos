"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine"])require("../game/"+m+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
function situation(dir,{block=false,central=false,pass=false,short=false}={}){
 const detail=FIFOSTactics.normalize({passing:short?"short":"mixed"});
 const opts={homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",seed:"exit-duel"};
 const h=structuredClone(home),a=structuredClone(away);
 const w=S.run(h,a,{...opts,endMinute:0}).world;
 const mates=w.players.filter(p=>p.dir===dir),opps=w.players.filter(p=>p.dir!==dir);
 const winger=mates[8],marker=opps[2],outlet=mates[6],deep=mates[3],runner=mates[10];
 const put=(p,x,y,vx=0,vy=0)=>Object.assign(p,{x:dir>0?x:105-x,tx:dir>0?x:105-x,y,ty:y,vx:vx*dir,vy,think:2});
 for(const p of mates)put(p,3+p.index*.9,5+p.index*4);
 for(const p of opps)put(p,5+p.index*1.2,60-p.index*4);
 w.restart=null;w.time=16;
 put(opps[0],103,34);put(opps[1],99,12);
 if(pass){
  put(winger,45,24,3);
  put(marker,44,28.05);
  put(deep,28,24);put(runner,80,26);put(outlet,57,35,1);
  put(opps[4],70,24);
  winger.hold=1.5;
  w.lastPass={from:deep.id,to:winger.id,side:winger.side,time:15};
 }else{
  const y=central?35:23;
  put(winger,84,y,4.5,central?0:1.45);
  put(marker,81,y-.5,2);
  put(outlet,80,35);
  if(block){put(opps[3],89,y+2);put(opps[4],90,y+4);}
  const player=(dir>0?h:a).players.find(p=>p.id===winger.id);
  player.stats.shooting=88;player.preferredFoot=dir>0?"R":"L";
  Object.assign(winger,{hold:2.5,runIn:4,duelCount:1,duelRead:marker.id,duelTrail:{marker:marker.id,depth:78,hold:1.2}});
 }
 Object.assign(w.ball,{x:winger.x+.6*dir,y:winger.y,owner:winger.id,side:winger.side});
 const play=(captureFrames=true)=>S.run(h,a,{...opts,endMinute:1,previous:w,captureFrames,trackAnalysis:true});
 return {play,winger,outlet,deep,runner};
}
for(const dir of [1,-1]){
 test("direction "+dir+" reads a newly open far post after a take-on",()=>{
  const {play,winger}=situation(dir);
  const {frames,timeline}=play(),f=frames[0][1],hit=f.release;
  assert.equal(hit?.playerId,winger.id);
  assert.ok(hit.afterDribble&&hit.kind==="shot"&&hit.curl<0);
  assert.ok(Math.hypot((dir>0?1-hit.x:hit.x)*S.W,(hit.y-.5)*S.H)>20);
  const arc=frames[0].filter(t=>t.trail?.shot&&t.trail.x===hit.x);
  const offsets=arc.map(t=>((t.ball.y-hit.y)*S.H-(t.ball.x-hit.x)*S.W/Math.tan(hit.yaw))/hit.curl);
  assert.ok(Math.max(...offsets)>.80);
  assert.equal(timeline[0].afterDribble,true);
  assert.deepEqual(play(false).timeline,timeline);
  assert.deepEqual(play().frames,frames);
 });
 test("direction "+dir+" takes a central drive but respects cover across both posts",()=>{
  const clear=situation(dir,{central:true}).play().frames[0][1].release;
  assert.equal(clear?.kind,"shot");assert.ok(clear.afterDribble&&!clear.curl);
  const blocked=situation(dir,{block:true}).play().frames[0][1].release;
  assert.notEqual(blocked?.kind,"shot");
 });
 test("direction "+dir+" finds forward support before an immediate return or covered long ball",()=>{
  for(const short of [false,true]){
   const {play,winger,outlet}=situation(dir,{pass:true,short});
   const f=play().frames[0].find(t=>t.release?.playerId===winger.id);
   assert.equal(f?.release.kind,"pass");assert.equal(f.trail?.receiver,outlet.id);
   assert.ok(Math.sin(f.release.yaw)*dir>0);
  }
 });
}

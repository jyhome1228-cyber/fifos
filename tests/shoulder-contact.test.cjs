"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const mod of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+mod+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),options={seed:"shoulder",homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced"};
const dist=(a,b)=>Math.hypot((a.x-b.x)*S.W,(a.y-b.y)*S.H);
function situation(carrier,defender,{foul=false,strength=75}={}){
 const h=structuredClone(home),a=structuredClone(away);
 const w=S.run(h,a,{...options,endMinute:0}).world;
 w.restart=null;
 for(const p of w.players)Object.assign(p,{x:(p.side==="home"?5:55)+p.index*4,y:p.side==="home"?7:61,vx:0,vy:0,think:0});
 const p=w.players[6],o=w.players[17];
 h.players.find(q=>q.id===p.id).stats.physical=strength;
 a.players.find(q=>q.id===o.id).stats.physical=150-strength;
 Object.assign(p,{x:50,y:34,vx:4,vy:1,hold:foul?.19:0},carrier);
 Object.assign(o,{x:50,y:35.24,vx:4,vy:-1},defender);
 Object.assign(w.ball,{x:p.x+.75,y:p.y,owner:p.id,side:p.side});
 const rng=FIFOSMatch.rng;
 try{
  if(foul)FIFOSMatch.rng=seed=>{const seq=[0,.85,0],original=rng(seed);return ()=>seq.length?seq.shift():original()};
  const r=S.run(h,a,{...options,endMinute:1,captureFrames:true,previous:w});
  const session={frames:r.frames,team:h,opponent:a,ownHome:true,fixture:{report:r}};
  const pair=t=>[p,o].map(q=>t.players.find(k=>k.id===q.id));
  return {frames:r.frames[0],pair,at:step=>FIFOSPitch.spatialFrame(session,1,step/S.STEPS,{})};
 }finally{FIFOSMatch.rng=rng}
}
test("a side-on contest deflects both runners without cancelling their forward stride",()=>{
 for(const strength of [55,95]){
  const {frames,pair,at}=situation({},{},{strength});
  const frame=frames[1],hit=frame.contact,[p,o]=pair(frame);
  assert.ok(hit);
  assert.equal(hit.id,p.id);assert.equal(hit.otherId,o.id);
  assert.ok(Math.abs(Math.cos(hit.yaw-hit.otherYaw)+1)<1e-6);
  assert.equal(hit.strength>hit.otherStrength,strength<75);
  assert.ok(p.vx*S.W>2&&o.vx*S.W>2&&p.y<o.y&&dist(p,o)>1.04);
  assert.ok(Math.abs(at(2.5).contact.age-hit.age-.05)<1e-5);
  assert.equal(at(0).contact,null);assert.equal(at(5.5).contact,null);
 }
});
test("sprinting opponents cannot exchange sides through one another in one step",()=>{
 const {frames,pair}=situation({vx:7.2,vy:0},{x:51.12,y:34,vx:-7.2,vy:0});
 const [p,o]=pair(frames[1]);
 assert.ok(p.x<o.x&&dist(p,o)>1.03);
 assert.ok(dist(p,pair(frames[0])[0])<.8);
});
test("a glancing challenge and a hard trip have different recovery motion",()=>{
 const idle=situation({x:94,vx:0,vy:0},{x:95.26,y:34,vx:1,vy:0},{foul:true});
 assert.ok(!idle.frames[1].challenge?.foul,"standing and moving away are never a foul");
 const soft=situation({x:45,vx:2,vy:0},{x:45.8,y:35.3,vx:-2,vy:-2},{foul:true,strength:95});
 const hard=situation({x:94,vx:3.4,vy:0},{x:94.8,y:35.1,vx:-2,vy:-2},{foul:true,strength:95});
 const graze=soft.frames[1].challenge,trip=hard.frames[1].challenge;
 assert.equal(graze.fall,false);
 assert.equal(graze.victimFall,0);
 assert.ok(graze.victimCheck>0,"upright runner visibly checks their stride");
 assert.ok(trip.fall&&trip.victimFall>=.5);
 assert.equal(trip.offenderFall,0);
 for(const t of hard.frames.filter(t=>t.challenge?.fall&&!t.restart&&t.challenge.age>=.5)){
  const [p,o]=hard.pair(t);
  assert.ok(dist(p,o)>.8);
  assert.ok(Math.hypot(p.vx,p.vy)<1e-6);
  assert.ok(dist(p,hard.pair(hard.frames[3])[0])<1e-5);
 }
 assert.ok(hard.at(13.9).challenge.age>1.27);
 assert.equal(hard.at(14).challenge,null);
 assert.equal(hard.at(14).restart.kind,"penalty");
});
test("a trailing runner cannot slide straight through the carrier",()=>{
 const s=situation({x:94,vx:3,vy:0},{x:92.65,y:34,vx:6.2,vy:0},{foul:true,strength:95});
 const hit=s.frames[1].challenge;
 assert.ok(hit.foul&&hit.standing&&!hit.slide&&!hit.offenderFall);
});
test("a reaching slide can ground just the defender; the restart waits for recovery",()=>{
 const s=situation({x:94,vx:3.4,vy:0},{x:92.8,y:35.1,vx:4,vy:-3},{foul:true,strength:95});
 const hit=s.frames[1].challenge;
 assert.ok(hit.slide&&hit.offenderFall>=.5);
 assert.equal(s.at(2).challenge.slide,true,"measured transverse collision is shown as a moving slide");
 assert.equal(hit.victimFall,0);
 assert.equal(hit.fall,false);
 const closing=s.at(13.9),[,o]=s.pair(closing);
 assert.equal(closing.restart,null);
 assert.ok(closing.challenge.age>=1.28&&Math.hypot(o.vx,o.vy)<1e-6);
 assert.equal(s.at(14).restart.kind,"penalty");
});
test("a runner checking back after contact plants away from the defender before accelerating",()=>{
 function turn(side,load){
  const w=S.run(home,away,{...options,endMinute:0}).world;
  w.restart=null;
  for(const p of w.players)Object.assign(p,{x:(p.side==="home"?5:55)+p.index*4,y:p.side==="home"?7:61,vx:0,vy:0,think:0});
  const runner=w.players[6],marker=w.players[17],owner=w.players[8];
  Object.assign(runner,{x:45,y:34,vx:1.4,vy:0,tx:35,ty:34,think:1.5});
  Object.assign(marker,{x:45,y:34+side*2.4,vx:2,vy:0,tx:55,ty:34+side*3,think:1.5});
  Object.assign(w.ball,{x:owner.x+.75,y:owner.y,owner:owner.id,side:owner.side});
  w.shoulder={id:runner.id,otherId:marker.id,time:w.time,yaw:side>0?0:Math.PI,otherYaw:side<0?0:Math.PI,strength:load,otherStrength:.55};
  const {frames}=S.run(home,away,{...options,endMinute:1,captureFrames:true,previous:w});
  const path=frames[0].slice(0,6).map(f=>f.players.find(q=>q.id===runner.id));
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i];
   assert.ok(Math.hypot((a.vx-b.vx)*S.W,(a.vy-b.vy)*S.H)<=runner.burst*S.DT*S.STRIDE+1e-6);
   assert.ok(Math.hypot(b.vx*S.W,b.vy*S.H)>.33,"never have to stop to reverse");
  }
  assert.ok((path[1].y*S.H-34)*side<-.04&&path[1].vx>0,"outside plant before turning back");
  assert.ok(path[2].vx<0&&path[2].vy*side<0,"exit in the same arc");
  assert.ok(path[5].vx*S.W<-4&&Math.abs(path[5].vy*S.H)<.2,"rejoin the run");
  return Math.abs(path[1].vy);
 }
 for(const side of [-1,1])assert.ok(turn(side,.9)>turn(side,.3));
});

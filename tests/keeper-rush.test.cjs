"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const options={homeDetails:FIFOSTactics.normalize(),awayDetails:FIFOSTactics.normalize(),homeTactic:"balanced",awayTactic:"balanced",seed:"breakaway"};
function breakaway({side="home",seed="duel",distance=15,out=6,offset=0,velocity=3,entry=4,hold=.3,turn=4}={}){
 const w=S.run(home,away,{...options,endMinute:0}).world;
 const keeper=w.players.find(p=>!p.row&&p.side!==side),runner=w.players.find(p=>p.row===3&&p.side===side);
 const dir=runner.dir,x=d=>dir>0?S.W-d:d;
 for(const p of w.players)Object.assign(p,{x:29+p.index*3,y:p.side==="home"?6:62,vx:0,vy:0,think:0});
 Object.assign(keeper,{x:x(out),y:34+offset,vx:-velocity*dir});
 Object.assign(runner,{x:x(distance),y:34,vx:entry*dir,hold,runIn:turn});
 Object.assign(w.ball,{x:x(distance-.75),y:34,owner:runner.id,side});
 w.restart=null;
 const result=S.run(home,away,{...options,seed,endMinute:1,previous:w,captureFrames:true});
 return {...result,frames:result.frames[0],runner,keeper};
}
const sides=["home","away"];
test("a keeper closes the free runner under the normal acceleration limit",()=>{
 for(const side of sides){
  const {frames,keeper}=breakaway({side,distance:23,out:2,velocity:0,entry:5});
  const positions=frames.slice(0,5).map(f=>f.players.find(p=>p.id===keeper.id));
  for(let i=1;i<positions.length;i++){
   const a=positions[i-1],b=positions[i];
   assert.ok((b.x-a.x)*keeper.dir>0);
   assert.ok(Math.abs(b.vx-a.vx)*S.W<=keeper.burst*S.DT*S.STRIDE+.001);
  }
  assert.ok(Math.abs(positions[4].x-positions[0].x)*S.W>2);
 }
});
test("a soft chip climbs over the advancing keeper and falls under the bar in either direction",()=>{
 for(const side of sides){
  const {frames,timeline}=breakaway({side,seed:"duel-1"});
  const shot=timeline[0],arc=frames.filter(f=>f.trail?.chip);
  assert.equal(shot.chance,"one-on-one");
  assert.ok(shot.chip&&shot.type==="goal"&&!shot.attempt);
  assert.ok(arc.length>=6&&arc[0].release.chip&&!arc[0].release.curl);
  const height=arc.map(f=>f.ball.height/4);
  assert.ok(height[0]<1&&Math.max(...height)>2.7&&height.at(-1)<height.at(-2));
  assert.ok(shot.end.height/4<2.44&&shot.end.height/4<height.at(-1));
  for(let i=1;i<height.length-1;i++){
   assert.ok(Math.abs(height[i-1]-2*height[i]+height[i+1]+9.8*(S.DT*S.STRIDE)**2)<1e-6);
  }
  const line=breakaway({side,seed:"duel-1",out:1,velocity:0});
  assert.ok(line.timeline.length&&!line.timeline[0].chip,"keeper on line");
  const close=breakaway({side,seed:"duel-1",out:12});
  assert.ok(close.frames.every(f=>!f.release?.chip),"no space to lift the ball");
 }
});
test("a chip is a live shot that can be caught, mishit, or declined for a regular finish",()=>{
 const low=breakaway({seed:"duel-21"}).timeline[0];
 assert.ok(low.chip&&low.type==="save"&&low.contact.height>1.7&&low.contact.height<=2.7);
 const high=breakaway({seed:"duel-5"}).timeline[0];
 assert.ok(high.chip&&high.type==="miss"&&high.end.height/4>2.44);
 const driven=breakaway({seed:"duel-2"}).timeline[0];
 assert.ok(!driven.chip&&driven.type==="save"&&driven.chance==="one-on-one");
});
test("a placed finish can beat a rushing keeper who still blocks a driven shot down the middle",()=>{
 for(const side of sides){
  const placed=breakaway({side,seed:"duel-69"}).timeline[0];
  const central=breakaway({side,seed:"duel-2"}).timeline[0];
  for(const shot of [placed,central])assert.ok(!shot.chip&&shot.chance==="one-on-one");
  assert.equal(placed.type,"goal");
  assert.equal(central.type,"save");
 }
});
test("a late collision starts the penalty chain, while a clean gather or near miss does not",()=>{
 for(const side of sides){
  const opts={side,distance:9,out:7.1,velocity:4,entry:5,seed:"rush-104"};
  const hit=breakaway({...opts,offset:.35});
  const decision=hit.decisions.find(d=>d.type==="penalty"),impact=hit.frames[1].challenge;
  assert.ok(decision&&impact?.foul&&impact.fall&&impact.offenderFall);
  assert.equal(impact.kind,"keeper");
  assert.equal(decision.offenderId,hit.keeper.id);
  assert.equal(decision.victimId,hit.runner.id);
  assert.ok(decision.contactAt<decision.at&&decision.decisionId===impact.decisionId);
  assert.ok(hit.frames.some(f=>f.restart?.kind==="penalty"));
  assert.ok(hit.timeline.some(e=>e.restart==="penalty"&&e.decisionId===decision.decisionId));
  const clean=breakaway(opts),frame=clean.frames[1],scoop=frame.scoop?.event;
  assert.ok(scoop?.contact.rush&&scoop.contact.gather&&frame.ball.carrierId===clean.keeper.id);
  assert.ok(scoop.contact.smother>1);
  const prone=clean.frames.find(f=>f.scoop?.seconds>=.42);
  const rising=clean.frames.find(f=>f.scoop?.seconds>=1.14);
  assert.ok(prone.ball.height<1.6&&rising.ball.height>4.4);
  assert.equal(prone.ball.carrierId,clean.keeper.id);
  assert.equal(rising.ball.carrierId,clean.keeper.id);
  assert.ok(Math.hypot((scoop.contact.x-scoop.end.x)*S.W,(scoop.contact.y-scoop.end.y)*S.H)<.55);
  assert.ok(clean.timeline.every(e=>e.at>.18),"gather is not an extra shot or save");
  for(const r of [clean,breakaway({...opts,offset:1.1})]){
   assert.ok(!r.decisions.some(e=>e.type==="penalty"));
   assert.ok(!r.frames[1].challenge?.foul);
  }
 }
});

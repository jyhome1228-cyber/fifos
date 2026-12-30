"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const m of ["player-trait-index","player-traits","referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live"])require("../game/"+m+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),opts={seed:"realism6",homeTactic:"balanced",awayTactic:"balanced",homeDetails:detail,awayDetails:detail};
const play=w=>S.run(home,away,{...opts,captureFrames:true,previous:w,endMinute:1});
function empty(side){
 const w=S.run(home,away,{...opts,endMinute:0}).world;
 for(const p of w.players)Object.assign(p,{x:28+p.index*4,y:p.side==="home"?4:64,vx:0,vy:0,think:0});
 w.restart=null;
 const striker=w.players.find(p=>p.row===3&&p.side===side),keeper=w.players.find(p=>!p.row&&p.side!==side);
 const dir=striker.dir,x=depth=>dir>0?S.W-depth:depth;
 return {w,striker,keeper,dir,x};
}
function strike(side,{offset=0,curl=0,vz=2,depth=14,speed=27,keeperDepth=3,keeperY=34,chip=false}){
 const {w,striker,keeper,dir,x}=empty(side);
 const origin={x:x(depth),y:34},point={x:x(0),y:34+offset};
 Object.assign(keeper,{x:x(keeperDepth),y:keeperY});
 Object.assign(striker,origin);
 w.ball={...origin,z:.13,vx:speed*dir,vy:speed*offset/depth,vz,owner:null,side,
  flight:{kind:"shot",side,dir,age:0,origin,point,curl,chip,xg:.15,playerId:striker.id,playerName:striker.name,keeperId:keeper.id}};
 const original=structuredClone(w.ball),projected=S.onFrame(w.ball);
 assert.deepEqual(w.ball,original,"preview must not advance the actual ball");
 const result=play(w);
 return {projected,shot:result.timeline[0],frames:result.frames[0]};
}
for(const side of ["home","away"]){
 test(side+" outside frame clips rebound away from goal before the scheduled goal kick",()=>{
  for(const sign of [-1,1]){
   const {projected,shot,frames}=strike(side,{offset:sign*3.75});
   assert.ok(!projected&&!shot.blocked);
   assert.equal(shot.type,"miss");assert.equal(shot.woodwork,"post");
   assert.ok(frames.some(f=>f.restart?.kind==="goalkick"&&(f.ball.y-shot.end.y)*sign*68>.8&&f.ball.visibility!==0));
  }
  const bar=strike(side,{vz:7.2,keeperDepth:6,chip:true});
  assert.ok(!bar.projected&&bar.shot.type==="miss"&&bar.shot.woodwork==="bar");
  assert.ok(bar.frames.some(f=>f.restart?.kind==="goalkick"&&f.ball.height>bar.shot.end.height+2));
  const near=strike(side,{offset:4.42}).shot,wide=strike(side,{offset:5.1}).shot;
  assert.ok(near.nearMiss&&!near.woodwork);
  assert.ok(!wide.nearMiss&&!wide.woodwork);
  const inside=strike(side,{offset:3.53,keeperY:31});
  assert.ok(inside.projected&&inside.shot.type==="goal"&&!inside.shot.woodwork);
 });
 test(side+" keeper leaves a wide curl and a high shot even when both pass close to the gloves",()=>{
  for(const options of [{offset:4.25,curl:-1.4,keeperY:36.4},{offset:-4.3,curl:1.25,keeperY:31.6},{vz:7.6,keeperDepth:6,chip:true}]){
   const {projected,shot,frames}=strike(side,options);
   assert.equal(projected,false);assert.equal(shot.type,"miss");
   assert.ok(!shot.contact&&!shot.blocked&&!shot.superSave);
   assert.ok(Math.abs(shot.end.y-.5)*S.H>=3.66||shot.end.height/4>=2.44);
   assert.ok(frames.some(f=>f.restart?.kind==="goalkick"));
  }
 });
 test(side+" a curving shot that comes back inside can be saved; a close shot cannot get a full dive",()=>{
  const curling=strike(side,{offset:3.4,curl:1.55,keeperY:37.1});
  assert.ok(curling.projected);
  assert.equal(curling.shot.type,"save");
  const quick=strike(side,{offset:3.2,depth:5,keeperDepth:1.5,speed:31});
  assert.ok(quick.projected);assert.equal(quick.shot.type,"goal");
 });
 test(side+" through ball is collected on a real run out, never counted as a shot",()=>{
  const {w,striker,keeper,dir,x}=empty(side);
  Object.assign(keeper,{x:x(4.4),y:34,vx:dir*-1});
  Object.assign(striker,{x:x(18),y:35,vx:dir*4.5});
  const origin={x:x(28),y:34},point={x:x(8),y:34};
  w.ball={x:x(15),y:34,z:0,vx:dir*10,vy:0,vz:0,owner:null,side,
   flight:{kind:"pass",side,dir,age:.7,origin,point,rolling:true,through:true,receiver:striker.id,playerId:"passer"}};
  const {frames,timeline}=play(w),claim=frames[0].find(f=>f.scoop?.event.contact.rush);
  assert.ok(claim);assert.equal(claim.ball.carrierId,keeper.id);
  const contact=claim.scoop.event.contact;
  const advance=(keeper.x-contact.x*S.W)*dir;
  assert.ok(advance>.45&&advance+4.4<=16.5);
  assert.ok(timeline.every(e=>e.at>claim.step/S.STEPS));
 });
}
test("a short-lived reaction respects neutral ground, low pressing and halftime",()=>{
 const scenario=neutral=>{
  const {w}=empty("home");
  w.matchContext={rivalry:true,neutral,complacent:"away"};
  w.homeChance=w.time;
  const first=play(w);
  assert.ok(first.frames[0][0].situation.away.coasting>0);
  const second=S.run(home,away,{...opts,previous:first.world,captureFrames:true,afterMinute:45,endMinute:46,homeDetails:FIFOSTactics.normalize({pressing:"low"})});
  const flow=second.frames[0][0].situation;
  assert.equal(flow.home.crowd,0);assert.equal(flow.home.press,0);assert.equal(flow.away.coasting,0);
  return first.frames[0][0].situation.home.crowd;
 };
 assert.ok(scenario(false)>0);assert.equal(scenario(true),0);
});
test("a sliced keeper kick changes the physical flight and leaves the ball in play",()=>{
 function restart(seed){
  const {w,keeper}=empty("home");
  const target=w.players.find(p=>p.side===keeper.side&&p.row===2);
  for(const p of w.players)if(p.side===keeper.side&&p.row)p.x=20;
  Object.assign(keeper,{x:100,y:34,hold:2.25});
  Object.assign(target,{x:55,y:31});
  w.attackSeed="keeper-restart-"+seed;
  Object.assign(w.ball,{x:100,y:34,owner:keeper.id,side:keeper.side,flight:null});
  const f=play(w).frames[0].find(f=>f.release?.keeperBall);
  assert.ok(f&&!f.restart);
  assert.equal(f.trail.receiver,target.id);
  assert.equal(f.ball.carrierId,null);
  return f;
 }
 const clean=restart(0),slice=restart(54);
 assert.ok(!clean.release.kickMiss&&slice.release.kickMiss);
 assert.ok(Math.abs(clean.release.yaw-slice.release.yaw)>.12);
 assert.ok(slice.ball.x>clean.ball.x&&slice.ball.height<clean.ball.height);
 assert.ok(Math.abs(clean.ball.y-slice.ball.y)*S.H>.25);
 assert.deepEqual(slice.ball,restart(54).ball);
});
for(const side of ["home","away"])test(side+" carries into space, connects with a runner and keeps a safe reset under pressure",()=>{
 function choose(pressed,forward){
  const {w,striker,keeper,dir,x}=empty(side);
  const mates=w.players.filter(q=>q.side===side),opp=w.players.filter(q=>q.side!==side);
  const put=(p,d,y,vx=0)=>Object.assign(p,{x:x(S.W-d),tx:x(S.W-d),y,ty:y,vx:vx*dir,vy:0,think:1});
  for(const p of mates)put(p,9+p.index,5+p.index*4);
  for(const p of opp)put(p,85+p.index,6+p.index*4);
  put(keeper,103,34);
  const reset=mates[3],runner=mates[6];
  put(striker,45,25,pressed?.2:3);
  put(reset,37,25);
  if(forward)put(runner,56,36,2);
  if(pressed)put(opp[4],47,26,-1);
  striker.hold=pressed?2.65:1.1;
  Object.assign(w.ball,{x:striker.x+.6*dir,y:striker.y,owner:striker.id,side});
  w.lastPass={from:reset.id,to:striker.id,side,time:w.time-.85};
  const frames=play(w).frames[0].slice(1,7);
  const pass=frames.find(f=>f.release?.playerId===striker.id);
  if(forward||pressed){
   assert.equal(pass?.release.kind,"pass");
   assert.equal(pass.trail.receiver,forward?runner.id:reset.id);
  }else{
   assert.ok(frames.every(f=>f.ball.carrierId===striker.id));
   assert.ok((frames.at(-1).ball.x*S.W-striker.x)*dir>5);
  }
 }
 choose(false,false);
 choose(false,true);
 choose(true,false);
});
test("an untouched backward layoff slows and becomes a loose-ball race",()=>{
 for(const side of ["home","away"]){
  const {w,striker,dir,x}=empty(side);
  const origin={x:x(14),y:34},point={x:x(20),y:34};
  // Leave the target empty. No player can trap the ball in this lane.
  const receiver=w.players.find(p=>p.side===side&&p.row===2);
  w.phase="컷백";
  w.ball={...origin,z:0,vx:-dir*11,vy:0,vz:0,owner:null,side,
   flight:{kind:"pass",side,dir,age:0,origin,point,rolling:true,travelTime:.6,
    playerId:striker.id,receiver:receiver.id}};
  const frames=play(w).frames[0].filter(f=>f.step>0&&f.step*S.DT<=2.5);
  const loose=frames.find(f=>f.phase==="루즈볼");
  assert.ok(loose&&loose.step*S.DT<1.3);
  assert.equal(loose.ball.carrierId,null);
  assert.ok(!loose.trail?.receiver);
  const travel=f=>(origin.x-f.ball.x*S.W)*dir;
  const last=frames.at(-1);
  assert.ok(travel(loose)>6&&travel(last)>travel(loose));
  assert.ok(travel(last)<19);
  assert.ok(travel(last)-travel(frames.at(-2))<.7);
 }
});

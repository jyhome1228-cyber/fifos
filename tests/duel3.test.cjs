"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const options={homeDetails:FIFOSTactics.normalize(),awayDetails:FIFOSTactics.normalize(),homeTactic:"balanced",awayTactic:"balanced",seed:"breakaway"};
function opportunity(i,wing=false,foot){
 const side=i%2?"home":"away",seed="lane-"+i;
 const w=S.run(home,away,{...options,endMinute:0,seed}).world;
 const keeper=w.players.find(p=>!p.row&&p.side!==side),runner=w.players.find(p=>p.row===3&&p.side===side);
 const dir=runner.dir,x=d=>dir>0?S.W-d:d;
 const distance=wing?24+i%26:9+i%9, y=wing?(i%4<2?8:60):34+(i*7%17-8);
 for(const p of w.players)Object.assign(p,{x:x(54+p.index*2),y:12+p.index*4,vx:0,vy:0,think:0});
 Object.assign(keeper,{x:x(1+i*3%7),y:34+(y-34)*.24+(i%5-2)*.6,vx:-(i%4)*dir});
 Object.assign(runner,{x:x(distance),y,vx:(3+i%4)*dir,hold:.2,runIn:4});
 Object.assign(w.ball,{x:x(distance-.55),y,owner:runner.id,side});
 w.restart=null;
 if(wing==="cover"){
  const teammate=w.players.find(p=>p.row>=2&&p.side===side&&p!==runner);
  const cover=w.players.find(p=>p.row===1&&p.side!==side);
  const cb=w.players.find(p=>p.row===1&&p.side!==side&&p!==cover);
  const put=(p,d,y,v=0)=>Object.assign(p,{x:x(d),tx:x(d-2),y,ty:y,vx:v*dir,think:1.8});
  put(runner,13,y<34?18:50,3);
  put(cover,13.6,y<34?16:52,4);
  put(teammate,10,34,1);
  put(cb,6,47);
  w.flankRun=runner.id;
  Object.assign(w.ball,{x:x(12.6),y:runner.y});
 }
 const team=t=>foot?{...t,players:t.players.map(p=>p.id===runner.id?{...p,preferredFoot:foot}:p)}:t;
 const result=S.run(team(home),team(away),{...options,seed,endMinute:1,previous:w,captureFrames:true});
 return {...result,frames:result.frames[0],runner,keeper};
}

test("breakaways finish without recycling in either direction, counting all lost chances",()=>{
 let goals=0,saves=0,rounded=0,chips=0;
 for(let i=0;i<240;i++){
  const {frames,runner,timeline}=opportunity(i);
  const release=frames.find(f=>f.release?.playerId===runner.id)?.release;
  if(!release)continue; // A clean gather is a failed opportunity.
  assert.equal(release.kind,"shot");
  const event=timeline.find(e=>e.playerId===runner.id&&e.chance);
  if(event?.type==="goal")goals++;
  if(event?.type==="save")saves++;
  if(release.cutFinish)rounded++;
  if(release.chip)chips++;
 }
 assert.ok(goals>=168&&saves>0&&rounded>0&&chips>0,JSON.stringify({goals,saves,rounded,chips}));
});

test("both wings carry to the box and shoot if clear, then find inside support under pressure",()=>{
 for(let i=0;i<12;i++){
  const {runner,frames}=opportunity(i,true);
  const f=frames.find(f=>f.release);
  assert.equal(f.release.playerId,runner.id);
  assert.equal(f.release.kind,"shot");
  assert.ok((runner.dir>0?f.release.x:1-f.release.x)*105>=88.5);
  assert.ok(Math.abs(f.release.y-.5)*68<20.16);
  assert.ok(frames.some(f=>f.phase==="측면 돌파"));
  const covered=opportunity(i,"cover");
  const link=covered.frames.find(f=>f.release);
  assert.equal(link.release.playerId,covered.runner.id);
  assert.equal(link.release.kind,"pass");
  assert.equal(link.phase,"박스 안 연결");
  assert.ok(Math.sin(link.release.yaw)*runner.dir>0);
 }
});

test("the curved flight and boot mirror for both feet and ends of the pitch",()=>{
 const seen=new Set();
 for(let i=0;i<120&&seen.size<4;i++){
  const foot=i%4<2?"L":"R";
  const {runner,frames}=opportunity(i,false,foot);
  const shot=frames.find(f=>f.release?.playerId===runner.id&&f.release.kind==="shot"&&f.release.curl)?.release;
  if(!shot)continue;
  assert.equal(shot.foot,foot);
  assert.equal(Math.sign(shot.curl)*runner.dir,foot==="R"?1:-1);
  seen.add(foot+runner.dir);
 }
 assert.equal(seen.size,4);
});

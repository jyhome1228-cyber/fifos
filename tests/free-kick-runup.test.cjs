"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
function directKick(side,y,seed,captureFrames=true){
 const opts={endMinute:0,seed,homeDetails:FIFOSTactics.normalize(),awayDetails:FIFOSTactics.normalize(),homeTactic:"balanced",awayTactic:"balanced"};
 const w=S.run(home,away,opts).world;
 const kicker=w.players.find(p=>p.row===3&&p.side===side),point={x:kicker.dir===1?82:23,y};
 Object.assign(kicker,point,{vx:-4*kicker.dir,vy:0});
 w.restart={side,kind:"freekick",direct:true,takerId:kicker.id,point,left:0};
 Object.assign(w.ball,point,{z:0,side,owner:null,flight:null,vx:0,vy:0,vz:0});
 return S.run(home,away,{...opts,previous:w,endMinute:1,captureFrames});
}
const distance=(p,q)=>Math.hypot((p.x-q.x)*105,(p.y-q.y)*68);
for(const side of ["home","away"]){
 test(side+" direct free kick: set the wall, face goal and take a forward final stride before contact",()=>{
  for(const y of [29,47]){
   const r=directKick(side,y,"wall-2"),frames=r.frames[0];
   const set=frames.find(f=>f.restart?.wall),hit=frames.find(f=>f.release?.wall);
   assert.ok(set&&hit);
   const {wall,takerId}=set.restart;
   assert.equal(wall.length,y===29?4:3);
   const find=(f,id)=>f.players.find(p=>p.id===id);
   assert.ok(distance(set.ball,find(set,takerId))>=3);
   const time=(hit.step-hit.release.age*10)/S.STEPS;
   const view=dt=>FIFOSPitch.spatialFrame({frames:r.frames,fixture:{report:r},ownHome:true,team:home,opponent:away},1,time+dt/5,{});
   const last=view(-.10),foot=find(last,takerId),angle=hit.release.yaw;
   assert.ok(last.restart.run);
   assert.ok(foot.vx*105*Math.sin(angle)+foot.vy*68*Math.cos(angle)>1.2);
   assert.ok(distance(last.ball,foot)<1.32);
   for(const offset of [-.31,-.05,-.01,0])assert.ok(distance(view(offset).ball,set.ball)<.001);
   assert.ok(distance(view(.1).ball,set.ball)>2);
   for(const [i,id] of wall.entries()){
    const p=find(last,id);
    assert.ok(distance(p,set.ball)>=9.14&&distance(p,set.ball)<9.5);
    if(i)assert.ok(Math.abs(distance(p,find(last,wall[i-1]))-.89)<.05);
    assert.ok(distance(find(view(.28),id),p)<.04);
   }
   if(y===29){
    const e=r.timeline[0];
    assert.ok(e.blocked&&wall.some(id=>distance(find(last,id),e.end)<.48));
   }
   assert.deepEqual(r.timeline,directKick(side,y,"wall-2",false).timeline);
  }
 });
}

test("a stale opposing free-kick taker is replaced before any recorded frame, for both teams",()=>{
 for(const side of ["home","away"])for(const direct of [true,false]){
  const opts={endMinute:0,seed:"wrong-restart-"+side,homeDetails:FIFOSTactics.normalize(),awayDetails:FIFOSTactics.normalize(),homeTactic:"balanced",awayTactic:"balanced"};
  const w=S.run(home,away,opts).world;
  const wrong=w.players.find(p=>p.side!==side&&p.row===3);
  const point={x:side==="home"?(direct?82:45):(direct?23:60),y:34};
  w.restart={side,kind:"freekick",direct,takerId:wrong.id,point,left:0};
  Object.assign(w.ball,point,{z:0,side,owner:null,flight:null,vx:0,vy:0,vz:0});
  const r=S.run(home,away,{...opts,previous:w,endMinute:1,captureFrames:true});
  const frames=r.frames[0],set=frames.filter(f=>f.restart?.kind==="freekick");
  assert.ok(set.length);
  for(const f of set){
   assert.equal(f.restart.side,side);
   assert.equal(f.players.find(p=>p.id===f.restart.takerId)?.side,side);
   assert.notEqual(f.restart.takerId,wrong.id);
  }
  const release=frames.find(f=>f.release?.restart==="freekick"||f.release?.wall||f.trail?.restart==="freekick");
  assert.ok(release,"kick leaves the spot");
  assert.equal(release.ball.side,side);
 }
});

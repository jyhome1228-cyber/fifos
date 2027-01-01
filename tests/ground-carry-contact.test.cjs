"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","match-view"])
 require("../game/"+name+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),opts={seed:"track",homeDetails:detail,awayDetails:detail,
 homeTactic:"balanced",awayTactic:"balanced",endMinute:1,captureFrames:true};
function scene(dir){
 const w=S.run(home,away,{...opts,endMinute:0}).world;
 w.restart=null;
 const own=w.players.filter(p=>p.dir===dir),opp=w.players.filter(p=>p.dir!==dir);
 for(const p of w.players)Object.assign(p,{x:(p.side==="home"?5:55)+p.index*3,
  y:p.side==="home"?7:61,vx:0,vy:0,think:0});
 return {w,own,opp};
}
function carry(dir,pressed){
 const {w,own,opp}=scene(dir),runner=own.find(p=>p.row===3);
 for(const p of w.players)Object.assign(p,{x:dir===1?5+p.index:100-p.index,y:p.dir===dir?6:60,think:1});
 const lane={x:52,vx:dir*5.4,tx:52+dir*12,think:1.6};
 Object.assign(runner,lane,{y:34,ty:34,hold:.23});
 if(pressed)Object.assign(opp[1],lane,{y:36.5,ty:36.5});
 Object.assign(w.ball,{owner:runner.id,side:runner.side,x:52+.5*dir,y:34,z:0});
 const r=S.run(home,away,{...opts,previous:w});
 return r.frames[0].slice(0,5).map(f=>{
  assert.equal(f.ball.height,0);
  assert.equal(f.ball.carrierId,runner.id);
  const p=f.players.find(q=>q.id===runner.id);
  return {x:f.ball.x*S.W*dir,gap:(f.ball.x-p.x)*S.W*dir};
 });
}
for(const dir of [-1,1]){
 test("a touch breaks forward, decelerates and is shortened by a nearby marker "+dir,()=>{
  const free=carry(dir,false),close=carry(dir,true);
  const moves=free.slice(1).map((f,i)=>f.x-free[i].x);
  assert.ok(moves[0]>moves[1]&&moves[1]>moves[2]&&moves[2]>0);
  assert.ok(moves[3]>moves[2]+.3);
  assert.ok(free[1].gap>free[3].gap+.25);
  assert.ok(free[1].gap>close[1].gap+.15);
  assert.deepEqual(carry(dir,false),free);
 });
 test("a square pass opens around the support leg on either preferred foot "+dir,()=>{
  for(const foot of ["L","R"]){
   const {w,own}=scene(dir),p=own[6],x=t=>dir>0?t:S.W-t;
   Object.assign(p,{x:x(44),y:34,tx:x(46),ty:34,think:.45});
   Object.assign(w.ball,{x:x(41),y:34,z:0,vx:10*dir,vy:0,vz:0,owner:null,side:p.side,
    flight:{kind:"pass",rolling:true,side:p.side,playerId:own[4].id,receiver:p.id,
     point:{x:x(44),y:34},origin:{x:x(23),y:34},age:1,travelTime:1.3}});
   const team=t=>({...t,players:t.players.map(q=>q.id===p.id?{...q,preferredFoot:foot}:q)});
   const report=S.run(team(home),team(away),{...opts,previous:w});
   const f=report.frames[0].find(f=>f.groundTouch),start=f.step*.1-f.groundTouch.age;
   const read=dt=>FIFOSPitch.spatialFrame({frames:report.frames,fixture:{report},ownHome:true},1,(start+dt)/5,{});
   const impact=read(0),pivot=read(.2),settled=read(.4);
   assert.equal(impact.groundTouch.foot,foot);
   assert.equal(read(-.005).ball.carrierId,null);
   assert.equal(impact.ball.x,impact.groundTouch.x);
   assert.equal(impact.ball.y,impact.groundTouch.y);
   const side=f=>(f.ball.y-f.players.find(q=>q.id===p.id).y)*S.H*dir*(foot==="L"?-1:1);
   assert.ok(side(pivot)>.2&&side(pivot)<.4);
   assert.ok(Math.abs(side(settled))<.16);
   for(const f of [impact,pivot,settled]){
    assert.equal(f.ball.height,0);
    assert.equal(f.ball.carrierId,p.id);
   }
  }
 });
}

"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const mod of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view","match-display"])require("../game/"+mod+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),options={seed:"high19",homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced"};
function highCross({side="home",flank=1,depth=4.4,pressure=false,running=false,captureFrames=true,flight=1.85}={}){
 const w=S.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;w.phase="코너킥 크로스";
 const d=side==="home"?1:-1,fx=x=>d>0?x:105-x,fy=y=>flank>0?y:68-y;
 const k=w.players.find(p=>!p.row&&p.side!==side),c=w.players.find(p=>p.row>0&&p.side===side);
 for(const p of w.players)Object.assign(p,{x:fx((p.side===side?8:50)+p.index*2),y:fy(p.side===side?7:61),vx:0,vy:0,think:0});
 Object.assign(k,{x:fx(102.9),y:fy(33.15)});
 const origin={x:fx(104.8),y:fy(.2)},point={x:fx(105-depth),y:fy(35)};
 Object.assign(c,origin);
 const receiver=w.players.find(p=>p.row>0&&p.side===side&&p!==c);
 if(running)Object.assign(receiver,{x:fx(94),y:fy(28)});
 else if(pressure)Object.assign(receiver,{x:fx(98.8),y:fy(35)});
 const decay=.992**.5,scale=(1-decay)/(.1*(1-decay**(flight/.1)));
 w.ball={...origin,z:.12,vx:(point.x-origin.x)*scale,vy:(point.y-origin.y)*scale,vz:4.9*flight+1.48/flight,owner:null,side,
  flight:{kind:"pass",loft:true,cross:true,restart:"corner",side,playerId:c.id,origin,point,age:0,travelTime:flight,receiver:receiver.id,curl:-d*1.65}};
 return S.run(home,away,{...options,endMinute:1,previous:w,captureFrames});
}
const gap=(a,b)=>Math.hypot((a.x-b.x)*105,(a.y-b.y)*68);
for(const side of ["home","away"]){
 test(side+" cross: an unmarked goalkeeper secures a descending ball, lands, holds and distributes once",()=>{
  for(const flank of [1,-1]){
   const r=highCross({side,flank}),frames=r.frames[0],first=frames.find(f=>f.claim);
   const {event}=first.claim,{contact:c,keeperId:id,end}=event;
   const session={team:home,opponent:away,ownHome:true,frames:r.frames,fixture:{report:r}};
   const at=t=>FIFOSPitch.spatialFrame(session,1,(event.time+t)/5,{});
   assert.equal(c.punch,false);
   assert.ok(c.height>2&&c.height<2.7&&gap(c,end)<.75);
   const before=at(-.12),hit=at(0),carry=at(.75);
   assert.equal(before.ball.carrierId,null);
   assert.ok(before.ball.height>hit.ball.height);
   assert.ok(Math.abs(hit.ball.height/4-c.height)<1e-5&&gap(hit.ball,end)<1e-5);
   assert.equal(hit.ball.claim.seconds,0);
   assert.equal(carry.ball.carrierId,id);assert.ok(Math.abs(carry.ball.height/4-1.34)<.03);
   const kick=frames.find(f=>f.release?.playerId===id);
   assert.ok(Math.abs(kick.step*.1-kick.release.age-event.time-c.hold)<1e-6);
   assert.equal(kick.ball.carrierId,null);assert.ok(!kick.claim);
   assert.equal(r.timeline.length,0);
   const def=side==="home"?"away":"home";
   assert.equal(r.teamMetrics[0][def].interceptions,1);
   assert.equal(r.teamMetrics[0][def].passes,1);
   assert.deepEqual(r.teamMetrics,highCross({side,flank,captureFrames:false}).teamMetrics);
  }
 });
 test(side+" cross: pressure produces a playable punch away from the goal, no fabricated save, pass or possession",()=>{
  for(const flank of [1,-1]){
   const r=highCross({side,flank,pressure:true}),frames=r.frames[0],first=frames.find(f=>f.claim);
   const {event}=first.claim,{contact:c,end}=event;
   const session={team:home,opponent:away,ownHome:true,frames:r.frames,fixture:{report:r}};
   const at=t=>FIFOSPitch.spatialFrame(session,1,(event.time+t)/5,{});
   assert.ok(c.punch&&gap(c,end)<.75);
   assert.equal(c.impact,undefined,"nearby pressure alone is not body contact");
   assert.ok(gap(at(0).ball,end)<1e-5);
   const clear=at(.28).ball;
   assert.equal(clear.carrierId,null);assert.ok(clear.height>c.height*4);
   assert.ok((clear.x-end.x)*(side==="home"?-105:105)>2);
   assert.ok(!at(.75).ball.claim);
   const def=side==="home"?"away":"home";
   assert.equal(r.teamMetrics[0][def].interceptions,1);
   assert.equal(r.teamMetrics[0][def].passes,0);
   assert.equal(r.timeline.length,0);
  }
 });
}
test("keeper and runner carry their momentum through a contested punch and land on separate feet",()=>{
 for(const side of ["home","away"])for(const flank of [1,-1]){
  const r=highCross({side,flank,running:true}),frames=r.frames[0];
  const first=frames.findIndex(f=>f.claim);
  const {event}=frames[first].claim,{keeperId,contact:c}=event;
  assert.ok(c.punch&&c.hang>.2&&c.hang<.4&&c.impact);
  const {nx,ny,rivalId,strength}=c.impact;
  assert.ok(Math.abs(Math.hypot(nx,ny)-1)<1e-6&&strength>.5&&strength<=1);
  const pair=i=>[keeperId,rivalId].map(id=>frames[first+i].players.find(p=>p.id===id));
  const normalSpeed=([k,q])=>nx*(q.vx-k.vx)*105+ny*(q.vy-k.vy)*68;
  assert.ok(normalSpeed(pair(-1))<0&&normalSpeed(pair(0))>0);
  const [k,q]=pair(0),[nextK,nextQ]=pair(1);
  assert.ok(k.side!==q.side&&gap(k,q)>=.77&&gap(k,q)<.97);
  assert.ok(gap(nextK,nextQ)>gap(k,q));
  assert.ok(gap(nextK,k)>.1&&gap(nextK,k)<.45);
  assert.ok(gap(nextK,pair(2)[0])<gap(k,nextK),"the landing absorbs drift");
  assert.equal(frames[first+1].ball.carrierId,null);
  assert.equal(r.timeline.length,0);
  assert.deepEqual(r.teamMetrics,highCross({side,flank,running:true,captureFrames:false}).teamMetrics);
 }
});
test("the keeper holds the line for a penalty spot cross and cannot claim a pass three metres away",()=>{
 for(const side of ["home","away"]){
  const r=highCross({side,depth:10}),frames=r.frames[0];
  for(const frame of frames.slice(0,11)){
   const keeper=frame.players.find(p=>!p.row&&p.side!==side);
   assert.ok(Math.min(keeper.x,1-keeper.x)*105<2.4);
   assert.ok(!frame.claim);
  }
  // Start the same flight too late for a run out. Its closest point
  // lies inside the old diving radius but well outside a glove's reach.
  const w=S.run(home,away,{...options,endMinute:0}).world,d=side==="home"?1:-1;
  const keeper=w.players.find(p=>!p.row&&p.side!==side);
  w.restart=null;w.phase="코너킥 크로스";Object.assign(keeper,{x:d===1?103:2,y:34,vx:0,vy:0});
  const x=keeper.x-3*d;
  w.ball={x,y:33,z:2.55,vx:0,vy:15,vz:-4,side,owner:null,
   flight:{kind:"pass",loft:true,cross:true,side,age:1.4,travelTime:1.55,origin:{x,y:2},point:{x,y:35}}};
  const short=S.run(home,away,{...options,previous:w,endMinute:1,captureFrames:true}).frames[0][1];
  assert.equal(short.ball.carrierId,null);assert.ok(!short.claim);assert.ok(short.ball.y*68>35);
 }
});
test("a descending cross that crosses the byline above the keeper stays a goal kick",()=>{
 const w=S.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;
 const k=w.players.find(p=>!p.row&&p.side==="away");
 Object.assign(k,{x:104.35,y:34,vx:0,vy:0});
 w.ball={x:104.75,y:34,z:3.15,vx:11,vy:0,vz:-9,side:"home",owner:null,
  flight:{kind:"pass",cross:true,loft:true,side:"home",age:1,travelTime:1.1,origin:{x:91,y:34},point:{x:106,y:34}}};
 const r=S.run(home,away,{...options,previous:w,endMinute:1,captureFrames:true});
 const out=r.frames[0][1];
 assert.equal(out.restart?.kind,"goalkick");
 assert.equal(out.ball.carrierId,null);
 assert.ok(!out.claim);
 assert.equal(r.teamMetrics[0].away.interceptions,0);
});

function secondBall({side="home",height=.86,vz=-3,punch=true,blocked=false}={}){
 const w=S.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;
 const d=side==="home"?1:-1,x=a=>d>0?a:105-a;
 for(const p of w.players)Object.assign(p,{x:x(20+p.index*3),y:p.side===side?6:62,vx:0,vy:0,think:0});
 const keeper=w.players.find(p=>!p.row&&p.side!==side);
 const forward=w.players.find(p=>p.side===side&&p.row===3);
 Object.assign(keeper,{x:x(103),y:34});
 Object.assign(forward,{x:x(92),y:34,vx:d*4,runIn:5});
 if(blocked)Object.assign(w.players.find(p=>p.row&&p.side!==side),{x:x(92.7),y:34});
 w.ball={x:x(92.55),y:34,z:height,vx:-8*d,vy:0,vz,owner:null,side:keeper.side,
  flight:{kind:"clearance",side:keeper.side,playerId:keeper.id,origin:{x:x(101),y:33},
   age:.88,loft:punch,second:punch,punched:punch,rebound:!punch,deflected:!punch}};
 return S.run(home,away,{...options,endMinute:1,previous:w,captureFrames:true}).frames[0][1];
}
for(const side of ["home","away"]){
 test(side+" hits a falling punch or parry first time, without a phantom possession",()=>{
  for(const punch of [true,false]){
   const frame=secondBall({side,punch});
   assert.equal(frame.release?.firstReturn,punch?"punch":"parry");
   assert.ok(frame.release.volley&&frame.release.height>.18);
   assert.equal(frame.ball.carrierId,null);
   assert.equal(!!frame.release.secondEffort,!punch);
  }
  const low=secondBall({side,punch:false,height:0,vz:0});
  assert.equal(low.release?.firstReturn,"parry");
  assert.ok(low.release.secondEffort&&!low.release.volley);
  assert.ok(!secondBall({side,vz:3}).release?.firstReturn);
  assert.ok(!secondBall({side,blocked:true}).release?.firstReturn);
 });
}

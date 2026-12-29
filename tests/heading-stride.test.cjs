"use strict";
const test=require('node:test'),assert=require('node:assert/strict');
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const S=FIFOSSpatial,league=FIFOSCore.world([require('../data/england-division-1.json')])[0], [home,away]=league.teams;
const detail=FIFOSTactics.normalize(),options={homeDetails:detail,awayDetails:detail,homeTactic:'balanced',awayTactic:'balanced',endMinute:1,captureFrames:true};
function attack(dir,seed){
 const side=dir>0?'home':'away', x=v=>dir>0?v:105-v;
 const w=S.run(home,away,{...options,seed,endMinute:0}).world;
 const team=w.players.filter(p=>p.side===side),opponents=w.players.filter(p=>p.side!==side);
 const winger=team.find(p=>p.position==='RW')||team.at(-1),striker=team.find(p=>p.position==='ST')||team.at(-2);
 w.restart=null;
 Object.assign(winger,{x:x(94),y:15,hold:.38,vx:dir*3,vy:1});
 Object.assign(striker,{x:x(90),y:32,vx:dir*4,vy:0});
 Object.assign(opponents[0],{x:x(103),y:33});
 Object.assign(w.ball,{x:winger.x,y:winger.y,side,owner:winger.id});
 return {...S.run(home,away,{...options,seed,previous:w}),winger,striker};
}

test('a cross must reach a different player in the box before a header can score',()=>{
 for(const dir of [1,-1]){
  let crosses=0,headers=0,goals=0;
  // Only a small share of the deliveries reach a head. Exercise a fixed
  // sample in both directions, including every failed aerial challenge.
  for(let i=0;i<384;i++){
   const {timeline,frames,winger,striker}=attack(dir,'delivery-'+i);
   const delivery=frames[0].find(t=>t.trail?.cross&&!t.trail.restart);
   if(delivery)crosses++;
   const event=timeline.find(e=>e.chance==='header'&&!e.restart);
   if(!event)continue;
   headers++;
   const contact=frames[0].find(t=>t.release?.header)?.release;
   assert.ok(delivery?.release?.cross&&delivery.release.kind==='pass');
   assert.equal(delivery.release.playerId,winger.id);
   assert.ok(contact&&contact.time>delivery.release.time);
   assert.equal(contact.playerId,striker.id);
   assert.equal(event.playerId,striker.id);
   assert.equal(event.crosserId,winger.id);
   const session={frames,team:home,opponent:away,ownHome:true,fixture:{report:{timeline}}};
   // A swept contact between recorded frames precedes the end of its
   // physics tick. Keep the timestamp of a contact on an exact sample.
   const early=Math.round(contact.age/S.DT)%S.STRIDE?contact.early:0;
   const frame=FIFOSPitch.spatialFrame(session,1,(contact.time-early)/(S.STEPS*S.DT),{});
   assert.ok(frame.release?.header);
   assert.ok(Math.abs(frame.ball.height/4-contact.height)<1e-5);
   assert.ok(Math.hypot(frame.ball.x-contact.x,frame.ball.y-contact.y)<1e-5);
   assert.equal(contact.cross,true);
   assert.equal(event.header,true);
   assert.equal(event.cross,true);
   assert.equal(event.origin.height,contact.height*4);
   assert.ok(contact.height>=1.32&&contact.height<=2.5);
   assert.ok((dir>0?contact.x:1-contact.x)*S.W>=88.5);
   if(event.type!=='goal')continue;
   goals++;
   assert.equal(event.assistId,winger.id);
   assert.equal(event.end.x,dir>0?1:0);
   assert.ok(Math.abs(event.end.y-.5)*S.H<3.66&&event.end.height<2.44*4);
  }
  assert.ok(goals>0&&goals<headers&&headers<=crosses);
  console.log({dir,crosses,headers,goals});
 }
});
test('a striker has to finish turning and take four aligned steps before a moving finish',()=>{
 for(const dir of [1,-1]){
  const p={row:3,dir,x:dir>0?94:11,y:34,vx:dir*3,vy:0,hold:.6,lastShot:0,shotCount:1,runIn:4};
  const chance=S.chanceFor(p,[]);
  const ready=overrides=>S.shouldShoot({...p,...overrides},chance,60,()=>0);
  assert.equal(ready({vx:0}),false);
  assert.equal(ready({vx:-3*dir}),false);
  assert.equal(ready({vx:.8*dir,vy:4}),false);
  for(const runIn of [0,1,2,3])assert.equal(ready({runIn}),false);
  assert.equal(ready({}),true);
 }
});

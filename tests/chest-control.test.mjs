import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {worldFrame} from '../game/match-3d.mjs';

test('a free outfielder receives a descending loft at his chest, then cushions it down to the boot',()=>{
 const require=createRequire(import.meta.url);
 for(const m of ['referees','engine','competitions','discipline','fitness','lineup','tactics','season-stats','ratings','ai','match','spatial-engine','live','roster','match-view'])require('../game/'+m+'.js');
 const [home,away]=FIFOSCore.world([require('../data/england-division-1.json')])[0].teams;
 const detail=FIFOSTactics.normalize();
 // Reproduce the final two ticks of the original minute-21 loft. Earlier
 // pressing decisions can change whether this pass is attempted at all.
 const options={seed:'chest-1',homeDetails:detail,awayDetails:detail,homeTactic:'balanced',awayTactic:'balanced'};
 const w=FIFOSSpatial.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;
 for(const p of w.players)Object.assign(p,{x:10+6*p.index,y:p.side==='away'?7:61,vx:0,vy:0});
 const target=w.players.find(p=>p.side==='away'&&p.index===9);
 Object.assign(target,{x:40.246,y:39.815,vx:-.525,vy:-.07});
 Object.assign(w.ball,{x:40.909,y:37.056,z:2.281,vx:-5.178,vy:15.655,vz:-5.91,owner:null,side:'away',
  flight:{kind:'pass',side:'away',dir:-1,loft:true,through:true,timedRun:true,
   playerId:w.players.find(p=>p.side==='away'&&p.index===8).id,receiver:target.id,
   origin:{x:48.93,y:12.803},point:{x:40.007,y:39.783},age:1.5,travelTime:1.674}});
 const {frames,timeline}=FIFOSSpatial.run(home,away,{...options,previous:w,endMinute:1,captureFrames:true});
 const s={frames,team:home,opponent:away,ownHome:true,fixture:{report:{timeline}}};
 const index=frames.findIndex(a=>a.some(f=>f.chest));
 assert.ok(index>=0,'the fixture includes a chest control');
 const samples=frames[index],frame=samples.find(f=>f.chest),cue=frame.chest;
 assert.equal(cue.id,target.id);
 for(const f of samples.filter(f=>f.chest?.time===cue.time&&f.chest.age<cue.duration)){
  assert.equal(f.ball.carrierId,cue.id);
  assert.ok(f.ball.height>0);
  assert.equal(f.phase,'가슴 트래핑');
 }
 const before=JSON.stringify(samples.map(f=>[f.ball,f.chest]));
 const read=age=>FIFOSPitch.spatialFrame(s,index+1,(frame.step+10*(age-cue.age))/samples.at(-1).step,{});
 const incoming=read(-.05),impact=read(.00001);
 assert.equal(incoming.trail.receiver,cue.id);
 assert.ok(!incoming.trail.shot&&!incoming.trail.cross&&!incoming.ball.carrierId);
 assert.ok(incoming.ball.height>cue.height*4&&Math.abs(impact.ball.height/4-cue.height)<.001);
 assert.equal(impact.ball.carrierId,cue.id);
 const {players,ball}=worldFrame(impact),receiver=players.find(p=>p.id===cue.id);
 assert.ok(receiver.row>0&&Math.hypot(receiver.worldX-ball.worldX,receiver.worldZ-ball.worldZ)<.9);
 for(const hz of [24,60]){
  let last=impact.ball;
  for(let n=1;n<=Math.ceil(.46*hz);n++){
   const frame=read(n/hz);
   assert.ok(frame.ball.height>=0&&frame.ball.height<=last.height);
   assert.ok(Math.hypot(105*(frame.ball.x-last.x),68*(frame.ball.y-last.y))*hz<11);
   last=frame.ball;
  }
  assert.equal(last.height,0);
 }
 assert.equal(read(.5).chest,undefined);
 assert.equal(JSON.stringify(samples.map(f=>[f.ball,f.chest])),before);
});

test('a free possession player cushions a waist-high dropping pass with one thigh',()=>{
 const require=createRequire(import.meta.url);
 for(const m of ['referees','engine','competitions','discipline','fitness','lineup','tactics','season-stats','ratings','ai','match','spatial-engine','live','roster','match-view'])require('../game/'+m+'.js');
 const [home,away]=FIFOSCore.world([require('../data/england-division-1.json')])[0].teams;
 const detail=FIFOSTactics.normalize({approach:'possession'});
 // Reproduce the final two ticks of the original minute-21 loft. Earlier
 // pressing decisions can change whether this pass is attempted at all.
 const options={seed:'chest-1',homeDetails:detail,awayDetails:detail,homeTactic:'balanced',awayTactic:'balanced'};
 const w=FIFOSSpatial.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;
 for(const p of w.players)Object.assign(p,{x:10+6*p.index,y:p.side==='away'?7:61,vx:0,vy:0});
 const target=w.players.find(p=>p.side==='away'&&p.index===9);
 Object.assign(target,{x:40.246,y:39.815,vx:-.525,vy:-.07});
 Object.assign(w.ball,{x:40.909,y:38.65,z:1.2,vx:-5.178,vy:15.655,vz:-5.91,owner:null,side:'away',
  flight:{kind:'pass',side:'away',dir:-1,loft:true,through:true,timedRun:true,
   playerId:w.players.find(p=>p.side==='away'&&p.index===8).id,receiver:target.id,
   origin:{x:48.93,y:12.803},point:{x:40.007,y:39.783},age:1.5,travelTime:1.674}});
 const {frames,timeline}=FIFOSSpatial.run(home,away,{...options,previous:w,endMinute:1,captureFrames:true});
 const s={frames,team:home,opponent:away,ownHome:true,fixture:{report:{timeline}}};
 const index=frames.findIndex(a=>a.some(f=>f.chest));
 assert.ok(index>=0,'the fixture includes a chest control');
 const samples=frames[index],frame=samples.find(f=>f.chest),cue=frame.chest;
 assert.equal(cue.id,target.id);
 assert.equal(cue.surface,'thigh');assert.match(cue.leg,/^[LR]$/);assert.ok(cue.height>=.82&&cue.height<=1);
 for(const f of samples.filter(f=>f.chest?.time===cue.time&&f.chest.age<cue.duration)){
  assert.equal(f.ball.carrierId,cue.id);
  assert.ok(f.ball.height>0);
  assert.equal(f.phase,'허벅지 트래핑');
 }
 const before=JSON.stringify(samples.map(f=>[f.ball,f.chest]));
 const read=age=>FIFOSPitch.spatialFrame(s,index+1,(frame.step+10*(age-cue.age))/samples.at(-1).step,{});
 const incoming=read(-.05),impact=read(.00001);
 assert.equal(incoming.trail.receiver,cue.id);
 assert.ok(!incoming.trail.shot&&!incoming.trail.cross&&!incoming.ball.carrierId);
 assert.ok(incoming.ball.height>cue.height*4&&Math.abs(impact.ball.height/4-cue.height)<.001);
 assert.equal(impact.ball.carrierId,cue.id);
 const {players,ball}=worldFrame(impact),receiver=players.find(p=>p.id===cue.id);
 assert.ok(receiver.row>0&&Math.hypot(receiver.worldX-ball.worldX,receiver.worldZ-ball.worldZ)<.9);
 for(const hz of [24,60]){
  let last=impact.ball;
  for(let n=1;n<=Math.ceil(.36*hz);n++){
   const frame=read(n/hz);
   assert.ok(frame.ball.height>=0&&frame.ball.height<=last.height);
   assert.ok(Math.hypot(105*(frame.ball.x-last.x),68*(frame.ball.y-last.y))*hz<11);
   last=frame.ball;
  }
  assert.equal(last.height,0);
 }
 assert.equal(read(.5).chest,undefined);
 assert.equal(JSON.stringify(samples.map(f=>[f.ball,f.chest])),before);
});

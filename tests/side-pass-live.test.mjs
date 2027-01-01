import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {chestHeading,fitChestContact,strikeHeading} from '../game/match-3d.mjs';

const require=createRequire(import.meta.url);
for(const name of ['referees','engine','competitions','discipline','fitness','lineup','tactics',
 'season-stats','ratings','ai','match','spatial-engine','live','roster','match-view'])
 require('../game/'+name+'.js');
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

test('a running side pass keeps the carrier through the plant and uses the recorded strike point',()=>{
 const [home,away]=FIFOSCore.world([require('../data/england-division-1.json')])[0].teams;
 const detail=FIFOSTactics.normalize();
 const {frames,timeline}=FIFOSSpatial.run(home,away,{seed:'lateral',endMinute:12,captureFrames:true,
  homeTactic:'balanced',awayTactic:'balanced',homeDetails:detail,awayDetails:detail});
 const session={frames,team:home,opponent:away,ownHome:true,fixture:{report:{timeline}}};
 const seen=new Set(),steps=FIFOSSpatial.STEPS;
 for(const f of frames.flat()){
  const r=f.release;
  if(!r?.sidePass||seen.has(r.time))continue;
  const hit=f.step-r.age*10;
  if(hit<6||hit>steps-4)continue;
  const at=t=>FIFOSPitch.spatialFrame(session,f.minute,(hit+10*t)/steps,{});
  const {runYaw,speed}=r.sidePass,turn=delta(runYaw,r.yaw);
  assert.ok(speed>=1.8&&Math.abs(turn)>.7&&Math.abs(turn)<2.2);
  assert.equal(r.foot,turn>0?'R':'L');
  assert.ok(!r.header&&!r.restart&&!r.quick&&!r.through&&!r.cross&&!r.loft);
  const pre=at(-.28),plant=at(-.025),contact=at(0);
  assert.ok(pre.release?.sidePass);
  assert.equal(plant.ball.carrierId,r.playerId);
  assert.ok(Math.abs(delta(runYaw,strikeHeading(runYaw,pre.release)))<1e-6);
  assert.ok(Math.abs(delta(runYaw,strikeHeading(runYaw,contact.release)))<.39);
  assert.ok(Math.hypot((contact.ball.x-r.x)*105,(contact.ball.y-r.y)*68)<.001);
  assert.notEqual(at(.042).ball.carrierId,r.playerId);
  assert.deepEqual(at(-.28).release,pre.release);
  seen.add(r.time);
 }
 assert.ok(seen.size>0);
});

test('the chest faces the incoming ball before handing over to a quick pass',()=>{
 const cue={x:.5,y:.5,height:1.35,age:0,duration:.45,yaw:-2.17};
 const next={yaw:.69,age:-.515};
 const base=1.55;
 const aim=t=>chestHeading(base,{...cue,age:t},{...next,age:next.age+t});
 assert.ok(Math.abs(delta(aim(0),cue.yaw))<1e-6);
 assert.ok(Math.abs(delta(aim(.45),next.yaw))<1e-6);
 let last=aim(-.35);
 for(let i=-34;i<=45;i++){
  const yaw=aim(i*.01);
  assert.ok(Math.abs(delta(last,yaw))<.16,'no half-turn snap');
  last=yaw;
 }
 const target={x:.04,y:1.45,z:.04};
 const p={x:0,y:1.35,z:0};
 fitChestContact(p,target,cue);
 assert.deepEqual(p,target);
 const incoming={x:1.65,y:2.1,z:0};
 fitChestContact(incoming,target,{...cue,age:-.09});
 assert.ok(incoming.x>=1.65&&incoming.x<1.69,'the incoming ball must not be sucked in');
 const dropped={x:.3,y:.35,z:0};
 fitChestContact(dropped,target,{...cue,age:.35});
 assert.deepEqual(dropped,{x:.3,y:.35,z:0});
});

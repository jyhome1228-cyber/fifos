import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
for(const name of ['referees','engine','competitions','discipline','fitness','lineup','tactics',
 'season-stats','ratings','ai','match','spatial-engine','live','roster','match-view'])
 require('../game/'+name+'.js');

test('only a reachable descending pass can be cushioned with the chest',()=>{
 const player={id:'r',row:2,side:'home',heightCm:179,x:10,y:20,vx:0,vy:0};
 const flight={kind:'pass',loft:true,receiver:'r',side:'home'};
 const old={x:8.82,y:20,z:1.70},end={z:1.02,vz:-7.29};
 const hit=(p={},f={},b={},dx=1.8,rivals=[])=>FIFOSSpatial.chestContact(
  {...player,...p},{...flight,...f},old,{...end,...b},dx,0,rivals);
 const cue=hit();
 assert.ok(Math.abs(cue.u-.5)<1e-8);
 assert.ok(Math.abs(cue.x*105-9.72)<1e-8);
 assert.ok(Math.abs(cue.height-1.37225)<1e-8);
 assert.equal(cue.pace,18);
 assert.ok(cue.duration>.38&&cue.duration<.52);
 assert.ok(hit({vx:1}).u<cue.u,'use the receiver position at impact');
 assert.ok(hit({}, {}, {vz:-9}).duration<cue.duration);
 for(const p of [{row:0},{y:20.5},{vx:5},{x:8.8},{x:12}])assert.equal(hit(p),undefined);
 for(const f of [{side:'away'},{loft:false},{receiver:'other'},{kind:'shot'},
  {cross:true},{restart:'throw'},{turf:{}},{deflected:true}])assert.equal(hit({},f),undefined);
 for(const b of [{z:1.9},{z:1.6},{z:.3},{vz:-.8},{vz:-16}])assert.equal(hit({}, {},b),undefined);
 assert.equal(hit({}, {}, {},2.6),undefined);
 assert.equal(hit({}, {}, {},1.8,[{row:2,x:11,y:20}]),undefined);
});

test('live switch hits the sternum, falls under gravity and settles on the receiving side',()=>{
 const teams=FIFOSCore.world([require('../data/england-division-1.json')])[0].teams;
 const [home,away]=teams.slice(2,4),detail=FIFOSTactics.normalize();
 // With lofted interceptions controlled at the instep, chest-1 no longer
 // produces this switch. chest-39 reaches it before the fourth minute ends.
 const {frames,timeline}=FIFOSSpatial.run(home,away,{seed:'chest-39',endMinute:4,captureFrames:true,
  homeTactic:'balanced',awayTactic:'balanced',homeDetails:detail,awayDetails:detail});
 const session={frames,team:home,opponent:away,ownHome:true,fixture:{report:{timeline}}};
 const sample=frames.flat().find(s=>s.chest?.surface==='chest');
 assert.ok(sample,'at least one measured chest reception');
 const cue=sample.chest,steps=FIFOSSpatial.STEPS;
 const stamp=(sample.minute-1)*steps+sample.step-cue.age*10;
 const at=age=>{
  const step=stamp+age*10,minute=Math.floor(step/steps)+1;
  return FIFOSPitch.spatialFrame(session,minute,step/steps-(minute-1),{});
 };
 const before=at(-.34),contact=at(0);
 assert.equal(before.chest.id,cue.id);
 assert.equal(before.incomingPace,cue.pace);
 assert.equal(before.ball.carrierId,null);
 assert.equal(before.trail.receiver,cue.id);
 assert.ok(before.ball.height>contact.ball.height);
 assert.ok(Math.abs(contact.ball.x-cue.x)<1e-7&&Math.abs(contact.ball.y-cue.y)<1e-7);
 let height=Infinity;
 for(let i=0;i<=24;i++){
  const u=i/24,age=u*cue.duration,frame=at(age),ball=frame.ball;
  assert.equal(ball.carrierId,cue.id);
  assert.ok(ball.height>=0&&ball.height<height);
  assert.ok(Math.abs(ball.height/4-(1-u)*(cue.height+4.9*cue.duration**2*u))<1e-6);
  height=ball.height;
 }
 const landing=at(cue.duration+.001),p=landing.players.find(p=>p.id===cue.id);
 const x=(landing.ball.x-p.x)*105,y=(landing.ball.y-p.y)*68;
 assert.equal(landing.ball.height,0);
 assert.ok(x*Math.sin(cue.yaw)+y*Math.cos(cue.yaw)>.24);
 assert.ok(Math.hypot(x,y)<.72);
 assert.deepEqual(at(0).ball,contact.ball,'seeking does not change the contact');
});

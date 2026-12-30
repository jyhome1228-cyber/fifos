import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readPass,followPass} from '../game/receive-pose.mjs';
import {worldFrame} from '../game/match-3d.mjs';

function sample(side,range,speed=1,pace=18,prior=0){
 const runner={worldX:0,worldZ:0,vx:0,vy:speed/68,speed,dir:side,side:'home'};
 const marker={worldX:-side*2,worldZ:1,row:2,side:'away'};
 const ball={worldX:range*side,worldZ:0,worldY:.14};
 return readPass(runner,[runner,marker],ball,0,pace,prior);
}

test('check the blind-side marker first, then track the flight and soften the trap',()=>{
 for(const side of [-1,1]){
  const scan=sample(side,13),near=sample(side,4),fast=sample(side,4,6),quick=sample(side,13,1,34);
  assert.ok(scan.gaze*side<-.9&&scan.set===0);
  assert.ok(near.gaze*side>1.2&&near.set>.94&&near.pitch>.24);
  assert.ok(quick.gaze*side>1.2,'a driven pass leaves no time for another glance');
  assert.ok(near.open*side>.7&&near.open*side<near.gaze*side);
  assert.ok(fast.open*side>0&&fast.open*side<.42&&fast.set<near.set);
 }
});

test('keep the shoulder when a trailing ball crosses the yaw seam and release without snapping',()=>{
 const p={worldX:0,worldZ:0,speed:2,dir:1};
 const a=readPass(p,[p],{worldX:.08,worldY:.14,worldZ:-5},0,17);
 const b=readPass(p,[p],{worldX:-.08,worldY:.14,worldZ:-5},0,17,a.open);
 assert.ok(a.open>0&&b.open>0&&a.gaze>0&&b.gaze>0);
 for(const hz of [15,30,60]){
  let yaw=0;
  for(let i=0;i<hz;i++){
   const previous=yaw;
   yaw=followPass(yaw,i<hz/2?b.open:0,1/hz);
   assert.ok(Math.abs(yaw-previous)<=3.6/hz+1e-9);
   assert.equal(followPass(yaw,-yaw,0),yaw);
  }
  assert.ok(yaw<.03);
 }
});

test('real match replays target only open-play receivers and leave ball samples intact',()=>{
 const require=createRequire(import.meta.url);
 for(const m of ['referees','engine','competitions','discipline','fitness','lineup','tactics','season-stats','ratings','ai','match','spatial-engine','live','roster','match-view'])require('../game/'+m+'.js');
 const [home,away]=FIFOSCore.world([require('../data/england-division-1.json')])[0].teams;
 const detail=FIFOSTactics.normalize(), options={seed:'check-shoulder',homeDetails:detail,awayDetails:detail,homeTactic:'balanced',awayTactic:'balanced',endMinute:18,captureFrames:true};
 const {frames,timeline}=FIFOSSpatial.run(home,away,options);
 const session={frames,team:home,opponent:away,ownHome:true,fixture:{report:{timeline}}};
 const snapshot=frames.map(a=>JSON.stringify(a.map(x=>[x.ball,x.trail])));
 const seen=new Set();
 let checks=0,open=0,loaded=0;
 for(let m=0;m<frames.length;m++){
  const steps=frames[m].at(-1).step;
  for(let j=0;j<steps*2;j++){
   const frame=FIFOSPitch.spatialFrame(session,m+1,j/(steps*2),{});
   if(frame.incomingPace==null)continue;
   const t=frame.trail;
   assert.ok(t.receiver&&!t.shot&&!t.cross&&!t.restart&&!frame.restart&&!frame.ball.carrierId);
   assert.ok(frame.incomingPace>=6&&frame.incomingPace<=36);
   const {players,ball}=worldFrame(frame);
   const target=players.find(p=>p.id===t.receiver);
   if(!target?.row)continue;
   const direction=Math.atan2(target.vx*105,target.vy*68);
   const cue=readPass(target,players,ball,direction,frame.incomingPace);
   assert.ok(Object.values(cue).every(Number.isFinite));
   if(Math.abs(cue.gaze)>.52)checks++;
   if(Math.abs(cue.open)>.25)open++;
   if(cue.set>.45)loaded++;
   seen.add(target.side);
  }
 }
 assert.deepEqual(frames.map(a=>JSON.stringify(a.map(x=>[x.ball,x.trail]))),snapshot);
 assert.equal(seen.size,2);
 assert.ok(checks>15&&open>15&&loaded>15);
 console.log('Receiver samples', {checks,open,loaded});
});

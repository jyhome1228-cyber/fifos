import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {worldFrame} from '../game/match-3d.mjs';

test('a free outfielder receives a descending loft at his chest, then cushions it down to the boot',()=>{
 const require=createRequire(import.meta.url);
 for(const m of ['referees','engine','competitions','discipline','fitness','lineup','tactics','season-stats','ratings','ai','match','spatial-engine','live','roster','match-view'])require('../game/'+m+'.js');
 const [home,away]=FIFOSCore.world([require('../data/england-division-1.json')])[0].teams;
 const detail=FIFOSTactics.normalize();
 const {frames,timeline}=FIFOSSpatial.run(home,away,{seed:'chest-1',homeDetails:detail,awayDetails:detail,homeTactic:'balanced',awayTactic:'balanced',endMinute:22,captureFrames:true});
 const s={frames,team:home,opponent:away,ownHome:true,fixture:{report:{timeline}}};
 const index=frames.findIndex(a=>a.some(f=>f.chest));
 assert.ok(index>=0,'the fixture includes a chest control');
 const samples=frames[index],frame=samples.find(f=>f.chest),cue=frame.chest;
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

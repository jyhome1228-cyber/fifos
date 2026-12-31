import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {secondBallStep,worldFrame,visibleBallY,softwareReliefRatio} from '../game/match-3d.mjs';
const require=createRequire(import.meta.url);
for(const m of ['referees','engine','competitions','discipline','fitness','lineup','tactics','season-stats','ratings','ai','match','spatial-engine','live','roster','match-view'])require('../game/'+m+'.js');
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require('../data/england-division-1.json')])[0].teams;
const detail=FIFOSTactics.normalize(),options={seed:'half-volley',homeDetails:detail,awayDetails:detail,homeTactic:'balanced',awayTactic:'balanced'};
function finish(blocked=false){
 const w=S.run(home,away,{...options,endMinute:0}).world;w.restart=null;
 for(const p of w.players)Object.assign(p,{x:10+3*p.index,y:p.side==='away'?7:61,vx:0,vy:0,think:0});
 const target=w.players.find(p=>p.side==='home'&&p.row===3);
 Object.assign(target,{x:93,y:34.2,vx:.7,vy:0,shoot:82});
 Object.assign(w.players.find(p=>p.side==='away'&&!p.row),{x:104,y:36,vx:0,vy:0});
 const opponent=w.players.find(p=>p.side==='away'&&p.row===2);
 Object.assign(opponent,{x:blocked?97:91,y:blocked?34:38,vx:0,vy:-1});
 Object.assign(w.ball,{x:95.1,y:34,z:.22,vx:-3,vy:0,vz:-7,owner:null,side:'away',
  flight:{kind:'clearance',side:'away',dir:-1,playerId:opponent.id,origin:{x:102,y:34},point:{x:83,y:34},age:1,travelTime:1.7}});
 const r=S.run(home,away,{...options,previous:w,endMinute:1,captureFrames:true});
 return {r,target,view:t=>FIFOSPitch.spatialFrame({frames:r.frames,fixture:{report:r},ownHome:true},1,t/5,{})};
}
test('first rising bounce is struck once before any dribble pickup and from the swept height',()=>{
 const {r,target,view}=finish(),frame=r.frames[0].find(f=>f.release?.halfVolley),cue=frame.release;
 assert.equal(cue.playerId,target.id);
 const t=frame.step*.1-cue.age-cue.early,land=t-cue.bounce.age;
 assert.ok(cue.bounce.vz>0&&cue.height>.21&&cue.height<.59);
 const event=r.timeline.find(e=>e.halfVolley);
 assert.equal(event.playerId,target.id);assert.equal(event.assistId,null);
 assert.equal(event.origin.height,cue.height*4);
 const pre=view(t-.02),hit=view(t),post=view(t+.02);
 assert.equal(hit.release.age,0);
 assert.ok(Math.abs(hit.ball.height/4-cue.height)<1e-6);
 assert.equal(pre.ball.carrierId,null);assert.equal(hit.ball.carrierId,null);assert.equal(post.ball.carrierId,null);
 assert.ok(pre.ball.height<hit.ball.height&&pre.ball.height>0);
 assert.ok(Math.abs(view(land).ball.height)<1e-7);
 assert.ok(Math.abs(view(land).ball.x-cue.bounce.x)<1e-6);
 assert.ok(view(land-.01).ball.height>0&&view(land+.01).ball.height>0);
 for(const size of [.12,.172,.208]){
  const height=at=>{const f=view(at);return visibleBallY(worldFrame(f).ball.worldY,size,f.turfBlend);};
  assert.ok(Math.abs(height(land)-size)<1e-6);
  assert.ok(Math.abs(height(t)-size-cue.height)<1e-6);
  assert.ok(Math.abs(height(t-.00001)-height(t+.00001))<.003);
 }
 assert.ok(!finish(true).r.frames[0].some(f=>f.release?.halfVolley),'a blocked shooting lane never forces a first-time volley');
});
test('bouncing clearance stays loose until the winning player actually reaches it',()=>{
 const opts={...options,seed:'second-ball'};
 const w=S.run(home,away,{...opts,endMinute:0}).world;w.restart=null;
 for(const p of w.players)Object.assign(p,{x:(p.side==='home'?5:54)+p.index*3,y:p.side==='home'?7:61,vx:0,vy:0});
 const picker=w.players.find(p=>p.side==='home'&&p.row===2),rival=w.players.find(p=>p.side!=='home'&&p.row===2),keeper=w.players.find(p=>p.side==='home'&&!p.row);
 Object.assign(picker,{x:41.2,y:33.33,vx:3.8,vy:.6});
 Object.assign(rival,{x:46.85,y:34.7,vx:-4.1,vy:-.85});
 w.ball={x:44,y:34,z:.15,vx:1.5,vy:0,vz:-7,owner:null,side:'home',
  flight:{kind:'clearance',playerId:keeper.id,point:{x:47,y:34},origin:{x:42.5,y:34},side:'home',age:.64}};
 const r=S.run(home,away,{...opts,previous:w,endMinute:1,captureFrames:true});
 const f=r.frames[0].find(f=>f.secondBall?.bounce),cue=f.secondBall,t=f.step*.1-cue.age;
 const view=t=>FIFOSPitch.spatialFrame({frames:r.frames,fixture:{report:r},ownHome:true},1,t/5,{});
 const pre=view(t-.02),hit=view(t),post=view(t+.02);
 assert.equal(pre.ball.carrierId,null);assert.equal(hit.ball.carrierId,cue.id);assert.equal(post.ball.carrierId,cue.id);
 assert.ok(Math.abs(hit.ball.height/4-cue.height)<1e-6);
 assert.ok(Math.abs(pre.ball.height/4-(cue.bounce.age-.02)*(cue.bounce.speed-4.9*(cue.bounce.age-.02)))<1e-6);
 const players=worldFrame(pre).players;
 for(const id of [cue.id,cue.otherId]){
  const pose=secondBallStep(pre.secondBall,players.find(p=>p.id===id),0);
  assert.ok(pose.brace>0&&Number.isFinite(pose.scan));
 }
 assert.equal(secondBallStep(pre.secondBall,{id:'unrelated'},0),null);
});
test('software fallback relief is bounded once, not applied to normal hardware',()=>{
 for(const [width,r] of [[1440,460/1440],[390,.82],[290,.82]]){
  const next=softwareReliefRatio(width,r);
  assert.ok(next<=r&&next>=r*.85-1e-6&&next*width>=Math.min(r*width,252)-1e-6);
 }
});

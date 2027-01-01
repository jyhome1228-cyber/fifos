import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {savePose,attemptPose,gloveInfluence} from '../game/keeper-save.mjs';
import {worldFrame,goalRun,strikeHeading,huddleExchange,celebrationBodyWidth} from '../game/match-3d.mjs';
const require=createRequire(import.meta.url);
for(const name of ['referees','engine','competitions','discipline','fitness','lineup','tactics','season-stats','ratings','ai','spatial-engine','match','live','enhancement','growth','roster','match-view','match-display'])require('../game/'+name+'.js');
const C=globalThis.FIFOSCore,L=globalThis.FIFOSLive,P=globalThis.FIFOSPitch,D=globalThis.FIFOSMatchDisplay;
const league=C.world([require('../data/england-division-1.json')])[0],team=league.teams[0],career=C.createCareer('3D 회귀 검수',league,team.id,'career-3d-regression');
const s=L.create(career,league,'balanced');
assert.equal(s.frames.length,90);
// Quick results skip the playback buffers without changing scores, stats or fitness.
const fast=L.create(career,league,'balanced',true);
assert.equal(fast.frames.length,0);
assert.deepEqual(fast.next,s.next);
const interactive=await L.create(career,league,'balanced',false,true);
assert.deepEqual(interactive.next,s.next);
assert.equal(interactive.frames.length,90);
const kicks=new Set();
for(const [index,packet] of s.frames.entries())for(const sample of packet){
 const r=sample.release;
 if(!r||r.restart||Math.abs(r.age-.1)>1e-6||kicks.has(r.kind))continue;
 // Corner headers can meet the incoming ball between physics ticks.
 const at=(sample.step-1-(r.early||0)/FIFOSSpatial.DT)/packet.at(-1).step;
 const {ball}=P.spatialFrame(s,index+1,at);
 assert.ok(Math.hypot(ball.x-r.x,ball.y-r.y)<1e-6,r.kind+' at contact');
 kicks.add(r.kind);
}
assert.ok(kicks.has('pass')&&kicks.has('shot'),[...kicks].join(','));
const opening=structuredClone(s.frames[0][0].players);
for(const packet of s.frames)assert.ok(packet.at(-1).players.length);
assert.deepEqual(s.frames[0][0].players,opening);
const report=JSON.stringify(s.fixture),frames=s.frames;let samples=0,maxStep=0,previous=null;
for(let n=1;n<=90;n++)for(const q of [0,.25,.5,.75,1]){
 const frame=P.spatialFrame(s,n,q),view=worldFrame(frame);
 assert.equal(frame.assistants.length,2);
 for(const ar of frame.assistants){
  const depth=x=>ar.dir>0?x:1-x;
  const defenders=frame.players.filter(p=>p.dir===-ar.dir).map(p=>depth(p.x)).sort((a,b)=>b-a);
  assert.ok(Math.abs(depth(ar.x)-Math.max(.5,depth(frame.ball.x),defenders[1]))<1e-8);
  assert.ok(ar.y<0||ar.y>1);
  assert.ok(depth(ar.trackX)>=.5&&depth(ar.trackX)<=1);
  assert.ok(Math.abs(ar.speed)<=9.001);
 }
 assert.equal(view.players.length,frame.players.length);
 assert.equal(new Set(view.players.map(p=>p.id)).size,frame.players.length);
 for(let i=0;i<view.players.length;i++){const a=frame.players[i],b=view.players[i];assert.equal(b.worldX,(a.x-.5)*105);assert.equal(b.worldZ,(a.y-.5)*68);assert.ok(Number.isFinite(b.speed));if(previous){const p=previous.players.find(p=>p.id===b.id);if(p)maxStep=Math.max(maxStep,Math.hypot(b.worldX-p.worldX,b.worldZ-p.worldZ));}}
 assert.equal(view.ball.worldX,(frame.ball.x-.5)*105);assert.equal(view.ball.worldZ,(frame.ball.y-.5)*68);assert.ok(Number.isFinite(view.ball.worldY)&&view.ball.worldY>=.11);
 previous=view;samples++;
}
// Check the actual career saves, including the collision sample before
// a catch snaps the ball to its owner or a parry starts another flight.
// One match can finish without a parry to one side. Keep all the
// contact checks and use independent fixtures to cover both dives.
function verifySaves(s){
 const saves=s.fixture.report.timeline.filter(e=>e.type==='save');
 for(const e of saves){
  assert.ok(Number.isFinite(e.contact?.height));
  const t=D.viewClock(s,e.minute,e.at),hit=D.keeperContact(s,e.minute,t);
  assert.ok(e.contact.reaction>0&&e.contact.reaction<=.56);
  assert.notEqual(D.keeperContact(s,e.minute,t-(e.contact.reaction+.01)/5)?.event,e);
  assert.equal(hit.event,e);assert.equal(hit.seconds,0);
  const frame=worldFrame(P.spatialFrame(s,e.minute,e.at));
  const p=frame.players.find(p=>p.id===e.keeperId);
  assert.equal(p.position,'GK');
  assert.ok(Math.hypot(frame.ball.worldX-(e.end.x-.5)*105,frame.ball.worldZ-(e.end.y-.5)*68)<1e-5);
  if(e.contact.gather)gathers++;
  if(e.contact.parry)parries++;else catches++;
  for(const scale of [1.10,1.20,1.44]){
   if(e.contact.reaction){
    // A high chip uses the catch/punch clip, which only occupies a
    // 550 ms lead-in even when the keeper reads the shot earlier.
    if(e.contact.claim)assert.equal(savePose({...hit,seconds:-.551},p,scale),null);
    const ready=savePose({...hit,seconds:e.contact.claim?-.55:-e.contact.reaction-.001},p,scale);
    assert.equal(ready.weight,0);
    assert.equal(Math.hypot(ready.offsetX,ready.offsetZ),0);
   }
   const at=savePose(hit,p,scale);if(!at.gather)sides.add(at.kind);
   assert.ok(at.kind===2||at.kind===3);
   assert.equal(at.weight,1);
   assert.equal(gloveInfluence(at,true),1);
   assert.equal(gloveInfluence({...at,seconds:.3},true),e.contact.parry?0:1);
   assert.equal(gloveInfluence({...at,seconds:.3},false),0);
   if(e.contact.claim){
    assert.ok(at.claim&&at.gather&&e.contact.height>1.72);
    assert.equal(at.parry,e.contact.parry);
    assert.equal(at.time,0);
    assert.equal(at.roll,0);
    assert.ok(at.lift>=0&&at.lift<=.8);
    assert.ok(Math.hypot(at.offsetX,at.offsetZ)<=.580001);
    assert.equal(at.point.y,e.contact.height);
    assert.ok(Math.abs(at.point.x-frame.ball.worldX)<1e-5);
    assert.ok(Math.abs(at.point.z-frame.ball.worldZ)<1e-5);
    const release=at.parry?.68:e.contact.hold-.34+.12;
    assert.ok(savePose({...hit,seconds:release-.001},p,scale).weight<.001);
    assert.equal(savePose({...hit,seconds:release},p,scale),null);
    continue;
   }
   if(e.contact.smother){
    // A forward smother has its own contact clock. It returns control
    // to the standing carry when the goalkeeper gets back to his feet.
    assert.ok(at.smother&&at.gather&&!at.parry);
    assert.equal(at.time,0);assert.equal(at.age,0);
    assert.equal(at.offsetX,0);assert.equal(at.offsetZ,0);
    assert.equal(at.lift,0);assert.equal(at.roll,0);
    assert.ok(Math.abs(at.yaw-p.dir*Math.PI/2)<=.641);
    assert.equal(at.point.y,e.contact.height);
    assert.ok(Math.abs(at.point.x-frame.ball.worldX)<1e-5);
    assert.ok(Math.abs(at.point.z-frame.ball.worldZ)<1e-5);
    assert.ok(savePose({...hit,seconds:e.contact.smother-.04},p,scale).weight<.15);
    assert.equal(savePose({...hit,seconds:e.contact.smother},p,scale),null);
    continue;
   }
   assert.equal(at.time,.333);
   if(e.contact.gather){
    assert.ok(at.gather&&at.crouch>0&&at.crouch<=1);
    assert.equal(at.roll,0);assert.equal(at.lift,0);
    assert.ok(Math.abs(at.yaw-p.dir*Math.PI/2)<=.521);
    assert.ok(Math.abs(at.offsetZ)<.27);
    assert.equal(savePose({...hit,seconds:1.13},p,scale).crouch,0);
   }else{
    const side=at.kind===2?-1:1;
    // Wrist location measured in the player's local frame at peak extension.
    const across=scale*(side*1.18*Math.cos(at.roll)-1.23*Math.sin(at.roll)),forward=.27*scale;
    const x=p.worldX+at.offsetX+across*Math.cos(at.yaw)+forward*Math.sin(at.yaw);
    const z=p.worldZ+at.offsetZ-across*Math.sin(at.yaw)+forward*Math.cos(at.yaw);
    const y=at.lift+scale*(side*1.18*Math.sin(at.roll)+1.23*Math.cos(at.roll));
    assert.ok(Math.hypot(x-at.point.x,y-at.point.y,z-at.point.z)<.16);
   }
   for(const seconds of [-.76,e.contact.rise?e.contact.rise+.53:1.58]){
    const a=savePose({...hit,seconds},p,scale);
    assert.equal(a.weight,0);assert.ok(Math.abs(a.roll)+Math.abs(a.offsetX)+Math.abs(a.offsetZ)+a.lift<1e-8);
   }
  }
 }
}
let catches=0,parries=0,gathers=0;
const sides=new Set();
verifySaves(s);
for(let i=1;i<=4&&(!catches||!parries||sides.size<2);i++){
 const club=league.teams[i];
 verifySaves(L.create(C.createCareer('3D 회귀 검수',league,club.id,'career-3d-saves-'+i),league,'balanced'));
}
assert.ok(catches>0&&parries>0&&sides.size===2);
console.log('Keeper contacts verified:',gathers,'central saves',catches,'catches,',parries,'parries on both sides.');
for(const dir of [-1,1])for(const side of [-1,1]){
 const event={type:"goal",minute:4,at:.7,keeperId:9,end:{x:0,y:.54},attempt:{lead:.27,elapsed:.06,reach:.83,side}};
 const mock={fixture:{report:{timeline:[event]}},frames:s.frames};
 const clock=D.viewClock(mock,4,.7);
 assert.equal(D.keeperContact(mock,4,clock-.34/5),null);
 const action=D.keeperContact(mock,4,clock);
 assert.equal(action.event,event);
 const pose=attemptPose(action,{dir},1);
 assert.ok(pose.attempt&&pose.weight>0&&pose.offsetZ*side>0&&!pose.point);
 assert.equal(attemptPose(action,{dir},1,1.5).weight,0);
 assert.equal(D.keeperContact(mock,4,clock+.01),null);
}
// No reciprocal reach can occur at the same time, even with the
// offset between left/right huddle partners.
for(const slot of [1,2])for(let i=0;i<=400;i++){
 const {arriving,reply}=huddleExchange(i/100,slot);
 assert.ok(arriving>=0&&arriving<=1&&reply>=0&&reply<=1);
 assert.equal(arriving*reply,0,'reciprocal hands alternate rather than intersect');
}
assert.ok(huddleExchange(2.06,1).arriving>.95);
assert.ok(huddleExchange(2.82,1).reply>.95);
const goals=s.fixture.report.timeline.filter(e=>e.type==='goal');
for(const e of goals){
 const m=P.spatialFrame(s,e.minute,e.at),display=worldFrame(m);
 assert.ok(Math.abs(display.ball.worldX-(e.end.x-.5)*105)<1e-5);
 assert.ok(Math.abs(display.ball.worldZ-(e.end.y-.5)*68)<1e-5);
 assert.equal(m.restart,null);
 const scorer=goalRun(display,{event:e,elapsedMs:1350});
 assert.equal(scorer.id,e.playerId);assert.equal(scorer.cheer,2);
 assert.equal(scorer.cheerSlot,0);
 const slots=display.players.filter(p=>p.cheer).map(p=>p.cheerSlot).sort();
 assert.deepEqual(slots,[0,1,2,3].slice(0,slots.length));
 assert.ok(Math.abs(display.ball.worldX)>52.5);
 assert.ok(display.players.filter(p=>p.cheer).length>1);
}
// Stress the display-only huddle with unusually dense groups and three
// different body proportions, without touching the simulated XI.
for(const profile of [{heightCm:158,weightKg:52},{heightCm:179,weightKg:74},{heightCm:203,weightKg:105}]){
 const size=celebrationBodyWidth({profile});assert.ok(size>=.84&&size<=1.26);
 for(let elapsedMs=1600;elapsedMs<=3350;elapsedMs+=50){
  const players=Array.from({length:22},(_,i)=>({id:'P'+i,side:i<11?'home':'away',position:i===10||i===21?'GK':'ST',number:i+1,profile,worldX:40+(i<4?.05*i:((i%5)-2)*.22),worldZ:i<4?.1*i:(i%7-3)*.27,vx:0,vy:0,speed:0}));
  const snap={players,ball:{worldX:52.5,worldY:.5,worldZ:0}};
  const e={type:'goal',minute:13,playerId:'P0',side:'home',end:{x:1,y:.5,height:2}};
  goalRun(snap,{event:e,elapsedMs});
  const group=players.filter(p=>p.cheer);
  assert.equal(group.length,4);
  for(const p of group){
   assert.ok(p.huddleObstacles.every(q=>q.id!==p.id));
   for(const q of group)if(q!==p){
    const gap=Math.hypot(p.worldX-q.worldX,p.worldZ-q.worldZ)/((p.huddleWidth+q.huddleWidth)*.5);
    assert.ok(gap>.82,'body-scaled crowd clearance '+gap);
   }
  }
 }
}
console.log('PASS: 108 crowded huddle samples across three body proportions');
function checkRestart(model,side){
 assert.equal(model.restart?.kind,"kickoff");
 assert.equal(model.ball.x,.5);assert.equal(model.ball.y,.5);
 assert.equal(model.ball.side,side);
 const taker=model.players.find(p=>p.id===model.restart.takerId);
 assert.equal(taker?.side,side);
 for(const p of model.players){
  assert.ok((p.x-.5)*p.dir<=0,"must form up on own side");
  const separation=Math.hypot((p.x-.5)*105,(p.y-.5)*68);
  if(p.side!==side)assert.ok(separation>=9.15);
  if(p===taker)assert.ok(separation<=1);
 }
}
checkRestart(P.spatialFrame(s,1,0),'home');
checkRestart(P.spatialFrame(s,46,0),'away');
for(const goal of goals){
 if(goal.at>.99998)continue;
 const setup=P.spatialFrame(s,goal.minute,goal.at+.00001);
 checkRestart(setup,goal.side==='home'?'away':'home');
 const atGoal=P.spatialFrame(s,goal.minute,goal.at);
 const before=atGoal.players.find(p=>p.id===goal.playerId);
 assert.ok(Math.abs(before.x-.5)>.16,"scorer must stay in attack until the celebration ends");
}
const strikes=new Set();
for(const packet of s.frames){
 for(const sample of packet)if(sample.release){
  const kick=sample.release,heading=strikeHeading(kick.yaw+Math.PI,{...kick,age:0});
  if(kick.sidePass){
   // The inside boot sends the ball across the stride. The hips must
   // open toward the target without rotating the runner off that line.
   const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
   const run=kick.sidePass.runYaw,open=delta(run,heading),turn=delta(run,kick.yaw);
   assert.equal(kick.kind,'pass');
   assert.ok(open*turn>0&&Math.abs(open)<=.380001);
   assert.ok(Math.abs(delta(heading,kick.yaw))>.45);
   assert.equal(kick.foot,turn>0?'R':'L');
  }else if(kick.passSkill==="heel"){
   // At a backheel the player faces away from the outgoing ball.
   // Check both an already aligned stance and an incoming turn.
   assert.equal(kick.kind,"pass");
   assert.ok(Math.cos(heading-kick.yaw)<-.999);
   assert.ok(Math.cos(strikeHeading(kick.yaw,{...kick,age:0})-kick.yaw)<-.999);
  }else assert.ok(Math.cos(heading-kick.yaw)>.999);
  if(kick.kind==="shot"&&!kick.header){
   const stride=kick.yaw+.85;
   const facing=age=>strikeHeading(stride,{...kick,age});
   assert.ok(Math.abs(facing(.16)-kick.yaw)<1e-6);
   assert.ok(Math.abs(facing(.56)-stride)<1e-6);
   assert.ok(facing(.45)>facing(.35));
  }
  strikes.add(kick.kind);
 }
}
assert.ok(strikes.has('pass')&&strikes.has('shot'));
console.log('Checked contact direction for',Array.from(strikes),'and goal line crossings:',goals.length);

import {buildFor} from '../game/player-shape.mjs';
assert.ok(buildFor({id:'a',heightCm:193,weightKg:88}).scale>buildFor({id:'b',heightCm:166,weightKg:60}).scale);
assert.ok(buildFor({id:'a',heightCm:180,weightKg:86}).width>buildFor({id:'a',heightCm:180,weightKg:68}).width);
let outs=0,ground=0,throws=0;
for(const e of s.fixture.report.timeline){
 if(e.type!=='miss'||e.blocked||![0,1].includes(e.end?.x))continue;
 const m=P.spatialFrame(s,e.minute,e.at),next=P.spatialFrame(s,e.minute,e.at+.000001);
 assert.ok(Math.hypot(m.ball.x-e.end.x,m.ball.y-e.end.y)<1e-6);
 assert.ok(Math.abs(next.ball.x-m.ball.x)*105<.01);
 outs++;
}
for(const packet of s.frames)for(let i=1;i<packet.length;i++){
 const a=packet[i-1],b=packet[i],kind=a.restart?.kind;
 if(kind!=='goalkick'&&kind!=='throw')continue;
 assert.equal(a.ball.carrierId,null);
 if(b.restart)continue;
 assert.equal(b.release?.restart,kind);
 assert.equal(b.ball.carrierId,null);
 if(kind==='throw'){assert.ok(b.ball.height>=8);throws++;}
 else{
  assert.equal(b.release.x,a.restart.x);assert.equal(b.release.y,a.restart.y);
  assert.equal(a.ball.height,0);ground++;
 }
}
assert.ok(outs&&ground);
console.log('Wide shots, goal kicks and throws checked:',outs,ground,throws);
let flatDraws=[],threeDraws=[],status=[],camera='',destroyed=0,failCallback;
const mount=P.mount;
P.mount=()=>({drawModel(s,model){flatDraws.push(model)},destroy(){destroyed++}});
const host={hidden:false,dataset:{}},canvas={style:{}},fakeRenderer={mount:async (h,opts)=>{failCallback=opts.onError;return {draw(model){threeDraws.push(model)},setCamera(v){camera=v},destroy(){destroyed++},metrics(){return {fps:28}}};}};
const settle=()=>new Promise(resolve=>setImmediate(resolve));
// The renderer can reacquire a Web Lock asynchronously after a display
// switch, particularly on Node releases that implement navigator.locks.
// Wait for the same ready signal the production UI uses.
const wait3d=async()=>{
 for(let n=0;n<600&&host.dataset.active!=='true';n++)await new Promise(r=>setTimeout(r,10));
 assert.equal(host.dataset.active,'true','3D renderer ready');
};
try{
 const display=D.mount(canvas,host,()=>{},(mode,message)=>status.push([mode,message]),async()=>fakeRenderer);
 s.minute=12;s.spatialProgress=.6;s.paused=true;
 display.spatial(s,12,.6);
 const expected=flatDraws.at(-1);
 display.setMode('3d');await wait3d();assert.equal(host.dataset.active,'true');assert.equal(canvas.style.visibility,'hidden');assert.deepEqual(threeDraws.at(-1),expected);
 display.setCamera('broadcast');assert.equal(camera,'broadcast');
 display.setMode('2d');assert.equal(host.hidden,true);assert.deepEqual(flatDraws.at(-1),expected);
 display.setMode('3d');await wait3d();assert.deepEqual(threeDraws.at(-1),expected);
 // Same clock, but second-half kickoff is a new engine sample.
 display.spatial(s,45,1,true);display.spatial(s,46,0,true);
 assert.equal(threeDraws.at(-1).minute,46);
 assert.equal(JSON.stringify(s.fixture),report);assert.equal(s.frames,frames);
 // Live tactical instructions change the one engine, not the display.
 s.minute=45;s.paused=true;const tactic=Object.keys(FIFOSMatch.TACTICS).find(x=>x!=='balanced');
 L.setTactics(s,tactic,s.detail);assert.equal(s.tactic,tactic);
 display.spatial(s,45,1,true);const changed=threeDraws.at(-1);display.setMode('2d');assert.deepEqual(flatDraws.at(-1),changed);
 display.setMode('3d');await wait3d();
 failCallback(Error('mock context loss'));assert.equal(host.hidden,true);assert.equal(canvas.style.visibility,'visible');assert.match(status.at(-1)[1],/2D/);
 assert.deepEqual(flatDraws.at(-1),changed);
 display.destroy();assert.ok(destroyed>=2);
 // A match still has only one final report and one save path.
 L.finish(s);const result=L.forStorage(s).fixtures.find(f=>f.round===career.round&&(f.home===career.clubId||f.away===career.clubId));
 assert.equal(result.homeGoals,s.fixture.homeGoals);assert.equal(result.awayGoals,s.fixture.awayGoals);L.snapshot(result,90);
 // Cancel an asynchronous model load without restoring a stale view.
 let release;const asyncModule=new Promise(resolve=>release=resolve);
 const second=D.mount({style:{}},{hidden:false,dataset:{}},()=>{},()=>{},()=>asyncModule);
 second.spatial(s,90,1);second.setMode('3d');second.setMode('2d');release(fakeRenderer);await settle();second.destroy();
}finally{P.mount=mount;}
console.log('PASS career 2D/3D common frames:',samples,'samples; 90-minute engine, identical renderer inputs, tactics, fallback, async cancellation and final report.');

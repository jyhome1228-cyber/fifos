import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {THREE as T,GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {celebratePose,resetCelebration} from '../game/celebration-pose.mjs';
import {appealPose,resetDuel} from '../game/duel-pose.mjs';
import {goalRun,worldFrame,protestCue} from '../game/match-3d.mjs';

const require=createRequire(import.meta.url);
for(const name of ['referees','engine','competitions','discipline','fitness','lineup','tactics','season-stats','ratings','ai','match','spatial-engine','live','roster','match-view','penalty-sequence'])require('../game/'+name+'.js');
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require('../data/england-division-1.json')])[0].teams;
const gap=(p,q)=>Math.hypot(105*(p.x-q.x),68*(p.y-q.y));
const player=(frame,id)=>frame.players.find(p=>p.id===id);
const view=(s,step)=>FIFOSPitch.spatialFrame(s,1,step/S.STEPS,{});
function fixture(x){
 const opts={seed:'appeal-9',homeDetails:FIFOSTactics.normalize(),awayDetails:FIFOSTactics.normalize(),homeTactic:'balanced',awayTactic:'balanced'};
 const w=S.run(home,away,{...opts,endMinute:0}).world;
 const victim=w.players.find(p=>p.row===1&&p.side==='home');
 const offender=w.players.find(p=>p.row===1&&p.side==='away');
 // Give the referee a genuine lateral challenge. The midfield brush is
 // lighter so the player can stay up, while the two attacking fouls trip him.
 Object.assign(victim,{x,y:28,vx:x===56?2:3.4,vy:0,hold:.22,tx:x+5,ty:28,think:1});
 const vx=x===56?-.9:-2;
 Object.assign(offender,{x:x+.8,y:29.1,vx,vy:-2,tx:x+.8+vx,ty:27.1,think:1});
 Object.assign(w.ball,{x:x+.75,y:28,owner:victim.id,side:'home'});w.restart=null;
 const ref=w.official={x:x===97?85:52.5+(x-52.5)*.79-4,y:x===97?26:31+5*Math.tanh(((x-52.5)*.79-4)/16),vx:0,vy:0,burst:6};
 const [runner,second]=w.players.filter(p=>p.side==="away"&&p.row===2);
 Object.assign(runner,{x:ref.x-6.5,y:ref.y-1,vx:3,vy:0});
 Object.assign(second,{x:ref.x-3,y:ref.y+7,vx:1,vy:-2});
 const rng=FIFOSMatch.rng;
 try{
  FIFOSMatch.rng=seed=>{const seq=[0,.85,0],original=rng(seed);return ()=>seq.length?seq.shift():original()};
  const report=S.run(home,away,{...opts,captureFrames:true,previous:w,endMinute:1});
  return {frames:report.frames,team:home,opponent:away,ownHome:true,fixture:{report}};
 }finally{FIFOSMatch.rng=rng}
}

for(const x of [56,82,97])test('whistle to restart at x='+x+' uses real strides and keeps the contact pair clear',()=>{
 const s=fixture(x),frames=s.frames[0];
 const e=s.fixture.report.decisions.find(e=>e.type===(x===97?'penalty':'freekick'));
 assert.ok(e);
 const records=frames.filter(f=>f.protest),first=records[0],last=records.at(-1),ids=first.protest.ids;
 assert.equal(first.step,Math.round(e.at*S.STEPS));
 assert.equal(first.challenge.fall,x!==56);
 assert.equal(ids.length,x===97?2:1);
 assert.ok(!view(s,first.step-.2).protest);
 assert.ok(!view(s,last.step+2).protest);
 const half=view(s,first.step+4.5);
 assert.ok(Math.abs(half.protest.age-.45)<1e-6);
 for(const id of ids){
  assert.ok(player(first,id).row&&player(first,id).side!==e.side);
  assert.ok(![e.offenderId,e.victimId,e.playerId].includes(id));
  assert.ok(protestCue(half,player(half,id),half.challenge));
  assert.ok(gap(player(last,id),last.official)<gap(player(first,id),first.official)-1);
  let prev=player(first,id);
  for(const f of records){
   const p=player(f,id);
   assert.deepEqual(f.protest.ids,ids);
   assert.ok(!f.restart?.wall?.includes(id));
   assert.ok(gap(prev,p)<1.6&&gap(p,f.official)>1,'bounded run and stop clear of official');
   prev=p;
  }
 }
 if(x===82)assert.equal(frames.find(f=>f.restart?.wall).restart.wall.length,4);
});

test('PK collection continues the same appeal, releases it, and rejoins the run-up',()=>{
 const s=fixture(97),P=FIFOSPenalty,e=s.fixture.report.decisions.find(e=>e.type==='penalty');
 const pending=P.locate(s,e),scene=P.create(s,pending),ids=scene.protest.ids;
 let prev=P.sample(scene);
 assert.deepEqual(prev.protest.ids,ids);
 do{
  P.advance(scene,20);
  const next=P.sample(scene);
  for(const id of ids){
   const p=player(next,id);
   assert.ok(gap(p,player(prev,id))<.15);
   assert.ok(gap(p,next.official)>.95);
  }
  prev=next;
 }while(scene.elapsedMs<scene.durationMs);
 assert.ok(!prev.protest);
 const resumed=P.run(scene,view(s,pending.progress*S.STEPS),pending.progress,S.STEPS);
 assert.ok(!resumed.protest);
 for(const id of ids)assert.ok(gap(player(resumed,id),player(prev,id))<.01);
});

// Measure the right palm and both feet on the production skeleton.
test('beaten defenders raise their right hands and the referee gesture preserves the stride',async()=>{
 const asset=name=>readFileSync(new URL('../game/3d-test/assets/player-03'+name,import.meta.url));
 const bytes=asset('.glb'),end=20+bytes.readUInt32LE(12),data=JSON.parse(bytes.toString('utf8',20,end));
 for(const mesh of data.meshes)for(const primitive of mesh.primitives)delete primitive.material;
 bytes.fill(32,20,end).write(JSON.stringify(data),20);
 const {scene:avatar}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
 const {constants,clips}=JSON.parse(asset('-gaits.json'));
 for(const [name,prop,...rest] of [...constants,...clips.Jog.tracks]){
  const b=avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(name)),values=rest.at(-1);
  if(prop==='rotation')b.quaternion.fromArray(values).normalize();
  else b[prop==='translation'?'position':'scale'].fromArray(values);
 }
 const slot={root:new T.Group(),avatar};slot.root.add(avatar);
 const at=n=>avatar.getObjectByName(n).getWorldPosition(new T.Vector3());
 for(const dir of [1,-1]){
  slot.root.rotation.y=dir*Math.PI/2;
  const footL=at('footL'),footR=at('footR'),hand=at('handR');
  const model={ball:{x:dir>0?1:0,y:.5},players:['ST','CB','LB','GK','CM'].map((position,i)=>({
   id:i+1,number:i+1,position,row:i===3?0:1,side:i?'away':'home',vx:.01,vy:.01,
   x:.5+dir*[.39,.41,.35,.47,.1][i],y:.5}))};
  const event={side:'home',playerId:1,end:{...model.ball,height:3}};
  const make=(restart,reduce=false)=>{
   const snap=worldFrame(model);
   goalRun(snap,{event:{...event,restart},style:'wings',elapsedMs:800},reduce);
   return snap.players.filter(p=>p.offsideAppeal);
  };
  const [marker,cover]=make();
  assert.deepEqual(make().map(p=>p.id),[2,3]);
  assert.ok(marker.delay<cover.delay);
  assert.deepEqual(make('penalty'),[]);
  assert.deepEqual(make('freekick'),[]);
  assert.deepEqual(make(null,true),[]);
  celebratePose(slot,.80,false,marker);
  assert.ok(at('handR').y>at('head').y+.19&&at('handL').y<at('head').y);
  assert.ok(footL.distanceTo(at('footL'))<.001&&footR.distanceTo(at('footR'))<.001);
  resetCelebration(slot);
  assert.ok(hand.distanceTo(at('handR'))<.001);
  const cue=protestCue({protest:{ids:[marker.id],age:.68,duration:1.5,penalty:true}},marker);
  appealPose(slot,cue,slot.root.rotation.y,{x:.5+dir*.45,y:.5},marker);
  assert.ok(hand.distanceTo(at('handR'))>.3);
  assert.ok(footL.distanceTo(at('footL'))<.001&&footR.distanceTo(at('footR'))<.001);
  resetDuel(slot);
  assert.ok(hand.distanceTo(at('handR'))<.001);
 }
});

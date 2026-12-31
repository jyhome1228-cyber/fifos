'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const m of ['referees','engine','competitions','discipline','fitness','lineup','tactics','season-stats','ratings','ai','match','spatial-engine','live','roster','match-view'])require('../game/'+m+'.js');
const S=FIFOSSpatial,[a,b]=FIFOSCore.world([require('../data/england-division-1.json')])[0].teams;
const detail=FIFOSTactics.normalize();
const opts={seed:'trick-footwork',homeDetails:detail,awayDetails:detail,homeTactic:'balanced',awayTactic:'balanced'};
function setup(skill,dir,attempt=0,shotLane=false){
 const [home,away]=structuredClone([a,b]);
 const w=S.run(home,away,{...opts,endMinute:0}).world;
 w.time=2+attempt*.3;w.restart=null;
 const p=w.players.find(p=>p.dir===dir&&p.row===3);
 const q=w.players.find(p=>p.dir!==dir&&p.row===1);
 const x=v=>dir===1?v:105-v,y=v=>dir===1?v:68-v;
 function put(p,px,py,vx=0,vy=0){
  Object.assign(p,{x:x(px),y:y(py),tx:x(px+vx),ty:y(py+vy),vx:vx*dir,vy:vy*dir,think:1.6});
 }
 for(const o of w.players)put(o,o.dir===dir?5+o.index*2:100-o.index*2,9+o.index*4);
 const sheet=(dir>0?home:away).players.find(s=>s.id===p.id);
 sheet.matchSkills=[skill];Object.assign(sheet.stats,{pace:86,dribbling:90,physical:82});
 const sx=shotLane?81:52,sy=shotLane?29:13;
 put(p,sx,sy,3.55);p.hold=.4;
 put(q,sx+(skill==='rainbow'?5.6:skill==='shield'?-.65:4.3),sy+(skill==='shield'?1.2:.1));
 Object.assign(w.ball,{owner:p.id,x:x(sx+.6),y:y(sy),side:p.side,z:0});
 return {home,away,w,p,q};
}
const play=({home,away,w},captureFrames=true)=>S.run(home,away,{...opts,captureFrames,endMinute:1,previous:w});
const keys=['bodyFeint','feint','elastico','doubleTouch','roulette','rainbow','nutmeg','sprint','shield','touch'];
test('a sold step, shoulder or checked shot puts the marker into the wrong lane before the opposite burst',()=>{
 for(const key of ['feint','bodyFeint','shot'])for(const dir of [1,-1]){
  const shot=key==='shot';
  let fooled=false,held=false;
  for(let n=0;n<18&&!(fooled&&held);n++){
   const g=setup(shot?'bodyFeint':key,dir,n,shot),run=play(g),seq=run.frames[0];
   const runner=f=>f.players.find(p=>p.id===g.p.id),marker=f=>f.players.find(p=>p.id===g.q.id);
   const d=runner(seq[1]).duel;
   if(d?.kind!=='feint'||!!d.fakeFoot!==shot||!!d.shoulder!==(key==='bodyFeint'))continue;
   const frames=seq.slice(1,6);
   if(!frames.every(f=>f.ball.carrierId===g.p.id))continue;
   const check=frames.find(f=>f.recovery?.runner===g.p.id)?.recovery;
   if(!check){held=true;continue;}
   assert.equal(check.id,g.q.id);
   assert.equal(check.decoy,key);
   const side=dir*d.exit;
   assert.equal(check.exit,side);
   assert.ok(runner(seq[1]).vy*side<0);
   assert.ok(frames.some(f=>runner(f).duel?.burstAge>=0&&runner(f).vy*side>0));
   assert.ok(frames.some(f=>(marker(f).y-marker(seq[0]).y)*side*S.H<-.48));
   assert.ok(frames.some(f=>marker(f).vy*side<0&&runner(f).vy*side>0));
   if(shot){
    // The fake keeps the ball in play and must not also trigger the
    // trained shoulder animation or animate a second kick at impact.
    assert.ok(frames.every(f=>!f.trail?.shot&&!f.motions?.some(m=>m.id===g.p.id&&['bodyFeint','feint'].includes(m.key))));
    const lead=f=>(f.ball.x-runner(f).x)*S.W*dir;
    assert.ok(lead(seq[1])>lead(seq[3])+.15&&lead(seq[4])>lead(seq[3])+.15);
    assert.ok((seq[4].ball.y-runner(seq[4]).y)*side*S.H>.35);
   }
   assert.deepEqual(play(g,false).world.ball,run.world.ball);
   fooled=true;
  }
  assert.ok(fooled&&held,key+' has both a wrong step and a correct read, direction '+dir);
 }
});
test('a take-on emits one trained-skill activation and keeps the recorded ball deterministic',()=>{
 for(const key of ['bodyFeint','feint','elastico','doubleTouch','roulette','shield'])for(const dir of [1,-1]){
  let exercised=false;
  for(let n=0;n<10&&!exercised;n++){
   const g=setup(key,dir,n),run=play(g);
   const seq=run.frames[0].filter(f=>f.motions?.some(m=>m.id===g.p.id&&m.key===key));
   if(seq.length<3)continue;
   const events=run.teamMetrics[0].activations.filter(([id,k])=>id===g.p.id&&k===key);
   assert.equal(events.length,1,key);
   assert.ok(seq.some(f=>f.ball.carrierId===g.p.id));
   for(const f of seq){
    if(f.ball.carrierId!==g.p.id)continue;
    const runner=f.players.find(p=>p.id===g.p.id);
    const gap=Math.hypot((f.ball.x-runner.x)*S.W,(f.ball.y-runner.y)*S.H);
    assert.ok(Number.isFinite(gap)&&gap<1.25,key+' in control');
   }
   const fast=play(g,false);
   assert.deepEqual(fast.world.ball,run.world.ball);
   assert.deepEqual(fast.teamMetrics,run.teamMetrics);
   exercised=true;
  }
  assert.ok(exercised,key+' '+dir);
 }
});
for(const key of ['rainbow','nutmeg'])test(key+' is a released touch with a real recovery race in both directions',()=>{
 const directions=new Set(),winners=new Set();
 for(let n=0;n<32&&(directions.size<2||winners.size<2);n++){
  const dir=n%2?1:-1,g=setup(key,dir,n);
  g.p.vx=dir*(2+n%5*.83);g.q.vx=-dir*(n%3)*.92;
  const run=play(g),seq=run.frames[0];
  if(!run.teamMetrics[0].activations.some(([id,k])=>id===g.p.id&&k===key))continue;
  const flight=seq.filter(f=>f.phase===(key==='rainbow'?'레인보우 플릭':'너트메그')&&!f.ball.carrierId);
  if(flight.length<2)continue;
  assert.ok(flight.some(f=>f.motions?.some(c=>c.id===g.p.id&&c.key===key)));
  assert.ok(flight.every(f=>!f.trail?.shot&&!f.trail?.receiver));
  assert.ok((flight.at(-1).ball.x-flight[0].ball.x)*dir>0);
  const peak=Math.max(...flight.map(f=>f.ball.height/4));
  if(key==='rainbow')assert.ok(peak>2&&peak<2.8);
  else assert.equal(peak,0);
  const winner=seq.find(f=>f.step>flight.at(-1).step&&f.ball.carrierId)?.ball.carrierId;
  if(winner===g.p.id||winner===g.q.id)winners.add(winner===g.p.id?'attacker':'defender');
  directions.add(dir);
  assert.deepEqual(play(g,false).world.ball,run.world.ball);
 }
 assert.equal(directions.size,2);
 assert.equal(winners.size,2);
});
test('open wing sprint uses the extended touch and cannot trigger an unrelated feint bonus',()=>{
 const g=setup('sprint',1);
 g.p.vx=4.9;g.p.hold=1.3;g.q.x=88;
 const run=play(g);
 assert.ok(run.frames[0].some(f=>f.players.find(p=>p.id===g.p.id)?.duel?.knockDuration&&
  f.motions?.some(m=>m.id===g.p.id&&m.key==='sprint')));
 const events=run.teamMetrics[0].activations.filter(([id])=>id===g.p.id);
 assert.deepEqual(events.map(e=>e[1]),['sprint']);
});
test('all eleven poses animate Player 03, mirror without drift, and preserve the simulated ball',async()=>{
 const {readFileSync}=require('node:fs'),path=require('node:path');
 const {THREE:T,GLTFLoader}=await import('../game/3d-test/vendor/three-runtime.mjs');
 const {skillDribblePose,resetSkillDribble}=await import('../game/skill-dribbles.mjs');
 // Preserve the production skin and joints. Only omit textures in Node.
 const data=readFileSync(path.resolve(__dirname,'../game/3d-test/assets/player-03.glb'));
 const end=20+data.readUInt32LE(12),model=JSON.parse(data.toString('utf8',20,end));
 for(const mesh of model.meshes)for(const p of mesh.primitives)delete p.material;
 data.fill(32,20,end).write(JSON.stringify(model),20);
 const {scene:avatar}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
 const slot={avatar,phase:.21,root:new T.Group()},p={id:'carrier'};
 slot.root.add(avatar);
 const bones=[avatar];avatar.traverse(b=>{if(b.isBone)bones.push(b);});
 const snapshot=()=>bones.flatMap(b=>b.quaternion.toArray());
 const start=snapshot(),fingerprints=new Set();
 const ball=Object.freeze(new T.Vector3(.13,.11,.4));
 for(const side of [1,-1])for(const key of [...keys,'escape']){
  const cue={id:p.id,key,age:.23,duration:1,side};
  assert.equal(skillDribblePose(slot,cue,p,1,ball),true);
  const pose=snapshot();
  assert.notDeepEqual(pose,start);
  assert.ok(pose.every(Number.isFinite));
  assert.ok(bones.every(b=>Math.abs(b.quaternion.length()-1)<1e-5));
  fingerprints.add(JSON.stringify(pose));
  skillDribblePose(slot,cue,p,1,ball);assert.deepEqual(snapshot(),pose);
  resetSkillDribble(slot);assert.deepEqual(snapshot(),start);
 }
 assert.equal(fingerprints.size,22);
 const gait=require('../game/3d-test/assets/player-03-gaits.json');
 for(const [name,type,...track] of [...gait.constants,...gait.clips.Idle.tracks]){
  const joint=avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(name));
  joint[type==='rotation'?'quaternion':type==='translation'?'position':'scale'].fromArray(track.at(-1));
 }
 const x=name=>avatar.getObjectByName(name).getWorldPosition(new T.Vector3()).x;
 const width=()=>x('handL')-x('handR'),baseline=width();
 for(const side of [1,-1]){
  const boot=side>0?'footL':'footR';
  const outside=x(boot);
  const play=age=>skillDribblePose(slot,{id:p.id,key:'elastico',side,age,duration:1},p,1,
   new T.Vector3(side*(age<.2?.53:-.67),.11,.46));
  play(.18);
  assert.ok((x(boot)-outside)*side>.1,'outside edge must lead the flick');
  assert.ok(width()>baseline+.05,'arms must balance the outside touch');
  play(.39);
  assert.ok((x(boot)-outside)*side<-.1,'same instep hooks across the body');
  resetSkillDribble(slot);
 }
});

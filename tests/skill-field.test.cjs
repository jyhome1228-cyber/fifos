"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const key of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+key+".js");
const S=FIFOSSpatial,detail=FIFOSTactics.normalize();
const [team,opponent]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const options={homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",captureFrames:true};
const pass=["oneTouch","through","lobThrough","cross","outsidePass","noLook","heel","wall"];
const defend=["tackle","aerial","read","block","recover","goalLine"];
const equip=(team,...keys)=>({...team,players:team.players.map(p=>({...p,matchSkills:keys}))});
function route(key){
 const home=equip(team,key),away=opponent;
 const opts={...options,seed:'route0'};
 const w=S.run(home,away,{...opts,endMinute:0}).world;
 const [p,q]=key==='cross'?['RW','ST'].map(n=>w.players.find(p=>p.position===n&&p.side==='home')):w.players.filter(p=>p.side==='home'&&p.row===2);
 const marker=w.players.find(p=>p.side==='away'&&p.row===1);
 w.restart=null;w.time=4;
 for(const a of w.players)Object.assign(a,{x:(a.side==="home"?5:95),y:6+a.index*5.4,vx:0,vy:0});
 const [dx,dy,rv]=({cross:[0,0,0],heel:[-6,3,0],noLook:[5,6,0],through:[16,2,4],lobThrough:[18,3,4],outsidePass:[7,9,0],oneTouch:[12,3,4],wall:[4,4,2]})[key];
 Object.assign(p,{x:51,y:34,vx:3,vy:0,hold:key==='oneTouch'?.18:key==='wall'?.4:1.8,think:2});
 Object.assign(q,{x:51+dx,y:34+dy,vx:rv,vy:0,think:2,tx:80,ty:34+dy});
 Object.assign(marker,key==='lobThrough'?{x:61,y:32}:{x:51.5,y:30.7});
 if(key==='oneTouch'){
  w.runPlan={runner:q.id,owner:p.id,until:w.time+1.5};
  w.lastPass={from:w.players[6].id,to:p.id,time:w.time-.10,side:p.side,wall:false};
 }
 if(key==='cross'){
  Object.assign(p,{x:94,y:15,hold:.38,vx:3,vy:1});
  Object.assign(q,{x:90,y:32,vx:4,vy:0});
  Object.assign(w.players.find(o=>o.side==='away'&&!o.row),{x:103,y:35});
 }
 Object.assign(w.ball,{owner:p.id,x:p.x+.5,y:p.y,side:p.side});
 return S.run(home,away,{...opts,previous:w,endMinute:1});
}
function defense(key,seed='stop-0'){
 const away=equip(opponent,key);
 const w=S.run(team,away,{...options,seed,endMinute:0}).world;
 const p=w.players.find(p=>p.side==='home'&&p.row===2);
 const q=w.players.find(p=>p.side==='away'&&p.row===1);
 w.restart=null;
 for(const a of w.players)Object.assign(a,{x:a.side==="home"?12:94,y:a.side==="home"?6:62,vx:0,vy:0});
 if(key==='aerial'||key==='read'){
  const aerial=key==='aerial';
  Object.assign(q,{x:93,y:34,tx:92,ty:34,think:2});
  Object.assign(w.ball,{x:92,y:34,z:aerial?2.04:0,vx:14,vy:0,vz:aerial?-3:0,owner:null,side:p.side,flight:{
   kind:'pass',loft:aerial,cross:aerial,rolling:!aerial,side:p.side,playerId:p.id,
   origin:{x:76,y:34},point:{x:98,y:34},age:1,travelTime:1.5,receiver:w.players[9].id}});
 }else{
  const chase=key==='recover';
  Object.assign(p,{x:chase?86:52,y:34,hold:.52,vx:3,vy:0});
  Object.assign(q,{x:chase?72:53.3,y:34,vx:chase?5.9:-3,vy:0});
  Object.assign(w.ball,{x:p.x+.65,y:p.y,owner:p.id,side:p.side});
 }
 const r=S.run(team,away,{...options,seed,endMinute:1,previous:w});
 return {r,defender:q};
}
test('a checked reach cannot activate a successful tackle while the attacker evades it',()=>{
 const {r,defender}=defense('tackle');
 const f=r.frames[0][1];
 assert.equal(f.challenge.id,defender.id);
 assert.ok(f.challenge.evade);
 assert.equal(f.ball.carrierId,f.challenge.victim);
 assert.ok(!f.motions?.some(m=>m.id===defender.id&&m.key==='tackle'));
 assert.ok(!r.teamMetrics[0].activations?.some(([id,k])=>id===defender.id&&k==='tackle'));
});
// Keep the decision draw and the two players fixed. Change only the cover
// or the length of the last touch, then mirror the whole approach.
function closeDuel(dir,cover,lead=.65){
 const defending=equip(opponent,"tackle");
 const [home,away]=dir>0?[team,defending]:[defending,team];
 const opt={...options,seed:"stop-0"},w=S.run(home,away,{...opt,endMinute:0}).world;
 const owner=w.players.find(p=>p.dir===dir&&p.row===2);
 const [marker,left,right]=w.players.filter(p=>p.dir!==dir&&p.row===1);
 const put=(p,x,y,v=0)=>Object.assign(p,{x:dir>0?x:S.W-x,y:dir>0?y:S.H-y,vx:v*dir,vy:0});
 w.restart=null;
 for(const p of w.players)put(p,p.dir===dir?12:94,p.dir===dir?6:62);
 put(owner,52,34,3);owner.hold=.52;
 put(marker,53.3,34,-3);
 if(cover.includes(-1))put(left,54.6,32.3);
 if(cover.includes(1))put(right,54.6,35.7);
 Object.assign(w.ball,{x:owner.x+lead*dir,y:owner.y,owner:owner.id,side:owner.side});
 const result=S.run(home,away,{...opt,endMinute:1,previous:w});
 const [,contact,next]=result.frames[0];
 return {owner,marker,contact,next,metrics:result.teamMetrics[0]};
}
for(const dir of [1,-1]){
 test('a close touch escapes to the uncovered shoulder, direction '+dir,()=>{
  for(const side of [-1,1]){
   const {owner,contact,next}=closeDuel(dir,[side]);
   assert.ok(contact.challenge.evade);
   assert.equal(contact.challenge.escapeSide,-dir*side);
   assert.equal(next.ball.carrierId,owner.id);
   assert.ok((next.ball.y-.5)*S.H*contact.challenge.escapeSide>.35);
  }
  assert.ok(!closeDuel(dir,[-1,1]).contact.challenge.evade);
 });
 test('a heavier touch can still be won and credited at first contact, direction '+dir,()=>{
  const {marker,contact,metrics}=closeDuel(dir,[],.93);
  assert.equal(contact.challenge.kind,'tackle');
  assert.equal(contact.ball.carrierId,marker.id);
  assert.ok(metrics.activations.some(([id,k])=>id===marker.id&&k==='tackle'));
 });
}
function stop(key,side,seed,atBoundary=false){
 const h=equip(team,key),a=equip(opponent,key);
 const w=S.run(h,a,{...options,endMinute:0,seed}).world;
 const shooter=w.players.find(p=>p.side===side&&p.row===3);
 const defender=w.players.find(p=>p.side!==side&&p.row===1);
 const dir=shooter.dir,x=v=>dir>0?v:105-v;
 for(const p of w.players)Object.assign(p,{x:x(10+p.index*3),y:p.side===side?8:60,vx:0,vy:0});
 w.restart=null;
 Object.assign(shooter,{x:x(91),y:34});
 Object.assign(defender,{x:x(key==="goalLine"?104.2:99),y:34,think:1.5,tx:x(104.1),ty:34});
 const origin={x:shooter.x,y:34},point={x:x(105),y:34};
 Object.assign(w.ball,{...origin,z:.15,vx:26*dir,vy:0,vz:2.2,owner:null,side,
  flight:{playerId:shooter.id,playerName:shooter.name,origin,point,age:0,kind:"shot",dir,side,xg:.4}});
 if(atBoundary){
  // The shot reached the marker exactly as the previous minute ended.
  w.ball.x=defender.x+.15*dir;
  w.ball.flight.age=.31;
 }
 const r=S.run(h,a,{...options,seed,endMinute:1,previous:w});
 return {r,defender};
}
test('a block at the first instant remains visible to the minute event cursor',()=>{
 const {r,defender}=stop('block','home','line0',true);
 const event=r.timeline[0];
 assert.equal(event.blockerId,defender.id);
 assert.ok(event.at>0&&event.at<1/S.STEPS);
});
function atMotion(r,key){
 const seq=r.frames[0],fr=seq.find(f=>f.motions?.some(m=>m.key===key));
 assert.ok(fr,key+' missing in recorded samples');
 const motion=fr.motions.find(m=>m.key===key);
 const age=pass.includes(key)?.06:.14;
 const step=fr.step+(motion.time-fr.motionClock+age)*10;
 const session={team,opponent,ownHome:true,frames:r.frames,fixture:{report:r}};
 const view=FIFOSPitch.spatialFrame(session,1,step/seq.at(-1).step,{});
 const cue=view.motions?.find(m=>m.id===motion.id&&m.key===key);
 assert.ok(cue&&Math.abs(cue.age-age)<1e-6,key+' interpolation');
 assert.ok(r.teamMetrics[0].activations.some(([id,k])=>id===motion.id&&k===key),key+' activation');
 return {motion:cue,release:view.release?.playerId===cue.id?view.release:null,view,fr};
}

// Reuse the actual swept release or defensive cue on the rig below.
// Positions, ball speed and player skills are inputs. The match chooses
// both the action and the outcome with its regular seeded decisions.
const clips=new Map();
function scenario(key,side='home'){
 const name=key+side;
 if(!clips.has(name)){
  const result=pass.includes(key)?{r:route(key)}:
   key==='goalLine'||key==='block'?stop(key,side,'line0'):
   // The same approach can end in a clean dispossession later in the play.
   key==='tackle'?defense(key,'stop-1'):defense(key);
  clips.set(name,{...result,...atMotion(result.r,key)});
 }
 return clips.get(name);
}
for(const key of pass)test(key+' release, replay and equipped bonus agree',()=>{
 const {r,release,view,motion}=scenario(key);
 assert.equal(release?.kind,'pass');
 assert.equal(release.passSkill,key);
 assert.equal(release.passSide,motion.side);
 assert.ok(Math.abs(release.age-motion.age)<1e-6);
 assert.equal(view.ball.carrierId,null);
 const ball=r.frames[0].filter(f=>f.trail?.x===release.x&&f.trail.y===release.y).map(f=>f.ball);
 assert.ok(ball.length);
 if(key==='lobThrough')assert.ok(release.through&&Math.max(...ball.map(b=>b.height/4))>2.1);
 if(key==='oneTouch')assert.ok(release.quick);
 if(key==='through')assert.ok(release.through&&ball.every(b=>b.height===0)&&ball.at(-1).x>release.x+.1);
 if(key==='heel')assert.ok(ball[0].x<release.x&&release.quick);
 if(key==='cross')assert.ok(release.cross&&release.curl&&ball[0].height>0);
 if(key==='outsidePass'){
  // Compare the recorded flight against the initial straight ray.
  const deviation=ball.map(b=>Math.abs((b.x-release.x)*S.W*Math.cos(release.yaw)-(b.y-release.y)*S.H*Math.sin(release.yaw)));
  assert.ok(Math.max(...deviation)>.25);
 }
});
for(const key of defend)test(key+' appears on the defender who actually played the ball or made the recovery run',()=>{
 const stopping=key==='goalLine'||key==='block';
 for(const side of stopping?['home','away']:['home']){
  const {r,defender,motion,release,view}=scenario(key,side);
  assert.equal(motion.id,defender.id);
  if(key==='tackle'||key==='read')assert.equal(view.ball.carrierId,defender.id);
  if(key==='tackle')assert.equal(view.challenge.id,defender.id);
  if(key==='recover')assert.ok(view.players.find(p=>p.id===defender.id).vx*S.W>4.6);
  if(key==='aerial')assert.ok(release?.aerial&&release.height>1.4&&release.kind==='clearance');
  if(stopping){
   const event=r.timeline[0];
   assert.equal(event.blockerId,defender.id);assert.equal(event.type,'miss');
   assert.equal(event.goalLine,key==='goalLine');
   if(key==='goalLine'){
    assert.equal(release.kind,'clearance');
    assert.ok(release.goalLine);
    assert.ok((view.ball.x-event.end.x)*defender.dir>0);
   }
  }
 }
});
test('Player 03 uses distinct passing and defensive poses with stable replay and no residual joint rotations',async()=>{
 const {readFileSync}=require('node:fs');
 const {THREE:T,GLTFLoader}=await import('../game/3d-test/vendor/three-runtime.mjs');
 const {fieldSkillPose,resetFieldSkill}=await import('../game/skill-field.mjs');
 const {strikeHeading}=await import('../game/match-3d.mjs');
 const bytes=readFileSync(require.resolve('../game/3d-test/assets/player-03.glb'));
 const end=20+bytes.readUInt32LE(12),model=JSON.parse(bytes.toString('utf8',20,end));
 for(const mesh of model.meshes)for(const p of mesh.primitives)delete p.material;
 bytes.fill(32,20,end).write(JSON.stringify(model),20);
 const {scene:avatar}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
 const {constants,clips:gaits}=require('../game/3d-test/assets/player-03-gaits.json');
 for(const [name,property,...track] of [...constants,...gaits.Idle.tracks]){
  const joint=avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(name)),values=track.at(-1);
  if(property==='rotation')joint.quaternion.fromArray(values).normalize();
  else joint[property==='translation'?'position':'scale'].fromArray(values);
 }
 const slot={avatar},bones=[];
 avatar.traverse(b=>{if(b.isBone)bones.push(b)});
 const pose=()=>bones.flatMap(b=>b.quaternion.toArray());
 const start=pose(),distinct=new Set();
 for(const key of [...pass,...defend]){
  const {release,motion,view}=scenario(key);
  const draw=()=>fieldSkillPose(slot,release,motion,release?.foot==='L',!!view.challenge?.slide);
  draw();
  const frame=pose();
  assert.notDeepEqual(frame,start,key);
  assert.ok(frame.every(Number.isFinite)&&bones.every(b=>Math.abs(b.quaternion.length()-1)<1e-5));
  if(key==='heel')assert.ok(Math.cos(strikeHeading(.4,release)-release.yaw)<-.98);
  if(key==='noLook')assert.ok(Math.abs(avatar.getObjectByName('head').rotation.y)>.6);
  distinct.add(JSON.stringify(frame));
  resetFieldSkill(slot);assert.deepEqual(pose(),start);
  draw();assert.deepEqual(pose(),frame,key+' replay');
  resetFieldSkill(slot);
 }
 for(const passSkill of ['short','long','switchPlay']){
  fieldSkillPose(slot,{passSkill,age:.02,passSide:1},null,false,false);
  const frame=pose();
  assert.notDeepEqual(frame,start);
  assert.ok(frame.every(Number.isFinite));
  distinct.add(JSON.stringify(frame));resetFieldSkill(slot);assert.deepEqual(pose(),start);
 }
 assert.equal(distinct.size,17);
 const width=part=>avatar.getObjectByName(part+'L').getWorldPosition(new T.Vector3()).x-
   avatar.getObjectByName(part+'R').getWorldPosition(new T.Vector3()).x;
 const legs=width('foot'),arms=width('hand');
 for(const side of [1,-1]){
  for(const key of ['goalLine','block']){
   fieldSkillPose(slot,null,{key,age:.22,duration:.72,side},false,false);
   assert.ok(width('foot')>legs+.12,'blocking leg must open toward the shot');
   resetFieldSkill(slot);
  }
  for(const passSkill of ['lobThrough','oneTouch','long','cross']){
   const play=age=>fieldSkillPose(slot,{passSkill,age,passSide:side},null,side<0,false);
   play(0);
   const contact=width('hand');
   assert.ok(contact>arms+.05,passSkill+' balance arm folded inward');
   play(.27);
   assert.ok(width('hand')<contact,passSkill+' arm must release as the kick ends');
   resetFieldSkill(slot);
  }
 }
});

"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),{readFileSync}=require("node:fs");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),options={homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",endMinute:1};
function attempt(key,seed,side='home',captureFrames=true,crowded=false,skills=[key],foot,spot=83,flank=-7){
 const opts={...options,seed};
 const w=S.run(home,away,{...opts,endMinute:0}).world;
 w.restart=null;
 const p=w.players.find(q=>q.side===side&&q.position==="ST"),keeper=w.players.find(q=>q.side!==side&&!q.row);
 const d=p.dir,x=n=>d>0?n:S.W-n;
 const profile=t=>({...t,players:t.players.map(r=>r.id===p.id?{...r,matchSkills:skills,preferredFoot:foot??r.preferredFoot}:r)});
 for(const q of w.players)Object.assign(q,{x:30+q.index*3,y:q.side===side?5:63,vx:0,vy:0,think:0});
 Object.assign(keeper,{x:x(key==="chip"?99:103),y:34,vx:key==="chip"?-3*d:0});
 const height={header:2.07,volley:.71,scissorsKick:1.19,bicycle:1.74}[key];
 if(height){
  Object.assign(p,{x:x(94),y:34,vx:2*d,runIn:4,vy:0});
  if(crowded)Object.assign(w.players.find(q=>q.side!==side&&q.row),{x:x(95.23),y:34});
  w.ball={owner:null,side,x:x(94.15),y:33.6,z:height,vx:d,vy:8,vz:-1,flight:{
   kind:"pass",side,playerId:w.players.find(q=>q.id!==p.id&&q.side===side&&q.row).id,origin:{x:x(86),y:14},
   point:{x:x(94.3),y:34},receiver:p.id,age:1,cross:true,loft:true,travelTime:1.1}};
 }else{
  const angle=key==="outsideShot"?7:key==="curl"?flank:0;
  if(!["chip","finish"].includes(key))Object.assign(w.players.find(q=>q.side!==side&&q.row),{x:x(100),y:34+d*angle*.2});
  Object.assign(p,{x:x(["finish","chip"].includes(key)?90:spot),y:34+d*angle,vx:4*d,vy:0,runIn:4,hold:1.6});
  Object.assign(w.ball,{x:p.x+.75*d,y:p.y,owner:p.id,side});
 }
 return S.run(profile(home),profile(away),{...opts,previous:w,captureFrames});
}
const kinds=['header','scissorsKick','bicycle','volley','distance','curl','knuckle','chip','outsideShot','finish'];
for(const key of kinds)test('contact, trajectory and equipped skill agree for '+key,()=>{
 for(const side of ['home','away']){
  let shot,seed,r,hit;
  for(let i=0;i<48;i++){
   seed='strike-'+i;
   r=attempt(key,seed,side);
   hit=r.frames[0].find(f=>f.release?.kind==='shot')?.release;
   shot=r.timeline.find(e=>e.shotSkill===key);
   if(shot&&hit?.shotSkill===key)break;
  }
  assert.ok(shot&&hit?.shotSkill===key,side+' '+key);
  assert.ok(r.teamMetrics[0].activations.some(([id,k])=>hit.playerId===id&&k===key));
  assert.deepEqual(r.timeline,attempt(key,seed,side,false).timeline);
  if(key==='bicycle'||key==='scissorsKick'){
   assert.ok(hit.volley&&hit.fromCross&&!hit.header);
   assert.ok(hit.height>=.78&&hit.height<=1.89);
   assert.ok(!attempt(key,seed,side,true,true).timeline.some(e=>e.shotSkill===key));
  }
  if(key==='outsideShot'){
   // This setup strikes from the runner's right and bends left. The
   // outside edge of the left boot produces the same spin as a right instep.
   assert.equal(Math.sign(hit.curl),side==='home'?1:-1);
   assert.equal(hit.foot,'L');
  }
  if(key==='knuckle'){
   assert.ok(!hit.curl);
   assert.ok(r.frames[0].some(f=>f.trail?.knuckle));
   const points=r.frames[0].filter(f=>f.trail?.shot&&f.trail.x===hit.x).map(f=>f.ball);
   const lateral=points.map(p=>(p.y-hit.y)*68-(p.x-hit.x)*105/Math.tan(hit.yaw));
   assert.ok(lateral.some(x=>x>.035)&&lateral.some(x=>x<-.035),JSON.stringify(lateral));
  }
 }
});
test('open-play curls and distance shots rise from the boot and keep their real arrival height',()=>{
 // Include an 18–20 m strike, a dipping curler and a deliberately low drive.
 for(const [key,spot,seed,low] of [['curl',86,1],['curl',83,1],['distance',85,2],['distance',81,9],['distance',85,0,true]]){
  const r=attempt(key,'strike-'+seed,'home',true,false,[key],undefined,spot);
  const s={frames:r.frames,fixture:{report:r},ownHome:true};
  const f=r.frames[0].find(frame=>frame.release?.kind==='shot'),e=r.timeline[0];
  assert.equal(f.release.shotSkill,key);
  const start=(f.step-10*f.release.age)/S.STEPS;
  const heights=Array.from({length:21},(_,i)=>FIFOSPitch.spatialFrame(s,1,start+(e.at-start)*i/20,{}).ball.height/4);
  const peak=Math.max(...heights);
  assert.ok(Math.abs(heights[0]-f.release.height)<1e-5);
  assert.ok(low?peak<.85:peak>1.3);
  assert.ok(Math.abs(heights.at(-1)-e.end.height/4)<1e-5);
  if(spot===83||spot===81)assert.ok(peak-heights.at(-1)>.05);
 }
});
test('wide finesse bows outward then returns to the same goal chord in both halves and on both flanks',()=>{
 for(const side of ['home','away'])for(const flank of [-7,7]){
  // Include a player who prefers the opposite foot: the actual instep is
  // chosen from the curve, rather than sending the ball toward the centre.
  let found=false;
  for(let i=0;i<48;i++){
   const r=attempt('curl','strike-'+i,side,true,false,['curl'],i%2?'L':'R',83,flank);
   const shot=r.frames[0].find(f=>f.release?.shotSkill==='curl');
   if(!shot)continue;
   const hit=shot.release,dir=side==='home'?1:-1,arc=Math.sign(hit.y-.5);
   if(Math.abs(hit.y-.5)*S.H<=3)continue;
   assert.equal(Math.sign(hit.curl),arc);
   // Positive pitch Y is the right-hand side of a striker facing +X.
   assert.equal(hit.foot,arc*dir>0?'R':'L');
   assert.ok(Math.abs(hit.curl)>=2.2&&Math.abs(hit.curl)<=4.8,JSON.stringify(hit));
   const samples=r.frames[0].filter(f=>f.trail?.shot&&f.trail.x===hit.x&&f.trail.y===hit.y);
   const offsets=samples.map(f=>{
    const u=(f.ball.x-hit.x)/(f.trail.goalX-hit.x);
    const chord=hit.y*S.H+(f.ball.x-hit.x)*S.W/Math.tan(hit.yaw);
    const actual=f.ball.y*S.H-chord;
    const expected=hit.curl*4*u*(1-u)*(.82+.36*u);
    return {u,actual,expected};
   }).filter(x=>x.u>.08&&x.u<.95);
   if(offsets.length<2)continue; // a very early block does not show the arc
   assert.ok(offsets.every(x=>Math.abs(x.actual-x.expected)<.06),JSON.stringify(offsets));
   assert.ok(offsets.some(x=>x.actual*arc>1.3),JSON.stringify(offsets));
   const e=r.timeline.find(e=>e.playerId===hit.playerId&&e.shotSkill==='curl');
   if(e&&Math.abs(e.end.x-(dir>0?1:0))<1e-6){
    const chord=hit.y*S.H+(e.end.x-hit.x)*S.W/Math.tan(hit.yaw);
    assert.ok(Math.abs(e.end.y*S.H-chord)<.15);
   }
   found=true;
   console.log('FINESSE_QA',side,flank,hit.foot,hit.curl.toFixed(2),offsets.map(x=>x.actual.toFixed(2)));
   break;
  }
  assert.ok(found,side+' flank '+flank);
 }
});
test('a wide instep opens into the actual launch tangent and keeps sidespin until the keeper or line',async()=>{
 const {THREE:T}=await import('../game/3d-test/vendor/three-runtime.mjs');
 const {leftFootRelease,ballRotation}=await import('../game/match-3d.mjs');
 let saves=0;
 for(const side of ['home','away'])for(const flank of [-17,-9,9,17]){
  const dir=side==='home'?1:-1,sign=Math.sign(flank),arc=sign*dir;
  let measured=false;
  for(let seed=0;seed<16;seed++){
   const r=attempt('curl','strike-'+seed,side,true,false,['curl'],flank<0?'R':'L',78,flank);
   const f=r.frames[0].find(a=>a.release?.shotSkill==='curl');
   const e=r.timeline.find(e=>e.shotSkill==='curl'&&!e.blocked);
   if(!f||!e)continue;
   const session={frames:r.frames,fixture:{report:r},ownHome:true};
   const start=(f.step-10*f.release.age)/S.STEPS;
   const frame=u=>FIFOSPitch.spatialFrame(session,1,start+(e.at-start)*u,{});
   const hit=frame(0),first=frame(.005);
   const dx=(first.ball.x-hit.ball.x)*S.W,dy=(first.ball.y-hit.ball.y)*S.H;
   assert.ok(dy*arc>0&&dx*dir>0,'the first step must leave the boot outwards');
   assert.ok(Math.cos(hit.release.yaw-Math.atan2(dx,dy))>.9998,'boot must face the outgoing ball');
   assert.equal(leftFootRelease(hit.release),flank<0);
   const axis=new T.Vector3();
   for(const u of [.005,.55,.995]){
    const sample=frame(u);
    assert.ok(sample.trail?.bend*arc>0);
    const angle=ballRotation(axis,dx,dy,.12,.8,1/60,sample.trail);
    assert.ok(angle>0&&axis.y*sign>.90,'the spin must turn the ball back from the selected side');
   }
   if(e.type==='save'){
    saves++;
    assert.ok(!frame(1.005).trail?.bend,'a save ends the shot spin at glove contact');
   }
   const end=frame(1).ball;
   assert.ok(Math.hypot((end.x-e.end.x)*S.W,(end.y-e.end.y)*S.H)<1e-6);
   measured=true;break;
  }
  assert.ok(measured,side+' '+flank);
 }
 assert.ok(saves>0);
});
test('wide insteps keep a continuous heading and speed through the last partial step',()=>{
 // One shot reaches the line, two meet a glove between samples, and one
 // clears the post. Include a very short final segment in both directions.
 for(const [side,spot,flank,seed] of [
  ['home',82,-14,0],['home',81,11,28],['away',86,-8,2],['away',90,8,2]
 ]){
  const r=attempt('curl','strike-'+seed,side,true,false,['curl'],flank<0?'L':'R',spot,flank);
  const f=r.frames[0].find(q=>q.release?.shotSkill==='curl');
  const e=r.timeline.find(q=>q.shotSkill==='curl'&&!q.blocked);
  assert.ok(f&&e);
  const s={frames:r.frames,fixture:{report:r},ownHome:true};
  const start=(f.step-10*f.release.age)/S.STEPS;
  const step=(e.at-start)/120,dt=step*S.STEPS*S.DT;
  const point=i=>FIFOSPitch.spatialFrame(s,1,start+i*step,{}).ball;
  const dir=side==='home'?1:-1;
  let prev=point(0),heading,speed;
  for(let i=1;i<=120;i++){
   const now=point(i),dx=dir*(now.x-prev.x)*S.W,dy=dir*Math.sign(flank)*(now.y-prev.y)*S.H;
   const yaw=Math.atan2(dy,dx),pace=Math.hypot(dx,dy)/dt;
   if(i===1)assert.ok(yaw>0&&yaw<.29);
   else{
    assert.ok(yaw<heading&&heading-yaw<3.3*dt,'one continuous turn through the glove or line');
    assert.ok(Math.abs(pace-speed)<.06,'no sudden acceleration or braking');
   }
   heading=yaw;speed=pace;prev=now;
  }
  assert.ok(heading<0);
  assert.ok(Math.abs(prev.height-e.end.height)<1e-6);
  if(e.type==='save')assert.equal(e.end.height,4*e.contact.height);
 }
});
test('a shaped long shot or one-on-one lob consumes just one finishing bonus',()=>{
 for(const [key,other] of [['chip','finish'],['curl','distance']]){
  let matched=false;
  for(let i=0;i<20;i++){
   const r=attempt(key,'strike-'+i,'home',true,false,[key,other]);
   const hit=r.frames[0].find(f=>f.release?.kind==='shot')?.release;
   if(hit?.shotSkill!==key||r.timeline.length!==1)continue;
   const skills=r.teamMetrics[0].activations.filter(([id])=>hit.playerId===id);
   assert.equal(skills.length,1);
   matched=true;break;
  }
  assert.ok(matched);
 }
});
test('the live Player 03 rig mirrors both airborne kicks and restores all fourteen shots after replay',async()=>{
 const {THREE:T,GLTFLoader}=await import('../game/3d-test/vendor/three-runtime.mjs');
 const {skillShotPose,resetSkillShot}=await import('../game/skill-shots.mjs');
 const asset=name=>readFileSync(require.resolve('../game/3d-test/assets/player-03'+name));
 const bytes=asset('.glb'),end=20+bytes.readUInt32LE(12),data=JSON.parse(bytes.toString('utf8',20,end));
 for(const mesh of data.meshes)for(const primitive of mesh.primitives)delete primitive.material;
 bytes.fill(32,20,end).write(JSON.stringify(data),20);
 const {scene:avatar}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
 const {constants,clips}=JSON.parse(asset('-gaits.json'));
 for(const [name,prop,...rest] of [...constants,...clips.Idle.tracks]){
  const b=avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(name)),values=rest.at(-1);
  if(prop==='rotation')b.quaternion.fromArray(values).normalize();
  else b[prop==='translation'?'position':'scale'].fromArray(values);
 }
 const root=new T.Group(),slot={root,avatar};
 root.add(avatar);
 const pose=()=>{const q=[];root.traverse(n=>q.push(...n.position,...n.quaternion));return q};
 for(const scale of [1,1.36])for(const foot of ['R','L']){
  avatar.scale.setScalar(scale);
  const yaw=foot==='L'?-Math.PI/2:Math.PI/2;
  root.rotation.y=yaw;
  const baseline=pose(),shapes=new Set();
  const techniques=[...kinds,'penalty','freeKick','tight','rebound'];
  for(const key of techniques){
   const acro=key==='scissorsKick'||key==='bicycle',height=key==='bicycle'?1.64:1.15;
   const ball=new T.Vector3(Math.sin(yaw)*.45,height,0);
   const sample=age=>skillShotPose(slot,{shotSkill:key,age,foot,yaw,height,x:.5+ball.x/105,y:.5},{},scale,ball);
   assert.equal(sample(0),acro);
   const strike=pose();
   assert.ok(strike.every(Number.isFinite));
   shapes.add(JSON.stringify(strike));
   sample(0);assert.deepEqual(pose(),strike,'paused pose must not accumulate');
   if(key==='distance'||key==='knuckle'){
    const upper=avatar.getObjectByName('upper_arm'+(foot==='R'?'L':'R'));
    const open=upper.quaternion.clone();
    sample(.23);
    const exit=upper.quaternion.clone();
    resetSkillShot(slot);
    assert.ok(upper.quaternion.angleTo(open)>.17&&upper.quaternion.angleTo(exit)<.1);
    sample(0);assert.deepEqual(pose(),strike);
   }
   if(acro){
    root.updateMatrixWorld(true);
    const boot=avatar.getObjectByName('foot'+foot);
    const contact=new T.Vector3(0,.18,.043).applyMatrix4(boot.matrixWorld);
    assert.ok(contact.distanceTo(ball)<.19,key+' boot missed the ball');
    const heights=[];
    for(const age of [-.17,0,.30]){
     sample(age);root.updateMatrixWorld(true);
     const y=name=>avatar.getObjectByName(name).getWorldPosition(new T.Vector3()).y;
     const diff=y('foot'+foot)-y('foot'+(foot==='R'?'L':'R'));
     heights.push(diff);
     assert.ok(Math.min(y('handR'),y('handL'),y('head'),y('pelvis'))>0);
    }
    assert.ok(heights[0]<0&&heights[1]>0,'legs must exchange the lead in flight');
   }
   resetSkillShot(slot);assert.deepEqual(pose(),baseline);
  }
  assert.equal(shapes.size,techniques.length,'each technique has a distinct pose');
 }
});

test('standard volleys record the striking foot for the mirrored contact track',()=>{
 for(const foot of ['L','R']){
  let contact;
  for(let i=0;i<48&&!contact;i++){
   const run=attempt('volley','strike-'+i,'home',true,false,['volley'],foot);
   contact=run.frames[0].find(f=>f.release?.shotSkill==='volley')?.release;
  }
  assert.equal(contact?.foot,foot);
 }
});

test("untrained players can attempt acrobatic, curved and outside-foot shots without a skill bonus",()=>{
 for(const key of ["scissorsKick","bicycle","curl","outsideShot"])for(const side of ["home","away"]){
  let matched=false;
  for(let i=0;i<100&&!matched;i++){
   const r=attempt(key,"strike-"+i,side,true,false,[]);
   const hit=r.frames[0].find(f=>f.release?.kind==="shot"&&f.release.shotSkill===key)?.release;
   if(!hit)continue;
   assert.ok(!r.teamMetrics[0].activations.some(([id,k])=>id===hit.playerId&&k===key));
   matched=true;
  }
  assert.ok(matched,key+" "+side);
 }
});

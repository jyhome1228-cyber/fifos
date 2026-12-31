"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
for(const mod of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster"])require("../game/"+mod+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const opts={homeDetails:FIFOSTactics.normalize(),awayDetails:FIFOSTactics.normalize(),homeTactic:"balanced",awayTactic:"balanced"};
const equip=(team,...skills)=>({...team,players:team.players.map(p=>p.position==="GK"?{...p,matchSkills:skills}:p)});
const depth=(f,k)=>{const x=f.players.find(p=>p.id===k.id).x;return (k.dir===1?x:1-x)*S.W;};
const cue=(f,k,key)=>f.motions?.some(m=>m.id===k.id&&m.key===key);
function corner({side="home",minute=90,diff=-1,firstLeg=false,seed="late-gk6",high=false,captureFrames=true,addedMinute=0,offset=0}={}){
 const rival=side==="home"?"away":"home";
 const teams=[home,away].map(t=>equip(t,"lastCorner"));
 const start={...opts,afterMinute:minute-1,endMinute:minute-1,seed,firstLeg,scoreOffset:{[side]:offset,[rival]:0}};
 const w=S.run(...teams,start).world;
 w.restart=null;w.score={[side]:1,[rival]:1-diff};
 const keeper=w.players.find(p=>p.side===side&&!p.row),d=keeper.dir;
 // A last touch by the defending team over the line. No assigned
 // corner routine, selected receiver, duel winner or shot result.
 Object.assign(w.ball,{x:d>0?104.8:.2,y:high?53:15,z:0,vx:5*d,vy:0,vz:0,side:rival,owner:null,flight:null});
 const result=S.run(...teams,{...start,previous:w,endMinute:minute,captureFrames,addedMinute});
 return {...result,keeper,teams,frames:result.frames[0]};
}
test("only a one-goal aggregate deficit at 90+ (excluding first legs) commits the keeper",()=>{
 for(const condition of [{minute:89},{minute:45,addedMinute:2},{diff:0},{diff:1},{diff:-2},{firstLeg:true},{offset:1}]){
  const {frames,decisions,keeper}=corner(condition);
  assert.equal(decisions[0].type,"corner");
  assert.equal(decisions[0].joiningId,undefined);
  assert.ok(frames.every(f=>!cue(f,keeper,"lastCorner")&&depth(f,keeper)<17));
 }
 const r=corner({diff:0,offset:-1,addedMinute:3});
 assert.equal(r.decisions[0].joiningId,r.keeper.id);
});
for(const side of ["home","away"])test(side+" late corner: join from deep, head or lose the cross, recover in live play",()=>{
 let headed=false,cleared=false,returned=false;
 for(let i=0;i<24&&(!headed||!cleared||!returned);i++){
  const config={side,high:!!(i%2),seed:"late-gk"+i,addedMinute:2};
  const {keeper:k,frames,decisions,world,teams,teamMetrics}=corner(config);
  const setup=frames.find(f=>f.restart?.kind==="corner");
  const release=frames.find(f=>f.release?.restart==="corner"&&f.release.kind==="pass");
  assert.equal(decisions[0].joiningId,k.id);
  assert.ok(setup.restart.pairs.some(pair=>pair.runnerId===k.id)&&cue(setup,k,"lastCorner"));
  assert.ok(release.trail.cross&&depth(release,k)-depth(setup,k)>8);
  assert.ok(frames.every(f=>f.claim?.event?.keeperId!==k.id&&f.scoop?.event?.keeperId!==k.id));
  const hit=frames.find(f=>f.release?.keeperHeader&&f.release.header);
  if(hit){
   assert.equal(hit.release.playerId,k.id);
   assert.ok(cue(hit,k,"lastCorner"));
   assert.ok(hit.release.height>1.3&&hit.release.height<=2.5);
   assert.equal(teamMetrics[0].activations.filter(([id,key,n])=>id===k.id&&key==="lastCorner"&&n===2).length,1);
   const silent=corner({...config,captureFrames:false});
   assert.deepEqual(silent.teamMetrics,teamMetrics);
   assert.deepEqual(silent.world.score,world.score);
   headed=true;
  }else if(frames.some(f=>f.claim||f.release?.kind==="clearance")){
   cleared=true;
   const next=S.run(...teams,{...opts,seed:"extra",afterMinute:89,endMinute:90,addedMinute:3,previous:world,captureFrames:true});
   const recovery=next.frames[0].slice(0,11);
   if(recovery.every(f=>!f.restart)){
    assert.ok(depth(recovery[0],k)>80);
    assert.ok(depth(recovery[0],k)-depth(recovery.at(-1),k)>4);
    assert.ok(recovery.every((f,j)=>!j||Math.abs(depth(f,k)-depth(recovery[j-1],k))<2));
    returned=true;
   }
  }
 }
 assert.ok(headed&&cleared&&returned);
});
test("a loose through pass and a controlled one-on-one trigger different keeper movements",()=>{
 const teams=[home,equip(away,"sweep","rush")];
 for(const loose of [true,false]){
  const options={...opts,seed:"gk"};
  const w=S.run(...teams,{...options,endMinute:0}).world;
  w.restart=null;
  for(const p of w.players)Object.assign(p,{x:29+p.index*3,y:p.side==="home"?6:62,vx:0,vy:0,think:0});
  const k=w.players.find(p=>p.side==="away"&&!p.row),q=w.players.find(p=>p.side==="home"&&p.row===3);
  Object.assign(k,{x:loose?102:99,y:34,vx:loose?0:-3});
  Object.assign(q,{x:loose?86:90,y:34,vx:5,hold:.3,runIn:4});
  if(loose){
   const origin={x:89,y:34};
   Object.assign(w.ball,{...origin,z:0,vx:14,vy:0,vz:0,owner:null,side:"home",flight:{kind:"pass",side:"home",dir:1,age:.25,rolling:true,through:true,receiver:q.id,origin,point:{x:98,y:34},playerId:"server"}});
  }else Object.assign(w.ball,{x:90.75,y:34,owner:q.id,side:"home"});
  const r=S.run(...teams,{...options,endMinute:1,previous:w,captureFrames:true});
  const frames=r.frames[0];
  assert.ok(frames.some(f=>cue(f,k,loose?"sweep":"rush")));
  if(loose){
   assert.ok(frames.some(f=>f.scoop?.event.keeperId===k.id&&f.scoop.event.contact.rush&&f.ball.carrierId===k.id));
   assert.equal(r.teamMetrics[0].activations.filter(([id,key])=>id===k.id&&key==="sweep").length,1);
   assert.ok(frames.some(f=>cue(f,k,"kick")));
  }else assert.ok(!frames.some(f=>cue(f,k,"sweep")));
 }
});
test("keeper pose layers restore the actual skinned rig exactly on pause, seek and replay",async()=>{
 const {THREE:T,GLTFLoader}=await import("../game/3d-test/vendor/three-runtime.mjs");
 const {keeperSkillsPose,resetKeeperSkills}=await import("../game/keeper-skills.mjs");
 const glb=readFileSync(require.resolve("../game/3d-test/assets/player-03.glb"));
 const end=20+glb.readUInt32LE(12),data=JSON.parse(glb.toString("utf8",20,end));
 for(const mesh of data.meshes)for(const primitive of mesh.primitives)delete primitive.material;
 glb.fill(32,20,end).write(JSON.stringify(data),20);
 const {scene:avatar}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),"");
 const root=new T.Group(),slot={root,avatar},bones=[];
 root.add(avatar);avatar.traverse(b=>{if(b.isBone)bones.push(b);});
 const gait=JSON.parse(readFileSync(require.resolve("../game/3d-test/assets/player-03-gaits.json")));
 const joint=name=>avatar.getObjectByName(T.PropertyBinding.sanitizeNodeName(name));
 const coord=name=>joint(name).getWorldPosition(new T.Vector3());
 const prop=type=>type==="rotation"?"quaternion":type==="translation"?"position":"scale";
 for(const [name,type,v] of gait.constants)joint(name)[prop(type)].fromArray(v);
 for(const [name,type,,v] of gait.clips.Idle.tracks)joint(name)[prop(type)].fromArray(v);
 const read=()=>[root.position.y,...bones.flatMap(b=>b.quaternion.toArray())];
 const base=read();
 for(const side of [-1,1])for(const key of ["sweep","rush","penaltySave","lastCorner","kick","catch","reflex","dive"]){
  const motion={key,side,age:.28,duration:key==="lastCorner"?1.45:.7};
  keeperSkillsPose(slot,motion,{speed:1},1);
  const sample=read();
  assert.ok(sample.every(Number.isFinite));
  assert.notDeepEqual(sample,base);
  if(key==="rush"){
   assert.ok(coord("handL").x-coord("handR").x>.67);
   assert.ok(coord("footL").x-coord("footR").x>.6);
  }
  keeperSkillsPose(slot,motion,{speed:1},1);
  assert.deepEqual(read(),sample);
  resetKeeperSkills(slot);
  assert.deepEqual(read(),base);
 }
 for(const side of [-1,1])for(const key of ["rush","sweep"]){
  const motion={key,side,age:.29,duration:.72};
  const hands=()=>[coord("handL"),coord("handR")];
  const rest=hands();
  keeperSkillsPose(slot,motion,{speed:2},1);
  const open=hands();
  for(const weight of [0,.02,.16,.32,.5,.68,.82,1]){
   keeperSkillsPose(slot,motion,{speed:2},1,{seconds:-.4*(1-weight),weight,gather:true});
   const gloves=hands();
   for(let i=0;i<2;i++){
    if(weight<=.02)assert.ok(gloves[i].distanceTo(open[i])<.002,'glove snapped into save');
    if(weight>=.82)assert.ok(gloves[i].distanceTo(rest[i])<1e-7,'skill displaced IK glove at contact');
   }
  }
  // After the first block, keep any residual rush cue off the gloves
  // even as the save clip fades back to idle for a follow-up.
  for(const weight of [.8,.5,.2,0]){
   keeperSkillsPose(slot,motion,{speed:2},1,{seconds:.42,weight,gather:true,parry:true});
   hands().forEach((point,i)=>assert.ok(point.distanceTo(rest[i])<1e-7,'hands reopened after the block'));
  }
  resetKeeperSkills(slot);
  assert.deepEqual(read(),base);
 }
 for(const side of [-1,1])for(const cycle of [0,.25,.5,.75]){
  for(const [name,type,times,v] of gait.clips.Sprint.tracks){
   const stride=v.length/times.length;
   joint(name)[prop(type)].fromArray(v,Math.floor(cycle*times.length)*stride);
  }
  keeperSkillsPose(slot,{key:"lastCorner",side,age:.47,duration:1.45,stage:"signal"},{speed:6},1);
  assert.ok(coord(side===1?"handR":"handL").y>coord("head").y+.2);
  resetKeeperSkills(slot);
 }
});

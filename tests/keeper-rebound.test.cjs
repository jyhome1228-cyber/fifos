"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const mod of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view","match-display"])require("../game/"+mod+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),options={seed:"scoop",homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced"};
function attempt(seed='scoop',lateral=.5,players=false,side='home',parry=null){
 const w=S.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;
 if(parry)w.parry={...parry,id:w.players.find(p=>!p.row&&p.side!==side).id};
 for(const p of w.players)Object.assign(p,{x:(p.side==="home"?5:55)+p.index*3,y:p.side==="home"?7:61,vx:0,vy:0,think:0});
 const k=w.players.find(p=>!p.row&&p.side!==side),s=w.players.find(p=>p.row===3&&p.side===side)||w.players.find(p=>p.row&&p.side===side);
 const dir=s.dir,fx=x=>dir>0?x:105-x;
 Object.assign(k,{x:fx(103),y:34});
 Object.assign(s,{x:fx(91),y:34+lateral});
 const origin={x:fx(91),y:s.y},point={x:fx(105),y:s.y};
 Object.assign(w.ball,{x:origin.x,y:origin.y,z:.2,vx:29*dir,vy:0,vz:2.4,owner:null,side,flight:{playerId:s.id,playerName:s.name,origin,point,age:0,kind:"shot",dir,side,xg:.3,keeperId:k.id}});
 if(players)Object.assign(w.players.find(p=>p.row&&p.side===side&&p!==s),players);
 return S.run(home,away,{...options,seed,endMinute:1,previous:w,captureFrames:true});
}
test("a short spill stays loose until the keeper reaches it, with no duplicate save",async()=>{
 const {savePose,gloveInfluence}=await import("../game/keeper-save.mjs");
 for(const side of ["home","away"]){
  const r=attempt("k18-0",.5,false,side),s={frames:r.frames,fixture:{report:r},ownHome:true};
  const hit=r.timeline[0],frames=r.frames[0],claim=frames.find(f=>f.scoop);
  assert.ok(hit.contact.parry&&hit.contact.gather&&claim);
  assert.equal(r.timeline.filter(e=>e.at<.30).length,1);
  const keeper=f=>f.players.find(p=>p.id===hit.keeperId);
  assert.ok(frames[3].ball.carrierId===null);
  assert.ok(keeper(claim).y>keeper(frames[2]).y);
  assert.equal(claim.ball.carrierId,hit.keeperId);
  const at=(claim.step*.1-claim.scoop.seconds)/5;
  const view=q=>FIFOSPitch.spatialFrame(s,1,q,{});
  const before=view(at-.018),peak=view(at),after=view(at+.025);
  assert.equal(before.ball.carrierId,null);
  assert.equal(after.ball.carrierId,hit.keeperId);
  const scoop=peak.ball.scoop,point=scoop.event.end;
  assert.ok(Math.hypot((point.x-peak.ball.x)*105,(point.y-peak.ball.y)*68)<1e-4);
  const pose=savePose(scoop,keeper(peak),1.22);
  assert.ok(pose.gather&&pose.crouch>0&&gloveInfluence(pose,true)===1);
  assert.equal(FIFOSMatchDisplay.keeperContact(s,1,at,scoop),scoop);
  assert.ok(!view(at+.23).ball.scoop);
 }
});
test("a diving keeper lands before covering the near post on either wing",()=>{
 for(const lateral of [-2.5,2.5]){
  const r=attempt("k18-0",lateral),frames=r.frames[0],first=r.timeline[0];
  assert.ok(first.contact.parry&&!first.contact.gather);
  const g=i=>frames[i].players.find(p=>p.id===first.keeperId);
  for(let i=2;i<=5;i++){
   assert.equal(g(i).x,g(2).x);assert.equal(g(i).y,g(2).y);
   assert.equal(frames[i].ball.carrierId,null);
  }
  assert.ok((g(9).y-g(2).y)*Math.sign(lateral)>.01);
  assert.ok(Math.abs(g(9).y-.5)*68<3.5);
 }
});
test("a planted keeper can save a follow-up while a grounded keeper cannot dive across goal",()=>{
 const r=attempt("k18-0",.5,{x:101,y:35});
 const [first,second]=r.timeline;
 assert.equal(first.type,"save");assert.equal(second.type,"save");
 assert.ok(first.contact.parry&&second.at-first.at<.15);
 const s={frames:r.frames,fixture:{report:r}};
 assert.equal(FIFOSMatchDisplay.keeperContact(s,1,first.at).event,first);
 assert.equal(FIFOSMatchDisplay.keeperContact(s,1,second.at).event,second);
 const grounded=attempt("k18-0",-.95,false,"home",{time:0,rise:.74,side:1});
 assert.equal(grounded.timeline[0].type,"goal");
 assert.ok(!grounded.timeline[0].attempt);
});

test("a clean diving catch stays in the arms and the keeper cannot run through the landing",()=>{
 for(const side of ["home","away"]){
  let found;
  for(let i=0;i<30;i++){
   const r=attempt("catch-roll-"+i,1.9,false,side),e=r.timeline[0];
   if(e?.type==="save"&&!e.contact.gather&&!e.contact.parry){found={r,e};break;}
  }
  assert.ok(found);
  const {r,e}=found,c=e.contact,s={frames:r.frames,fixture:{report:r},ownHome:true};
  assert.ok(c.rise>1&&c.hold>c.rise+.65);
  const sample=t=>FIFOSPitch.spatialFrame(s,1,e.at+t/5,{});
  const a=sample(0),b=sample(.1);
  assert.ok(Math.hypot((a.ball.x-b.ball.x)*105,(a.ball.y-b.ball.y)*68,(a.ball.height-b.ball.height)/4)<.67);
  for(const t of [.15,.42,.72,1]){
   const m=sample(t),k=m.players.find(p=>p.id===e.keeperId);
   assert.equal(m.ball.carrierId,e.keeperId);assert.equal(m.ball.visibility,1);
   assert.ok(m.ball.height/4>.14);
   assert.ok(Math.hypot((k.x-c.x)*105,(k.y-c.y)*68)<.025);
  }
  assert.ok(sample(c.rise+.31).ball.height/4>1);
 }
});

test("a palm over the line follows the exit before the spare is released",()=>{
 const r=attempt("k18-0",.5),s={frames:r.frames,fixture:{report:r},ownHome:true};
 const a=r.frames[0][1],b=r.frames[0][2],e=r.timeline[0];
 const exit={x:105,y:31,z:1.9,vx:5,vy:-6,vz:1.4};
 b.restart={kind:"corner",x:.994,y:.01,supplyAge:.05,exitBall:exit};
 b.ball={x:.994,y:.01,height:0,carrierId:null};
 e.at=(b.step-1)/50;e.end={x:104.8/105,y:31.3/68};
 e.contact={gather:false,parry:true,height:1.8,x:.985,y:.49};
 const frame=step=>FIFOSPitch.spatialFrame(s,1,step/50,{}).ball;
 assert.ok(a.step<e.at*50);
 const hit=frame(b.step-1);assert.ok(Math.abs(hit.y-e.end.y)<1e-7);
 for(const step of [b.step-.76,b.step-.5,b.step-.21,b.step]){
  const ball=frame(step);
  assert.equal(ball.visibility,1);
  assert.ok(Math.abs(ball.y*68-31)<.4&&ball.height>6&&ball.x>.99);
 }
});

test("the keeper tracks a live spill but never starts before the parry or after the catch",()=>{
 const r=attempt("k18-0",.5),s={frames:r.frames,fixture:{report:r},ownHome:true};
 const first=r.timeline[0],claim=r.frames[0].find(f=>f.scoop);
 const sample=t=>FIFOSPitch.spatialFrame(s,1,t,{});
 assert.equal(sample(first.at-.001).reboundKeeper,undefined);
 const read=sample(first.at+.04).reboundKeeper;
 assert.equal(read.id,first.keeperId);assert.ok(Math.abs(read.age-.2)<1e-6);
 assert.equal(sample((claim.step*.1-claim.scoop.seconds+.15)/5).reboundKeeper,undefined);
});

test("a near-post return within 40ms uses the planted hands, not an instant sideways hop",async()=>{
 const {savePose,reboundStance}=await import("../game/keeper-save.mjs");
 const {worldFrame}=await import("../game/match-3d.mjs");
 for(const side of ["home","away"]){
  const r=attempt("k18-0",.5,{x:side==="home"?101:4,y:35},side);
  const s={frames:r.frames,fixture:{report:r},ownHome:true};
  const [first,second]=r.timeline;
  assert.ok(first.contact.parry&&second.contact.gather&&second.contact.reaction<.04);
  const sample=t=>{
   const q=second.at+t/5,frame=FIFOSPitch.spatialFrame(s,1,q,{}),{players,ball}=worldFrame(frame);
   const k=players.find(p=>p.id===first.keeperId),save=FIFOSMatchDisplay.keeperContact(s,1,q);
   const pose=save&&savePose(save,k,1.15);
   const stance=frame.reboundKeeper&&reboundStance(-k.dir*Math.PI/2,frame.reboundKeeper,k,ball,pose,1.15);
   return {ball,pose,stance};
  };
  const ready=sample(-.05),touch=sample(0);
  assert.ok(ready.stance.load>.85&&ready.stance.hands>.85);
  assert.equal(ready.ball.carrierId,null);
  assert.ok(touch.pose.secondBlock&&touch.pose.weight===1);
  assert.ok(Math.hypot(touch.pose.offsetX,touch.pose.offsetZ)<.05);
  assert.equal(sample(.001).ball.carrierId,first.keeperId);
  const diff=(x,y)=>Math.abs(Math.atan2(Math.sin(x-y),Math.cos(x-y)));
  let prev=ready.stance.yaw;
  for(let ms=-49;ms<0;ms++){
   const {stance,ball}=sample(ms*.001);
   assert.equal(ball.carrierId,null);
   assert.ok(stance.hands>.85);
   assert.ok(diff(stance.yaw,prev)<.11);
   prev=stance.yaw;
  }
  assert.ok(diff(prev,touch.pose.yaw)<.11);
  assert.deepEqual(sample(-.05).stance,ready.stance);
 }
});
test("secured saves and gathers scan both ways before a continuous throw or punt",()=>{
 for(const side of ["home","away"])for(const [seed,method] of [["k18-2","throw"],["k18-11","punt"],["k18-0","throw"]]){
  const r=attempt(seed,.5,false,side),s={frames:r.frames,fixture:{report:r},ownHome:true};
  const frame=r.frames[0].find(f=>f.release?.keeperMethod);
  assert.ok(frame,side+" "+seed);
  const kick=frame.release,at=frame.step*.1-kick.age;
  assert.equal(kick.keeperMethod,method);
  assert.ok(kick.heldFor>2&&kick.heldFor<6);
  const view=dt=>FIFOSPitch.spatialFrame(s,1,(at+dt)/5,{});
  const first=view(-1.9),second=view(-1.3),before=view(-.001),contact=view(0),after=view(.02);
  assert.ok(first.outlet.look*second.outlet.look<0);
  for(const m of [first,second,before])assert.equal(m.ball.carrierId,kick.playerId);
  assert.ok(second.ball.height/4>1.1);
  assert.equal(contact.ball.carrierId,null);
  assert.equal(after.ball.carrierId,null);
  assert.ok(Math.abs(contact.ball.height/4-(method==="throw"?.96:.31))<.01);
  assert.ok(Math.hypot((before.ball.x-contact.ball.x)*105,(before.ball.y-contact.ball.y)*68,
   (before.ball.height-contact.ball.height)/4)<.025);
  assert.ok(after.ball.height>contact.ball.height);
 }
});

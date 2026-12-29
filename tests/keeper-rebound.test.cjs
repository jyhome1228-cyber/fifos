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

test("a caught shot stays in both gloves through the scan before a single distribution",async()=>{
 const {savePose}=await import("../game/keeper-save.mjs");
 for(const side of ["home","away"]){
  const r=Array.from({length:8},(_,i)=>attempt("scan-"+i,.3,false,side))
   .find(m=>m.timeline[0]?.type==="save"&&!m.timeline[0].contact.parry);
  assert.ok(r);
  const hit=r.timeline[0],s={frames:r.frames,fixture:{report:r},ownHome:true};
  assert.ok(hit.contact.hold>=1.59&&hit.contact.hold<=2.001);
  const frames=r.frames[0],release=frames.find(f=>f.release?.playerId===hit.keeperId)?.release;
  assert.ok(release&&release.kind==="pass");
  assert.ok(Math.abs(release.time-hit.at*5-hit.contact.hold)<.011);
  for(const t of [.72,1.14,1.46]){
   const at=hit.at+t/5,view=FIFOSPitch.spatialFrame(s,1,at,{});
   assert.equal(view.ball.carrierId,hit.keeperId);
   const save=FIFOSMatchDisplay.keeperContact(s,1,at);
   const pose=savePose(save,view.players.find(p=>p.id===hit.keeperId),1.2);
   assert.ok(pose.claim&&!pose.parry&&Number.isFinite(pose.scan));
  }
 }
});

"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const mod of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine"])require("../game/"+mod+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),options={seed:"traffic21",homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",endMinute:1,captureFrames:true};
function scene(side='home',mode='spill',angle=0,radius=1.55){
 const w=S.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;
 for(const p of w.players)Object.assign(p,{x:(p.side==="home"?5:55)+p.index*3,y:p.side==="home"?6:62,vx:0,vy:0,think:0});
 const k=w.players.find(p=>!p.row&&p.side!==side);
 const [a,helper]=w.players.filter(p=>p.row&&p.side===side);
 const [d,cover]=w.players.filter(p=>p.row&&p.side!==side);
 const dir=a.dir,x=v=>dir>0?v:105-v;
 const place=(p,t,y,v=0)=>Object.assign(p,{x:x(t),y,vx:v*dir,vy:0});
 place(k,103,34);
 const parry=mode!=='block';
 if(parry)w.parry={id:k.id,time:0,rise:.74,side:1};
 w.ball={x:x(102.9),y:35.62,z:.16,vx:-.25*dir,vy:.1,vz:0,side:k.side,owner:null,
  flight:{playerId:parry?k.id:cover.id,kind:'clearance',side:k.side,origin:{x:x(103),y:35.6},age:.1,rebound:parry,deflected:true}};
 if(mode==='race'){
   Object.assign(w.ball,{x:x(98),y:34,z:.12,vx:.7*dir,vy:0});place(a,97,34);place(d,98.2,34);
 }
 if(mode==='block')Object.assign(w.ball,{x:x(100.9),y:34,z:.35,vx:1.4*dir,vy:0});
 if(mode==='touch'){
  Object.assign(w.ball,{x:x(98),y:34,z:.12,vx:-1.8*dir,vy:0});place(a,98.8,34,1.1);
 }
 if(mode==='pile'){
   // Stay inside the existing whistle cooldown to isolate the live scramble.
   w.lastFoul=0;
   Object.assign(w.ball,{x:x(100),y:34,z:.53,vx:0,vy:.3});
   const ps=[a,helper,d,cover];
   for(let i=0;i<4;i++){
    const px=Math.cos(angle+i*Math.PI*.5),py=Math.sin(angle+i*Math.PI*.5);
    place(ps[i],100+radius*px,34+radius*py,-6.3*px);ps[i].vy=-6.3*py;
   }
 }
 const r=S.run(home,away,{...options,previous:w});
 const player=(frame,p)=>frame.players.find(q=>q.id===p.id);
 return {k,a,d,helper,cover,r,frames:r.frames[0],player,x};
}
const gap=(p,q)=>Math.hypot((p.x-q.x)*S.W,(p.y-q.y)*S.H);
for(const side of ["home","away"]){
 test(side+" slow spill stays live until the keeper stands and reaches it, even without an offside snapshot",()=>{
  const {k,r,frames,player}=scene(side,"spill");
  const claim=frames.find(f=>f.scoop);
  assert.ok(claim);
  assert.equal(claim.ball.carrierId,k.id);
  assert.ok(claim.scoop.event.time>=.90);
  assert.ok(gap(claim.scoop.event.contact,claim.scoop.event.end)<=1.04);
  for(const f of frames.filter(f=>f.step<=6)){
   assert.equal(f.ball.carrierId,null);
   assert.equal(gap(player(f,k),player(frames[0],k)),0);
  }
  assert.equal(r.timeline.length,0);
 });
 test(side+" a deflected block beyond one stride cannot be caught at diving range",()=>{
  const {k,frames,player}=scene(side,"block");
  assert.ok(gap(frames[1].ball,player(frames[1],k))>1.5);
  assert.equal(frames[1].ball.carrierId,null);
  assert.equal(frames.find(f=>f.ball.carrierId)?.ball.carrierId,k.id);
 });
 test(side+" the player over a spill beats a trailing runner, and the first touch stays on the receiving side",()=>{
  const race=scene(side,"race");
  assert.equal(race.frames[1].ball.carrierId,race.d.id);
  const {a,frames,player,x}=scene(side,"touch");
  const touch=frames[1],p=player(touch,a);
  assert.equal(touch.ball.carrierId,a.id);
  assert.ok(p.receiving&&gap(touch.ball,p)<=1.05);
  assert.ok(x(touch.ball.x*S.W)<x(p.x*S.W));
  assert.ok(x(frames[2].ball.x*S.W)>x(player(frames[2],a).x*S.W));
 });
 test(side+" four runners meeting a parry retain body clearance without displacing the grounded keeper",()=>{
  for(const [angle,radius] of [[6*Math.PI/16,2.05],[14*Math.PI/16,1.55]]){
   const {k,a,d,helper,cover,player,frames}=scene(side,"pile",angle,radius);
   const group=[a,d,helper,cover];
   for(const frame of frames.slice(1,4)){
    assert.equal(gap(player(frame,k),player(frames[0],k)),0);
    for(const p of group)for(const q of group)if(p!==q)
     assert.ok(gap(player(frame,p),player(frame,q))>.76);
   }
  }
 });
}

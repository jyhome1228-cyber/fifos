"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const key of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine"])require("../game/"+key+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),opts={homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",seed:"bend",endMinute:1,captureFrames:true};
function setup(side,block=false){
 const w=S.run(home,away,{...opts,endMinute:0}).world;
 w.restart=null;
 const team=w.players.filter(p=>p.side===side),rivals=w.players.filter(p=>p.side!==side);
 const d=team[0].dir;
 const set=(p,x,y,v=0,l=0)=>Object.assign(p,{x:d>0?x:105-x,y:d>0?y:68-y,vx:d*v,vy:d*l,think:0});
 for(const p of team)set(p,14+p.index*2,6+p.index*4);
 for(const p of rivals)set(p,39+p.index,5+p.index*5);
 const owner=set(team[6],62,23,3),runner=set(team[9],71,34,.55,-1.2),partner=set(team[5],60,29,2);
 const marker=set(rivals[2],73,34,1,-1);
 set(rivals[0],101,34);set(rivals[3],76,block?38:54);
 Object.assign(w.ball,{owner:owner.id,side,x:owner.x,y:owner.y,z:0,flight:null});
 return {w,owner,runner,partner,marker,d};
}
for(const side of ["home","away"]){
 test(side+" checks towards the ball, bends off the far shoulder and accelerates without crossing the line",()=>{
  const {w,owner,runner,partner,marker,d}=setup(side);
  const {frames:[frames]}=S.run(home,away,{...opts,previous:w});
  const seq=frames.filter(f=>f.offball?.owner===owner.id);
  assert.deepEqual([...new Set(seq.map(f=>f.offball.phase))],["check","bend","burst"]);
  let prev=frames[0].players.find(p=>p.id===runner.id);
  const velocity=[];
  for(const f of seq){
   const r=f.offball;
   assert.equal(f.ball.carrierId,owner.id);
   assert.equal(r.runner,runner.id);
   assert.equal(r.marker,marker.id);
   assert.equal(r.partner,partner.id);
   assert.equal(r.side,d);
   assert.ok(r.weight>0&&r.weight<=1);
   const q=f.players.find(a=>a.id===r.runner),mate=f.players.find(a=>a.id===r.partner);
   const line=f.players.filter(a=>a.side!==side).map(a=>a.x*d).sort((a,b)=>b-a)[1];
   assert.ok(q.x*d<=Math.max(f.ball.x*d,line));
   assert.ok((q.y-mate.y)*d*68>3);
   const dv=Math.hypot((q.vx-prev.vx)*105,(q.vy-prev.vy)*68);
   assert.ok(dv<=runner.burst*.2+.01);
   velocity.push([q.vx*d*105,q.vy*d*68]);
   prev=q;
  }
  assert.ok(velocity[0][1]<-1&&velocity.at(-1)[1]>1&&velocity.at(-1)[0]>1);
  assert.ok(frames.some(f=>!f.ball.carrierId&&f.step>seq.at(-1).step));
  for(const f of frames)if(f.ball.carrierId!==owner.id)assert.notEqual(f.offball?.owner,owner.id);
 });
 test(side+" holds the run while the adjacent centre back covers the exit",()=>{
  const {w}=setup(side,true);
  const {frames:[frames]}=S.run(home,away,{...opts,previous:w});
  assert.ok(!frames.slice(0,4).some(f=>f.offball));
 });
}

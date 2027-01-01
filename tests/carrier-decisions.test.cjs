"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine"])
 require("../game/"+m+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),options={homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced"};
// Feed the live stepper an isolated duel. Keep all other runners outside
// passing range unless the scenario calls for a specific support player.
function scenario({dir=1,skill=95,gap=5,side=1,time=0,seed="carry",outlet,cover=false}={}){
 const h=structuredClone(home),a=structuredClone(away),opts={...options,seed};
 const w=S.run(h,a,{...opts,endMinute:0}).world;
 w.restart=null;w.time=time;
 const own=w.players.filter(p=>p.dir===dir),other=w.players.filter(p=>p.dir!==dir);
 function place(p,x,y,vx=0){
  Object.assign(p,{x:dir===1?x:S.W-x,y,vx:dir*vx,vy:0,think:1.6});
  p.tx=p.x;p.ty=y;
 }
 for(const p of own)place(p,4+p.index*1.5,5+p.index*4);
 for(const p of other)place(p,103-p.index*1.5,3+p.index*4.5);
 place(own[0],2,34);place(other[0],103,34);
 const carrier=own[outlet?5:8],marker=other[3],support=own[6];
 place(carrier,60,26,4);carrier.hold=outlet?1.58:.23;
 place(marker,60+gap,26+side*.7,-1);
 if(outlet==="deep")place(support,43,23);
 if(outlet==="return"){
  place(support,59,37);
  w.lastPass={from:support.id,to:carrier.id,time:w.time-1.5,side:carrier.side};
 }
 if(cover){place(other[4],65,29);place(other[1],65,23);}
 (dir===1?h:a).players.find(p=>p.id===carrier.id).stats.dribbling=skill;
 Object.assign(w.ball,{owner:carrier.id,x:carrier.x+dir*.65,y:carrier.y,side:carrier.side});
 const play=()=>S.run(h,a,{...opts,endMinute:1,captureFrames:true,previous:w}).frames[0];
 return {play,carrier,marker,support};
}

test("open carriers advance instead of immediately returning the ball, but a press opens the safety pass",()=>{
 for(const dir of [1,-1])for(const outlet of ["deep","return"]){
  const free=scenario({dir,gap:12,outlet}),frames=free.play();
  for(const f of frames.slice(1,3)){
   assert.equal(f.ball.carrierId,free.carrier.id);
   assert.ok((f.ball.x-frames[0].ball.x)*dir>0);
  }
  const pressed=scenario({dir,gap:3,outlet}),escape=pressed.play()[1];
  assert.equal(escape.release?.kind,"pass");
  assert.equal(escape.trail?.receiver,pressed.support.id);
  assert.ok(Math.sin(escape.release.yaw)*dir<0);
 }
});

test("a skilled dribbler changes direction with the marker and avoids a crowded lane",()=>{
 for(const side of [-1,1]){
  const {play,carrier}=scenario({side});
  const frames=play();
  assert.deepEqual(play(),frames);
  const player=frame=>frame.players.find(p=>p.id===carrier.id);
  const first=player(frames[1]),exit=player(frames[3]);
  assert.equal(first.duel?.kind,"feint");
  assert.ok(first.duel.lean*side>0&&exit.duel.lean*side<0);
  assert.ok(exit.vy*side<0&&exit.vx>0);
  const blocked=scenario({side,cover:true}).play()[1];
  assert.equal(player(blocked).duel,undefined);
 }
});

test("skill affects the decision, with both successful take-ons and live dispossessions",()=>{
 let beat=0,lost=0,pushes=0;
 const moves=new Set();
 function attempts(skill,gap){
  let total=0;
  for(const dir of [-1,1])for(let i=0;i<12;i++){
   const {play,carrier,marker}=scenario({dir,skill,gap,time:i+.2,seed:"carry"+i});
   const frames=play(),find=(f,p)=>f.players.find(q=>q.id===p.id);
   const move=find(frames[1],carrier).duel;
   if(!move)continue;
   total++;moves.add(move.kind);
   for(const f of frames.slice(1,9)){
    const p=find(f,carrier),q=find(f,marker);
    if(f.ball.carrierId!==carrier.id){
     if(f.ball.carrierId===marker.id&&f.challenge?.kind==="tackle"){
      assert.equal(f.challenge.id,marker.id);
      assert.equal(f.challenge.victim,carrier.id);
      lost++;
     }
     break;
    }
    const distance=Math.hypot((p.x-f.ball.x)*S.W,(p.y-f.ball.y)*S.H);
    const ahead=(p.x-q.x)*S.W*dir;
    // A runner who has already beaten the marker may start a sprint
    // between samples. Keep the tight-touch limit throughout the duel.
    if(p.duel?.knockDuration){
     assert.ok(ahead>.75&&p.duel.knockAge>=0&&p.duel.knockAge<p.duel.knockDuration);
     assert.ok(f.motions?.some(m=>m.id===carrier.id&&m.key==="sprint"));
     assert.ok((f.ball.x-p.x)*dir>0&&distance<1.8&&f.ball.height===0);
     pushes++;
    }else assert.ok(distance<1.1);
    if(ahead>.75){beat++;break;}
   }
  }
  return total;
 }
 // At five metres the fullback can arrive late and foul instead of
 // winning the ball. Also exercise a closer, clean tackling window.
 for(const gap of [5,4.5])assert.ok(attempts(95,gap)>attempts(56,gap));
 assert.ok(moves.has("feint")&&moves.has("cut"));
 assert.ok(beat>0&&lost>0&&pushes>0);
});


test("a close defender triggers a shoulder drop followed by a mirrored exit, never an extra free touch",()=>{
 for(const dir of [1,-1])for(const side of [1,-1]){
  const {play,carrier}=scenario({side,dir,gap:3.5});
  const frames=play();
  const player=f=>f.players.find(p=>p.id===carrier.id);
  const fake=player(frames[1]),exit=player(frames[3]);
  assert.equal(fake.duel?.shoulder,true);
  assert.equal(fake.duel.exit,-side*dir);
  assert.ok(fake.duel.age>0&&fake.duel.age<exit.duel.age);
  assert.ok(fake.vy*side>0&&exit.vy*side<0&&exit.vx*dir>0);
  for(const frame of frames.slice(1,4)){
   const p=player(frame);
   assert.equal(frame.ball.carrierId,carrier.id);
   assert.ok(Math.hypot((frame.ball.x-p.x)*105,(frame.ball.y-p.y)*68)<1.06);
  }
  assert.deepEqual(play(),frames);
 }
});

"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine"])
 require("../game/"+m+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),opts={seed:"open-stride",homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",captureFrames:true};
function situation(dir,mode){
 const w=S.run(home,away,{...opts,endMinute:0}).world;
 w.restart=null;w.time=21;w.phase="패스 연결";
 const team=w.players.filter(p=>p.dir===dir),opp=w.players.filter(p=>p.dir!==dir);
 const x=t=>dir===1?t:S.W-t;
 const place=(p,t,y,v=0)=>Object.assign(p,{x:x(t),tx:x(t),y,ty:y,vx:v*dir,vy:0,think:1});
 for(const p of team)place(p,5+p.index,4+p.index*4);
 for(const p of opp)place(p,6+p.index,62-p.index*4);
 place(opp[0],103,34);place(opp[1],101,6);
 const runner=team[9],support=team[7];
 place(runner,55,31,3.6);
 runner.hold=.88;
 w.attack={side:runner.side,mode:"link",lane:1,started:20,advanced:21,peak:55,passes:0,stale:0};
 place(support,65,43);
 if(mode==="blocked"){
  place(runner,45,32,2.5);place(opp[4],48,32);place(support,67,32);place(team[6],53,44);
  runner.hold=1.6;
 }
 if(mode==="box"){
  place(runner,93.7,39,-1.4);
  place(support,90,23);
  Object.assign(w.ball,{x:x(92),y:35,z:0,vx:dir*3.5,vy:10,vz:0,owner:null,side:runner.side,
   flight:{kind:"pass",rolling:true,side:runner.side,playerId:support.id,receiver:runner.id,
    origin:{x:x(90),y:23},point:{x:x(93.4),y:39},age:.8,travelTime:1.2}});
  runner.hold=0;
 }else Object.assign(w.ball,{x:runner.x+.65*dir,y:runner.y,owner:runner.id,side:runner.side});
 const play=()=>S.run(home,away,{...opts,endMinute:1,previous:w}).frames[0];
 return {play,runner,support};
}

for(const dir of [1,-1]){
 test("a moving carrier takes the space, then releases the open teammate "+dir,()=>{
  const {runner,support,play}=situation(dir,"open"),frames=play();
  const run=frames[2],outlet=frames.find(f=>f.release?.playerId===runner.id);
  assert.equal(run.ball.carrierId,runner.id);
  assert.ok((run.ball.x-frames[0].ball.x)*S.W*dir>1.5);
  assert.equal(outlet.release.kind,"pass");
  assert.equal(outlet.trail.receiver,support.id);
  assert.ok(outlet.step>run.step&&outlet.step<=12);
 });
 test("a defender in the lane invites a feint before release "+dir,()=>{
  const {runner,play}=situation(dir,"blocked"),frames=play();
  const move=frames[1].players.find(p=>p.id===runner.id).duel;
  assert.equal(move?.kind,"feint");
  assert.equal(frames[2].ball.carrierId,runner.id);
  assert.ok(dir*frames[2].players.find(p=>p.id===runner.id).vx>0);
 });
 test("a receiver opens up to a square ball before shooting "+dir,()=>{
  const {runner,play}=situation(dir,"box"),frames=play();
  assert.equal(frames[1].trail?.receiver,runner.id);
  assert.equal(frames[2].ball.carrierId,runner.id);
  assert.ok(frames[2].players.find(p=>p.id===runner.id).vx*dir*S.W>.85);
  const strike=frames.find(f=>f.release?.playerId===runner.id);
  assert.equal(strike?.release.kind,"shot");
  assert.ok(strike.step>=6&&strike.step<=8);
  assert.deepEqual(play(),frames);
 });
}

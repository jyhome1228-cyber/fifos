"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine"])require("../game/"+name+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize({tempo:"fast",approach:"possession",passing:"short"});

// Place a tempting short outlet behind a fast attacker. Mirror the pitch,
// including velocities and the actual keeper, for the other attacking side.
function attack(dir,x,y,{blocked=false,cut=false,captureFrames=true}={}){
 const opts={homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",seed:cut?"cut-5":"direct-5"};
 const w=S.run(home,away,{...opts,endMinute:0}).world;
 const own=w.players.filter(p=>p.dir===dir),opp=w.players.filter(p=>p.dir!==dir);
 const carrier=own[9],outlet=own[6],X=v=>dir>0?v:S.W-v;
 const put=(p,u,v,vx=0,vy=0)=>Object.assign(p,{x:X(u),tx:X(u),y:v,ty:v,vx:vx*dir,vy,think:2});
 own.forEach((p,i)=>put(p,8+i*3.8,6+i*5));
 opp.forEach((p,i)=>put(p,16+i*4.8,60-i*5));
 w.restart=null;w.time=16;
 put(opp[0],103,34);put(opp[1],99,12);
 put(carrier,x,y,5,(34-y)*.115);
 if(cut){
  w.flankRun=carrier.id;
  put(outlet,91,34,1);
  put(opp[2],x-.5,y+Math.sign(y-34)*2.35,1);
 }else{
  put(opp[2],x-5,y+1,3);
  put(outlet,x-7,36);
  if(blocked)put(opp[3],x+5,y+(34-y)*5/(S.W-x));
 }
 Object.assign(carrier,{hold:cut?1.55:1.9,runIn:5});
 Object.assign(w.ball,{x:X(x+.6),y,owner:carrier.id,side:carrier.side});
 const chance=S.chanceFor(carrier,opp);
 const report=S.run(home,away,{...opts,endMinute:1,previous:w,captureFrames,trackAnalysis:true});
 const first=report.frames[0]?.find(f=>f.release);
 return {report,first,chance,carrier,outlet,X};
}

for(const dir of [1,-1]){
 test("open diagonal "+dir+" keeps the run and shoots before recycling to the free outlet",()=>{
  for(const [x,y] of [[72,21],[75,21],[78,21],[81,21],[84,21],[84,19]]){
   const {first,report,chance,carrier,X}=attack(dir,x,y);
   assert.ok(chance.clear&&!chance.through&&!chance.one);
   assert.equal(first.release.playerId,carrier.id);
   assert.equal(first.release.kind,"shot");
   assert.ok(X(first.release.x*S.W)>x+4);
   assert.ok(report.frames[0].filter(f=>f.step<first.step).every(f=>f.ball.carrierId===carrier.id));
   assert.equal(report.timeline[0].playerId,carrier.id);
   const plain=attack(dir,x,y,{captureFrames:false}).report;
   assert.deepEqual(report.timeline,plain.timeline);
   assert.deepEqual(report.teamMetrics,plain.teamMetrics);
  }
 });
 test("a defender on the same diagonal "+dir+" still allows the safer layoff",()=>{
  const {first,chance,outlet}=attack(dir,84,19,{blocked:true});
  assert.ok(!chance.clear&&!chance.through);
  assert.equal(first.release.kind,"pass");
  assert.equal(first.trail.receiver,outlet.id);
  assert.ok(Math.sin(first.release.yaw)*dir<0);
 });
 test("a byline cutback to the central runner remains available on both flanks "+dir,()=>{
  for(const y of [13,55]){
   const {first,outlet}=attack(dir,98,y,{cut:true});
   assert.equal(first.phase,"컷백");
   assert.equal(first.release.kind,"pass");
   assert.equal(first.trail.receiver,outlet.id);
   assert.ok(Math.sin(first.release.yaw)*dir<0&&Math.cos(first.release.yaw)*(34-y)>0);
  }
 });
}

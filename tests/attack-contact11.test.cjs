"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine"])require("../game/"+m+".js");
const S=FIFOSSpatial;
const detail=FIFOSTactics.normalize();
function p(dir=1){return {row:3,dir,x:dir===1?73:32,y:32,vx:dir*3,vy:0,runIn:4,detail};}
for(const dir of [-1,1]){
 test("open runway and actual closing opponent "+dir,()=>{
  const runner=p(dir),enemy={row:1,x:runner.x+12*dir,y:44,vx:0,vy:0};
  assert.equal(S.openForwardCorridor(runner,[enemy],11),true);
  assert.equal(S.openForwardCorridor(runner,[{...enemy,x:runner.x+7*dir,y:34,vx:-dir*2}],7),false);
  assert.equal(S.openForwardCorridor(runner,[enemy],3),false);
  assert.equal(S.openForwardCorridor({...runner,vx:-dir*2},[enemy],11),false);
  assert.equal(S.openForwardCorridor({...runner,detail:{...detail,approach:"possession"}},[enemy],11),false);
 });
 test("a clear planted shot is not a backward outlet "+dir,()=>{
  const runner={...p(dir),x:dir===1?88:17};
  const c={clear:true,forward:17,d:17.12,dy:2,pressure:4};
  assert.equal(S.openFinish(runner,c),true);
  assert.equal(S.openFinish(runner,{...c,clear:false}),false);
  assert.equal(S.openFinish(runner,{...c,pressure:2}),false);
  assert.equal(S.openFinish({...runner,vx:-dir*2},c),false);
  assert.equal(S.openFinish({...runner,duel:{duration:.4}},c),false);
  assert.equal(S.openFinish(runner,{...c,dy:17}),false);
 });
}
test("slide spill follows contact plus sideways momentum, not a feet-to-feet snap",()=>{
 const carrier={vx:3,vy:5},defender={vx:5,vy:0};
 const v=S.tackleSpillVelocity(carrier,defender,1.1,0,4);
 assert.ok(v.vx>4&&v.vx<=8);
 assert.ok(v.vy>.5&&v.vy<=1.25);
 const mirror=S.tackleSpillVelocity({vx:-3,vy:-5},{vx:-5,vy:0},-1.1,0,4);
 assert.equal(v.vx,-mirror.vx);assert.equal(v.vy,-mirror.vy);
 assert.ok(Math.hypot(v.vx,v.vy)<8.2);
});

test("a live open midfield carrier takes several strides rather than immediately passing backwards",()=>{
 const [home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
 const opts={homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",seed:"open11-1"};
 const w=S.run(home,away,{...opts,endMinute:0}).world;
 w.restart=null;w.time=12;
 const team=w.players.filter(p=>p.dir===1),opp=w.players.filter(p=>p.dir===-1);
 function put(p,x,y,vx=0){Object.assign(p,{x,tx:x,y,ty:y,vx,vy:0,think:1.6});}
 for(const p of team)put(p,3+p.index*1.5,5+p.index*4);
 for(const p of opp)put(p,3+p.index*1.4,60-p.index*4);
 put(team[0],2,34);put(opp[0],103,34);
 const carrier=team[8],support=team[6];
 put(carrier,64,34,3.2);Object.assign(carrier,{hold:1.9,runIn:4});
 put(support,61,42,.15);put(opp[3],72,27);put(opp[4],78,23);
 Object.assign(w.ball,{owner:carrier.id,x:64.65,y:34,side:carrier.side});
 const frames=S.run(home,away,{...opts,endMinute:1,captureFrames:true,previous:w}).frames[0];
 for(const f of frames.slice(1,4)){assert.equal(f.ball.carrierId,carrier.id);assert.ok(f.ball.x>frames[0].ball.x);}
 const release=frames.find(f=>f.release?.playerId===carrier.id);
 assert.ok(!release||release.step>=8,"the free runner should not instantly recycle the ball");
});

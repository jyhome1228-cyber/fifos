"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine"])require("../game/"+name+".js");
const S=FIFOSSpatial,detail=FIFOSTactics.normalize();
for(const d of [1,-1]){
 const px=x=>d>0?x:105-x;
 const p=(side,x,y,vx=0,vy=0)=>({id:side+"-"+x+"-"+y,active:true,side,dir:side==="home"?d:-d,row:3,x:px(x),y,vx:d*vx,vy,burst:6,hold:0,detail});
 test("curved off-ball run checks and brakes against a stepping defence "+d,()=>{
  const runner=p("home",71,27,4),passer=p("home",61,38,2);
  const opp=[p("away",101,34),p("away",77,25,-3),p("away",75,41,-2)];
  const w={ball:{x:passer.x,y:passer.y},time:10,players:[runner,passer,...opp]};
  const plan={owner:passer.id,runner:runner.id,x:71,fromY:27,y:22,start:10,readyAt:10.28,until:12};
  const projected=S.runLine(w,runner,opp);
  assert.ok(Math.abs(projected-75.92)<.001);
  const check=S.timedRunTarget(w,runner,passer,plan,opp);
  assert.equal(check.ready,false);
  assert.ok(Math.abs(check.y-27)<2);
  w.time=10.6;
  const burst=S.timedRunTarget(w,runner,passer,plan,opp);
  assert.equal(burst.ready,true);assert.ok(burst.y<check.y);
  assert.ok((burst.x-check.x)*d>0);
  assert.ok((px(projected)-burst.x)*d>2.5);
  passer.firstTouch={duration:.42};passer.hold=.15;
  assert.equal(S.timedRunTarget(w,runner,passer,plan,opp).ready,false);
  passer.hold=.5;
  // The defender stepping up must induce a shorter target, not an instant position change.
  opp[1].x=px(72);opp[2].x=px(71);
  const brake=S.timedRunTarget(w,runner,passer,plan,opp);
  assert.ok((brake.x-runner.x)*d<0);
  assert.equal(runner.x,px(71));assert.equal(runner.vx,4*d);
 });
 test("contact exit stays away from the trailing shoulder and aborts for cover "+d,()=>{
  const carrier=p("home",62,34,2),marker=p("away",61.5,33,2);
  const open=S.shieldReleaseLane(carrier,marker,[marker]);
  assert.equal(open.side,1);assert.ok((open.x-carrier.x)*d>3&&open.y>carrier.y);
  const covered=p("away",65.6,36);
  assert.equal(S.shieldReleaseLane(carrier,marker,[marker,covered]),null);
  assert.equal(S.shieldReleaseLane({...carrier,vx:-2*d},marker,[marker]),null);
  assert.equal(carrier.x,px(62));assert.equal(carrier.vx,2*d);
 });
}

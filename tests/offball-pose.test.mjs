import {test} from "node:test";
import assert from "node:assert/strict";
import "../game/spatial-engine.js";
import "../game/match-view.js";
import {offballStep} from "../game/match-3d.mjs";

const run={owner:"o",runner:"r",marker:"m",partner:"p",phase:"check",side:1,weight:1};
const shape=["o","r","p","m","n","g"].map((id,i)=>({
 id,side:i<3?"home":"away",row:i===5?0:2,position:i===5?"GK":"CM",x:.55+.02*i,y:.3+.03*i
}));
function sample(a=run,b=run,minute=1){
 const s={frames:[],ownHome:true,fixture:{report:{timeline:[]}}};
 const pair=s.frames[minute-1]=[a,b].map((offball,i)=>({
  offball,step:i*2,players:shape,phase:"드리블",ball:{carrierId:"o",x:.55,y:.3,height:0}
 }));
 const at=t=>FIFOSPitch.spatialFrame(s,minute,t,{}).offball;
 return {at,s,pair};
}
test("the sampled check blends into the actual break on the replay clock",()=>{
 const {at,pair}=sample(run,{...run,phase:"bend",weight:.6});
 const half=at(.5);
 assert.equal(half.check,.5);assert.equal(half.bend,.3);assert.equal(half.burst,0);
 assert.equal(half.weight,.8);assert.equal(half.partner,"p");
 const early=at(.25),late=at(.75);
 assert.ok(early.check>late.check&&early.bend<late.bend);
 assert.deepEqual(at(.25),early);assert.deepEqual(at(.5),half);
 assert.equal(pair[0].offball.check,undefined);
 assert.equal(sample(null,run).at(.5).check,.5);
 assert.equal(sample(run,null).at(.5).check,.5);
});
test("changes of runner, direction, marker or possession unload the pose",()=>{
 for(const change of [{runner:"p",partner:"r"},{side:-1},{marker:"n"}]){
  const {at}=sample(run,{...run,...change});
  assert.equal(at(.25).weight,.5);assert.equal(at(.5),undefined);
  assert.equal(at(.75).weight,.5);
 }
 const {at,pair}=sample();
 pair[1].ball.carrierId="p";
 assert.equal(at(.25).weight,.5);assert.equal(at(.5),undefined);assert.equal(at(.75),undefined);
 pair[1].ball.carrierId=null;
 assert.equal(at(.8),undefined);
});
test("a substitute cannot inherit another runner's move, and play stops at a cut",()=>{
 for(const id of ["m","o","r","p"]){
  const {at,pair}=sample();
  pair[1].players=shape.filter(p=>p.id!==id);
  if(id==="p")assert.equal(at(.25).partner,null);
  else assert.equal(at(.25),undefined);
 }
 for(const invalid of [{marker:"r"},{marker:"p"},{runner:"g"},{runner:"o"},{runner:"n"}]){
  const cue={...run,...invalid};
  assert.equal(sample(cue,cue).at(.25),undefined);
 }
 const {at,pair}=sample();
 pair[1].ball.x=.9;
 assert.equal(at(.25),undefined);
 pair[1].ball.x=.55;pair[1].restart={kind:"corner"};
 assert.equal(at(.25),undefined);
 for(const minute of [45,90])assert.equal(sample(run,run,minute).at(1),undefined);
 const pause=sample();pause.s.medicalScene=true;
 assert.equal(pause.at(.25),undefined);
});
test("the gaze checks the ball before the turn and the bank mirrors both pitch axes",()=>{
 for(const d of [-1,1])for(const side of [-1,1]){
  const step=(phase,drive=0,speed=4)=>offballStep(
   sample({...run,side,phase},null).at(0),shape[1],d*Math.PI/2,-4*d,10*side,speed,drive,.6
  );
  const check=step("check",-1),turn=step("bend"),burst=step("burst",.85);
  assert.ok(check.glance*side*d<0&&Math.abs(check.glance)>1);
  assert.ok(Math.abs(check.glance)>Math.abs(turn.glance)&&Math.abs(turn.glance)>Math.abs(burst.glance));
  assert.ok(check.drop>turn.drop&&turn.drop>burst.drop);
  assert.ok(check.bank*turn.bank<0&&turn.bank*side*d<0);
  assert.ok(check.step>0&&burst.step===0&&burst.launch>turn.launch);
  assert.equal(step("burst",.9,0).launch,0);
  assert.equal(step("burst",-.8).launch,0);
  const rear=z=>offballStep(sample({...run,side},null).at(0),{...shape[1],dir:d},d*Math.PI/2,-10*d,z,2,0,.3);
  assert.ok(rear(.1).glance*side*d>1);
  assert.equal(rear(.1).glance,rear(-.1).glance);
 }
 const cue=sample().at(.5);
 for(const i of [0,2,3,5])assert.equal(offballStep(cue,shape[i],0,0,3,3,0,0),null);
});

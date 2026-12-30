import {createRequire} from "node:module";
import {test} from "node:test";
import assert from "node:assert/strict";
import {secondBallStep,worldFrame} from "../game/match-3d.mjs";
const require=createRequire(import.meta.url);
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),options={seed:"second-ball",homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced"};
function race(side="home",delay=0,lead=0,clear=false){
 const w=S.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;
 for(const p of w.players)Object.assign(p,{x:(p.side==="home"?5:54)+p.index*3,y:p.side==="home"?7:61,vx:0,vy:0});
 const picker=w.players.find(p=>p.side===side&&p.row===2),other=w.players.find(p=>p.side!==side&&p.row===2);
 const keeper=w.players.find(p=>p.side===side&&!p.row);
 const d=picker.dir,x=v=>d===1?v:105-v,X=clear?11:44;
 Object.assign(picker,{x:x(X-1-lead),y:34-.67*d,vx:3.8*d,vy:.6*d});
 Object.assign(other,{x:x(X+2.05+delay),y:34+.7*d,vx:-4.1*d,vy:-.85*d});
 if(clear)w.parry={id:keeper.id,time:-.64,rise:.25};
 w.ball={x:x(X),y:34,z:0,vx:d*1.5,vy:0,vz:0,owner:null,side,
  flight:{kind:clear?"clearance":"loose",playerId:keeper.id,point:{x:x(X+3),y:34},origin:{x:x(X-1.5),y:34},side,age:.64,rolling:!clear,deflected:clear,rebound:clear}};
 const r=S.run(home,away,{...options,previous:w,endMinute:1,captureFrames:true});
 const s={frames:r.frames,fixture:{report:r},ownHome:true},frames=r.frames[0];
 const at=t=>FIFOSPitch.spatialFrame(s,1,t/5,{});
 return {frames,picker,other,at};
}
for(const side of ["home","away"])test(side+" contested loose ball stays free up to the swept pickup tick",()=>{
 const {frames,at,picker,other}=race(side),before=at(.09),touch=at(.10);
 assert.equal(before.phase,"세컨드볼 경합");
 assert.equal(before.ball.carrierId,null);
 const cue=touch.secondBall;
 assert.equal(cue.kind,"spill");
 assert.equal(cue.id,picker.id);
 assert.equal(cue.otherId,other.id);
 assert.equal(cue.age,0);
 assert.equal(touch.ball.carrierId,picker.id);
 assert.equal(touch.ball.x,cue.x);
 assert.equal(touch.ball.y,cue.y);
 assert.equal(touch.phase,"세컨드볼 확보");
 assert.equal(at(.54).secondBall,undefined);
 assert.deepEqual(at(.10).secondBall,cue);
 assert.equal(frames[1].ball.carrierId,cue.id);
 const players=worldFrame(touch).players;
 const pose=(id,age)=>secondBallStep({...cue,age},players.find(p=>p.id===id),0);
 const first=pose(cue.id,.09),late=pose(cue.otherId,.09);
 assert.ok(first.protect>.4&&first.brake===0);
 assert.ok(late.brake>.4&&late.protect===0);
 assert.equal(late.side,-first.side);
 assert.equal(pose(cue.otherId,.45),null);
 assert.equal(pose(cue.id,-.4),null);
 assert.equal(secondBallStep(cue,{id:"spectator"},0),null);
});
test("a keeper parry cleared on contact keeps the strike and no spurious owner",()=>{
 const {at,picker}=race("home",0,0,true),m=at(.1);
 assert.equal(m.secondBall.kind,"parry");
 assert.equal(m.secondBall.clear,true);
 assert.equal(m.release.kind,"clearance");
 assert.equal(m.release.playerId,picker.id);
 assert.equal(m.phase,"세컨드볼 걷어내기");
 assert.equal(m.ball.carrierId,null);
 assert.equal(at(.31).secondBall,undefined);
});
test("a distant opponent does not turn an uncontested pickup into a race",()=>{
 const {at,picker}=race("home",6),m=at(.2);
 assert.equal(m.secondBall,undefined);
 assert.equal(m.ball.carrierId,picker.id);
});

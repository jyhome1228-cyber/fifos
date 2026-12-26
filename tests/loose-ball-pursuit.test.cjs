"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine"])require("../game/"+name+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),options={seed:"track",homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",endMinute:1,captureFrames:true};
function scene(){
 const w=S.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;
 for(const p of w.players)Object.assign(p,{x:(p.side==="home"?5:55)+p.index*4,y:p.side==="home"?7:61,vx:0,vy:0,think:0});
 return w;
}
const play=w=>S.run(home,away,{...options,previous:w}).frames[0];
for(const dir of [-1,1])test("a runner cuts across the path of a clearance in direction "+dir,()=>{
 const w=scene(),x=v=>dir===1?v:105-v,near=w.players[6],runner=w.players[7];
 // The nearer midfielder is running the wrong way. The next player has
 // time to reach the lane if he moves before the ball passes the first.
 Object.assign(near,{x:x(38),y:30,vx:-dir*5,vy:0});
 Object.assign(runner,{x:x(55),y:39,vx:dir,vy:-2});
 w.ball={x:x(35),y:34,z:.4,vx:dir*19,vy:0,vz:0,owner:null,side:"away",
  flight:{kind:"clearance",playerId:w.players[16].id,point:{x:x(56),y:34},origin:{x:x(20),y:34},side:"away",age:1.2}};
 const samples=play(w);
 const touch=samples.find(frame=>frame.ball.carrierId);
 assert.equal(touch?.ball.carrierId,runner.id);
 assert.ok(touch.step*S.DT<=1.4);
 let prev=runner;
 for(const frame of samples.slice(1)){
  if(frame===touch)break;
  const p=frame.players.find(q=>q.id===runner.id);
  assert.ok(p.y*S.H<prev.y);
  assert.ok(Math.hypot(p.x*S.W-prev.x,p.y*S.H-prev.y)<1.7);
  assert.ok(!frame.restart);
  prev={x:p.x*S.W,y:p.y*S.H};
 }
});
test("an opening first touch stays within reach even when moving diagonally",()=>{
 const w=scene(),p=w.players[7];
 Object.assign(p,{x:44,y:32,vx:4,vy:4,firstTouch:{dx:.6,dy:.65,duration:.4,push:.35,open:.42}});
 w.ball={x:44.6,y:32.65,z:0,vx:0,vy:0,vz:0,owner:p.id,side:p.side,flight:null};
 const {players,ball}=play(w)[1],receiver=players.find(q=>q.id===p.id);
 assert.equal(ball.carrierId,p.id);
 const dx=(ball.x-receiver.x)*S.W,dy=(ball.y-receiver.y)*S.H;
 assert.ok(dx>0&&dy>0);
 assert.ok(Math.hypot(dx,dy)<=1.05+1e-8);
});

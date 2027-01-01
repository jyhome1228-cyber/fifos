"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize();
const opts={seed:"strike-0",homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced",captureFrames:true,endMinute:1};
function openPitch(){
 const w=S.run(home,away,{...opts,endMinute:0}).world;
 w.restart=null;
 for(const p of w.players)Object.assign(p,{x:30+p.index*3,y:p.side==="home"?5:63,vx:0,vy:0,think:0});
 Object.assign(w.ball,{x:38,y:34,owner:null,side:"away",vx:6,vy:0,
  flight:{kind:"clearance",playerId:w.players[16].id,side:"away",origin:{x:31,y:34},point:{x:41,y:34},age:1.2}});
 return w;
}
function replay(previous){
 const report=S.run(home,away,{...opts,...(previous?{previous}:{seed:"ball-replay"})});
 const s={frames:report.frames,fixture:{report},ownHome:true};
 return {frames:report.frames[0],at:t=>FIFOSPitch.spatialFrame(s,1,t/5,{})};
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+" vs "+b);

test("a descending through ball reaches the instep before the cushion takes it to grass",()=>{
 const w=openPitch(),p=w.players.find(q=>q.side==="away"&&q.index===9);
 Object.assign(p,{x:40.246,y:39.815,vx:-.525,vy:-.07});
 Object.assign(w.ball,{x:40.909,y:37.056,z:1.51,vx:-5.178,vy:15.655,vz:-4.7,
  flight:{kind:"pass",side:"away",dir:-1,loft:true,through:true,timedRun:true,playerId:w.players.find(q=>q.side==="away"&&q.index===8).id,
   receiver:p.id,origin:{x:48.93,y:12.803},point:{x:40.007,y:39.783},age:1.5,travelTime:1.674}});
 const {frames,at}=replay(w),f=frames.find(f=>f.groundTouch),c=f.groundTouch,t=f.step*.1-c.age;
 assert.ok(t>.15&&t<.2&&c.height>.4&&c.height<.65);
 const pre=at(t-.001),hit=at(t),post=at(t+.001);
 assert.equal(pre.ball.carrierId,null);
 assert.equal(hit.ball.carrierId,p.id);
 close(hit.groundTouch.age,0);close(hit.ball.height/4,c.height);
 close(hit.ball.x,c.x);close(hit.ball.y,c.y);
 assert.ok(pre.ball.height>hit.ball.height&&hit.ball.height>post.ball.height);
 assert.ok(at(t+c.duration/2).ball.height>0);
 assert.equal(at(t+c.duration+.01).ball.height,0);
 assert.deepEqual(at(t).ball,hit.ball);
});

test("a ground kick stays down and a dribble impulse between samples survives seeking",()=>{
 const {frames,at}=replay(),kick=frames.find(f=>f.release?.restart==="kickoff");
 const start=kick.step*.1-kick.release.age;
 for(const t of [start,start+.03,start+.11,start+.25])assert.equal(at(t).ball.height,0);
 assert.match(kick.release.foot,/^[LR]$/);
 const f=frames.find(f=>f.mid?.tap),t=(f.step+1)*.1,m=at(t);
 close(m.ball.x,f.mid.x);close(m.ball.y,f.mid.y);
 close(m.carryTap.age,0);assert.equal(m.carryTap.foot,f.mid.tap);
 assert.ok(at(t-.04).carryTap.age<0&&at(t+.04).carryTap.age>0);
 assert.deepEqual(at(t).ball,m.ball);
});

test("only a driven boot contact lifts the rolling ball, with a smaller second skip on a pass",()=>{
 const {frames,at}=replay();
 const tap=frames.find(f=>f.mid?.skipSpeed>.6),pass=frames.find(f=>f.release?.skipSpeed);
 assert.ok(tap&&pass);
 const age=(tap.step+1)*.1,start=pass.step*.1-pass.release.age;
 const height=t=>at(t).skipHeight||0;
 for(const [t,v] of [[age,tap.mid.skipSpeed],[start,pass.release.skipSpeed]]){
  const peak=t+v/9.8;
  close(height(t),0);
  close(height(peak),v*v/19.6);
  close(height(t+v/4.9),0);
  close(at(peak).ball.height,0);
  assert.ok(height(peak)<.072);
  const echo=height(t+v/4.9+.42*v/9.8);
  if(t===age)close(echo,0);
  else close(echo,(v*.42)**2/19.6);
  close(height(t+.35),0);
  close(height(peak),v*v/19.6);
 }
 const kickoff=frames.find(f=>f.release?.restart==="kickoff");
 assert.equal(kickoff.release.skipSpeed,undefined);
 close(height(kickoff.step*.1-kickoff.release.age+.08),0);
});

test("a small first hop can take off and settle between two samples without vanishing",async()=>{
 const {worldFrame}=await import("../game/match-3d.mjs");
 const w=openPitch();
 Object.assign(w.ball,{z:.04196,vz:-2});
 const {frames,at}=replay(w),end=frames[1].turf;
 assert.ok(end?.settled&&end.previous);
 const hit=.2-end.age,first=hit-(end.time-end.previous.time);
 close(first,.02);
 assert.ok(hit>first&&hit<.2);
 const peak=end.previous.speed**2/19.6;
 close(worldFrame(at(first)).ball.worldY,.11);
 close(worldFrame(at((first+hit)/2)).ball.worldY,.11+peak);
 close(worldFrame(at(hit)).ball.worldY,.11);
 assert.equal(at(.25).ball.height,0);
});

test("a slowly rolling unattended ball stops in finite time without reversing",()=>{
 const w=openPitch();
 Object.assign(w.ball,{z:0,vz:0,vx:.55});
 const {frames}=replay(w);
 const xs=frames.slice(0,10).map(f=>105*f.ball.x);
 assert.ok(xs[1]>xs[0]&&xs.at(-1)<xs[0]+.25);
 assert.ok(xs.every((x,i)=>!i||x>=xs[i-1]));
 assert.equal(xs[5],xs.at(-1));
});

test("an untouched cross carries beyond the intended receiver until actual impact",()=>{
 const w=openPitch();
 Object.assign(w.ball,{z:2.5,vz:-1,vx:12});
 Object.assign(w.ball.flight,{kind:"pass",cross:true,loft:true,dir:-1,point:{x:38.5,y:34},travelTime:1.25});
 const {frames}=replay(w);
 const first=frames[1].ball,second=frames[2].ball;
 assert.ok(second.height>0&&first.height>second.height);
 assert.ok((second.x-first.x)*105>2.3);
});

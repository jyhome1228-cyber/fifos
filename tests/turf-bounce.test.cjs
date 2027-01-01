"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
for(const mod of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view","match-display"])require("../game/"+mod+".js");
const S=FIFOSSpatial,[home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
const detail=FIFOSTactics.normalize(),options={seed:"turf",homeDetails:detail,awayDetails:detail,homeTactic:"balanced",awayTactic:"balanced"};
function attempt(dir=1,weather="clear",rolling=false){
 const w=S.run(home,away,{...options,endMinute:0}).world;
 w.restart=null;
 for(const p of w.players)Object.assign(p,{x:(p.side==="home"?5:55)+p.index*3,y:p.side==="home"?7:61,vx:0,vy:0,think:0});
 const origin={x:dir>0?36:69,y:34},point={x:origin.x+dir*5,y:34};
 Object.assign(w.ball,origin,{z:rolling?0:2.5,vx:dir*13,vy:0,vz:rolling?0:-5,owner:null,side:"away",
  flight:{kind:rolling?"pass":"clearance",rolling,playerId:w.players[16].id,point,origin,side:"away",age:1.2}});
 const r=S.run(home,away,{...options,previous:w,weather,endMinute:1,captureFrames:true});
 const s={frames:r.frames,fixture:{report:r},ownHome:true};
 return {frames:r.frames[0],view:sec=>FIFOSPitch.spatialFrame(s,1,sec/5,{})};
}
test("a clearance meets the turf between samples, rebounds lower and settles in both directions",()=>{
 for(const dir of [-1,1]){
  const {frames,view}=attempt(dir);
  const first=frames.find(f=>f.turf),second=frames.find(f=>f.turf?.count===2);
  assert.equal(first.turf.count,1);
  assert.ok(second.turf.speed<first.turf.speed);
  for(const f of [first,second]){
   const t=f.step*.1-f.turf.age;
   if(f===first)assert.ok(Math.abs(t-(Math.sqrt(74)-5)/9.8)<1e-7);
   const hit=view(t),pre=view(t-.04),post=view(t+.04);
   assert.equal(hit.turf.count,f.turf.count);
   assert.equal(hit.ball.height,0);
   assert.ok(Math.abs(hit.ball.x-f.turf.x)<1e-6);
   assert.ok(pre.ball.height>0&&post.ball.height>0);
   assert.ok((post.ball.x-hit.ball.x)*dir>0&&(hit.ball.x-pre.ball.x)*dir>0);
   assert.deepEqual(hit.ball,view(t).ball);
  }
  assert.equal(view(1.66).ball.height,0);
 }
});
test("wet turf and snow reduce the bounce and never add hops to a rolling ball",()=>{
 const speed=weather=>attempt(1,weather).frames.find(f=>f.turf).turf.speed;
 assert.ok(speed("clear")>speed("rain")&&speed("rain")>speed("blizzard"));
 assert.ok(!attempt(1,"rain",true).frames.some(f=>f.turf));
});

test("a firm dry landing has a final low skip before rolling, with no extra lift on wet grass",()=>{
 for(const weather of ["clear","rain"]){
  const {view}=attempt(1,weather),hits=[];
  for(let j=0;j<165;j++){
   const t=j/100,cue=view(t).turf;
   if(!cue||hits.at(-1)?.time===cue.time)continue;
   hits.push({...cue,at:t-cue.age});
  }
  const settle=hits.pop();
  assert.ok(settle.settled);
  assert.equal(hits.length,weather==="clear"?3:2);
  let previous=1;
  for(const {at,speed} of hits){
   const peak=view(at+speed/9.8).ball.height/4;
   assert.equal(view(at).ball.height,0);
   assert.ok(peak>0&&peak<previous&&Math.abs(peak-speed*speed/19.6)<1e-6);
   previous=peak;
  }
  assert.equal(view(settle.at+.03).ball.height,0);
  if(weather==="clear")assert.ok(previous<.025);
 }
});
test("3D shows even a low second hop and blends in and out without a height jump",async()=>{
 const {worldFrame}=await import("../game/match-3d.mjs");
 const {frames,view}=attempt(),y=s=>worldFrame(view(s)).ball.worldY;
 const second=frames.find(f=>f.turf?.count===2),t=second.step*.1-second.turf.age;
 assert.equal(y(t),.11);
 const peak=second.turf.speed**2/19.6;
 assert.ok(peak<.11);
 assert.ok(Math.abs(y(t+second.turf.speed/9.8)-(.11+peak))<1e-6);
 for(const s of [t,...frames.filter(f=>f.step>0&&f.step<19).map(f=>f.step*.1)])
  assert.ok(Math.abs(y(s+.00001)-y(s-.00001))<.001);
 const untouched={players:[],ball:{x:.5,y:.5,height:4}};
 assert.equal(worldFrame(untouched).ball.worldY,1);
});

test("enlarged broadcast and wide balls retain both physical rebound heights and the final turf contact",async()=>{
 const {worldFrame,visibleBallY}=await import("../game/match-3d.mjs");
 const {frames,view}=attempt();
 const second=frames.find(f=>f.turf?.count===2&&!f.turf.settled),settle=frames.find(f=>f.turf?.settled);
 assert.ok(settle,"final decline reaches grass between fixed samples");
 const t=second.step*.1-second.turf.age,peak=second.turf.speed**2/19.6;
 const hit=settle.step*.1-settle.turf.age;
 for(const radius of [.12,.172,.208]){
  const y=time=>{const m=view(time);return visibleBallY(worldFrame(m).ball.worldY,radius,m.turfBlend)};
  assert.ok(Math.abs(y(t+second.turf.speed/9.8)-radius-peak)<1e-6);
  assert.ok(Math.abs(y(hit)-radius)<1e-6);
  assert.ok(y(hit-.02)>radius&&Math.abs(y(hit+.02)-radius)<1e-6);
 }
});

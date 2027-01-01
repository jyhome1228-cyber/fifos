"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
require("../game/spatial-engine.js");
const {cushionCarry,DT}=FIFOSSpatial;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
test("a braking control never jumps to the opposite foot",()=>{
 for(const dir of [-1,1]){
  const p={x:52,y:34,vx:0,vy:0,dir,hold:.7,preferredFoot:"R"};
  let b={x:p.x-dir*.57,y:p.y+.12*dir},prev={vx:dir*2,vy:dir*.2,foot:-1};
  const target={x:p.x+dir*.54,y:p.y};
  let best=gap(b,target);
  for(let i=0;i<8;i++){
   const next=cushionCarry(p,b,target,prev);
   assert.ok(gap(b,next)<=.31,"finite boot impulse");
   assert.ok(gap(p,next)<=1.075,"within playing reach");
   assert.ok(gap(target,next)<=best+.001,"settles without overshoot");
   best=gap(target,next);b=prev=next;
  }
  assert.ok(best<.05);
 }
});
test("a diagonal first touch carries some incoming motion without crossing the stance",()=>{
 for(const sign of [-1,1]){
  const p={x:50,y:34,vx:1.4,vy:sign*1.2,hold:.1,preferredFoot:"L"};
  const b={x:50.74,y:34-sign*.51},target={x:50.35,y:34+sign*.54};
  const next=cushionCarry(p,b,target,{vx:2.2,vy:sign*.7},1.05);
  assert.ok(gap(b,next)<DT*(Math.hypot(p.vx,p.vy)+2.5)+.04);
  assert.ok(gap(p,next)<=1.05);
  assert.ok((next.y-b.y)*sign>0);
  assert.notEqual(next.y,target.y);
 }
});
test("goal camera pan does not allocate a larger automatic framebuffer",async()=>{
 const s=require("node:fs").readFileSync(require.resolve("../game/match-3d.mjs"),"utf8");
 const {holdResolution}=await import("../game/match-3d.mjs");
 assert.equal(holdResolution({},{celebration:{}},false),true);
 assert.match(s,/const closeView=!groupShot&&/);
 assert.match(s,/if\(protect\)\{\s*pendingRatio=0;/);
 assert.match(s,/if\(!protect&&pendingRatio\)\{[^}]*resolution\(next\)/);
 assert.match(s,/facePaintBudget=software\|\|severe\|\|groupShot\?1:2/);
});
test("the period whistle is checked after interrupted last-tick scenes, before advancing",()=>{
 const source=require("node:fs").readFileSync(require.resolve("../game/game.js"),"utf8");
 const marker=source.indexOf("if(s.spatialProgress>=1){",source.indexOf("function spatialLoop("));
 const next=source.indexOf("spatialNextMinute(s);",marker);
 assert.ok(marker>0&&next>marker);
 const guard=source.slice(marker,next);
 assert.match(guard,/if\(s.minute===45&&!s.halftimeShown\).*beginHalftime\(s\);return;/s);
 assert.match(guard,/if\(s.minute===90\)\{s.finished=true;s.paused=true;refresh=true;break;/);
});

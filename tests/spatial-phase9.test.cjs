"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync(require.resolve("../game/spatial-engine.js"),"utf8");
let norms=0;
const context={Math:Object.assign(Object.create(Math),{hypot(...args){norms++;return Math.hypot(...args);}})};
vm.runInNewContext(source.replace("root.FIFOSSpatial={",
 "root.FIFOSSpatial={nearest,inRange,followPlay,separate,wing,middle,fullback,"),context);
const S=context.FIFOSSpatial;

test("nearest avoids routine norms and retains lineup order for rounded and exact ties",()=>{
 const point={x:0,y:0},list=Array.from({length:11},(_,i)=>({x:41-i,y:i*.01}));
 norms=0;
 assert.equal(S.nearest(list,point),list.at(-1));
 assert.equal(norms,0);
 const p={x:3,y:4},q={x:0,y:5};
 assert.equal(S.nearest([p,q],point),p);
 assert.equal(S.nearest([p,q],point,p),q);
 assert.equal(S.nearest([],point),null);
 for(const offset of [-1e-12,-1e-15,0,1e-15,1e-12]){
  const a={x:3+offset,y:4};
  const closer=Math.hypot(a.x,a.y)<5;
  assert.equal(S.inRange(a,point,5),closer);
  assert.equal(S.nearest([q,a],point),closer?a:q);
 }
});

test("both assistants see the latest dismissal at restarts and during open play",()=>{
 const player=(x,dir,active=true)=>({x,dir,active,y:20,vx:0,vy:0,side:dir>0?"home":"away"});
 const players=[player(8,1),player(19,1),player(13,1,false),player(25,1),
                player(100,-1),player(84,-1),player(98,-1,false),player(72,-1)];
 for(const restart of [null,{kind:"throw"}]){
  const w={players,ball:{side:"home",x:50,y:34,vx:2,vy:0},restart,time:2};
  S.followPlay(w);
  assert.deepEqual(Array.from(w.lines,r=>r.target),[19,84]);
  players[1].active=players[5].active=false;
  S.followPlay(w);
  assert.deepEqual(Array.from(w.lines,r=>r.target),[25,72]);
  players[1].active=players[5].active=true;
 }
});

test("the next collision sees the previous contact correction in the same step",()=>{
 const players=[30,31,27.76].map((x,id)=>({x,y:34,id,row:2,side:"home",vx:0,vy:0}));
 const world={time:1,ball:{x:50,y:31,z:0,side:"home"}};
 S.separate(players,world);
 assert.ok(players[2].x<27.76);
 assert.ok(players[1].x>31);
});

test("formation updates take effect immediately across all role checks",()=>{
 const p={};
 for(const k of ["GK","LB","LWB","RWB","RB","CB","LM","RM","CDM","CM","CAM","AM","LW","RW","CF","SS","ST"]){
  p.position=k;
  assert.equal(S.wing(p),/^(LW|RW|LM|RM|LWB|RWB)$/.test(k));
  assert.equal(S.middle(p),/^(CM|CAM|AM|CF|SS)$/.test(k));
  assert.equal(S.fullback(p),/^(LB|RB|LWB|RWB)$/.test(k));
 }
});

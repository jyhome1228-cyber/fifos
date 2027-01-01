"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync(require.resolve("../game/spatial-engine.js"),"utf8");
const context={};
vm.runInNewContext(source.replace("root.FIFOSSpatial={",
 "root.FIFOSSpatial={makeSides,refreshSides,nearest,raceForBall,steer,playFlight,"),context);
const S=context.FIFOSSpatial;

test("active indexes follow a substitution, a dismissal and a role change in lineup order",()=>{
 const roster=["GK","CB","CDM","ST","AM"].map((position,id)=>({
  id,side:id===4?"away":"home",position,row:[0,1,2,3,2][id],active:true,x:id,y:4
 }));
 const active=[],sides=S.makeSides(),ids=list=>Array.from(list,p=>p.id);
 S.refreshSides(sides,active,roster);
 assert.deepEqual(ids(sides.field.home),[1,2,3]);
 assert.deepEqual(ids(sides.runners.home),[3]);
 assert.deepEqual(ids(sides.runners.away),[4]);
 roster[1].active=false;
 Object.assign(roster[2],{row:1,position:"CB"});
 Object.assign(roster[3],{id:9,position:"ST"});
 S.refreshSides(sides,active,roster);
 assert.deepEqual(ids(active),[0,2,9,4]);
 assert.deepEqual(ids(sides.backs.home),[2]);
 assert.deepEqual(ids(sides.runners.home),[9]);
 assert.equal(sides.byId.has(3),false);
 assert.equal(sides.byId.has(1),false);
 roster[3].x=19;
 assert.equal(sides.byId.get(9).x,19);
});

test("nearest and second-ball chasers retain lineup priority, including exact ties",()=>{
 const p={id:"a",x:3,y:4},q={id:"b",x:0,y:5},z={x:0,y:0};
 assert.equal(S.nearest([p,q],z),p);
 assert.equal(S.nearest([p,q],z,p),q);
 assert.equal(S.nearest([p],z,p),null);
 const first={id:"a",x:51.5,y:30,vx:0,vy:0,burst:6,pace:75,fatigue:100,side:"home"};
 const chasing={...first,id:"b",x:51.6};
 const ball={x:50,y:30,z:0,vx:5,vy:0,vz:0,flight:{age:.4,kind:"loose",rebound:true,racers:{home:"b"}}};
 const src=structuredClone(ball);
 assert.equal(S.raceForBall([first,{...first,x:80},chasing],ball).player,chasing);
 assert.deepEqual(ball,src);
});

test("a trick marker behind the ball retains the threaded nutmeg cue even beyond reach",()=>{
 const marker={id:"m",row:1,side:"away",x:40,y:34,dir:-1,def:70};
 const flight={kind:"loose",trick:"nutmeg",markerId:"m",playerId:"a",side:"home",dir:1,age:.3,exit:1,rolling:true};
 const world={time:3,ball:{x:47,y:34,z:0,vx:7,vy:0,vz:0,owner:null,side:"home",flight}};
 S.playFlight(world,1,4,()=>assert.fail("unneeded roll"),[],[],[],{},[marker],{},null);
 assert.equal(flight.threaded,true);
 assert.equal(world.missed.id,"m");
 assert.equal(world.ball.owner,null);
});

test("small corrections and hard braking keep the original fixed-step acceleration",()=>{
 for(const dx of [0,.01,.31,.59,.6,.601,2,5])for(const dy of [-.31,0,.12]){
  const p={x:10,y:15,vx:3-dx,vy:dy,burst:6};
  const limit=p.burst*.1,length=Math.hypot(3-p.vx,-p.vy),k=length>limit?limit/length:1;
  const vx=p.vx+(3-p.vx)*k,vy=p.vy+(-p.vy)*k;
  S.steer(p,15,15,3);
  assert.deepEqual([p.vx,p.vy,p.x,p.y],[vx,vy,10+vx*.1,15+vy*.1]);
 }
});

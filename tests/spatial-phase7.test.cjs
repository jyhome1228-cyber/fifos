"use strict";
const assert=require("node:assert/strict");
const test=require("node:test");
const fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync(require.resolve("../game/spatial-engine.js"),"utf8");

function replay(packedOrderReplay){
 const context={packedOrderReplay};
 vm.runInNewContext(source.replace("root.FIFOSSpatial={","root.FIFOSSpatial={capture,"),context);
 return context.FIFOSSpatial;
}
function scene(){
 const players=["a","b","c"].map((id,index)=>({id,index,x:21+index,y:34,vx:1,vy:2,active:true,
  side:index===2?"away":"home",row:2,position:"CM",number:index+1,name:id,dir:index===2?-1:1}));
 return {players,time:12,sampleStep:0,ball:{x:22,y:34,z:0,owner:"b",side:"home"}};
}

test("worker stores packed positions directly and unpacking preserves sparse pose and flight cues",()=>{
 const worker=replay(true),viewer=replay(false);
 const world=scene();
 world.players[1].duel={kind:"feint",dy:-1,weight:.25,duration:.98,start:0,side:1,markerId:"c"};
 world.players[1].hold=.25;
 world.lastPass={to:"b",time:11.75};
 const first=worker.capture(world,7);
 assert.equal(Object.getOwnPropertyDescriptor(first,"players").get,undefined);
 assert.equal(first.players.count,3);
 assert.equal(first.footwork,1);
 assert.equal(first.passTouch.age,.25);
 assert.ok(!("goalContact" in first)&&!("loftTouch" in first));
 const expected=viewer.capture(world,7);
 const original=structuredClone(expected);
 world.ball.owner=null;
 world.ball.flight={kind:"shot",origin:{x:22,y:34},point:{x:105,y:31},curl:.4,chip:true};
 world.sampleStep=2;
 const shot=worker.capture(world,7);
 assert.equal(shot.trail.bend,.4);
 assert.equal(shot.trail.goalX,1);
 assert.equal(shot.trail.chip,true);
 assert.ok(!shot.trail.knuckle);
 assert.ok(!("footwork" in shot));
 // Knuckleballs use a wake and flutter, independent of the curl model.
 world.sampleStep=4;
 world.ball.flight={...world.ball.flight,curl:0,chip:false,flutter:.36,wake:1.68,dip:.32};
 const knuckle=worker.capture(world,7);
 assert.equal(knuckle.trail.knuckle,true);
 assert.equal(knuckle.trail.flutter,.36);
 assert.equal(knuckle.trail.wake,1.68);
 assert.equal(knuckle.trail.dip,.32);
 assert.ok(!knuckle.trail.bend);
 assert.equal(shot.trail.bend,.4);
 const copy=structuredClone(first);
 viewer.restoreSample(copy);
 assert.deepEqual(structuredClone(copy),original);
 assert.equal(copy.players[1].duel.markerId,"c");
 assert.equal(copy.players[1].active,true);
});

test("a dismissal, a replacement and half-time update the sheet without mutating earlier samples",()=>{
 const {capture}=replay(true),world=scene();
 const a=capture(world,44);
 world.sampleStep=2;
 world.players[0].active=false;
 const b=capture(world,44);
 assert.equal(b.players.count,2);
 assert.equal(b.players.active,0);
 assert.equal(b.players.lineup[0].id,"b");
 world.sampleStep=4;
 world.players[1]={...world.players[1],id:"d",number:17};
 world.ball.owner="d";
 const c=capture(world,44);
 assert.equal(c.players.lineup[0].number,17);
 world.sampleStep=0;
 for(const p of world.players)p.dir*=-1;
 const d=capture(world,46);
 assert.equal(d.players.lineup[0].dir,-1);
 assert.equal(c.players.lineup[0].dir,1);
 assert.equal(a.players.lineup[0].id,"a");
 assert.equal(b.players.lineup[0].id,"b");
});

"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const root=path.resolve(__dirname,".."),source=fs.readFileSync(path.join(root,"game.js"),"utf8");
const code=source.slice(source.indexOf("const SPATIAL_MINUTE_MS="),source.indexOf("// A hidden browser tab"))+
 source.slice(source.indexOf("function rulingDistance("),source.indexOf("function showRuling("))+"\n"+
 source.slice(source.indexOf("const GOAL_HOLD_MS="),source.indexOf("function renderSpatialLive("));
function harness(speed,reduced=false){
 const e={minute:12,type:"goal",at:.82},s={minute:12,speed,spatialProgress:.65,spatialRevealed:0,matchView:"3d",matchViewStatus:"3d",fixture:{report:{timeline:[e]}}};
 let callback,reveals=0;
 const c={liveSession:s,state:{page:"live"},spatialRAF:null,spatialLast:null,window:{requestAnimationFrame:fn=>(callback=fn,1)},document:{hidden:false,documentElement:{dataset:{forzaReduceMotion:String(reduced)}}},el:{querySelector:()=>null},pitchController:{spatial(){}},minuteSpan:()=>1,addedClockMinute:()=>0,spatialRevealOfficials:()=>false,spatialNextMinute(){s.minute++;s.spatialProgress=0;s.spatialRevealed=0;},spatialPopup(){reveals++;},clearSpatialPopup(){},refreshEventDock(){},spatialRefresh(){},syncSpatialPopup(){},beginFulltime(){},beginHalftime(){}};
 vm.createContext(c);vm.runInContext(code+"\nspatialLoop(liveSession);",c);
 const tick=t=>callback(t);tick(0);
 const unit=3000/speed;
 tick(unit*.1);assert(Math.abs(s.spatialProgress-.75)<1e-7,"shot approach must retain normal rate");assert.equal(s.goalScene,undefined);
 tick(unit*.2);assert.equal(reveals,1);assert.equal(s.spatialProgress,.82);assert(s.goalScene);assert.equal(s.goalScene.durationMs,reduced?Math.round(1650/Math.sqrt(Math.max(1,speed/2))):({1:3550,1.5:3550,2:3550,4:3067})[speed]);
 const duration=s.goalScene.durationMs;tick(unit*.2+duration-1);assert(s.goalScene);tick(unit*.2+duration+unit*.06);assert.equal(s.goalScene,null);assert(Math.abs(s.spatialProgress-.88)<1e-7);assert.equal(reveals,1);
}
for(const speed of [1,1.5,2,4]){harness(speed);harness(speed,true);}
(async()=>{
 const {buildFor,sculpt}=await import("../player-shape.mjs");
 const points=[[.09,.04,.12],[.33,1.2,.05],[.13,1.2,.14],[.14,1,.08],[.07,1.73,.09],[0,1.8,.01]];
 const base={count:points.length,getX:i=>points[i][0],getY:i=>points[i][1],getZ:i=>points[i][2]};
 const values=[],out={setXYZ:(i,...v)=>values[i]=v};const shape=buildFor({id:"A",heightCm:179,weightKg:74});sculpt(base,out,shape,{bald:false});
 assert.deepEqual(values[0],points[0],"foot contact stays in place");
 assert.deepEqual(values[1],points[1],"outstretched hand stays in place");
 assert(values[2][2]>points[2][2],"natural torso depth");
 assert(values[3][0]<points[3][0],"tapered waist");
 assert(values[4][0]<points[4][0],"smaller head width");
 assert(values.flat().every(Number.isFinite));assert.equal(out.needsUpdate,true);
 assert(buildFor({id:"lean",heightCm:180,weightKg:60}).width<buildFor({id:"heavy",heightCm:180,weightKg:90}).width);
 console.log("PASS: normal shot rate at 1×/1.5×/2×/4×, exact goal crossing, group celebration and reduced motion, single event, stable restart, athletic mesh and contact points");
})().catch(e=>{console.error(e);process.exitCode=1});

"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,".."),source=fs.readFileSync(path.join(root,fs.existsSync(path.join(root,"game/game.js"))?"game/game.js":"game.js"),"utf8");
const shown=[],props={},node={dataset:{},style:{setProperty(k,v){props[k]=v},removeProperty(k){delete props[k]}}};
const context=vm.createContext({window:{},stadiumCaption(){},el:{querySelector(){return node}},broadcastAlert(e){shown.push(e)},spatialVisible(){return {}},showPitchGoal(){}});
vm.runInContext(source.slice(source.indexOf("const SPATIAL_MINUTE_MS="),source.indexOf("// A hidden browser tab"))+source.slice(source.indexOf("function addedMinutes("),source.indexOf("function livePossession("))+source.slice(source.indexOf("const popupPriority="),source.indexOf("function spatialNextMinute"))+"\nthis.dock={spatialPopup,syncSpatialPopup,clearSpatialPopup,popupSpan,popupClock};",context);
const d=context.dock;
function at(s,time){s.minute=Math.floor(time)+1;s.spatialProgress=time%1;}
function play(s,type,time){at(s,time);d.spatialPopup(s,{type,minute:s.minute,at:s.spatialProgress});}
for(const speed of [1,2,4]){
 const s={speed};play(s,"save",65.9);play(s,"goal",66.2);
 assert.equal(shown.at(-1).type,"goal");assert.equal(shown.at(-1).minute,67);assert.equal(props["--event-progress"],"1");
 const span=d.popupSpan(5,speed);assert.ok(span<=2.3);assert.ok(span*3000/speed>=800);
 play(s,"corner",66.4);assert.equal(shown.at(-1).type,"goal");
 const count=shown.length;d.syncSpatialPopup(s);d.syncSpatialPopup(s);assert.equal(shown.length,count,"pause does not replay or expire");
 at(s,66.2+span-.01);d.syncSpatialPopup(s);assert.equal(shown.at(-1).type,"goal");
 at(s,66.2+span+.01);d.syncSpatialPopup(s);assert.equal(shown.at(-1),null);
 assert.equal(node.dataset.duration,undefined);
 play(s,"red",69);play(s,"goal",69.1);assert.equal(shown.at(-1).type,"goal");
 d.clearSpatialPopup(s);assert.equal(shown.at(-1),null);
}
const s={speed:4};play(s,"goal",66.2);at(s,66.8);d.syncSpatialPopup(s);s.speed=1;d.syncSpatialPopup(s);assert.ok(Math.abs(Number(props["--event-progress"])-.25)<1e-6);
at(s,69);d.syncSpatialPopup(s);assert.equal(shown.at(-1),null);
assert.doesNotMatch(source,/spatialAlertQueue|showNextSpatialPopup|spatialPopupTimer/);
assert.match(source,/syncSpatialPopup\(s\);\s*if\(refresh/);
console.log("PASS: immediate decisive events, no stale queue, 1x/2x/4x duration, pause, speed switch, expiry and cleanup");

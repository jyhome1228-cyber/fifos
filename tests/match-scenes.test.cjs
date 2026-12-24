"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,".."),ctx=vm.createContext({URL});
vm.runInContext(fs.readFileSync(path.join(root,"game/match-scenes.js"),"utf8"),ctx);
const scenes=ctx.FORZAScenes;
test("all eleven supplied assets are registered, original dimensions and bounded payload",()=>{
 const keys=Object.keys(scenes.registry);assert.equal(keys.length,11);assert.equal(new Set(keys.map(k=>scenes.scene(k).source)).size,11);
 let total=0;
 for(const k of keys){const a=scenes.scene(k),data=fs.readFileSync(path.join(root,a.path));total+=data.length;assert.equal(data.toString("ascii",0,4),"RIFF");assert.equal(data.toString("ascii",8,12),"WEBP");assert.ok(data.length<250000);const chunk=data.toString("ascii",12,16);if(chunk==="VP8 "){assert.equal(data.readUInt16LE(26)&0x3fff,1344);assert.equal(data.readUInt16LE(28)&0x3fff,756);}}
 assert.ok(total<1600000);assert.equal(scenes.scene("constructor"),null);
});
test("only actual phases and confirmed goals/saves select active imagery",()=>{
 assert.equal(scenes.phase("preview").key,"kickoff-ball");assert.equal(scenes.phase("entrance").key,"player-tunnel");assert.equal(scenes.phase("halftime").key,"locker-room");assert.equal(scenes.phase("corner"),null);
 assert.equal(scenes.event({type:"goal",minute:20}).key,"goal-celebration");assert.equal(scenes.event({type:"save",minute:22}).key,"goalkeeper-save");
 for(const e of [{type:"goal",minute:21},{type:"miss",minute:20},{type:"var",minute:20},{type:"foul",minute:20},{type:"goal",minute:0},{type:"goal",minute:91},null])assert.equal(scenes.event(e),null);
 const html=fs.readFileSync(path.join(root,"game/index.html"),"utf8");assert.ok(html.indexOf("match-scenes.js")<html.indexOf("./game.js?"));assert.ok(html.includes("match-scenes.css"));
});

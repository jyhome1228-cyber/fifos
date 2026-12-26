"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const source=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
const section=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));

test("live minutes retain both panels, update progress and bars, and reveal only confirmed goals",()=>{
 const row=()=>({dataset:{},firstElementChild:{firstElementChild:{},lastElementChild:{}},lastElementChild:{firstElementChild:{style:{}},lastElementChild:{style:{}}}});
 const rows=Array.from({length:4},row),clock={},progress={firstElementChild:{style:{}},setAttribute(k,v){this[k]=v;}};
 const fields={".live-formations":{firstElementChild:{},lastElementChild:{}},".live-fitness i":{style:{}},".live-fitness strong":{},".broadcast-panel-head span":{}};
 const panels={
  "#broadcast-score":{querySelector:q=>q===".broadcast-phase b"?clock:progress},
  "#broadcast-stats":{querySelectorAll:()=>rows,querySelector:q=>fields[q]},
  "#broadcast-feed":{}
 };
 const team=()=>({goals:0,shots:0,onTarget:0,xg:0});
 const visible={home:team(),away:team(),events:[],incidents:[],decisions:[]};
 const goal={minute:11,type:"goal",side:"home",playerName:"득점 선수"};
 const s={minute:10,spatialProgress:0,previous:{clubId:"A"},plan:{ids:Array(11).fill("id")},trace:[{minute:0}],fixture:{home:"A",away:"B",report:{timeline:[goal],possessions:Array(15).fill(60)}}};
 let feeds=0;
 const ctx=vm.createContext({el:{querySelector:id=>panels[id]},match:{TACTICS:{}},live:{fitnessAt:()=>({})},fitness:{value:()=>90},
  esc:String,logo:()=>"",byClub:id=>({nameKo:id}),matchSideName:(_,side)=>side,spatialVisible:()=>visible,
  highlightPanel:()=>"",broadcastTimeline:()=>String(++feeds),shownHighlights:[]});
 vm.runInContext(section("function addedMinutes(","function broadcastCommands(")+section("function setBroadcastText(","function importantEvent(")+section("function spatialRefresh(","// The event dock follows"),ctx);
 const score=panels["#broadcast-score"],stats=panels["#broadcast-stats"];
 ctx.spatialRefresh(s);
 assert.doesNotMatch(score.innerHTML,/득점 선수/);
 assert.match(stats.innerHTML,/점유율/);
 score.innerHTML=stats.innerHTML="mounted";
 s.minute=11;
 ctx.spatialRefresh(s);
 assert.equal(feeds,1);
 assert.equal(score.innerHTML,"mounted");
 assert.equal(stats.innerHTML,"mounted");
 assert.equal(clock.textContent,"11′");
 assert.equal(progress["aria-valuenow"],"11");
 assert.equal(fields[".broadcast-panel-head span"].textContent,"전반 11′ 기준");
 assert.equal(rows[1].dataset.empty,"true");
 visible.events.push(goal);
 Object.assign(visible.home,{goals:1,shots:1,onTarget:1,xg:.25});
 ctx.spatialRefresh(s);
 assert.equal(feeds,2);
 assert.match(score.innerHTML,/득점 선수 11′/);
 assert.equal(stats.innerHTML,"mounted");
 assert.equal(rows[1].dataset.empty,"false");
 assert.equal(rows[1].lastElementChild.firstElementChild.style.width,"100.00%");
 assert.equal(rows[3].firstElementChild.firstElementChild.textContent,"0.25");
});

test("live labels update the same text node without invalidating ancestor :has selectors",()=>{
 const ctx=vm.createContext({});
 vm.runInContext(section("function setBroadcastText(","function broadcastStatBar("),ctx);
 const leaf={nodeType:3,data:"선수 이름"};
 const node={firstChild:leaf,set textContent(value){assert.fail("replaced the text node");}};
 ctx.setBroadcastText(node,"새 선수");
 assert.equal(leaf.data,"새 선수");
});

test("visible 3D playback absorbs an isolated hitch without losing time or accumulating drift",()=>{
 const ctx=vm.createContext({});
 vm.runInContext(section("function presentationStep(","function spatialLoop("),ctx);
 const advance=ctx.presentationStep();
 let real=0,played=0;
 function step(ms,visible=true){
  const out=advance(ms,visible);
  real+=ms;played+=out;
  assert.ok(real-played>=0&&real-played<=180);
  return out;
 }
 for(let n=0;n<5;n++)assert.equal(step(16),16);
 assert.equal(step(230),55);
 for(let n=0;n<44;n++)assert.ok(step(16)<=20);
 assert.equal(played,real);
 for(let n=0;n<25;n++)step(140);
 assert.equal(played,real);
 for(let n=0;n<3;n++)step(32);
 step(180);step(16,false);
 assert.equal(played,real);
 assert.equal(step(500),500);
});

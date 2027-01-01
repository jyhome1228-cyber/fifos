"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const src=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
const part=(first,next)=>src.slice(src.indexOf(first),src.indexOf(next,src.indexOf(first)));
test("unchanged stats skip both CSS width writes, including across a scoreless command",()=>{
 let writes=0;
 function row(){
  const meter=()=>({style:{set width(x){writes++;this.value=x;}}});
  return {dataset:{},firstElementChild:{firstElementChild:{},lastElementChild:{}},lastElementChild:{firstElementChild:meter(),lastElementChild:meter()}};
 }
 const ctx={};
 vm.runInNewContext(part("function setBroadcastText(","function spatialStatRows("),ctx);
 const mounted=row();
 const set=(h,a,d=0,target=mounted)=>ctx.broadcastStatBar("슈팅",h,a,d,target);
 for(let i=0;i<90;i++)set(0,0);
 assert.equal(writes,2);
 set(1,2);
 assert.equal(mounted.lastElementChild.firstElementChild.style.value,"33.33%");
 assert.equal(mounted.lastElementChild.lastElementChild.style.value,"66.67%");
 set(1,2,2);
 assert.equal(mounted.firstElementChild.firstElementChild.textContent,"1.00");
 set(0,0);
 assert.equal(mounted.dataset.empty,"true");
 set(0,0,0,row());
 assert.equal(writes,10);
});
test("goal and penalty overlays preserve labels without decoding the replay, and a loose ball has no carrier lookup",()=>{
 let minutes=0,players=0;
 const status={strong:{},small:{},querySelector(k){return this[k];}};
 const ctx={el:{querySelector:q=>q==="#broadcast-event-status"?status:null},updatePitchScore(){},
  setBroadcastText:(n,text)=>n.value=text,byClub:id=>({nameKo:id}),livePhase:()=>"전반전"};
 vm.runInNewContext(part("function refreshEventDock(","function spatialRefresh("),ctx);
 const sample={phase:"진행",ball:{side:"away"},get players(){players++;return [{id:"01",name:"윙어"}];}};
 const s={minute:1,fixture:{home:"홈",away:"원정"},frames:{get 0(){minutes++;return [sample];}}};
 s.goalScene={event:{side:"home",playerName:"선수"}};
 ctx.refreshEventDock(s);
 assert.equal(status.small.value,"선수 · 홈");
 s.goalScene=null;s.penaltyScene={label:"준비",event:{playerName:"슈터"}};
 ctx.refreshEventDock(s);
 assert.equal(status.small.value,"키커 · 슈터");
 assert.equal(minutes,0);
 s.penaltyScene=null;
 ctx.refreshEventDock(s);
 assert.equal(status.small.value,"원정");
 assert.equal(players,0);
 sample.ball.carrierId="01";
 ctx.refreshEventDock(s);
 assert.equal(status.small.value,"윙어 · 원정");
 assert.equal(players,1);
});
test("the empty event dock stays untouched during a goal but still expires on the match clock",()=>{
 let clears=0,writes=0;
 const node={dataset:{},hasChildNodes:()=>false,style:{setProperty(){writes++;}}};
 const ctx={el:{querySelector:()=>node},clearSpatialPopup(){clears++;},popupClock:s=>s.clock,popupSpan:()=>2};
 vm.runInNewContext(part("function syncSpatialPopup(","function spatialPopup("),ctx);
 const s={clock:0,goalScene:{durationMs:2000,elapsedMs:0},spatialAlertItem:{startedAt:0,e:{type:"goal"}}};
 for(let i=0;i<120;i++){
  s.goalScene.elapsedMs=i*16;
  ctx.syncSpatialPopup(s);
 }
 assert.equal(writes,0);assert.equal(clears,0);
 s.clock=2;
 ctx.syncSpatialPopup(s);assert.equal(clears,1);
});
test("incidents never ask for a score snapshot unless a confirmed goal is revealed",()=>{
 const seen=[];
 const ctx={window:{},stadiumCaption(){},showPitchGoal(){},syncSpatialPopup(){},popupPriority:()=>1,
  popupClock:()=>1,addedMinutes:()=>0,minuteSpan:()=>1,spatialVisible:()=>{seen.push(1);return {};},broadcastAlert(){}};
 vm.runInNewContext(part("function spatialPopup(","function spatialNextMinute("),ctx);
 for(const type of ["red","yellow","save","var","offside","injury","corner","freekick","foul","penalty"])
  ctx.spatialPopup({},{minute:1,type});
 ctx.spatialPopup({},{minute:1,type:"goal",provisional:true});
 assert.equal(seen.length,0);
 ctx.spatialPopup({},{minute:1,type:"goal"});
 assert.equal(seen.length,1);
});

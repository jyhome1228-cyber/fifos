"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const source=fs.readFileSync(require("node:path").join(__dirname,"../game/game.js"),"utf8");
const block=source.slice(source.indexOf("function addedMinutes("),source.indexOf("function livePossession("))+
 source.slice(source.indexOf("function clearGoalScene("),source.indexOf("function goalDistance("))+
 source.slice(source.indexOf("// A hidden browser tab"),source.indexOf("function spatialVisible(s){"));
function harness(overrides={},page="live"){
 let now=10000,seq=0,timers=new Map(),events={},commits=0,renders=0,schedules=0,cleared=0;
 const session={speed:4,minute:10,spatialProgress:.5,frames:[[]],paused:false,finished:false,fixture:{report:{timeline:[{minute:18,at:.1},{minute:18,at:.8}],incidents:[{minute:18,at:.1}],decisions:[{minute:18,at:.8}]}},...overrides};
 const state={page},document={hidden:false,addEventListener(k,f){events[k]=f;}};
 const ctx=vm.createContext({console,Date:{now:()=>now},window:{performance:{now:()=>now},addEventListener(k,f){events[k]=f;}},document,state,liveSession:session,clearSpatialPopup(s){s.spatialAlertItem=null;},
 setTimeout(fn,ms){timers.set(++seq,{fn,at:now+ms});return seq;},clearTimeout(id){timers.delete(id);},stopLiveTimer(){cleared++;},clearBroadcastIncidents(){},closeFulltime(){},broadcastAlert(){},render(){renders++;},live:{finish(s){s.minute=90;s.finished=true;s.paused=true;}},commitLive(){commits++;state.page="postmatch";ctx.liveSession=null;}});
 vm.runInContext(source.slice(source.indexOf("const SPATIAL_MINUTE_MS="),source.indexOf("// A hidden browser tab"))+block+"\n globalThis.qa={backgroundClock,backgroundPosition,wakeBackgroundMatch,onMatchVisibility};",ctx);
 function advance(ms,run=true){const end=now+ms;if(run){while(true){const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;now=next[1].at;timers.delete(next[0]);next[1].fn();}}now=end;}
 function hide(){document.hidden=true;events.visibilitychange();}function show(){document.hidden=false;events.visibilitychange();}
 return {session,state,document,advance,hide,show,stats:()=>({commits,renders,schedules,cleared,timers:timers.size})};
}
test("hidden tab progresses using wall time at selected speed, preserves exact reveal prefix",()=>{
 for(const [speed,unit] of [[1,3000],[2,1500],[4,750]]){
 const h=harness({speed});h.hide();h.advance(8*unit,false);h.show();assert.equal(h.session.minute,18);assert.equal(h.session.spatialProgress,.5);assert.equal(h.session.spatialRevealed,1);assert.equal(h.session.spatialIncidents,1);assert.equal(h.session.spatialDecisions,0);assert.equal(h.stats().commits,0);assert.equal(h.stats().timers,0);
 }
});
test("background completion runs normal save exactly once without waiting for RAF",()=>{
 const h=harness();h.hide();h.advance(73000);assert.equal(h.session.minute,90);assert.equal(h.session.finished,true);assert.equal(h.state.page,"postmatch");assert.equal(h.stats().commits,1);h.show();assert.equal(h.stats().commits,1);
});
test("frozen background timer catches up on visibility restoration after deadline",()=>{
 const h=harness();h.hide();h.advance(73000,false);assert.equal(h.stats().commits,0);h.show();assert.equal(h.session.minute,90);assert.equal(h.stats().commits,1);h.advance(73000);assert.equal(h.stats().commits,1);
});
test("background phase accounting crosses halftime and second kickoff exactly once",()=>{
 const h=harness({minute:44,spatialProgress:1});h.hide();h.advance(2750,false);h.show();assert.equal(h.session.minute,45);assert.equal(h.session.halftimeBreak,true);assert.equal(h.session.paused,true);assert.equal(h.session.halftimeDeadline,18750);assert.equal(h.session.halftimeIntro,true);
 h.hide();h.advance(3000,false);h.show();assert.equal(h.session.halftimeBreak,true);assert.equal(h.session.halftimeIntro,false);
 h.hide();h.advance(3500,false);h.show();assert.equal(h.session.halftimeBreak,false);assert.equal(h.session.paused,true);assert.equal(h.session.secondKickoffDeadline,21750);
 h.hide();h.advance(7500,false);h.show();assert.equal(h.session.minute,52);assert.ok(Math.abs(h.session.spatialProgress-2/3)<1e-6);assert.equal(h.session.paused,false);assert.equal(h.session.halftimeShown,true);
});
test("manually paused or pre-kickoff preview does not advance invisibly",()=>{
 for(const params of [[{paused:true},"live"],[{paused:true,minute:45,halftimeBreak:true,halftimeDeadline:null},"live"],[{paused:true,minute:0,firstKickoffDeadline:null},"prematch"]]){
  const h=harness(...params);h.hide();h.advance(100000,false);h.show();assert.equal(h.stats().commits,0);assert.equal(h.stats().cleared,0);assert.equal(h.session.paused,true);
 }
});
test("hiding during kickoff consumes only remaining presentation time",()=>{
 const h=harness({minute:0,paused:true,firstKickoffDeadline:13000},"live");h.hide();h.advance(400,false);h.show();assert.equal(h.state.page,"live");assert.equal(h.stats().renders,1);assert.equal(h.session.firstKickoffDeadline,13000);h.hide();h.advance(10100,false);h.show();assert.equal(h.state.page,"live");assert.equal(h.session.minute,10);assert.equal(h.session.spatialProgress,1);assert.equal(h.session.paused,false);
});

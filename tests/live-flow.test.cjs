"use strict";
const assert=require("node:assert/strict"),{test}=require("node:test"),vm=require("node:vm"),fs=require("node:fs");
const source=fs.readFileSync(require("node:path").join(__dirname,"../game/game.js"),"utf8");
const flow=source.slice(source.indexOf("function addedMinutes("),source.indexOf("function livePossession("))+
 source.slice(source.indexOf("const popupPriority="),source.indexOf("function spatialNextMinute("));
const halftime=source.slice(source.indexOf("function scheduleHalftime("),source.indexOf("function spatialLoop("));
function harness(){
 let now=0,id=0,timers=new Map(),rendered=[],resume=[],flashes=[],label={textContent:""},node={dataset:{},style:{setProperty(){},removeProperty(){}}};
 const session={speed:4,minute:45,paused:true,halftimeBreak:true,halftimeDeadline:5000};
 const ctx=vm.createContext({console,stadiumCaption(){},window:{performance:{now:()=>now}},state:{page:"live"},liveSession:session,
  el:{querySelector:s=>s.includes("count")?label:node},halftimeTimer:null,spatialLast:null,
  setTimeout(fn,delay){timers.set(++id,{fn,at:now+delay});return id;},clearTimeout(i){timers.delete(i);},
  showPitchGoal:(s,e)=>flashes.push({minute:e.minute,at:now}),broadcastAlert:(e,visible)=>rendered.push({type:e?.type||"clear",at:now,score:visible?.home?.goals}),spatialVisible:()=>({home:{goals:session.score||0}}),
  renderLive:()=>{resume.push({at:now,paused:session.paused});if(session.firstKickoffDeadline)ctx.director.scheduleFirstKickoff(session);else if(session.secondKickoffDeadline)ctx.director.scheduleSecondKickoff(session);else if(session.halftimeBreak)ctx.director.scheduleHalftime(session);},spatialRefresh(){},broadcastPhaseScene(){}});
 vm.runInContext(source.slice(source.indexOf("const SPATIAL_MINUTE_MS="),source.indexOf("// A hidden browser tab"))+flow+"\n"+halftime+"\n globalThis.director={beginHalftime,announcingHalftime,halftimeSub,changeRevealed,spatialPopup,scheduleHalftime,scheduleFirstKickoff,scheduleSecondKickoff,beginSecondKickoff,popupSpan,syncSpatialPopup};",ctx);
 function advance(ms){const end=now+ms;while(true){const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;now=next[1].at;timers.delete(next[0]);next[1].fn();}now=end;}
 return {session,advance,rendered,resume,flashes,label,director:ctx.director};
}
test("at 4x the latest decisive card interrupts and expires by match time, with no stale queue",()=>{
 const {director,session,rendered,advance}=harness();
 Object.assign(session,{minute:10,spatialProgress:.1,paused:false,halftimeBreak:false});
 const incident=type=>director.spatialPopup(session,{type,minute:10,at:session.spatialProgress});
 incident("save");session.score=1;incident("yellow");incident("goal");incident("red");incident("foul");
 assert.deepEqual(rendered.map(e=>e.type),["save","yellow","goal","red"]);
 assert.equal(rendered[2].score,1);
 const span=director.popupSpan(4,4);
 assert.ok(span*3000/4>=800);
 session.paused=true;advance(3600);director.syncSpatialPopup(session);
 assert.equal(rendered.at(-1).type,"red");
 Object.assign(session,{paused:false,minute:13});
 director.syncSpatialPopup(session);
 assert.deepEqual(rendered.map(e=>e.type),["save","yellow","goal","red","clear"]);
});
test("half-time holds for five seconds, followed by a three-second kickoff ceremony; manual management can stop it",()=>{
 const {director,session,resume,label,advance}=harness();director.scheduleHalftime(session);
 assert.match(label.textContent,/5초/);advance(4999);assert.equal(session.paused,true);assert.equal(resume.length,0);
 advance(1);assert.equal(session.paused,true);assert.equal(session.minute,45);assert.equal(session.halftimeBreak,false);assert.equal(session.secondKickoffDeadline,8000);assert.deepEqual(resume,[{at:5000,paused:true}]);advance(2999);assert.equal(session.paused,true);advance(1);assert.equal(session.paused,false);assert.equal(session.secondKickoffDeadline,null);assert.deepEqual(resume,[{at:5000,paused:true},{at:8000,paused:false}]);
 const manual=harness();manual.director.scheduleHalftime(manual.session);manual.advance(1000);manual.session.halftimeDeadline=null;manual.advance(6000);assert.equal(manual.session.paused,true);assert.equal(manual.resume.length,0);
});

test("at 4x a goal replaces the current card and is revealed at the correct score",()=>{
 const {director,session,rendered,flashes}=harness();
 Object.assign(session,{minute:10,spatialProgress:.2,paused:false,halftimeBreak:false});
 director.spatialPopup(session,{type:"yellow",minute:10,at:.2});
 assert.equal(rendered.at(-1).type,"yellow");
 session.minute=11;session.spatialProgress=.3;session.score=1;
 director.spatialPopup(session,{type:"goal",minute:11,at:.3});
 assert.equal(rendered.at(-1).type,"goal");assert.equal(rendered.at(-1).score,1);
 assert.equal(flashes.length,1);assert.equal(flashes[0].minute,11);
 session.minute=14;director.syncSpatialPopup(session);assert.equal(rendered.at(-1).type,"clear");
});
test("first kickoff protects minute zero at every match speed",()=>{
 const {director,session,advance,resume,label}=harness();session.minute=0;session.halftimeBreak=false;session.halftimeDeadline=null;session.firstKickoffDeadline=3000;director.scheduleFirstKickoff(session);advance(2999);assert.equal(session.paused,true);assert.equal(session.minute,0);assert.equal(resume.length,0);advance(1);assert.equal(session.firstKickoffDeadline,null);assert.equal(session.paused,false);assert.deepEqual(resume,[{at:3000,paused:false}]);
});


test("a goal immediately replaces a corner alert without delaying the pitch flash",()=>{
 const {director,session,rendered,flashes,advance}=harness();
 Object.assign(session,{minute:12,spatialProgress:.85,paused:false,halftimeBreak:false});
 director.spatialPopup(session,{type:"corner",minute:12,at:.85});
 assert.equal(rendered.at(-1).type,"corner");
 advance(100);session.minute=13;session.spatialProgress=.05;
 director.spatialPopup(session,{type:"goal",minute:13,at:.05});
 assert.deepEqual(flashes,[{minute:13,at:100}]);
 assert.deepEqual(rendered.map(e=>e.type),["corner","goal"]);
});
test("phase copy follows the neutral pitch dim and uses elapsed time after a tab switch",()=>{
 const key=source.slice(source.indexOf("function phaseElapsed("),source.indexOf("function showPitchGoal("));
 const context=vm.createContext({HALFTIME_MS:5000,KICKOFF_MS:3000,window:{performance:{now:()=>10000}},liveSession:null});
 vm.runInContext(key+"\nglobalThis.announcement={phaseElapsed,kickoffAlertMarkup};",context);
 const session={firstKickoffDeadline:11200,halftimeDeadline:13200};
 assert.equal(context.announcement.phaseElapsed("kickoff",session),1800);
 assert.equal(context.announcement.phaseElapsed("halftime",session),1800);
 assert.match(context.announcement.kickoffAlertMarkup(false,session),/--phase-elapsed:1800ms/);
 const css=fs.readFileSync(require("node:path").join(__dirname,"../game/phase-flow.css"),"utf8");
 assert.match(css,/--phase-text-delay:1200ms/);assert.match(css,/background:rgba\(0,0,0,\.37\)/);assert.match(css,/animation-delay:calc\(var\(--phase-text-delay\) - var\(--phase-elapsed\)\)/);
});

test("45+ is still live, then the halftime announcement, changes, and second kickoff run in order",()=>{
 const {session:s,director:d,advance,resume}=harness();
 const ai={type:"sub",minute:45,side:"away",ai:true},manual={type:"sub",minute:45,side:"home"};
 const added={...manual,stoppageMinute:1,at:.5};
 Object.assign(s,{halftimeBreak:false,halftimeDeadline:null,paused:false,spatialProgress:.45,fixture:{report:{changes:[added,ai]}}});
 assert.equal(d.changeRevealed(s,ai),false);assert.equal(d.changeRevealed(s,added),false);
 s.spatialProgress=.55;assert.equal(d.changeRevealed(s,added),true);
 s.spatialProgress=1;assert.equal(d.changeRevealed(s,ai),false);
 d.beginHalftime(s);
 advance(2999);assert.ok(d.announcingHalftime(s));assert.equal(d.changeRevealed(s,ai),false);
 advance(1);assert.equal(d.announcingHalftime(s),false);assert.equal(d.changeRevealed(s,ai),true);
 s.fixture.report.changes.push(manual);
 advance(5000);assert.deepEqual(s.halftimeSubs,[ai,manual]);assert.ok(s.paused&&!s.secondKickoffDeadline);
 advance(2799);assert.ok(s.halftimeSubs);advance(1);assert.equal(s.halftimeSubs,null);
 assert.ok(s.secondKickoffDeadline&&!s.halftimeBreak);advance(3000);assert.equal(s.paused,false);
 assert.deepEqual(resume.map(x=>x.at),[0,3000,8000,10800,13800]);
});
test("manual hold cancels the interval countdown and no substitution adds no graphic",()=>{
 const {session:s,director:d,advance}=harness();
 d.beginHalftime(s);advance(3000);s.halftimeDeadline=null;advance(20000);assert.ok(s.halftimeBreak);
 d.beginSecondKickoff(s);assert.ok(s.secondKickoffDeadline&&!s.halftimeSubs);advance(3000);assert.equal(s.paused,false);
});

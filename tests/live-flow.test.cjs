"use strict";
const assert=require("node:assert/strict"),{test}=require("node:test"),vm=require("node:vm"),fs=require("node:fs");
const source=fs.readFileSync(require("node:path").join(__dirname,"../game/game.js"),"utf8");
const flow=source.slice(source.indexOf("const popupDuration="),source.indexOf("function spatialNextMinute("));
const halftime=source.slice(source.indexOf("function scheduleHalftime("),source.indexOf("function spatialLoop("));
function harness(){
 let now=0,id=0,timers=new Map(),rendered=[],resume=[],flashes=[],label={textContent:""},node={dataset:{},style:{setProperty(){}}};
 const session={speed:4,minute:45,paused:true,halftimeBreak:true,halftimeDeadline:5000};
 const ctx=vm.createContext({console,window:{performance:{now:()=>now}},state:{page:"live"},liveSession:session,
  KICKOFF_MS:3000,HALFTIME_MS:5000,el:{querySelector:s=>s.includes("count")?label:node},spatialPopupTimer:null,halftimeTimer:null,
  setTimeout(fn,delay){timers.set(++id,{fn,at:now+delay});return id;},clearTimeout(i){timers.delete(i);},
  showPitchGoal:(s,e)=>flashes.push({minute:e.minute,at:now}),broadcastAlert:(e,visible)=>rendered.push({type:e?.type||"clear",at:now,score:visible?.home?.goals}),spatialVisible:()=>({home:{goals:session.score||0}}),
  renderLive:()=>{resume.push({at:now,paused:session.paused});if(session.firstKickoffDeadline)ctx.director.scheduleFirstKickoff(session);else if(session.secondKickoffDeadline)ctx.director.scheduleSecondKickoff(session);},spatialRefresh(){},broadcastPhaseScene(){}});
 vm.runInContext("const SPATIAL_MINUTE_MS=1500;\n"+flow+"\n"+halftime+"\n globalThis.director={spatialPopup,scheduleHalftime,scheduleFirstKickoff,scheduleSecondKickoff,beginSecondKickoff,popupDuration};",ctx);
 function advance(ms){const end=now+ms;while(true){const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;now=next[1].at;timers.delete(next[0]);next[1].fn();}now=end;}
 return {session,advance,rendered,resume,flashes,label,director:ctx.director};
}
test("event cards remain readable at 4x, goals and red cards precede pending routine alerts",()=>{
 const {director,session,rendered,advance}=harness();
 director.spatialPopup(session,{type:"save"});session.score=1;director.spatialPopup(session,{type:"yellow"});director.spatialPopup(session,{type:"goal"});director.spatialPopup(session,{type:"red"});
 assert.deepEqual(rendered.map(x=>x.type),["save"]);advance(2199);assert.equal(rendered.length,1);
 advance(1);assert.deepEqual(rendered.map(x=>x.type),["save","goal"]);assert.equal(rendered.at(-1).score,1);
 advance(3599);assert.equal(rendered.length,2);advance(1);assert.equal(rendered.at(-1).type,"red");
 advance(3100);assert.equal(rendered.at(-1).type,"yellow");advance(2800);assert.equal(rendered.at(-1).type,"clear");
 assert.equal(director.popupDuration("goal"),3600);
});
test("half-time holds for five seconds, followed by a three-second kickoff ceremony; manual management can stop it",()=>{
 const {director,session,resume,label,advance}=harness();director.scheduleHalftime(session);
 assert.match(label.textContent,/5초/);advance(4999);assert.equal(session.paused,true);assert.equal(resume.length,0);
 advance(1);assert.equal(session.paused,true);assert.equal(session.minute,45);assert.equal(session.halftimeBreak,false);assert.equal(session.secondKickoffDeadline,8000);assert.deepEqual(resume,[{at:5000,paused:true}]);advance(2999);assert.equal(session.paused,true);advance(1);assert.equal(session.paused,false);assert.equal(session.secondKickoffDeadline,null);assert.deepEqual(resume,[{at:5000,paused:true},{at:8000,paused:false}]);
 const manual=harness();manual.director.scheduleHalftime(manual.session);manual.advance(1000);manual.session.halftimeDeadline=null;manual.advance(6000);assert.equal(manual.session.paused,true);assert.equal(manual.resume.length,0);
});

test("accelerated playback reserves time for an impending goal without hiding it from the match log",()=>{
 const {director,session,rendered,advance}=harness();session.minute=10;session.spatialProgress=.2;session.fixture={report:{timeline:[{type:"goal",minute:12,at:.3}],incidents:[]}};
 director.spatialPopup(session,{type:"yellow"});assert.equal(rendered.length,0);
 session.minute=12;session.spatialProgress=.3;session.score=1;director.spatialPopup(session,{type:"goal",minute:12,at:.3});
 assert.equal(rendered[0].type,"goal");advance(3599);assert.equal(rendered.length,1);advance(1);assert.equal(rendered.at(-1).type,"clear");
});

test("first kickoff protects minute zero at every match speed",()=>{
 const {director,session,advance,resume,label}=harness();session.minute=0;session.halftimeBreak=false;session.halftimeDeadline=null;session.firstKickoffDeadline=3000;director.scheduleFirstKickoff(session);advance(2999);assert.equal(session.paused,true);assert.equal(session.minute,0);assert.equal(resume.length,0);advance(1);assert.equal(session.firstKickoffDeadline,null);assert.equal(session.paused,false);assert.deepEqual(resume,[{at:3000,paused:false}]);
});


test("corner alert is readable without delaying a real goal flash",()=>{
 const {director,session,rendered,flashes,advance}=harness();
 director.spatialPopup(session,{type:"corner",minute:12});
 assert.equal(rendered.at(-1).type,"corner");assert.equal(director.popupDuration("corner"),1700);
 advance(500);director.spatialPopup(session,{type:"goal",minute:13});assert.deepEqual(flashes,[{minute:13,at:500}]);assert.equal(rendered.at(-1).type,"corner");
 advance(1200);assert.equal(rendered.at(-1).type,"goal");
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

"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs");
const source=name=>fs.readFileSync(require.resolve("../game/"+name+".js"),"utf8");
const game=source("game");
function section(start,end){return game.slice(game.indexOf(start),game.indexOf(end,game.indexOf(start)));}
test("live commentary resolves the 12 visible rows and one older key event, preserving timestamp ties",()=>{
 const calls=[];
 const context={livePhase:()=>"진행",esc:String,eventMinute:e=>String(e.minute),matchSideBadge:()=>"",
  changeRevealed:(s,e)=>e.minute<=s.minute,byClub:()=>({nameKo:"구단"}),
  liveEventText:e=>{calls.push(e);return {team:"홈",side:e.side,message:e.name};},
  eventActor:(_,e)=>({side:e.side,t:{nameKo:"원정"}}),refereeDecisionText:e=>e.name};
 vm.runInNewContext(section("function isKeyEvent(","function broadcastControls("),context);
 const events=Array.from({length:70},(_,i)=>({minute:i+1,type:i?"miss":"goal",name:"shot"+(i+1)+"!",side:"home"}));
 const decisions=["first","second"].map(name=>({minute:70,type:"corner",side:"away",name}));
 const changes=[{minute:70,side:"away",type:"sub",outName:"out",inName:"in"},{minute:71,side:"home",type:"sub",inName:"hidden"}];
 const visible={events,incidents:[],decisions};
 const result=context.broadcastTimeline({minute:70,fixture:{report:{changes}},previous:{}},visible);
 assert.equal(calls.length,10);
 assert.match(result,/shot1!.*shot70!.*second.*first.*out → in.*shot69!/);
 assert.doesNotMatch(result,/shot61!|hidden/);
 assert.equal((result.match(/class="broadcast-event /g)||[]).length,12);
});
test("one snapshot reveals only the current minute's confirmed shots, fouls and decisions",()=>{
 for(const file of ["discipline","match","live"])require("../game/"+file+".js");
 const calls=[],context={live:{snapshot:(f,m)=>{calls.push(m);return FIFOSLive.snapshot(f,m);}},match:FIFOSMatch,discipline:FIFOSDiscipline,addedInfo:()=>null};
 vm.runInNewContext(section("function broadcastVisible(","function phaseElapsed("),context);
 const shots=["miss","goal"].map(type=>({minute:42,side:"away",type,xg:.16}));
 const report={home:{fouls:0,corners:0},away:{fouls:0,corners:0},timeline:shots,
  incidents:[41,42,42,50].map(minute=>({minute,side:"home",type:"foul"})),
  decisions:[41,42,42,50].map(minute=>({minute,side:"away",type:"corner"}))};
 const s={fixture:{report},minute:42};
 const v=context.broadcastVisible(s,shots,1,1,1);
 assert.deepEqual(calls,[41]);assert.equal(v.events.length,1);assert.equal(v.away.goals,0);
 assert.equal(v.decisions.length,2);assert.equal(v.incidents.length,2);assert.equal(v.away.corners,2);
 const full=context.broadcastVisible(s,shots,2);
 assert.equal(full.away.goals,1);assert.equal(full.away.corners,3);
});
test("the 3D keeper window follows replay replacements, seeks, half boundaries and paused celebrations",async()=>{
 const saves=[],g={document:{},setTimeout,clearTimeout,FIFOSSpatial:{STEPS:50},FIFOSPitch:{mount:()=>({}),spatialFrame:(_,minute)=>({minute})}};
 vm.runInNewContext(source("match-display"),g);
 const view={setCamera(){},draw:(_,options)=>saves.push(options.save),destroy(){}};
 const display=g.FIFOSMatchDisplay.mount({style:{}},{dataset:{}},()=>{},()=>{},async()=>({mount:async()=>view}));
 let reads=0;
 const sample={type:"save",minute:45,at:.98,end:{x:1,y:.5},keeperId:"first"};
 const marker={get minute(){reads++;return 10;}};
 const s={frames:[],fixture:{report:{timeline:[marker,sample]}}};
 display.spatial(s,45,.97);
 display.setMode("3d");await new Promise(resolve=>setImmediate(resolve));
 assert.equal(saves.at(-1)?.event.keeperId,"first");
 const first=reads;
 s.goalScene={};
 for(let i=0;i<40;i++)display.spatial(s,45,.97);
 assert.equal(reads,first);
 s.fixture.report={timeline:[marker,{...sample,keeperId:"replacement"}]};
 display.spatial(s,45,.97);assert.equal(saves.at(-1).event.keeperId,"replacement");
 display.spatial(s,46,0);assert.equal(saves.at(-1),null);
 display.spatial(s,45,.97);assert.equal(saves.at(-1).event.keeperId,"replacement");
 display.destroy();
});

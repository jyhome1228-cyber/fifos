const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
for(const f of ["lineup.js","tactics.js","fitness.js","discipline.js","ratings.js","spatial-engine.js","match.js","ai.js","live.js","match-view.js"])vm.runInThisContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),{filename:f});
const {FIFOSLineup:L,FIFOSAI:A,FIFOSMatch:M,FIFOSLive:Live,FIFOSSpatial:Spatial}=globalThis;
const positions=["GK","LB","CB","CB","RB","CM","CDM","CM","LW","ST","RW","GK","CB","LB","RB","CM","CDM","LW","ST","RW"];
const stats=["pace","passing","shooting","dribbling","defending","physical","stamina","diving","handling","reflexes","positioning","kicking"];
const team=id=>{const players=positions.map((position,i)=>({id:id+i,name:id+i,position,overall:70+i%10,stats:Object.fromEntries(stats.map(k=>[k,70+i%10]))}));return {id,formation:"4-3-3",players,startingXI:players.slice(0,11).map(p=>p.id)}};
const [h,a]=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],"utf8")):[team("H"),team("A")],plan=L.defaultPlan(h),fixture={home:h.id,away:a.id,round:1};
const career={id:"qa-added-1",season:"2026/27",clubId:h.id,fitness:{},discipline:{}};
const base=A.addedTimeFor(45);
const busy=A.addedTimeFor(45,[{minute:15,type:"goal"}],[{minute:20,type:"injury"},{minute:25,type:"red",foul:true}],[{minute:30,type:"var"}],[{minute:35,type:"sub"}]);
assert(busy.minutes>base.minutes);
assert.equal(A.addedTimeFor(90,[],[],[],[{minute:45,type:"sub"}]).minutes,1); // halftime substitution not a delay
assert.equal(A.addedTimeFor(45,[],Array.from({length:100},()=>({minute:10,type:"injury"}))).minutes,8);
let samples=[],extraEvents=0,extraGoals=0,different=0,lastFixture=null,lastFrames=null;
for(let i=0;i<8;i++){
 const c={...career,id:"qa-added-"+i},result=A.run(h,a,c,fixture,plan,"balanced",{},[],true),f={...fixture,...result.result},r=f.report;
 lastFixture=f;lastFrames=result.frames;const first=r.addedTime.first.minutes,second=r.addedTime.second.minutes;
 samples.push([first,second,f.homeGoals,f.awayGoals]);if(first!==second)different++;
 assert.equal(result.frames.length,90);
 assert.equal(result.frames[44].at(-1).step,(1+first)*Spatial.STEPS);
 assert.equal(result.frames[89].at(-1).step,(1+second)*Spatial.STEPS);
 assert.equal(r.spatialMetrics.length,90);
 assert.equal(r.possessions.length,90);
 assert.ok(r.timeline.every(e=>e.minute>=1&&e.minute<=90&&e.at>=0&&e.at<=1));
 const extra=r.timeline.filter(e=>e.stoppageMinute);
 extraEvents+=extra.length;extraGoals+=extra.filter(e=>e.type==="goal").length;
 for(const e of [...extra,...r.incidents.filter(e=>e.stoppageMinute),...r.decisions.filter(e=>e.stoppageMinute)])assert.ok((e.minute===45||e.minute===90)&&e.stoppageMinute<=(e.minute===45?first:second));
 assert.equal(Live.snapshot(f,90).home.goals,f.homeGoals);
 assert.equal(Live.snapshot(f,90).away.goals,f.awayGoals);
 assert.equal(Live.snapshot(f,45).events.length,r.timeline.filter(e=>e.minute<=45).length);
 assert(r.fitness.home.every(p=>p.minutes<=90));
 assert.equal(r.ratings.home.reduce((sum,p)=>sum+p[4],0),f.homeGoals);
 assert.equal(r.ratings.away.reduce((sum,p)=>sum+p[4],0),f.awayGoals);
 if(i===0){
  const replacement=plan.bench.find(id=>L.fit(h.players.find(p=>p.id===id),"CM"));
  if(replacement){const p={...plan,ids:plan.ids.map((id,j)=>j===5?replacement:id),bench:plan.bench.filter(id=>id!==replacement)};
   const changed=A.run(h,a,c,fixture,plan,"balanced",{},[{minute:45,plan:p,tactic:"balanced",detail:{},change:{type:"sub",minute:45,out:plan.ids[5],in:replacement,position:"CM"}}],true);
   // Halftime substitutions cannot rewrite the first-half added-time events.
   assert.deepEqual(Live.snapshot({...fixture,...changed.result},45),Live.snapshot(f,45));
  }
 }
}
assert(different>0,"halves should vary");
assert(extraEvents>0,"added minutes must contain real shot events");
const source=fs.readFileSync(path.join(__dirname,"../game.js"),"utf8"),ctx={esc:String};
vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf("function addedMinutes("),source.indexOf("function broadcastScore(")),ctx);
const session={fixture:{report:{addedTime:{first:{minutes:2},second:{minutes:4}}}}};
for(const [physical,m,p,label] of [[45.2,45,.4,"45′ + 1′"],[46.9,45,2.9/3,"45′ + 2′"],[47.1,46,.1,"01′"],[92.2,90,.24,"45′ + 1′"],[95.8,90,.96,"45′ + 4′"]]){
 const x=ctx.clockFromPlayed(session,physical);assert.equal(x.minute,m);assert(Math.abs(x.progress-p)<1e-8);assert.equal(ctx.formatLiveClock({...session,minute:m,spatialProgress:x.progress}),label);assert(Math.abs(ctx.playedClock({...session,minute:m,spatialProgress:x.progress})-physical)<1e-8);
}
// Exercise the actual RAF match loop at 4x (one synthetic wall-clock increment per RAF).
const gameCtx={
 ...ctx,stadiumCaption(){},fatigueSub(){},document:{hidden:false,documentElement:{dataset:{}}},el:{querySelector(){return null}},
 window:{requestAnimationFrame:fn=>{gameCtx.raf=fn;return 1}},
 live:Live,liveSession:null,state:{page:"live"},spatialRAF:null,spatialLast:null,
 clearSpatialPopup(){},pitchController:{spatial(){}},syncSpatialPopup(){},refreshEventDock(){},
 spatialPopup(s,e){if(s.fixture.report.timeline.includes(e))gameCtx.revealed.push(e)},
 broadcastAlert(e){
  // A saved or missed PK is shown through the result alert instead of
  // spatialPopup. Compare the actual alert payload with the recorded shot.
  if(e?.stage==="result"&&e.restart==="penalty"&&["miss","save"].includes(e.type)){
   const {stage,...shot}=e;
   gameCtx.revealed.push(shot);
  }
  // A VAR-confirmed goal appears with the ruling and must not trigger a second shot popup.
  if(e?.stage==="result"&&e.subject==="goal"&&e.result==="confirmed"){
   const goal=lastFixture.report.timeline.find(g=>g.type==="goal"&&g.decisionId===e.decisionId);
   assert.ok(goal);gameCtx.revealed.push(goal);
  }
 },
 spatialRefresh(s){gameCtx.labels.add(gameCtx.formatLiveClock(s))},
 beginHalftime(s){gameCtx.halfAt=gameCtx.playedClock(s);s.halftimeShown=true;s.halftimeBreak=true;s.paused=true},
 beginFulltime(s){gameCtx.fullAt=gameCtx.playedClock(s)},
 revealed:[],labels:new Set()
};
vm.createContext(gameCtx);
vm.runInContext(source.slice(source.indexOf("const SPATIAL_MINUTE_MS="),source.indexOf("// A hidden browser tab")),gameCtx);
vm.runInContext(source.slice(source.indexOf("function addedMinutes("),source.indexOf("function broadcastScore(")),gameCtx);
vm.runInContext(source.slice(source.indexOf("function spatialNextMinute("),source.indexOf("function scheduleHalftime(")),gameCtx);
vm.runInContext(source.slice(source.indexOf("const GOAL_HOLD_MS="),source.indexOf("function renderSpatialLive(")),gameCtx);
const running={fixture:lastFixture,frames:lastFrames,minute:0,spatialProgress:1,speed:4,paused:false,finished:false};
gameCtx.liveSession=running;gameCtx.spatialLoop(running);
let time=0;
for(let i=0;i<25000&&!running.finished;i++){
 if(running.halftimeBreak){running.halftimeBreak=false;running.paused=false;gameCtx.spatialLast=null;gameCtx.spatialLoop(running);}
 const next=gameCtx.raf;gameCtx.raf=null;assert(next);next(time+=25);
}
assert(running.finished);assert.equal(gameCtx.halfAt,45+lastFixture.report.addedTime.first.minutes);
assert.equal(gameCtx.fullAt,90+lastFixture.report.addedTime.first.minutes+lastFixture.report.addedTime.second.minutes);
assert.deepEqual(gameCtx.revealed,lastFixture.report.timeline);
assert([...gameCtx.labels].some(x=>x.includes("+")));
// Renderer must traverse all appended frames, rather than looping the first minute.
const renderSession={fixture:lastFixture,frames:lastFrames,ownHome:true};
const endSample=lastFrames[44].at(-1),rendered=FIFOSPitch.spatialFrame(renderSession,45,1,{});
assert(Math.abs(rendered.ball.x-endSample.ball.x)<1e-8);
assert(Math.abs(rendered.ball.y-endSample.ball.y)<1e-8);
const clockContext={...ctx};
vm.createContext(clockContext);
vm.runInContext(source.slice(source.indexOf("const SPATIAL_MINUTE_MS="),source.indexOf("// A hidden browser tab")),clockContext);
vm.runInContext(source.slice(source.indexOf("function addedMinutes("),source.indexOf("function broadcastScore(")),clockContext);
vm.runInContext(source.slice(source.indexOf("function backgroundClock("),source.indexOf("function clearBackgroundMatch(")),clockContext);
const bg=clockContext.backgroundClock({...session,frames:[[]],minute:45,spatialProgress:.5,speed:1},0,0,"live");
assert.equal(bg.unit,3000);assert.equal(bg.firstLength,47);assert.equal(bg.secondLength,49);
const half=clockContext.backgroundPosition(bg,bg.half-bg.position);
assert.equal(half.phase,"halftime");assert.equal(half.played,47);
const ft=clockContext.backgroundPosition(bg,bg.end-bg.position);
assert.equal(ft.phase,"fulltime");assert.equal(ft.played,96);
console.log(JSON.stringify({matches:samples,halvesDifferent:different,extraShots:extraEvents,extraGoals},null,2));
for(const minute of [45,90]){
 const s=Live.create({...career,leagueId:"ENG1",round:1,fixtures:[fixture]},{id:"ENG1",teams:[h,a],ready:true},"balanced");
 Object.assign(s,{minute,paused:true,spatialProgress:.65});
 const old=s.frames[minute-1],prefix=old.slice(0,Math.floor((old.length-1)*.65));
 Live.setTactics(s,"attacking",{});
 const idx=s.plan.ids.findIndex((id,j)=>s.plan.bench.some(k=>L.fit(h.players.find(p=>p.id===k),L.slots(s.plan.formation)[j].position)));
 const incoming=s.plan.bench.find(k=>L.fit(h.players.find(p=>p.id===k),L.slots(s.plan.formation)[idx].position));
 Live.substitute(s,idx,incoming);
 assert.deepEqual(s.frames[minute-1].slice(0,prefix.length),prefix);
 assert(s.frames[minute-1].at(-1).players.some(p=>p.id===incoming));
 assert(s.changes.every(e=>e.stoppageMinute));
 console.log("live commands ok",minute);
}
assert(A.run(h,a,{...career,clubId:"other"},fixture,null,"balanced",{}).result.report.addedTime.second.minutes);

"use strict";
// Run: node --test tests/prematch.test.cjs
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const listeners=new Map(),node={setAttribute(){},innerHTML:"",dataset:{},style:{setProperty(){}},addEventListener(k,fn){listeners.set(k,fn)},querySelector(q){
 if(q!=="#match-loading"||!this.innerHTML.includes('id="match-loading"'))return null;
 return {addEventListener(){},showModal(){},querySelector(sel){return sel==="button"?{addEventListener(){},focus(){}}:null}};
}};
const mem={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
let clock=0,timerCount=0,inPaint=false,lastPaintTask=0;const timers=new Map();
const ctx=vm.createContext({performance:{now:()=>clock},URL,console,localStorage:mem,document:{getElementById(id){return id==="match-replay-dialog"?null:node},currentScript:{src:"https://example.test/game/game.js"}},window:null,requestAnimationFrame(fn){const previous=inPaint;inPaint=true;try{fn(clock)}finally{inPaint=previous}},setTimeout(fn,ms){
 const id=++timerCount;timers.set(id,fn);
 // Only kickoff setup advances automatically. Hold the dashboard's
 // post-paint save until simulate() has checked the uncommitted round.
 if(ms===0&&inPaint)lastPaintTask=id;
 if(ms===0&&ctx.__pm?.state().page==="match-loading")queueMicrotask(()=>{if(timers.delete(id))fn()});
 return id;
},clearTimeout(id){timers.delete(id)},scrollTo(){}});ctx.window=ctx;
for(const n of ["referees","engine","competitions","world-season","legendary-league","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","player-packs","enhancement","roster","coaches","match-view","match-scenes","match-highlights"])vm.runInContext(read("game/"+n+".js"),ctx);
for(const n of ["player-cards.js","data/player-profiles.js","data/stadium-assets.js"])vm.runInContext(read(n),ctx);
vm.runInContext(read("game/game.js").replace(/\binit\(\);\s*$/,"")+`
 window.__pm={setup(s,l){leagues=[l];state.career=s;state.page="dashboard";state.tab="overview";core.write(localStorage,s);render()},state:()=>state,session:()=>liveSession,stage:()=>prematchStep,form:(id)=>prematchForm(liveSession,id),stats:()=>broadcastStats(liveSession),stat:(...args)=>broadcastStatBar(...args),manager:()=>liveManagerPanel(liveSession),score:()=>broadcastScore(liveSession),feed:(v)=>broadcastTimeline(liveSession,v),frame:()=>liveFrame(),actor:(e)=>eventActor(liveSession.fixture,e),goal:(e)=>goalPlayerMarkup(liveSession,e),alert(e,v){const old=el.querySelector,alert={dataset:{},innerHTML:"",querySelector(){return null}};el.querySelector=sel=>sel==="#broadcast-pitch-alert"?alert:null;try{broadcastAlert(e,v);return alert.innerHTML}finally{el.querySelector=old}},result:(f)=>matchReport(f,state.career),finish:()=>{live.finish(liveSession);beginFulltime(liveSession)},render:()=>render()};
`,ctx);
const raw=require("../data/france-division-1.json"),league=ctx.FIFOSCore.world([ctx.FORZAPlayerProfiles.enrichLeague(raw)])[0],team=league.teams[16],career=ctx.FIFOSCore.createCareer("테스트 감독",league,team.id,"pm-test");
career.managerProfileId=ctx.FORZACoaches.profiles[0].id;
ctx.__pm.setup(career,league);
const click=action=>listeners.get("click")({target:{id:"",closest(){return {dataset:{action},disabled:false}}}});
const saved=mem.value,startingTimers=timerCount;
const loadMatch=async()=>{
 click("prematch-kickoff");
 assert.equal(ctx.__pm.state().page,"match-loading");
 assert.match(node.innerHTML,/id="match-loading".*--length:3600ms/);
 assert.equal((node.innerHTML.match(/data-player-id=/g)||[]).length,22);
 assert.equal((node.innerHTML.match(/class="tv-subs"/g)||[]).length,2);
 assert.ok(node.innerHTML.includes('value="'+(ctx.__pm.session().ownHome?"home":"away")+'" checked'));
 await ctx.__pm.session().roundReady;
 clock+=3599;timers.get(timerCount)();
 assert.equal(ctx.__pm.state().page,"match-loading");
 clock+=1;timers.get(timerCount)();
};
const finishKickoff=()=>{clock+=3000;timers.get(timerCount)();};
// Match creation now yields between fixtures. Leave the fake match clock
// untouched while the pending microtasks finish preparing the round.
require("node:test")("prematch navigation and the full match lifecycle",async()=>{
 ctx.scheduler={yield:async()=>{}};
 async function simulate(action="simulate"){
  const quick=action==="quick-sim",priorTimer=timerCount;
  const round=quick?ctx.FIFOSCore.read(mem)[0].round:null;
  click(action);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(ctx.__pm.state().error||"","");
  if(quick){
   // Quick results yield one paint on the dashboard before committing.
   // Advance just that pending task, leaving the prematch clock intact.
   assert.equal(ctx.FIFOSCore.read(mem)[0].round,round);
   const id=timerCount,commit=timers.get(id);
   assert.equal(id,lastPaintTask,"quick save must wait for a post-paint task");
   assert.ok(id>priorTimer&&typeof commit==="function");
   timers.delete(id);commit();
   await new Promise(resolve=>setImmediate(resolve));
   assert.equal(ctx.__pm.state().error||"","");
  }
 }
await simulate();
assert.equal(ctx.__pm.state().page,"prematch");assert.equal(ctx.__pm.stage(),0);
const session=ctx.__pm.session(),f=session.fixture;
assert.match(node.innerHTML,/선발 평균/);
const opponentSide=session.ownHome?"away":"home";
const opposition=f.report[opponentSide+"XI"].map(x=>session.opponent.players.find(p=>p.id===x.id));
const strongest=opposition.slice().sort((a,b)=>b.overall-a.overall)[0];
assert.ok(node.innerHTML.includes(strongest.nameKo||strongest.name));
assert.ok(node.innerHTML.includes((opposition.reduce((n,p)=>n+p.overall,0)/11).toFixed(1)));
assert.match(node.innerHTML,/선발 확인/);
assert.match(node.innerHTML,/data-action="prematch-cancel"/);
assert.match(node.innerHTML,/data-action="prematch-back"/);
assert.equal(session.paused,true);assert.equal(session.minute,0);assert.equal(timerCount,startingTimers);
assert.match(node.innerHTML,/경기 프리뷰/);assert.match(node.innerHTML,/match-scenes\/kickoff-ball.webp/);assert.match(node.innerHTML,/1라운드/);assert.match(node.innerHTML,/HOME · 홈/);assert.match(node.innerHTML,/AWAY · 원정/);assert.match(node.innerHTML,/이번 시즌 첫 맞대결/);assert.match(node.innerHTML,/아직 완료된 경기가 없습니다/);assert.doesNotMatch(node.innerHTML,/broadcast-pitch/);
assert.equal(mem.value,saved);
click("prematch-kickoff");assert.equal(ctx.__pm.state().page,"prematch");assert.equal(timerCount,startingTimers);
click("prematch-next");
assert.equal(ctx.__pm.stage(),1);assert.match(node.innerHTML,/선발 라인업/);
assert.match(node.innerHTML,/role="group" aria-label="홈·원정 선발 라인업"/);
for(const side of ["home","away"]){
 const section=node.innerHTML.split('data-lineup-side="'+side+'"')[1].split("</section>")[0];
 assert.ok(section.includes((side==="home"?"홈":"원정")+" · "+(side===opponentSide?"상대 구단":"내 구단")));
 const cards=Array.from(section.matchAll(/data-player-id="([^"]+)"/g),m=>m[1]).sort();
 const expected=Array.from(f.report[side+"XI"],x=>x.id).sort();
 assert.deepEqual(cards,expected);assert.equal(cards.length,11);
 assert.match(section,new RegExp(f.report[side+"Formation"]));
}
assert.equal((node.innerHTML.match(/class="card-art fe-card"/g)||[]).length,22);
assert.doesNotMatch(node.innerHTML,/data-action="prematch-(home|away)"/);
click("prematch-next");
assert.equal(ctx.__pm.stage(),2);assert.match(node.innerHTML,/경기장 및 심판 안내/);
assert.match(node.innerHTML,/수용 인원/);assert.match(node.innerHTML,/HOME STADIUM/);
for(const p of ctx.FIFOSReferees.crew(career,f,true))assert.ok(node.innerHTML.includes('data-referee-id="'+p.id+'"'));
assert.equal((node.innerHTML.match(/data-referee-id=/g)||[]).length,3);
assert.equal(ctx.__pm.session(),session);assert.equal(session.minute,0);assert.equal(timerCount,startingTimers);assert.equal(mem.value,saved);
click("prematch-back");assert.equal(ctx.__pm.stage(),1);click("prematch-next");assert.equal(ctx.__pm.stage(),2);
click("prematch-cancel");assert.equal(ctx.__pm.state().page,"dashboard");assert.equal(ctx.__pm.session(),null);assert.equal(mem.value,saved);assert.equal(timerCount,startingTimers);
await simulate();const backed=ctx.__pm.session();click("prematch-back");assert.equal(ctx.__pm.state().page,"dashboard");assert.equal(ctx.__pm.state().tab,"overview");assert.equal(ctx.__pm.session(),null);assert.equal(backed.cancelled,true);assert.equal(mem.value,saved);assert.equal(timerCount,startingTimers);
await simulate();click("prematch-next");click("prematch-back");assert.equal(ctx.__pm.stage(),0);click("prematch-next");click("prematch-next");const started=ctx.__pm.session();await loadMatch();
assert.equal(ctx.__pm.state().page,"live");assert.equal(started.paused,true);assert.equal(started.minute,0);assert.equal(mem.value,saved);assert.match(node.innerHTML,/id="broadcast-pitch".*data-phase-alert="kickoff".*KICK OFF!/);assert.doesNotMatch(node.innerHTML,/class="pm-kickoff"/);
assert.equal((node.innerHTML.match(/class="fe-tv"/g)||[]).length,1);
assert.match(node.innerHTML,/class="fe-tally"><b>0<\/b><svg.*<\/svg><b>0<\/b>.*class="fe-time"><time>00:00<\/time>/);
const curtain=timers.get(timerCount);assert.equal(typeof curtain,"function");click("prematch-kickoff");assert.equal(timers.get(timerCount),curtain);click("prematch-start-now");assert.equal(ctx.__pm.state().page,"live");assert.equal(started.paused,true);clock+=2999;curtain();assert.equal(ctx.__pm.state().page,"live");assert.equal(started.paused,true);clock+=1;timers.get(timerCount)();
assert.equal(ctx.__pm.state().page,"live");assert.equal(ctx.__pm.session(),started);assert.equal(started.paused,false);assert.equal(started.firstKickoffDeadline,null);assert.equal(started.minute,0);assert.ok(timerCount>startingTimers);assert.match(node.innerHTML,/id="broadcast-pitch"/);assert.match(node.innerHTML,/배정 심판 보기/);
assert.match(node.innerHTML,/--broadcast-home:#[0-9a-f]{6};--broadcast-away:#[0-9a-f]{6}/i);
assert.match(ctx.__pm.stats(),/broadcast-officiating-stats/);
// Explicit career identity applies equally to an away club and a home club.
const homePlayer=started.fixture.report.homeXI.find(x=>x.position!=="GK")||started.fixture.report.homeXI[1],awayPlayer=started.fixture.report.awayXI.find(x=>x.position!=="GK")||started.fixture.report.awayXI[1];
const snapshot={home:{goals:1},away:{goals:1},events:[],incidents:[],decisions:[]};
assert.match(ctx.__pm.score(),/>홈</);assert.match(ctx.__pm.score(),/>원정</);assert.match(ctx.__pm.frame(),/내 구단/);assert.match(ctx.__pm.frame(),/상대 구단/);
assert.match(ctx.__pm.frame(),/<aside class="broadcast-right"><div id="broadcast-feed">/);
for(const [side,p] of [["home",homePlayer],["away",awayPlayer]]){
 const event={side,type:"goal",minute:10,playerId:p.id,playerName:"테스트 선수"};
 const own=started.fixture[side]===career.clubId, label=own?"내 구단":"상대 구단";
 const goal=ctx.__pm.alert(event,snapshot),red=ctx.__pm.alert({...event,type:"red"},snapshot);
 assert.equal(goal,"","goal is not duplicated in the old alert");
 const card=ctx.__pm.goal(event);assert.match(card,/fe-goal-card/);assert.match(card,/fe-goal-name/);
 assert.ok(card.includes("squad-portrait")&&card.includes(ctx.__pm.actor(event).name)&&card.includes("10′"),card);
 assert.ok(red.includes("퇴장")&&red.includes(label)&&red.includes("squad-portrait"),red);
 const feed=ctx.__pm.feed({...snapshot,events:[event]});
 assert.ok(feed.includes(label)&&feed.includes("문자 중계")&&feed.includes(own?"own-event":"rival-event"));
}
// The awarded side is the opposite of the player committing the foul.
for(const [side,offender,victim] of [["home",awayPlayer,homePlayer],["away",homePlayer,awayPlayer]]){
 const opposite=side==="home"?"away":"home";
 const name=p=>ctx.__pm.actor({type:"goal",side:p===homePlayer?"home":"away",playerId:p.id}).name;
 for(const type of ["penalty","freekick"]){
  const e={type,side,minute:12,playerId:victim.id,playerName:"KICKER-ONLY",victimId:victim.id,victimName:"VICTIM-ONLY",offenderId:offender.id,offenderName:name(offender),challengeKind:"trip"};
  assert.equal(ctx.__pm.actor(e).side,opposite);
  assert.equal(ctx.__pm.actor(e).p.id,offender.id);
  const strip=ctx.__pm.alert(e,snapshot),feed=ctx.__pm.feed({...snapshot,decisions:[e]});
  for(const html of [strip,feed]){
   assert.ok(html.includes(name(offender)),html);
   assert.doesNotMatch(html,/VICTIM-ONLY|KICKER-ONLY|피파울/);
  }
  assert.match(strip,/squad-portrait/);
  assert.ok(strip.includes('data-side="'+opposite+'"'));
  const legacy={...e,offenderId:undefined,offenderName:undefined};
  assert.equal(ctx.__pm.actor(legacy).name,"반칙 판정");
  assert.doesNotMatch(ctx.__pm.alert(legacy,snapshot),/VICTIM-ONLY|KICKER-ONLY/);
  const goal={...e,type:"goal",restart:"penalty"};
  assert.equal(ctx.__pm.actor(goal).p.id,victim.id);
 }
}
const keep=started.fixture.report.awayXI[0],save={type:"save",side:"home",keeperId:keep.id,playerId:homePlayer.id,minute:11};
assert.equal(ctx.__pm.actor(save).side,"away");
assert.equal(ctx.__pm.actor(save).p.id,keep.id);

assert.match(ctx.__pm.stat("슈팅",0,0),/data-empty="true".*width:0.00%.*width:0.00%/);
assert.match(ctx.__pm.stat("점유율",null,null),/—/);
assert.match(ctx.__pm.stat("슈팅",1,3),/width:25.00%.*width:75.00%/);
click("live-toggle");assert.equal(started.paused,true);assert.equal(ctx.__pm.manager(),"");
click("live-manage");assert.match(ctx.__pm.manager(),/현재 선발/);
{
 const V=ctx.FIFOSLive,report=started.fixture.report;
 const preview={...started,minute:12,spatialProgress:.3,spatialIncidents:0,selectedOut:1,selectedIn:null};
 const playerId=preview.plan.ids[1],incident={type:"red",playerId,minute:12,side:started.ownHome?"home":"away",at:.65};
 preview.fixture={...started.fixture,report:{...report,incidents:[incident]}};
 const render=()=>ctx.liveManagerPanel(preview);
 assert.doesNotMatch(render(),/퇴장/);
 preview.spatialProgress=.7;preview.spatialIncidents=1;
 assert.match(render(),/퇴장/);
 incident.type="injury";
 assert.match(render(),/부상 · 교체 필요/);
 const pos=ctx.FIFOSLineup.slots(preview.plan.formation)[1].position;
 preview.selectedIn=preview.plan.bench.find(id=>ctx.FIFOSLineup.fit(preview.team.players.find(p=>p.id===id),pos)>0);
 assert.match(render(),/나가는 선수.*들어오는 선수.*OVR/);
 preview.windows=[2,4,6];
 assert.match(V.subReason(preview),/기회 3회/);
 assert.ok(V.canSub({...preview,minute:6}));
 assert.ok(V.canSub({...preview,minute:45,halftimeBreak:true}));
 assert.match(V.subReason({...preview,subCount:5}),/인원 5명/);
 assert.match(V.subReason({...preview,plan:{...preview.plan,bench:[]}}),/후보가 없습니다/);
 assert.equal(V.canSub({...preview,minute:90,spatialProgress:1}),false);
}
click("live-toggle");assert.equal(started.paused,false);assert.equal(ctx.__pm.manager(),"");
const locked={id:"locked",position:"ST",x:.5,y:.5};
const spread=ctx.FIFOSPitch.spreadPlayers([locked,{id:"other",position:"CB",x:.5,y:.5}],new Set(["locked"]));
assert.equal(locked.x,.5);assert.equal(locked.y,.5);assert.ok(Math.hypot((spread[1].x-.5)*916,(spread[1].y-.5)*516)>=33);
const frame=ctx.FIFOSPitch.kickoffFrame(started);
assert.equal(frame.players.length,22);assert.equal(frame.players.filter(p=>p.own).length,11);assert.ok(frame.players.every(p=>p.own===(p.side===(started.ownHome?"home":"away"))));assert.equal(new Set(Array.from(frame.players,p=>p.id)).size,22);assert.equal(frame.ball.x,.5);assert.equal(frame.ball.y,.5);assert.ok(frame.players.every(p=>p.side==="home"?p.x<.5:p.x>.5));
const scorer=frame.players.find(p=>p.side==="home"&&p.position!=="GK");
const goalScene=ctx.FIFOSPitch.createScene(started,1,{type:"goal",side:"home",minute:1,playerId:scorer.id},frame);
const restart=goalScene.stages.at(-1);
assert.equal(restart.label,"킥오프 준비");assert.equal(restart.ball.x,.5);assert.equal(restart.ball.y,.5);assert.equal(restart.ball.side,"away");
assert.ok(restart.players.every(p=>p.dir>0?p.x<.5:p.x>.5));

ctx.__pm.finish();assert.equal(ctx.FIFOSCore.read(mem)[0].round,2);assert.equal(ctx.__pm.state().page,"postmatch");click("postmatch-next");
await simulate();assert.equal(ctx.__pm.stage(),0);assert.equal(ctx.__pm.session().minute,0);
const form=ctx.__pm.form(ctx.__pm.session().fixture.home);assert.equal(form.length,1);assert.equal(form[0].round,1);assert.equal((node.innerHTML.match(/class="pm-round"/g)||[]).length,2);assert.equal(ctx.FIFOSCore.read(mem)[0].round,2);
click("prematch-next");assert.equal((node.innerHTML.match(/data-lineup-side=/g)||[]).length,2);click("prematch-edit");assert.match(node.innerHTML,/경기 프리뷰로 돌아가기/);assert.equal(ctx.__pm.state().tab,"lineup");assert.equal(ctx.__pm.session(),null);assert.equal(ctx.FIFOSCore.read(mem)[0].round,2);
await simulate();click("prematch-next");click("prematch-next");await loadMatch();
finishKickoff();assert.equal(ctx.__pm.state().page,"live");assert.equal(ctx.__pm.session().minute,0);
ctx.__pm.finish();assert.equal(ctx.FIFOSCore.read(mem)[0].round,3);assert.equal(ctx.__pm.state().page,"postmatch");click("postmatch-next");
await simulate("quick-sim");assert.equal(ctx.FIFOSCore.read(mem)[0].round,4);assert.equal(ctx.__pm.state().page,"postmatch");assert.match(node.innerHTML,/다음으로/);click("postmatch-next");assert.equal(ctx.__pm.state().page,"dashboard");assert.equal(ctx.__pm.state().tab,"overview");
assert.match(read("game/index.html"),/prematch\.css\?v=[a-z0-9-]+"/);
assert.match(read("game/prematch.css"),/\.broadcast-crest\{filter:none/);
console.log("PASS: 3-stage journey, actual 22 starter cards, home/away, history, exact officials, no ticking or saves before kickoff, edit/cancel, kickoff, quick results and crest color.");

// Full-time animation must precede saving, and explicit result handoff must save exactly once.
let dialog=null,endingHTML="";
const query=node.querySelector.bind(node);
const phase={querySelector:()=>null,set innerHTML(html){
 endingHTML=html;dialog=html.includes('id="match-fulltime"')?{open:true,remove(){dialog=null}}:null;
}};
node.querySelector=sel=>sel==="#match-fulltime"?dialog:sel==="#broadcast-phase-scene"?phase:query(sel);
async function startEnding(){
 await simulate();click("prematch-next");click("prematch-next");await loadMatch();finishKickoff();
 const ss=ctx.__pm.session(),prior=ctx.FIFOSCore.read(mem)[0].round;
 assert.equal(ctx.__pm.state().page,"live");ctx.__pm.finish();
 assert.ok(dialog?.open);assert.match(endingHTML,/FULL TIME/);assert.match(endingHTML,/경기 종료/);assert.match(endingHTML,/경기 결과로 이동/);
 assert.ok(endingHTML.includes('<b class="pitch-end-score">'+ss.fixture.homeGoals+' : '+ss.fixture.awayGoals+'</b>'));
 assert.match(ctx.__pm.stats(),/유효 슈팅/);assert.match(endingHTML,/승리|패배|무승부/);
 assert.equal(ctx.FIFOSCore.read(mem)[0].round,prior);
 const callback=timers.get(timerCount);assert.equal(typeof callback,"function");
 return {prior,callback};
}
const autoEnd=await startEnding();autoEnd.callback();assert.equal(ctx.__pm.state().page,"postmatch");assert.equal(dialog,null);
assert.equal(ctx.FIFOSCore.read(mem)[0].round,autoEnd.prior+1);
autoEnd.callback();assert.equal(ctx.FIFOSCore.read(mem)[0].round,autoEnd.prior+1);click("postmatch-next");assert.equal(ctx.__pm.state().tab,"overview");
const manualEnd=await startEnding();click("live-save");assert.ok(dialog?.open);assert.equal(ctx.FIFOSCore.read(mem)[0].round,manualEnd.prior);
manualEnd.callback();assert.equal(ctx.FIFOSCore.read(mem)[0].round,manualEnd.prior+1);assert.equal(ctx.__pm.state().page,"postmatch");click("postmatch-next");
console.log("PASS: full-time score and stats, automatic result handoff, non-skippable phase and one save per match.");

// A critical event on the final whistle must be readable before the ending.
await simulate();click("prematch-next");click("prematch-next");await loadMatch();finishKickoff();
const finalSession=ctx.__pm.session(),finalRound=ctx.FIFOSCore.read(mem)[0].round;
finalSession.minute=90;finalSession.spatialAlertItem={startedAt:ctx.playedClock(finalSession),priority:4,e:{type:"red",side:"home",minute:89,playerId:finalSession.fixture.report.homeXI[1].id}};
ctx.__pm.finish();assert.equal(dialog,null);assert.equal(finalSession.fulltimePending,true);assert.equal(ctx.FIFOSCore.read(mem)[0].round,finalRound);
timers.get(timerCount)();assert.ok(dialog?.open);assert.equal(finalSession.fulltimeShown,true);
timers.get(timerCount)();assert.equal(dialog,null);assert.equal(ctx.FIFOSCore.read(mem)[0].round,finalRound+1);
console.log("PASS: a visible late red card gets its own reading time before full time.");
});

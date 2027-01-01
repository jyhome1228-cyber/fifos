"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const source=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
const section=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));

test("selecting the current tactic leaves cached feedback intact and a pending change invalidates it",async()=>{
 const feedback={textContent:"ready"},session={tactic:"balanced",detail:{},paused:true,spatialHTML:{"broadcast-command":"cached"}};
 const ctx=vm.createContext({liveSession:session,state:{page:"live"},window:{requestAnimationFrame(){},performance:{now(){}}},
  el:{querySelector:s=>s===".live-command-feedback"?feedback:null},stopLiveTimer(){},renderLive(){},
  details:{normalize:d=>d},live:{setTactics:()=>session}});
 vm.runInContext(section("const pendingReplacements=","// A manual change can leave")+section("async function handleLive(","function showPostmatch("),ctx);
 await ctx.handleLive({dataset:{liveTactic:"balanced"}});
 assert.equal(feedback.textContent,"ready");
 assert.equal(session.spatialHTML["broadcast-command"],"cached");
 let finish;
 ctx.live.setTactics=()=>new Promise(resolve=>{finish=resolve;});
 const job=ctx.handleLive({dataset:{liveTactic:"attacking"}});
 assert.equal(feedback.textContent,"전술 적용 중…");
 assert.equal(session.spatialHTML["broadcast-command"],undefined);
 finish(session);await job;
 assert.equal(session.orderPending,false);
});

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
 const ctx=vm.createContext({window:{},liveMatchupMarkup:()=>"",el:{querySelector:id=>panels[id]},match:{TACTICS:{}},live:{fitnessAt:()=>({})},fitness:{value:()=>90},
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
 s.goalScene={event:{...goal,provisional:true},review:{subject:"goal"}};
 ctx.spatialRefresh(s);
 assert.equal(score.innerHTML,"mounted");
 s.goalScene=null;s.ruling={stage:"checking"};
 ctx.spatialRefresh(s);
 assert.equal(score.innerHTML,"mounted");
 s.ruling={stage:"result"};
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

test("match time only updates the event rule and resets it on a new card",()=>{
 let created=0,writes=0;
 const strip=()=>({matches:()=>true,append(child){this.lastElementChild=child;}});
 const node={dataset:{},firstElementChild:strip(),style:{setProperty(){assert.fail("style invalidation across entire event card");}}};
 const ctx=vm.createContext({el:{querySelector:()=>node},popupClock:s=>s.clock,popupSpan:()=>2,
  document:{createElement(){
   created++;
   let value;
   return {setAttribute(){},classList:{contains:key=>key==="event-clock-rule"},
    style:{get transform(){return value;},set transform(v){value=v;writes++;}}};
  }}});
 vm.runInContext(section("function syncSpatialPopup(","function spatialPopup("),ctx);
 const s={spatialAlertItem:{startedAt:0,e:{type:"corner"}},clock:.5};
 ctx.syncSpatialPopup(s);ctx.syncSpatialPopup(s);
 assert.equal(created,1);assert.equal(writes,1);
 assert.equal(node.firstElementChild.lastElementChild.style.transform,"scaleX(0.75)");
 s.goalScene={elapsedMs:200,durationMs:1000};node.firstElementChild=strip();
 ctx.syncSpatialPopup(s);
 assert.equal(created,2);
 assert.equal(node.firstElementChild.lastElementChild.style.transform,"scaleX(0.8)");
});

test("pitch clock tracks the played second, announced stoppage and the 45:00 restart",()=>{
 const ctx=vm.createContext({});
 vm.runInContext(section("function addedMinutes(","function broadcastScore("),ctx);
 const s={fixture:{report:{addedTime:{first:{minutes:3},second:{minutes:5}}}},minute:0};
 const time=(minute,spatialProgress)=>ctx.pitchClock({...s,minute,spatialProgress});
 assert.equal(time(0,0),"00:00");
 assert.equal(time(41,.35),"40:21");
 assert.equal(time(45,.5),"46:00 +3");
 assert.equal(ctx.pitchClock({...s,minute:45,spatialProgress:1,secondKickoffDeadline:5}),"45:00");
 assert.equal(time(46,.25),"45:15");
 assert.equal(time(90,.5),"92:00 +5");
 assert.equal(time(90,1),"95:00 +5");
});

test("in-pitch score uses only confirmed goals, revealed dismissals and both leg scores",()=>{
 const ctx=vm.createContext({esc:String});
 vm.runInContext(section("function colorLuminance(","function brandColor(")+section("function addedMinutes(","function broadcastScore("),ctx);
 const s={fixture:{home:"A",away:"B",leg:2,firstHome:1,firstAway:3,homeGoals:5,awayGoals:7},minute:41,spatialProgress:.35};
 const clubs=[{shortName:"WESM"},{shortName:"RAV"}],colors={home:"#ffffff",away:"#960012"};
 const v={home:{goals:0},away:{goals:1},incidents:[]};
 const draw=()=>ctx.pitchBoard(s,v,...clubs,colors);
 assert.match(draw(),/WESM.*fe-tally"><b>0<.*<b>1<.*RAV.*40:21.*합산 3–2/);
 assert.doesNotMatch(draw(),/data-red=/);
 v.home.goals=1;v.incidents.push({side:"away",type:"red",playerId:"P"});
 assert.match(draw(),/fe-tally"><b>1<.*fe-away"[^>]*data-red="1".*합산 4–2/);
 clubs[1].shortName="WESM";
 assert.match(draw(),/WESH.*WESA/);
});

test("3D score changes immediately while one list per frame updates, dropping stale callbacks",()=>{
 const queue=[],log=[],phase={},progress={firstElementChild:{style:{}},setAttribute(){}};
 const text=data=>({nodeType:3,data});
 const digits={firstChild:text('0'),lastChild:text('0')},lists=[{},{}];
 const score={
  innerHTML:'original crests',
  querySelector(q){
   if(q==='.broadcast-score-center > strong')return digits;
   if(q==='.broadcast-progress')return progress;
   return phase;
  },
  querySelectorAll:()=>lists
 };
 const panels={'#broadcast-score':score,'#broadcast-feed':{},'#broadcast-highlights':{}};
 const s={minute:76,matchViewStatus:'3d',fixture:{report:{timeline:[]}},
  spatialHTML:{cardKey:'0|0',scoreKey:'0|0|0|0',homeScore:0,awayScore:0,phase:'live'}};
 s.spatialHighlightFixture=s.fixture;
 const v={home:{goals:1},away:{goals:0},events:[{type:'goal',side:'home',playerName:'A',minute:76}],incidents:[],decisions:[]};
 const ctx=vm.createContext({el:{querySelector:q=>panels[q]},liveSession:s,state:{page:'live'},
  window:{requestAnimationFrame:f=>queue.push(f)},spatialVisible:()=>v,
  broadcastPhaseKey:()=>'live',broadcastScoreKey:()=>v.home.goals+'|0|0|0',updatePitchScore:()=>log.push('score'),
  livePhase:()=>'live',broadcastProgress:()=>76,formatLiveClock:()=>'76',setBroadcastText:()=>{},
  esc:String,eventMinute:e=>e.minute,broadcastTimeline:()=>log.push('feed'),highlightPanel:()=>log.push('clips')});
 vm.runInContext(section("function spatialRefresh(","// The event dock follows"),ctx);
 ctx.spatialRefresh(s);
 assert.deepEqual(log,['score']);
 assert.equal(score.innerHTML,'original crests');assert.equal(digits.firstChild.data,'1');
 assert.match(lists[0].innerHTML,/A 76/);
 queue.shift()();assert.deepEqual(log,['score','feed']);
 queue.shift()();assert.deepEqual(log,['score','feed','clips']);
 v.events.push({type:'save'});ctx.spatialRefresh(s);
 ctx.liveSession=null;
 queue.shift()();assert.deepEqual(log,['score','feed','clips']);
});

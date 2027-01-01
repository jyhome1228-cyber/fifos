"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const source=name=>fs.readFileSync(require.resolve("../game/"+name+".js"),"utf8");
const game=source("game");
const section=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));

test("startup enriches individually completed leagues and preserves original file order and player data",async()=>{
 require("../game/engine.js");require("../data/player-profiles.js");
 const core=FIFOSCore,profiles=FORZAPlayerProfiles;
 let firstReady,release;
 const gate=new Promise(resolve=>{release=resolve;});
 const first=new Promise(resolve=>{firstReady=resolve;});
 const raw=name=>require("../data/"+name+".json");
 const env={core,window:{FORZAPlayerProfiles:{enrichLeague(data){
  firstReady(data.league.id);
  return profiles.enrichLeague(data);
 }}},async loadCareerLeague(name){
  if(name===core.FILES[0])await gate;
  return raw(name);
 }};
 vm.runInNewContext(section("async function loadCareerLeagues(","async function loadCareerLeague("),env);
 const pending=env.loadCareerLeagues();
 assert.equal(await first,raw(core.FILES[1]).league.id);
 release();
 const expanded=await pending;
 assert.equal(expanded.length,core.FILES.length);
 for(const [i,item] of expanded.entries())assert.deepEqual(item,profiles.enrichLeague(raw(core.FILES[i])));
 assert.ok(core.world(expanded).every(l=>l.ready));
});

test("release the order worker once on exit, after any pending replay transfer",async()=>{
 const workers=[],timers=new Set();
 class Worker{
  constructor(){workers.push(this);this.terminated=0;}
  terminate(){this.terminated++;}
  postMessage(data){this.task=data;}
 }
 const env={Worker,URL,structuredClone,performance,
  document:{currentScript:{src:"https://example.org/game/ai.js"},scripts:[]},
  setTimeout(f){timers.add(f);return f;},clearTimeout(f){timers.delete(f);},
  FIFOSSpatial:{restoreSample(){}}};
 vm.runInNewContext(source("ai"),env);
 const ai=env.FIFOSAI;
 ai.warmOrders();ai.releaseOrders();ai.releaseOrders();
 assert.equal(workers[0].terminated,1);
 assert.equal(timers.size,0);
 const prev=[[{played:true}],[]];
 const pending=ai.runAsync({},{},{},{},{},'balanced',{},[{minute:1}],true,prev);
 const worker=workers[1];
 ai.releaseOrders();
 assert.equal(worker.terminated,0);
 const positions=new Float64Array([1]);
 await worker.onmessage({data:{batch:[[{played:false,players:{motion:positions}}]],start:1}});
 assert.equal(worker.terminated,0);
 await worker.onmessage({data:{streamed:true,run:{frames:null},segments:new Map()}});
 const result=await pending;
 assert.equal(result.frames[0],prev[0]);
 assert.equal(result.frames[1][0].played,false);
 assert.equal(result.frames[1][0].players.motion,positions);
 assert.equal(worker.terminated,1);
 assert.equal(timers.size,0);
 ai.warmOrders();
 assert.equal(workers.length,3);
 ai.releaseOrders();
});

test("the final overlay reads match squads, while post-match changes read the current career",()=>{
 let projections=0;
 const s={finished:true,frames:[[]],team:{id:"A"},opponent:{id:"B"}};
 const env={liveSession:s,state:{page:"live",career:{}},rawClub:id=>({id}),
  window:{FIFOSRoster:{withTeam(c,t){projections++;return {...t,projected:true};}}}};
 vm.runInNewContext(section("const resolveClub=","function logo(")+"globalThis.lookup=resolveClub;",env);
 for(let i=0;i<50;i++)assert.equal(env.lookup(i%2?"A":"B"),i%2?s.team:s.opponent);
 assert.equal(projections,0);
 s.frames=[];
 assert.equal(env.lookup("A").projected,true);
 assert.equal(projections,1);
});

test("added time computes one visible prefix and validates full time only at the whistle",()=>{
 require("../game/live.js");
 const calls=[];
 const env={live:{snapshot(f,m){calls.push(m);return FIFOSLive.snapshot(f,m);}}};
 vm.runInNewContext(section("function broadcastVisible(","function phaseElapsed(")+
  section("function addedMinutes(","function livePossession(")+
  section("function spatialVisible(","function refreshEventDock("),env);
 const goal={minute:90,type:"goal",side:"home",xg:.3};
 const incidents=[{minute:40,type:"yellow"},{minute:90,type:"red"},{minute:90,type:"injury"}];
 const report={timeline:[goal],incidents,home:{goals:1,xg:.3,shots:1,onTarget:1},away:{goals:0,xg:0,shots:0,onTarget:0}};
 const s={minute:90,fixture:{report,homeGoals:1,awayGoals:0},spatialProgress:.1,spatialIncidents:1};
 const v=env.spatialVisible(s);
 assert.deepEqual(calls,[89]);assert.equal(v.home.goals,0);assert.equal(v.incidents.length,2);
 assert.equal(incidents.length,3);
 s.spatialProgress=.8;s.spatialRevealed=1;
 assert.equal(env.spatialVisible(s).home.goals,1);
 s.spatialProgress=1;s.finished=true;
 assert.equal(env.spatialVisible(s).home.goals,1);
 assert.deepEqual(calls,[89,89,90]);
 s.fixture.homeGoals=2;
 assert.throws(()=>env.spatialVisible(s),/경기 기록 불일치/);
});

test("opening another game beside an active pitch limits simultaneous roster decodes",async()=>{
 for(const [device,expected] of [[{maxTouchPoints:5},2],[{hardwareConcurrency:4},2],[{locks:{query:async()=>({held:[{name:"forza.pitch.0"}]})}},1],[{locks:{query:async()=>{throw Error("denied")}}},4]]){
  let now=0,peak=0;
  const env={core:{FILES:[0,1,2,3,4]},window:{navigator:device,FORZAPlayerProfiles:{enrichLeague:x=>x}},
   async loadCareerLeague(n){peak=Math.max(peak,++now);await new Promise(resolve=>setImmediate(resolve));now--;return n;}};
  vm.runInNewContext(section("async function loadCareerLeagues(","async function loadCareerLeague("),env);
  assert.deepEqual(Array.from(await env.loadCareerLeagues()),env.core.FILES);
  assert.equal(peak,expected);
 }
});

test("a companion title screen pauses large photo animations and decodes only while the pitch is held",async()=>{
 const timers=new Map(),images=[],events={};
 let held=true,mounted=true,changed;
 const original={src:"https://example.test/original.webp",classList:{add(){}},addEventListener(){}};
 const layer={dataset:{},append(){},querySelector:()=>original};
 const stage={isConnected:true,dataset:{},querySelector:()=>original,append(){}};
 const app={querySelector:()=>mounted?stage:null};
 const document={documentElement:{dataset:{}},baseURI:"https://example.test/game/",hidden:false,
  createElement:()=>layer,getElementById:()=>app,addEventListener:(name,fn)=>events[name]=fn};
 class MutationObserver{constructor(fn){this.fn=fn;}observe(node){if(node===app)changed=this.fn;}}
 class Image{constructor(){images.push(this);}removeAttribute(name){delete this[name];}}
 const window={matchMedia:()=>({matches:false}),navigator:{locks:{query:async()=>({held:held?[{name:"forza.pitch.0"}]:[]})}},
  FORZA_WELCOME_BACKGROUNDS:["1.webp","2.webp"]};
 const env={window,document,Image,MutationObserver,URL,setTimeout(fn,ms){timers.set(fn,ms);return fn;},clearTimeout(fn){timers.delete(fn);}};
 vm.runInNewContext(source("welcome-motion"),env);
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 await settle();assert.equal(stage.dataset.welcomePaused,"true");assert.equal(images.length,0);
 assert.equal(original.src,"https://example.test/game/1.webp");
 const poll=async()=>{const [fn]=[...timers].find(([,ms])=>ms===3000);timers.delete(fn);await fn();};
 held=false;await poll();assert.equal(stage.dataset.welcomePaused,"false");
 assert.equal(images[0].src,"https://example.test/game/2.webp");
 held=true;await poll();assert.equal(images[0].src,undefined);assert.equal(stage.dataset.welcomePaused,"true");
 document.hidden=true;events.visibilitychange();assert.equal(timers.size,0);
 held=false;document.hidden=false;events.visibilitychange();await settle();
 assert.equal(images[1].src,"https://example.test/game/2.webp");
 mounted=false;changed();assert.equal(timers.size,0);
});

test("companion manifest exactly represents all league clubs, without player or career data",async()=>{
 require("../game/engine.js");
 const rows=require("../game/launch-clubs.json"),requests=[];
 const expected=FIFOSCore.FILES.flatMap(name=>require("../data/"+name+".json").teams.map(t=>[t.id,t.nameKo,t.crest.primaryPath]));
 assert.deepEqual(rows,expected);
 let held=[];
 const env={window:{navigator:{locks:{query:async()=>({held})}}},base:"https://example.test/",URL,
  startupJson:async url=>{requests.push(url.pathname);return rows;}};
 vm.runInNewContext(section("async function companionClubs(","async function loadCareerData("),env);
 assert.equal(await env.companionClubs(),null);
 assert.equal(requests.length,0);
 held=[{name:"forza.pitch.0"}];
 const clubs=await env.companionClubs();
 assert.deepEqual(requests,["/game/launch-clubs.json"]);
 assert.equal(clubs.size,expected.length);
 for(const [id,name,path] of rows){
  assert.equal(clubs.get(id).nameKo,name);
  assert.equal(clubs.get(id).crest.primaryPath,path);
 }
 env.startupJson=async()=>{throw Error("offline")};
 assert.equal(await env.companionClubs(),null);
});

test("a second title is read-only until full career data is available",()=>{
 for(const accountMode of ["local","cloud"]){
  const save={id:"one",clubId:"ENG3-A",leagueId:"ENG3"};
  const env={accountMode,menuClubs:new Map(),state:{},careerStorage:()=>({}),
   core:{NAMES:{ENG3:"ENG3"},read:()=>[save],update(){throw Error("unexpected write")}},
   rawClub:()=>null,saves:[],FIFOSPlayerPacks:{recallLegends(c){calls++;return c;}}};
  let calls=0;
  vm.runInNewContext(section("function readSaves(","function welcomePhoto("),env);
  env.readSaves();
  assert.equal(env.saves[0],save);assert.equal(calls,0);assert.equal(env.state.storageError,"");
  env.menuClubs=null;env.readSaves();assert.equal(calls,1);
 }
});

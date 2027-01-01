"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs");
const source=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
const part=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
function harness(){
 const noop=()=>{},nodes={},node=id=>({
  id,isConnected:true,style:{},append(...children){for(const child of children)child.parentElement=this;},remove(){},removeAttribute(){},setAttribute(){},
  getAttribute(){return "경기장";},replaceWith(child){nodes[id]=child;}
 });
 for(const id of ["match-loading","broadcast-pitch","broadcast-pitch3d"])nodes[id]=node(id);
 const calls=[],raf=[],s={matchView:"3d",frames:[[]],fixture:{report:{timeline:[]}},minute:0,paused:true};
 const root={fixtureWeather:()=>null,el:{querySelector:key=>nodes[key.slice(1)]},document:{createElement:node},
  liveSession:s,state:{page:"match-loading"},pitchController:null,selectPitchPlayer:noop,
  window:{requestAnimationFrame:fn=>raf.push(fn),FIFOSPitch:{},FIFOSMatchDisplay:{
   mount(canvas,host,select,report){
    const draw=[],entry={canvas,host,report,draw,destroyed:0};calls.push(entry);
    return {spatial(session,m,q){assert.equal(session,s);draw.push([m,q]);},setMode(){},destroy(){entry.destroyed++;}};
   }
  }},
  clearMatchLoading:noop,clearBackgroundMatch:noop,closeFulltime:noop,clearBroadcastIncidents:noop,
  stopLiveTimer:noop,spatialVisible:()=>({events:[],home:{goals:0},away:{goals:0}}),shownHighlights:[],liveFrame:()=>"",syncSpatialPopup:noop,
  refreshEventDock:noop,scheduleFirstKickoff:noop,broadcastPhaseScene:noop,syncMatchView:noop
 };
 vm.runInNewContext(part("let stagedPitch=","function liveFrame(")+
  part("function livePhase(","function broadcastProgress(")+part("function broadcastDismissals(","function broadcastRedCards(")+
  part("function broadcastScoreKey(","function broadcastPhaseMarkup(")+
  part("function stopLivePitch(","function broadcastVisible(")+part("function renderSpatialLive(","function renderLive("),root);
 function enter(){root.state.page="live";s.firstKickoffDeadline=true;root.renderSpatialLive(s);}
 return {root,nodes,calls,raf,s,enter};
}
test("kickoff reuses a single staged view and never advances the match during the intro",()=>{
 const {root,nodes,calls,raf,s,enter}=harness();
 root.stageMatchPitch(s);raf.shift()();
 assert.equal(calls.length,1);
 assert.deepEqual(calls[0].draw,[[1,0]]);
 assert.equal(s.minute,0);assert.equal(s.paused,true);
 const wrap=calls[0].host.parentElement;
 assert.equal(wrap.style.aspectRatio,"1040/620");
 const layout=[];
 for(let n=wrap;n&&n.className;n=n.parentElement)layout.push(n.className);
 assert.deepEqual(layout,["broadcast-pitch-wrap","broadcast-pitch-card","broadcast-left","broadcast-layout","workspace live-workspace broadcast-shell"]);
 enter();
 assert.equal(s.spatialHTML.scoreKey,"0|0|0|0");
 assert.equal(s.spatialHTML.phase,"전반 킥오프|false");
 assert.equal(s.spatialHighlightFixture,s.fixture);
 assert.equal(s.spatialHighlightKey,"0|0");
 assert.equal(calls.length,1);
 assert.equal(nodes["broadcast-pitch3d"],calls[0].host);
 assert.equal(nodes["broadcast-pitch"],calls[0].canvas);
 assert.equal(calls[0].canvas.hidden,false);
 assert.equal(calls[0].destroyed,0);
 root.stopLivePitch();assert.equal(calls[0].destroyed,1);
});
test("skip before first paint, cancelling during loading, and 2D never leave a staged view",()=>{
 const {root,raf,s,calls,enter}=harness();
 s.matchView="2d";root.stageMatchPitch(s);assert.equal(raf.length,0);
 s.matchView="3d";root.stageMatchPitch(s);enter();raf.shift()();
 assert.equal(calls.length,1);
 const other=harness();
 other.root.stageMatchPitch(other.s);other.raf.shift()();
 other.root.stopLivePitch();other.root.stopLivePitch();assert.equal(other.calls[0].destroyed,1);
});

test("skipping after the small-device paint cannot create a second WebGL view",()=>{
 const {root,nodes,raf,s,enter,calls}=harness(),jobs=[];
 nodes["match-loading"].dataset={compact:"true"};
 root.setTimeout=fn=>jobs.push(fn);
 root.stageMatchPitch(s);raf.shift()();
 assert.equal(jobs.length,1);assert.equal(calls.length,0);
 enter();jobs.shift()();
 assert.equal(calls.length,1);
 assert.equal(calls[0].host,nodes["broadcast-pitch3d"]);
});

function intro(){
 const h=harness(),{root,nodes,s,enter}=h;
 const timers=new Map(),wait={hidden:true},skip={},pages=[];
 let time=0,next=0;
 Object.assign(root,{
  prematchStep:2,requestAnimationFrame:fn=>fn(),
  render(){pages.push(root.state.page);if(root.state.page==="live")enter();},
  setTimeout(fn,ms){timers.set(++next,{fn,ms});return next;},
  clearTimeout(id){timers.delete(id);}
 });
 root.state.page="prematch";
 root.window.performance={now:()=>time};
 nodes["match-loading"].querySelector=key=>key==="button"?skip:wait;
 vm.runInContext(part("const MATCH_LOADING_MS=","function renderPrematch("),root);
 function tick(){
  assert.equal(timers.size,1);
  const [id,{fn,ms}]=[...timers][0];timers.delete(id);time+=ms;fn();
 }
 return {...h,pages,wait,timers,tick,start:()=>root.startPrematchKickoff(s)};
}

test("skip and a slow 3D mount keep the intro at 0' until the opening frame draws",async()=>{
 const {root,nodes,calls,raf,s,start,pages,wait,timers}=intro();
 start();s.skipIntro();s.skipIntro();
 assert.deepEqual(pages,["match-loading"]);
 assert.equal(wait.hidden,false);assert.match(wait.textContent,/3D/);
 assert.equal(s.minute,0);assert.equal(s.firstKickoffDeadline,undefined);
 raf.shift()();calls[0].report("loading");await Promise.resolve();
 assert.equal(root.state.page,"match-loading");assert.equal(calls[0].canvas.hidden,true);
 calls[0].report("3d");
 assert.equal(root.state.page,"match-loading");
 await Promise.resolve();
 assert.deepEqual(pages,["match-loading","live"]);assert.equal(s.firstKickoffDeadline,true);
 assert.equal(nodes["broadcast-pitch3d"],calls[0].host);assert.equal(calls.length,1);
 assert.equal(timers.size,0);
});

test("round completion starts staging and a real renderer failure releases kickoff in 2D",async()=>{
 const {s,start,tick,raf,calls,pages,timers}=intro();
 let finishRound;
 s.opening=true;s.roundReady=new Promise(resolve=>{finishRound=resolve;});
 start();tick();assert.equal(raf.length,0);
 s.next={};finishRound();await Promise.resolve();
 assert.deepEqual(pages,["match-loading"]);raf.shift()();
 calls[0].report("2d","WebGL unavailable");await Promise.resolve();
 assert.equal(s.matchView,"2d");assert.deepEqual(pages,["match-loading","live"]);
 assert.equal(timers.size,0);
});

test("an unresponsive renderer cannot block kickoff or start a second match",async()=>{
 const {start,tick,raf,calls,s,pages,timers}=intro();
 start();raf.shift()();tick();assert.deepEqual(pages,["match-loading"]);
 tick();assert.equal(s.matchView,"2d");assert.equal(s.minute,0);
 calls[0].report("3d");await Promise.resolve();
 assert.deepEqual(pages,["match-loading","live"]);assert.equal(timers.size,0);
});

test("explicit 2D and an already staged pitch respect the same intro schedule",async()=>{
 for(const mode of ["2d","3d"]){
  const {s,start,tick,raf,calls,pages,timers}=intro();
  s.matchView=mode;start();
  if(mode==="3d"){raf.shift()();calls[0].report("3d");await Promise.resolve();}
  else assert.equal(raf.length,0);
  assert.deepEqual(pages,["match-loading"]);tick();
  assert.deepEqual(pages,["match-loading","live"]);assert.equal(s.matchView,mode);
  assert.equal(timers.size,0);
 }
});


test("a shared GPU wait cannot expose the temporary flat pitch at kickoff",async()=>{
 const {s,start,raf,calls,pages,timers}=intro();
 start();s.skipIntro();raf.shift()();
 calls[0].report("waiting");await Promise.resolve();
 assert.deepEqual(pages,["match-loading"]);
 calls[0].report("3d");calls[0].report("waiting");await Promise.resolve();
 assert.deepEqual(pages,["match-loading"]);
 calls[0].report("3d");await Promise.resolve();
 assert.deepEqual(pages,["match-loading","live"]);
 assert.equal(timers.size,0);
});

test('the second whistle keeps the staged 46th minute until the live loop samples it',()=>{
 const {root,nodes,calls,s,enter}=harness();
 enter();
 nodes['live-broadcast']={};s.firstKickoffDeadline=null;
 let started=0;
 Object.assign(root,{spatialRefresh(){},scheduleSecondKickoff(){},spatialLoop(){started++;}});
 s.minute=45;s.spatialProgress=1;s.secondKickoffDeadline=true;s.paused=true;
 root.renderSpatialLive(s);
 const draws=calls.at(-1).draw;
 assert.deepEqual(draws.at(-1),[46,0]);
 const count=draws.length;
 s.secondKickoffDeadline=null;s.paused=false;
 root.renderSpatialLive(s,true);
 assert.equal(draws.length,count);
 assert.equal(started,1);
});

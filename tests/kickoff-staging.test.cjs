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
  part("function stopLivePitch(","\n")+part("function renderSpatialLive(","function renderLive("),root);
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

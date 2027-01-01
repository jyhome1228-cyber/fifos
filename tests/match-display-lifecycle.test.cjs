"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const source=file=>fs.readFileSync(require.resolve("../game/"+file+".js"),"utf8");
const settle=()=>new Promise(resolve=>setImmediate(resolve));

function setup(document,windowEvents={}){
 const host={dataset:{}},canvas={style:{}},timers=new Map(),mounts=[],changes=[],draws=[];
 const s={fixture:{report:{timeline:[]}},frames:[],paused:true};
 const scope={document,...windowEvents,
  setTimeout(fn,delay){timers.set(fn,delay);return fn;},
  clearTimeout(fn){timers.delete(fn);},
  FIFOSSpatial:{STEPS:50},
  FIFOSPitch:{mount:()=>({drawModel(){},destroy(){}}),spatialFrame:(session,minute,q)=>({minute,q})}
 };
 vm.runInNewContext(source("match-display"),scope);
 function mount(_host,options){
  const view={destroyed:0,destroy(){this.destroyed++;},setCamera(){},draw(frame,options){this.lastOptions=options;draws.push(frame.q);}};
  return new Promise(resolve=>mounts.push({view,options,finish:()=>resolve(view),cancel:()=>resolve(null)}));
 }
 const display=scope.FIFOSMatchDisplay.mount(canvas,host,()=>{},status=>changes.push(status),async()=>({mount}));
 display.spatial(s,9,.25);
 return {display,mounts,changes,host,timers,draws,s};
}

test("rapid switches share one pending mount, use the latest model and release idle WebGL",async()=>{
 const {display,mounts,changes,host,timers,draws,s}=setup();
 display.setMode("3d");await settle();
 for(let i=0;i<8;i++){display.setMode("2d");display.setMode("3d");await settle();}
 assert.equal(mounts.length,1);
 display.spatial(s,9,.75);
 mounts[0].finish();await settle();
 assert.deepEqual(draws,[.75]);
 display.setMode("2d");
 assert.equal(timers.size,1);
 display.setMode("3d");await settle();
 assert.equal(timers.size,0);
 assert.equal(mounts.length,1);
 assert.equal(mounts[0].view.destroyed,0);
 display.setMode("2d");
 const [[expire,delay]]=timers;
 assert.equal(delay,8000);expire();
 assert.equal(mounts[0].view.destroyed,1);
 display.setMode("3d");await settle();mounts[1].finish();await settle();
 mounts[0].options.onError(Error("late lost context"));
 assert.equal(changes.at(-1),"3d");
 assert.equal(host.dataset.active,"true");
 display.setMode("2d");display.destroy();display.destroy();
 assert.equal(timers.size,0);
 assert.equal(mounts[1].view.destroyed,1);
});

test("acknowledged cancellation is retried only after the first mount settles",async()=>{
 const {display,mounts,host}=setup();
 display.setMode("3d");await settle();
 display.setMode("2d");
 assert.equal(mounts[0].options.cancelled(),true);
 display.setMode("3d");await settle();
 assert.equal(mounts.length,1);
 mounts[0].cancel();await settle();
 assert.equal(mounts.length,2);
 mounts[1].finish();await settle();
 assert.equal(host.dataset.active,"true");
 display.destroy();
});

test("teardown ignores late errors and discards a renderer that completed after exit",async()=>{
 const {display,mounts,changes,draws,host}=setup();
 display.setMode("3d");await settle();
 display.destroy();
 assert.equal(mounts[0].options.cancelled(),true);
 mounts[0].finish();await settle();
 mounts[0].options.onError(Error("late error"));
 assert.equal(host.dataset.active,"false");
 assert.deepEqual(changes,["loading"]);
 assert.equal(mounts[0].view.destroyed,1);
 assert.deepEqual(draws,[]);
});

test("stable slots avoid per-frame indexes and changed slots interpolate by player identity",()=>{
 let allocations=0;
 const scope={FIFOSSpatial:{STRIDE:2,STEPS:2},Map:class extends Map{constructor(entries){super(entries);allocations++;}}};
 vm.runInNewContext(source("match-view"),scope);
 const player=(id,x)=>({id,x,y:.5,side:"home"});
 const sample=(step,players)=>({step,players,ball:{x:.5,y:.5},official:{x:step,y:1,vx:3,vy:1}});
 const pair=[sample(0,[player("p",0),player("q",1)]),sample(2,[player("p",.6),player("q",.4)])];
 const s={frames:[pair],fixture:{report:{timeline:[]}},ownHome:true};
 const frame=()=>scope.FIFOSPitch.spatialFrame(s,1,.5,{});
 for(let i=0;i<20;i++)assert.equal(frame().official.x,1);
 assert.equal(allocations,0);
 pair[1]=sample(2,[player("q",.4),player("p",.6),player("sub",.95)]);
 assert.deepEqual(Array.from(frame().players,p=>p.x),[.7,.3,.95]);
});

test("hidden stadium releases once and restores the latest frame on return",async()=>{
 let change;
 const doc={hidden:false,addEventListener(k,fn){if(k==="visibilitychange")change=fn},removeEventListener(k,fn){if(k==="visibilitychange"&&fn===change)change=null}};
 const {display,mounts,timers,s,draws}=setup(doc);
 display.setMode("3d");await settle();mounts[0].finish();await settle();
 doc.hidden=true;change();doc.hidden=false;change();assert.equal(timers.size,0);
 doc.hidden=true;change();
 const [[expire,delay]]=timers;assert.equal(delay,15000);timers.clear();expire();
 assert.equal(mounts[0].view.destroyed,1);
 display.spatial(s,10,.6,true);assert.equal(mounts.length,1);
 doc.hidden=false;change();await settle();mounts[1].finish();await settle();
 assert.equal(draws.at(-1),.6);
 display.destroy();assert.equal(change,null);assert.equal(mounts[1].view.destroyed,1);
});

test("freeze releases the pitch before suspended timers, resume waits for visibility",async()=>{
 const events=new Map();
 const doc={hidden:false,addEventListener(k,fn){events.set(k,fn)},removeEventListener(k,fn){if(events.get(k)===fn)events.delete(k)}};
 const {display,mounts,timers,s,draws}=setup(doc);
 display.setMode("3d");await settle();mounts[0].finish();await settle();
 doc.hidden=true;events.get("visibilitychange")();events.get("freeze")();events.get("freeze")();
 assert.equal(timers.size,0);assert.equal(mounts[0].view.destroyed,1);
 display.spatial(s,11,.73,true);events.get("resume")();await settle();assert.equal(mounts.length,1);
 doc.hidden=false;events.get("visibilitychange")();await settle();mounts[1].finish();await settle();
 assert.equal(draws.at(-1),.73);display.destroy();assert.equal(events.size,0);
});

test("2D stadium returns both backing stores on release",()=>{
 const scope={},layers=[];
 vm.runInNewContext(source("stadium-2d"),scope);
 const painter=scope.FORZAStadium2D.createPainter(1040,620,{},(width,height)=>{
  const layer={width,height,getContext:()=>{throw new Error("stop after allocation")}};
  layers.push(layer);return layer;
 });
 assert.throws(()=>painter.draw({}, {key:"test",sponsors:[]}),/stop after allocation/);
 assert.equal(layers.length,2);
 painter.destroy();painter.destroy();
 assert.deepEqual(layers.map(x=>x.width),[0,0]);
});

test("cached page restores one pitch and drops its lifecycle listeners on exit",async()=>{
 const listeners=new Map(),doc={hidden:false};
 const {display,mounts,draws,s,timers}=setup(doc,{
  navigator:{maxTouchPoints:5},
  addEventListener(type,fn){const set=listeners.get(type)||new Set();set.add(fn);listeners.set(type,set)},
  removeEventListener(type,fn){listeners.get(type)?.delete(fn)}
 });
 function fire(type){for(const fn of listeners.get(type))fn({persisted:true})}
 display.setMode("3d");await settle();mounts[0].finish();await settle();
 fire("pagehide");assert.equal(mounts[0].view.destroyed,1);
 display.spatial(s,17,.67,true);fire("pageshow");fire("pageshow");await settle();
 assert.equal(mounts.length,2);mounts[1].finish();await settle();
 assert.equal(draws.at(-1),.67);
 display.setMode("2d");assert.deepEqual([...timers.values()],[1200]);
 display.destroy();
 for(const type of ["pageshow","pagehide"])assert.equal(listeners.get(type).size,1);
 fire("pageshow");await settle();assert.equal(mounts.length,2);
});

test("a lost context falls back once, advances the same match and can remount",async()=>{
 const {display,mounts,s,host,changes,draws}=setup();
 display.setMode("3d");await settle();mounts[0].finish();await settle();
 mounts[0].options.onError(Error("context lost"));
 assert.equal(changes.at(-1),"2d");
 assert.equal(mounts[0].view.destroyed,1);
 assert.equal(host.dataset.active,"false");
 display.spatial(s,10,.52,true);
 display.setMode("3d");await settle();mounts[1].finish();await settle();
 assert.equal(draws.at(-1),.52);
 mounts[0].options.onError(Error("stale loss"));
 assert.equal(changes.at(-1),"3d");
 display.destroy();
});

test("visible matches share a bounded pool and a waiting pitch takes a released surface",async()=>{
 for(const maxTouchPoints of [0,5]){
  const limit=1;
  const held=new Set();
  const locks={async request(name,options,run){
   assert.equal(options.ifAvailable,true);
   if(held.has(name))return run(null);
   held.add(name);
   try{await run({name});}finally{held.delete(name);}
  }};
  const all=Array.from({length:3},()=>setup({}, {navigator:{locks,maxTouchPoints}}));
  for(const pitch of all){
   pitch.display.setMode('3d');await settle();
   pitch.mounts[0]?.finish();await settle();
  }
  assert.equal(held.size,limit);
  const next=all[limit];
  assert.equal(next.changes.at(-1),'waiting');
  assert.equal(next.mounts.length,0);
  all[0].display.destroy();await settle();
  const [retry]=next.timers.keys();retry();await settle();
  next.mounts[0].finish();await settle();
  assert.equal(next.changes.at(-1),'3d');
  assert.equal(held.size,limit);
  all.forEach(p=>p.display.destroy());await settle();
  assert.equal(held.size,0);
 }
});
test("a pending surface stays reserved until its cancelled WebGL mount is disposed",async()=>{
 let held=false;
 const locks={async request(name,opt,run){held=true;await run({name});held=false;}};
 const p=setup({}, {navigator:{locks}});
 p.display.setMode('3d');await settle();
 p.display.destroy();await settle();
 assert.equal(held,true);
 p.mounts[0].finish();await settle();
 assert.equal(p.mounts[0].view.destroyed,1);
 assert.equal(held,false);
});
test("a busy origin skips speculative stadium and GLB decoding",async()=>{
 const scope={navigator:{locks:{query:async()=>({held:[{name:"forza.pitch.0"}]})}}};
 vm.runInNewContext(source("match-display"),scope);
 await scope.FIFOSMatchDisplay.preload({matchView:"3d"});
});
test("a second fixture yields the pitch before preparation and resumes after cancellation",async()=>{
 let peer,closed=0;
 class BroadcastChannel{constructor(){peer=this;}close(){closed++;}}
 const locks={async request(name,opt,run){await run({name});}};
 const p=setup({}, {navigator:{locks},BroadcastChannel});
 p.display.setMode('3d');await settle();p.mounts[0].finish();await settle();
 peer.onmessage({data:'prepare'});await settle();
 assert.equal(p.mounts[0].view.destroyed,1);
 assert.equal(p.changes.at(-1),'waiting');
 peer.onmessage({data:'ready'});
 assert.equal(p.timers.size,1);
 const [retry]=p.timers.keys();retry();await settle();
 p.mounts[1].finish();await settle();
 assert.equal(p.changes.at(-1),'3d');
 p.display.destroy();assert.equal(closed,1);
});

test("recover a running GPU once from the latest sample, then retain the 2D fallback",async()=>{
 const {display,mounts,changes,draws,timers,s}=setup();
 display.setMode("3d");await settle();mounts[0].finish();await settle();
 const loss=Object.assign(Error("lost"),{code:"PITCH_GPU_LOST"});
 mounts[0].options.onError(loss);
 assert.equal(changes.at(-1),"waiting");assert.equal(mounts[0].view.destroyed,1);
 display.spatial(s,68,.57,true);
 const [[retry,delay]]=timers;timers.clear();assert.equal(delay,1800);retry();await settle();
 assert.equal(mounts[0].options.retrying,false);
 assert.equal(mounts[1].options.retrying,true);
 mounts[1].finish();await settle();assert.equal(draws.at(-1),.57);
 mounts[1].options.onError(loss);
 assert.equal(changes.at(-1),"2d");assert.equal(timers.size,0);display.destroy();
});

test("native loss replaces one correctly sized pitch promptly with the live clock",async()=>{
 let peer;
 class BroadcastChannel{constructor(){peer=this;}close(){}}
 const locks={async request(name,opt,run){await run({name});}};
 const {display,mounts,host,changes,draws,timers,s}=setup({}, {navigator:{locks},BroadcastChannel,performance});
 display.setMode("3d");await settle();mounts[0].finish();await settle();
 const loss=Object.assign(Error("context lost"),{code:"PITCH_GPU_LOST",contextLost:true});
 mounts[0].options.onError(loss);
 assert.equal(host.hidden,true);
 assert.equal(mounts[0].view.destroyed,1);
 peer.onmessage({data:"ready"});
 mounts[0].options.onError(loss);
 assert.equal(timers.size,1);
 const [[retry,delay]]=timers;timers.clear();
 assert.ok(delay>0&&delay<=250);
 s.paused=false;
 s.frames[44]=[{step:125}];
 display.spatial(s,46,.4);
 retry();await settle();
 assert.equal(host.hidden,false);
 assert.equal(host.dataset.active,"false");
 assert.equal(changes.at(-1),"waiting");
 assert.equal(mounts[1].options.model.q,.4);
 display.spatial(s,47,.75);
 mounts[1].finish();await settle();
 assert.equal(draws.at(-1),.75);
 assert.equal(mounts[1].view.lastOptions.clock,46+1.5+.75);
 assert.equal(host.dataset.active,"true");
 mounts[1].options.onError(loss);
 assert.equal(changes.at(-1),"2d");assert.equal(timers.size,0);
 display.destroy();
});

test("a background tab does not allocate a replacement until it becomes visible",async()=>{
 let change;
 const doc={hidden:false,addEventListener(k,fn){if(k==="visibilitychange")change=fn;}};
 const {display,mounts,timers}=setup(doc);
 display.setMode("3d");await settle();mounts[0].finish();await settle();
 mounts[0].options.onError({code:"PITCH_GPU_LOST",contextLost:true});
 const [retry]=timers.keys();
 doc.hidden=true;change();timers.delete(retry);retry();await settle();
 assert.equal(timers.size,0);
 assert.equal(mounts.length,1);
 doc.hidden=false;change();await settle();
 assert.equal(mounts.length,2);
 mounts[1].finish();await settle();display.destroy();
});

test("a busy GPU does not postpone the first ready tactics frame",async()=>{
 let now=100,busy=true;
 const {display,mounts,draws,s}=setup(undefined,{performance:{now:()=>now}});
 display.setMode("3d");await settle();
 mounts[0].finish();await settle();
 mounts[0].view.busy=()=>busy;
 s.paused=false;s.orderPending=true;
 display.spatial(s,9,.3);
 assert.deepEqual(draws,[.25]);
 busy=false;now++;
 display.spatial(s,9,.35);
 assert.deepEqual(draws,[.25,.35]);
 display.destroy();
});

test("a decision moves the broadcast lens without advancing the match sample",async()=>{
 const {display,mounts,s}=setup();
 display.setMode("3d");await settle();
 mounts[0].finish();await settle();
 s.paused=false;
 s.ruling={stage:"checking",elapsedMs:0,durationMs:1400};
 const view=mounts[0].view;
 display.spatial(s,9,.25);
 const clock=view.lastOptions.clock;
 s.ruling.elapsedMs=700;
 display.spatial(s,9,.25);
 assert.equal(view.lastOptions.decisionPhase,.5);
 assert.equal(view.lastOptions.clock,clock);
 s.ruling=null;
 display.spatial(s,9,.25);
 assert.equal(view.lastOptions.decisionPhase,0);
 display.destroy();
});

test("two joint shader keeps both active influences and rejects extra weights",async()=>{
 const {twoJointRig,bindTwoJoints}=await import("../game/match-3d.mjs");
 const attr={itemSize:4,count:2,getZ:()=>0,getW:()=>0};
 assert.equal(twoJointRig(attr),true);
 assert.equal(twoJointRig({...attr,getZ:i=>i*.00001}),false);
 assert.equal(twoJointRig({...attr,getW:()=>1}),false);
 const {THREE:T}=await import("../game/3d-test/vendor/three-runtime.mjs");
 const {vertexShader,fragmentShader}=T.ShaderLib.basic;
 const shader={vertexShader,fragmentShader};
 bindTwoJoints(shader);
 assert.match(shader.vertexShader,/skinIndex.x/);
 assert.match(shader.vertexShader,/skinIndex.y/);
 assert.doesNotMatch(shader.vertexShader,/skinIndex.[zw]/);
});

test("context loss during warmup releases the cancelled renderer before one recovery",async()=>{
 const {display,mounts,changes,draws,timers,s}=setup(undefined,{performance});
 display.setMode("3d");await settle();
 const loss=Object.assign(Error("lost"),{code:"PITCH_GPU_LOST"});
 mounts[0].options.onError(loss);
 assert.equal(changes.at(-1),"waiting");
 assert.ok(mounts[0].options.cancelled());
 display.spatial(s,42,.65);
 mounts[0].finish();await settle();
 assert.equal(mounts[0].view.destroyed,1);
 assert.equal(mounts.length,1);
 const [[retry]]=timers;timers.clear();retry();await settle();
 mounts[1].finish();await settle();
 assert.deepEqual(draws,[.65]);
 mounts[1].options.onError(loss);
 assert.equal(changes.at(-1),"2d");
 assert.equal(timers.size,0);
 display.destroy();
});

test("a fast recovery deadline cannot overlap a slow cancelled warmup",async()=>{
 const {display,mounts,timers,changes}=setup();
 display.setMode("3d");await settle();
 mounts[0].options.onError({code:"PITCH_GPU_LOST",contextLost:true});
 const [retry]=timers.keys();timers.clear();retry();await settle();
 assert.equal(mounts.length,1);
 assert.equal(changes.at(-1),"waiting");
 mounts[0].finish();await settle();
 assert.equal(mounts[0].view.destroyed,1);
 assert.equal(mounts.length,2);
 mounts[1].finish();await settle();
 assert.equal(changes.at(-1),"3d");
 assert.equal(timers.size,0);
 display.destroy();
});

test("a thrown WebGL poll cannot strand the running animation loop",async()=>{
 const {display,mounts,changes,draws,timers,s}=setup(undefined,{performance});
 display.setMode("3d");await settle();mounts[0].finish();await settle();
 s.paused=false;
 mounts[0].view.busy=()=>{throw Error("context was reset");};
 assert.doesNotThrow(()=>display.spatial(s,9,.42));
 assert.equal(changes.at(-1),"waiting");
 assert.equal(mounts[0].view.destroyed,1);
 display.spatial(s,10,.3);
 const [retry]=timers.keys();timers.clear();retry();await settle();
 mounts[1].finish();await settle();
 assert.equal(changes.at(-1),"3d");
 assert.equal(draws.at(-1),.3);
 display.destroy();
});

test("a later GPU incident gets another recovery only after real frames on a stable pitch",async()=>{
 for(const rendered of [0,640]){
  let now=100;
  const {display,mounts,changes,timers,s}=setup(undefined,{performance:{now:()=>now}});
  display.setMode("3d");await settle();mounts[0].finish();await settle();
  const loss={code:"PITCH_GPU_LOST",contextLost:true};
  mounts[0].options.onError(loss);
  const [retry]=timers.keys();timers.clear();retry();await settle();
  mounts[1].view.metrics=()=>({rendered});
  mounts[1].finish();await settle();
  s.paused=false;display.spatial(s,9,.35);
  now+=31000;display.spatial(s,9,.55);
  mounts[1].options.onError(loss);
  assert.equal(changes.at(-1),rendered?"waiting":"2d");
  assert.equal(timers.size,rendered?1:0);
  display.destroy();
 }
});

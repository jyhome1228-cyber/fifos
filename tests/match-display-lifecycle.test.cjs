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
  const view={destroyed:0,destroy(){this.destroyed++;},setCamera(){},draw(frame){draws.push(frame.q);}};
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

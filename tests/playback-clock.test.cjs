"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const source=name=>fs.readFileSync(require.resolve("../game/"+name+".js"),"utf8");
const step=vm.runInNewContext("("+source("game").match(/function presentationStep\(\)\{[\s\S]*?\n\}/)[0]+")");
const interval=1000/60;

test("one missed draw has no cliff at 400 ms and all its time is repaid",()=>{
 for(const speed of [1,1.5,2,4])for(const gap of [150,250,399,400,401,600,1000]){
  const advance=step();
  for(let i=0;i<10;i++)assert.equal(advance(interval,true,speed),interval);
  const first=advance(gap,true,speed);
  assert.ok(Math.abs(first-Math.max(interval*1.25,Math.min(55,82.5/speed)))<1e-6);
  let lag=gap-first;
  for(let i=0;i<240;i++){
   const dt=advance(interval,true,speed);
   assert.ok(dt<=interval*1.25+1e-6&&dt>=interval);
   lag+=interval-dt;
   assert.ok(lag>=-1e-6);
  }
  assert.ok(Math.abs(lag)<1e-6);
 }
});

test("a kickoff hitch is smoothed and mixed slow frames cannot build permanent drift",()=>{
 for(const speed of [1,1.5,2,4]){
  for(const [count,delay] of [[4,50],[11,250],[30,250],[0,140]]){
   const advance=step();
   let lag=600-advance(600,true,speed);
   assert.ok(lag>=545);
   const frame=dt=>{
    const spent=advance(dt,true,speed);
    lag+=dt-spent;
    assert.ok(spent>0&&spent<=dt*1.25+1e-6);
    assert.ok(lag>=-1e-6&&lag<=1500.000001);
   };
   for(let n=1;n<=1200;n++)frame(n%(count+1)===0?delay:16);
   assert.ok(lag<1000);
   for(let n=0;n<250;n++)frame(16);
   assert.ok(Math.abs(lag)<1e-6);
  }
 }
});

test("a busy display defers sample construction and a ready draw reuses the same poll",async()=>{
 let polls=0,samples=0,blocked=false,now=20;
 const view={busy(){polls++;return blocked;},setCamera(){},draw(){},destroy(){}};
 const root={setTimeout,clearTimeout,performance:{now:()=>now},FIFOSSpatial:{STEPS:50},
  FIFOSPitch:{mount:()=>({destroy(){}}),spatialFrame:(_,minute)=>{samples++;return {minute};}}};
 vm.runInNewContext(source("match-display"),root);
 const d=root.FIFOSMatchDisplay.mount({style:{}},{dataset:{}},null,null,async()=>({mount:async()=>view}));
 const s={fixture:{report:{timeline:[]}},frames:[[]]};
 assert.ok(d.readyForFrame(s));
 d.spatial(s,1,0);d.setMode("3d");
 await new Promise(done=>setImmediate(done));
 const start=samples;
 polls=0;blocked=true;
 for(let i=0;i<30;i++)assert.equal(d.readyForFrame(s),false);
 assert.equal(samples,start);
 blocked=false;now+=500;
 const ready=d.readyForFrame(s);
 assert.equal(ready,true);
 d.spatial(s,1,.02,false,ready);
 assert.equal(samples,start+1);
 assert.equal(polls,31);
 d.setMode("2d");d.destroy();
});

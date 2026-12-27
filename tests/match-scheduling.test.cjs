"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const source=f=>fs.readFileSync(require.resolve("../game/"+f),"utf8");
test("mobile queue overlaps one submission, bounds backlog and frees both fences",()=>{
 const s=source("match-3d.mjs"),ctx={};
 vm.runInNewContext(s.slice(s.indexOf("export function frameBudget"),s.indexOf("// The shaft and four panels")).replace("export ",""),ctx);
 const active=new Set();let ready=0,id=0;
 const gate=ctx.frameBudget({TIMEOUT_EXPIRED:1,WAIT_FAILED:2,fenceSync(){active.add(++id);return id},deleteSync(n){assert.ok(active.delete(n))},clientWaitSync(n){return +(n>ready)}},750,null,true);
 gate.mark(0);assert.equal(gate.busy(16),false);
 gate.mark(16);assert.equal(gate.busy(32),true);
 ready=1;assert.equal(gate.busy(48),false);gate.mark(48);
 assert.equal(active.size,2);gate.release();assert.equal(active.size,0);
 gate.mark(100);assert.equal(gate.busy(150),true);gate.release();
});
test("interactive round yields within a fixture without changing results",async()=>{
 for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster"])require("../game/"+name+".js");
 const league=FIFOSCore.world([require("../data/france-division-1.json")])[0];
 const c=FIFOSCore.createCareer("QA",league,league.teams[0].id,"frame-time");
 c.fixtures=c.fixtures.filter(f=>f.round===c.round&&[f.home,f.away].includes(c.clubId));
 league.teams=league.teams.filter(t=>[c.fixtures[0].home,c.fixtures[0].away].includes(t.id));
 const direct=FIFOSMatch.advanceRound(c,league,"balanced",()=>{});
 let ticks=0;const timer=setInterval(()=>ticks++,1);
 try{const result=await FIFOSMatch.advanceRoundAsync(c,league,"balanced",()=>{});
 assert.deepEqual(result,direct);assert.ok(ticks>1)}finally{clearInterval(timer)}
});

test("worker replay yields without exposing partially restored frames",async()=>{
 let clock=0,yields=0,count=0;
 const prev=[[{id:"played"}],[],[],[]];
 const frames=[null,[1,2],[3,4],[5,6]];
 class Worker{
  postMessage(data){
   if(data.args)queueMicrotask(()=>this.onmessage({data:{run:{frames},segments:new Map()}}));
  }
 }
 const env={Worker,URL,structuredClone,queueMicrotask,document:{currentScript:{src:"https://example.org/game/ai.js"},scripts:[]},
  performance:{now:()=>clock},setTimeout:()=>1,clearTimeout(){},
  scheduler:{async yield(){yields++;assert.ok(count<6);assert.equal(prev[1].length,0)}},
  FIFOSSpatial:{restoreSample(){count++;clock+=2}}};
 vm.runInNewContext(source("ai.js"),env);
 const result=await env.FIFOSAI.runAsync({},{},{},{},{},'balanced',{},[{minute:1}],true,prev);
 assert.equal(result.frames[0],prev[0]);assert.equal(count,6);assert.equal(yields,2);
});
test("cooperative substitution commits the bench and window only after a valid replay",async()=>{
 const env={FIFOSLineup:{slots:()=>[{position:"CM"}],fit:()=>1,validate:(t,p)=>p},FIFOSAI:{runAsync:async()=>{throw Error("cancelled")}}};
 vm.runInNewContext(source("live.js"),env);
 const team={players:[{id:"a"},{id:"b"}]},s={minute:55,paused:true,subCount:0,windows:[],team,ownHome:true,plan:{ids:["a"],bench:["b"]},fixture:{report:{incidents:[]}},actions:[],frames:[]};
 await assert.rejects(env.FIFOSLive.substitute(s,0,"b",true),/cancelled/);
 assert.equal(s.subCount,0);assert.equal(s.windows.length,0);assert.equal(s.plan.ids[0],"a");
});

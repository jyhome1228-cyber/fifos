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

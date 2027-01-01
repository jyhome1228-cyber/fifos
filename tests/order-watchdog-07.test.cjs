"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const read=name=>fs.readFileSync(require.resolve("../game/"+name+".js"),"utf8");

function create(){
 const timers=new Map(),workers=[];
 const ctx=vm.createContext({
  Worker:class{
   constructor(){workers.push(this);}
   postMessage(msg){this.last=msg;}
   terminate(){this.dead=true;}
  },URL,structuredClone,performance,document:{currentScript:{src:"https://example.test/ai.js"},scripts:[]},
  setTimeout(fn,delay){timers.set(fn,delay);return fn;},clearTimeout(fn){timers.delete(fn);}
 });
 vm.runInContext(read("ai"),ctx);
 function timeout(delay){
  assert.deepEqual([...timers.values()],[delay]);
  return [...timers.keys()][0];
 }
 const run=preview=>ctx.FIFOSAI.runAsync({},{},{},{},{},"balanced",{},[{minute:0}],true,[],undefined,preview);
 return {run,workers,timers,timeout};
}
test("a silent simulator cannot occupy the tactical queue for 12 seconds",async()=>{
 const {workers,timeout,run}=create();
 const control={},pending=run(control);
 assert.equal(workers[0].last.heartbeat,true);
 // Mark cancelled to check retirement without invoking a local forecast.
 control.cancelled=true;
 timeout(4000)();
 await assert.rejects(pending,/unavailable/);
 assert.equal(workers[0].dead,true);
});
test("worker progress extends the calculation window but cannot extend a cancelled forecast",async()=>{
 const {workers,timers,timeout,run}=create();
 const control={},pending=run(control);
 const first=workers[0];timeout(4000);
 timers.clear();
 await first.onmessage({data:{computing:true}});
 timeout(4000);
 control.cancelled=true;control.abort();
 assert.equal(first.last.abortPreview,control.id);
 const next=run();
 await first.onmessage({data:{computing:true}});
 timeout(1200)();
 await assert.rejects(pending,/unavailable/);
 assert.equal(first.dead,true);
 assert.equal(workers.length,2);
 await workers[1].onmessage({data:{streamed:true,run:{result:{ok:true},trace:[]}}});
 assert.equal((await next).result.ok,true);
});
test("the worker sends only progress signals while advancing slow steps and exactly one final result",()=>{
 const messages=[];
 let now=0;
 const self={postMessage(msg){messages.push(msg);}};
 const ctx=vm.createContext({self,performance:{now:()=>now},FIFOSAI:{
  *orderSteps(){for(let n=0;n<10;n++){now+=300;yield;}return {run:{frames:[],result:{goals:3}},seed:7};}
 }});
 vm.runInContext(read("order-worker"),ctx);
 self.onmessage({data:{heartbeat:true,args:[,,,,,,,[{minute:0}]]}});
 assert.equal(messages.length,4);
 assert.equal(messages.filter(m=>m.computing).length,3);
 assert.equal(messages.at(-1).run.result.goals,3);
});

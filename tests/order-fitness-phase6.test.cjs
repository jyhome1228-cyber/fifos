"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync(require.resolve("../game/ai.js"),"utf8");

test("a worker order sends only the two squads but keeps complete, stable fitness snapshots", async t=>{
 let worker,input;
 class Worker{
  constructor(){worker=this;}
  terminate(){}
  postMessage(message){
   if(message.versions)return;
   input=structuredClone(message.args[2].fitness);
  }
 }
 const ctx={document:{currentScript:{src:"https://example.org/game/ai.js"},scripts:[]},
  Worker,URL,structuredClone,setTimeout,clearTimeout,performance,FIFOSSpatial:{restoreSample(){}}};
 vm.runInNewContext(source,ctx);
 t.after(()=>worker?.onerror?.());
 const clubs=[{players:[{id:"starter"},{id:"sub"}]},{players:[{id:"away"}]}];
 const fitness={};
 for(let i=0;i<500;i++)fitness["other"+i]=89;
 Object.assign(fitness,{sub:78,starter:93,away:82});
 const original={...fitness};
 let early;
 const pending=ctx.FIFOSAI.runAsync(...clubs,{fitness},{},{},"balanced",{},[{minute:0}],true,
  new Array(2),p=>early=p.trace[0]);
 assert.deepEqual(input,{sub:78,starter:93,away:82});
 const send=data=>worker.onmessage({data:structuredClone(data)});
 const batch=[[{players:{motion:new Float64Array(4)}}]];
 const trace=[{base:input,endBase:{...input,sub:71,starter:68}}];
 await send({start:0,batch});
 await send({progress:{through:1,trace,result:{report:{}}}});
 fitness.other0=42;
 await send({start:1,batch});
 await send({run:{trace,result:{}},streamed:true});
 const [last]=(await pending).trace;
 assert.deepEqual(structuredClone(early.base),original);
 early.base.starter=1;
 assert.deepEqual(structuredClone(last.base),original);
 assert.deepEqual(structuredClone(last.endBase),{...original,sub:71,starter:68});
 assert.equal(JSON.stringify(last.base),JSON.stringify(original));
 assert.equal(last.base,last.base);
});

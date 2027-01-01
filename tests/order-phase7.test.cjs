"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync(require.resolve("../game/ai.js"),"utf8");

test("streaming and committing another order leave unread minutes packed, with independent replay slots",async t=>{
 let worker,restored=0;
 class Worker{
  constructor(){worker=this;}
  postMessage(){}
  terminate(){}
 }
 const env={document:{currentScript:{src:"https://example.org/game/ai.js"},scripts:[]},
  Worker,URL,performance,structuredClone,setTimeout,clearTimeout,FIFOSSpatial:{restoreSample(sample){
   assert.ok(sample.players.motion);
   restored++;
   sample.players=[sample.players.motion[0]];
  }}};
 vm.runInNewContext(source,env);
 t.after(()=>worker?.onerror?.());
 const minute=i=>[{players:{motion:new Float64Array([i])}}];
 const previews=[];
 async function order(from,previous,extra=0){
  const promise=env.FIFOSAI.runAsync({},{},{},{},{},"balanced",{},[{minute:from}],true,previous,
    value=>previews.push(value.frames));
  const through=from+2;
  for(let i=from;i<previous.length;i++){
   await worker.onmessage({data:{start:i,batch:[minute(i+extra)]}});
   if(i+1===through)await worker.onmessage({data:{progress:{through,trace:[],result:{report:{}}}}});
  }
  await worker.onmessage({data:{streamed:true,run:{result:{},trace:[]}}});
  return (await promise).frames;
 }
 const initial=Array.from({length:9},()=>[]);
 const first=await order(1,initial),second=await order(5,first,10);
 assert.equal(restored,0);
 assert.equal(previews[0].length,3);
 assert.equal(previews[1].length,7);
 assert.equal(second[0],initial[0]);
 const shared=previews[0][2];
 assert.equal(shared,first[2]);
 assert.equal(shared,second[2]);
 assert.equal(shared,previews[1][2]);
 assert.equal(restored,1);
 previews[1][3]=[];
 assert.equal(restored,1);
 assert.equal(second[3][0].players[0],3);
 assert.equal(first[3],second[3]);
 assert.equal(first[6][0].players[0],6);
 assert.equal(second[6][0].players[0],16);
 assert.equal(previews[1][6],second[6]);
 assert.equal(restored,4);
});

test("a compact tactical checkpoint resumes the same movement and incoming player as a full snapshot",()=>{
 for(const mod of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster"])
  require("../game/"+mod+".js");
 const checkpoint=vm.runInNewContext(source.slice(source.indexOf("function orderCheckpoint"),source.indexOf("function segmentThrough"))+"\norderCheckpoint",{structuredClone});
 const [home,away]=FIFOSCore.world([require("../data/england-division-1.json")])[0].teams;
 const L=FIFOSLineup,plan=L.defaultPlan(home),h=L.apply(home,plan),a=L.apply(away,L.defaultPlan(away));
 const detail=FIFOSTactics.normalize();
 const opts={seed:"phase7-alternate",homeDetails:detail,awayDetails:detail,
  homeTactic:"balanced",awayTactic:"balanced",captureFrames:true,trackAnalysis:true,homeFitness:{},awayFitness:{}};
 const {world}=FIFOSSpatial.run(h,a,{...opts,endMinute:2});
 const full=structuredClone(world),compact=checkpoint(world);
 assert.ok(JSON.stringify(compact).length<JSON.stringify(full).length);
 world.players[0].x+=9;
 const sub=plan.bench.map(id=>home.players.find(p=>p.id===id)).find(p=>p.position!=="GK");
 const index=L.slots(plan.formation).findIndex(slot=>L.fit(sub,slot.position));
 const ids=plan.ids.slice();ids[index]=sub.id;
 const changed=L.apply(home,{...plan,ids,bench:plan.bench.filter(id=>id!==sub.id)});
 const resume=previous=>FIFOSSpatial.run(changed,a,{...opts,previous,afterMinute:2,endMinute:4,homeTactic:"attacking"});
 const next=resume(compact),expected=resume(full);
 assert.ok(next.world.players.some(p=>p.id===sub.id));
 assert.deepEqual(next,expected);
});

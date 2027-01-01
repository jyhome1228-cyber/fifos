"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const src=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
const section=(from,to)=>src.slice(src.indexOf(from),src.indexOf(to));
function setup(){
 const s={minute:25,paused:true,orderPending:true,applyingSub:true,spatialProgress:.92,
  subCount:2,windows:[10,15],actions:[],plan:{ids:["manual","tired"],bench:["new","other"]},
  team:{players:["new","other"].map(id=>({id,position:"CM",overall:80}))},trace:[{}],
  spatialHTML:{},fixture:{id:0,report:{incidents:[]}},frames:[{}]};
 const times=[],pending=[];
 const live={MAX_SUBS:5,canSub:a=>a.paused&&(a.windows.length<3||a.windows.includes(a.minute)),
  fitnessAt:()=>({manual:80,tired:53,new:82,other:85}),snapshot:()=>[],
  stageReplacement(a,index,id){
   return {...a,subCount:a.subCount+1,windows:[10,15,25],plan:{ids:[id,"tired"],bench:["other"]}};
  },
  substitute(a,index,id,cooperative,receive){
   times.push(id);
   return new Promise((resolve,reject)=>{
    if(a.previewControl)a.previewControl.abort=()=>reject(Error("superseded"));
    const result={id,report:{incidents:[]}};
    if(receive)receive({through:27,result,frames:Array.from({length:27},()=>[{}]),trace:[{}]});
    pending.push(()=>{
     if(!a.windows.includes(25))a.windows.push(25);
     a.plan={...a.plan,ids:a.plan.ids.map((v,i)=>i===index?id:v)};
     a.subCount++;a.fixture=result;resolve(a);
    });
   });
  }};
 const context={liveSession:s,state:{page:"live"},live,spatialRAF:1,
  fitness:{value:(f,id)=>f[id]},lineup:{slots:()=>[{position:"CM"},{position:"CM"}],fit:()=>1}};
 vm.runInNewContext(section("const pendingReplacements=","function broadcastCommands(")+
   section("function beginOrderPlayback(","async function handleLive("),context);
 const playback=context.beginOrderPlayback(s,25);
 return {s,context,playback,times,pending,submit:()=>context.applyReplacement(s,0,"new",false,playback)};
}
test("immediate resume streams both substitutions without charging a provisional window",async()=>{
 const {s,playback,times,pending,submit}=setup(),job=submit();
 playback.resumePair();s.paused=false;s.spatialProgress=1;
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(times,["new","other"]);
 playback.extend();assert.equal(s.orderThrough,27);assert.equal(s.fixture.id,"other");
 assert.equal(s.subCount,2);assert.deepEqual(s.windows,[10,15]);assert.equal(s.autoChecked,undefined);
 s.minute=26;pending.at(-1)();await job;
 assert.equal(s.autoChecked,25);assert.equal(s.subCount,4);assert.deepEqual(s.windows,[10,15,25]);
 assert.deepEqual(s.plan.ids,["new","other"]);
});
test("remaining in the panel commits the selected player alone",async()=>{
 const {s,times,pending,submit}=setup(),job=submit();pending[0]();await job;
 assert.deepEqual(times,["new"]);assert.equal(s.subCount,3);assert.equal(s.autoChecked,undefined);
 assert.equal(s.paused,true);assert.deepEqual(s.plan.ids,["new","tired"]);
});
test("an exhausted starter blocks a tactical stream only when a replacement is eligible",()=>{
 for(const spent of [false,true]){
  const {s,context}=setup();
  s.applyingSub=false;s.minute=35;s.spatialProgress=1;s.paused=false;
  if(spent)s.windows.push(25);
  const pb=context.beginOrderPlayback(s,35);
  pb.receive({through:37,result:{id:1,report:{incidents:[]}},frames:Array.from({length:37},()=>[{}]),trace:[{}]});
  pb.extend();assert.equal(s.orderThrough,spent?37:35);assert.equal(s.fixture.id,spent?1:0);
 }
});
test("a medical exit or red card at the substitution boundary never uses the combined path",()=>{
 for(const incident of [{type:"injury"},{type:"red"},{type:"foul",violentConduct:true}]){
  const {s,context}=setup();s.fixture.report.incidents=[{minute:25,...incident}];
  assert.equal(context.replacementPair(s,0,"new"),undefined);
 }
});

const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
test("continuous stadium bed, short kickoff and goals only",async()=>{
 let clock=1000,items=[],handlers={};
 const gain=()=>({value:0,points:[],cancelScheduledValues(){},setValueAtTime(v){this.value=v},linearRampToValueAtTime(v,t){this.points.push([v,t])},setTargetAtTime(){}});
 class AudioContext{
  state="running";
  get currentTime(){return clock/1000}
  createGain(){return {gain:gain(),connect(){}}}
  createBufferSource(){return {playbackRate:{},connect(g){this.level=g.gain;return g},start(t,offset){items.push({id:this.buffer,t,offset,node:this})},stop(){this.stopped=true}}}
  decodeAudioData(id){return id}
 }
 const doc={currentScript:{src:"https://example.org/game/stadium-audio.js"},getElementById(){},querySelectorAll(){return []},addEventListener(k,f){handlers[k]=f}};
 const root={AudioContext,document:doc,URL,performance:{now:()=>clock},setInterval(){},addEventListener(){},fetch:async u=>({arrayBuffer:()=>u.pathname.split("/").pop().split(".")[0]})};
 root.window=root;
 vm.runInNewContext(fs.readFileSync(__dirname+"/../game/stadium-audio.js","utf8"),root);
 const a=root.ForzaStadium,session={frames:[[{step:0},{step:2,release:{time:1,age:.1,kind:"pass"}},{step:4,release:{time:2,age:0,kind:"shot"}}]],minute:1,speed:1};
 let scene="prematch";a.watch(()=>scene==="live"?session:null,()=>scene);handlers.click({target:{}});a.prepare();await new Promise(setImmediate);assert.equal(items.pop().id,"intro");a.entry();await new Promise(setImmediate);
 const music=items.pop();assert.equal(music.id,"matchday");assert.ok(music.node.loop);
 scene="match-loading";a.entry();assert.equal(items.length,0);
 scene="live";a.kickoff();assert.ok(music.node.stopped);
 const count=id=>items.filter(v=>v.id===id).length;
 assert.equal(count("pip8"),1);
 assert.equal(count("stands8"),1);
 for(const type of ["foul","offside","freekick","penalty","save","miss","post","corner","var","yellow","red"])a.event({type},"result");
 session.spatialProgress=1;a.frame(session);
 assert.equal(items.length,2);
 session.paused=true;a.kickoff();session.paused=false;
 assert.equal(count("stands8"),1);assert.equal(count("pip8"),2);
 const goal={type:"goal",side:"home"};a.event(goal);a.event(goal);
 assert.equal(count("goal"),1);
 assert.equal(items.at(-1).offset,.095);
 session.finished=true;a.final();assert.equal(items.length,4);
 handlers.click({target:{closest:()=>true},stopPropagation(){}});
 a.event({type:"goal"});assert.equal(count("goal"),1);
 assert.equal(items.at(-1).offset,.095);
});

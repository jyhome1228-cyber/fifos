const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
test("continuous crowd, protected whistle timing and goal reactions",async()=>{
 let poll,clock=1000,items=[],handlers={};
 const gain=()=>({value:0,points:[],cancelScheduledValues(){},setValueAtTime(v){this.value=v},linearRampToValueAtTime(v,t){this.points.push([v,t])},setTargetAtTime(){}});
 class AudioContext{
  state="running";
  get currentTime(){return clock/1000}
  createGain(){return {gain:gain(),connect(){}}}
  createBufferSource(){return {playbackRate:gain(),connect(g){this.level=g.gain;return g},start(t,offset){items.push({id:this.buffer,t,offset,node:this})},stop(t){this.stopAt=t;this.stopped=true}}}
  decodeAudioData(id){return id}
 }
 const doc={currentScript:{src:"https://example.org/game/stadium-audio.js"},getElementById(){},querySelectorAll(){return []},addEventListener(k,f){handlers[k]=f}};
 const root={AudioContext,document:doc,URL,performance:{now:()=>clock},setInterval(fn){poll=fn},addEventListener(){},fetch:async u=>({arrayBuffer:()=>u.pathname.split("/").pop().split(".")[0]})};
 root.window=root;
 vm.runInNewContext(fs.readFileSync(__dirname+"/../game/stadium-audio.js","utf8"),root);
 const a=root.ForzaStadium,session={frames:[[{step:0},{step:2,release:{time:1,age:.1,kind:"pass"}},{step:4,release:{time:2,age:0,kind:"shot"}}]],minute:1,speed:1};
 let scene="prematch";a.watch(()=>scene==="live"?session:null,()=>scene);handlers.click({target:{}});a.prepare();await new Promise(setImmediate);assert.equal(items.shift().id,"intro");a.entry();await new Promise(setImmediate);
 const music=items.pop();assert.equal(music.id,"matchday");assert.ok(music.node.loop);
 scene="match-loading";a.entry();assert.equal(items.length,0);
 scene="live";poll();a.kickoff();assert.ok(music.node.stopped);
 assert.ok(music.node.level.points.some(([,t])=>Math.abs(t-clock/1000-.13)<.001));
 assert.ok(items.find(i=>i.id==="stands8").node.level.points.some(([v])=>v>0&&v<.1));
 const count=id=>items.filter(v=>v.id===id).length;
 assert.equal(count("offside"),1);
 a.event({type:"foul",decisionId:"kickoff-overlap"});assert.equal(count("pip8"),0);
 clock+=900;
 for(const type of ["foul","yellow","freekick"])a.event({type,decisionId:"one"});
 assert.equal(count("pip8"),1);
 clock+=90;a.event({type:"foul",decisionId:"rapid"});assert.equal(count("pip8"),1);
 clock+=400;
 a.event({type:"var",subject:"penalty",decisionId:"two"},"checking");
 a.event({type:"penalty",decisionId:"two"});
 for(const type of ["offside","save","miss","post","corner","var"])a.event({type});
 assert.equal(count("pip8"),2);
 clock+=1000;a.halftime();assert.equal(count("ref-long"),2);
 assert.ok(Math.abs(items.at(-1).t-items.at(-2).t-.84)<.001);
 clock+=5000;a.kickoff();assert.equal(count("offside"),2);
 assert.equal(count("stands8"),1);
 clock+=1000;const goal={type:"goal",side:"home"};a.event(goal);a.event(goal);
 assert.equal(count("goal"),1);
 const roar=items.find(i=>i.id==="goal");
 assert.ok(Math.abs(roar.node.level.points.at(-1)[1]-roar.t-4.65)<.001);
 a.event({type:"foul",decisionId:"last"});
 session.finished=true;session.fulltimeShown=true;a.final();assert.equal(count("ref-long"),5);
 assert.ok(Math.abs(items.at(-3).t-clock/1000-.44)<.001);
 assert.deepEqual(items.filter(x=>x.id==="ref-long").map(x=>Math.round((x.node.stopAt-x.t)*1000)),[590,790,530,620,930]);
 const crowd=items.find(i=>i.id==="stands8").node;
 scene="postmatch";a.stop();a.event({type:"foul",decisionId:"late"});assert.equal(count("pip8"),3);
 clock+=2600;poll();assert.ok(!crowd.stopped);
 clock+=800;poll();assert.ok(crowd.stopped);
 handlers.click({target:{closest:()=>true},stopPropagation(){}});
 a.event({type:"foul",decisionId:"three"});assert.equal(count("pip8"),3);
});

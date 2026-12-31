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
 scene="live";poll();a.kickoff();a.kickoff();assert.ok(music.node.stopped);
 assert.ok(music.node.level.points.some(([,t])=>Math.abs(t-clock/1000-.13)<.001));
 assert.ok(items.find(i=>i.id==="stands8").node.level.points.some(([v])=>v>0&&v<.1));
 const isKickoff=v=>v.id==="referee-long12"&&Math.abs(v.node.stopAt-v.t-.75)<.001;
 const count=id=>items.filter(v=>id==="kickoff"?isKickoff(v):v.id===id&&!isKickoff(v)).length;
 assert.equal(count("kickoff"),1);
 const kickoff=items.find(i=>i.id==="referee-long12");
 assert.equal(kickoff.offset,0);
 assert.ok(kickoff.node.level.points[0][0]>=.4);
 assert.ok(Math.abs(kickoff.node.stopAt-kickoff.t-.75)<.001);
 assert.ok(items.find(i=>i.id==="stands8").node.level.points.some(([v])=>v===.07));
 a.event({type:"foul",decisionId:"kickoff-overlap"});assert.equal(count("referee-short12"),0);
 clock+=900;
 for(const type of ["foul","yellow","freekick"])a.event({type,decisionId:"one"});
 assert.equal(count("referee-short12"),1);
 clock+=90;a.event({type:"foul",decisionId:"rapid"});assert.equal(count("referee-short12"),1);
 clock+=400;
 a.event({type:"var",subject:"penalty",decisionId:"two"},"checking");
 a.event({type:"penalty",decisionId:"two"});
 for(const type of ["offside","save","miss","post","corner","var"])a.event({type});
 assert.equal(count("referee-short12"),1);assert.equal(count("referee-long12"),1);
 assert.ok(items.at(-1).node.level.points[0][0]>=.45);
 clock+=1000;a.halftime();a.halftime();assert.equal(count("referee-long12"),3);
 assert.ok(Math.abs(items.at(-1).t-items.at(-2).t-.84)<.001);
 clock+=5000;a.kickoff();assert.equal(count("kickoff"),2);
 assert.equal(count("stands8"),1);
 clock+=1200;
 a.event({type:"miss"});a.event({type:"miss",blocked:true,nearMiss:true});
 assert.equal(count("groan"),0);assert.equal(count("post"),0);
 const near={type:"miss",nearMiss:true};a.event(near);a.event(near);
 assert.equal(count("groan"),1);assert.equal(count("post"),0);
 clock+=2400;
 const frame={type:"miss",woodwork:"bar"};a.event(frame);a.event(frame);
 assert.equal(count("groan"),2);assert.equal(count("post"),1);
 assert.ok(items.at(-1).id==="groan"&&items.at(-1).t>items.at(-2).t);
 clock+=2300;
 const apparent={type:"goal",provisional:true,decisionId:"g1"};
 a.event(apparent);a.event(apparent);
 const review={type:"var",subject:"goal",decisionId:"g1",result:"confirmed"};
 const provisional=items.at(-1);
 assert.equal(provisional.id,"goal");
 clock+=2400;a.event(review,"checking");a.event(review,"result");
 assert.ok(provisional.node.stopAt<=clock/1000+.18);
 assert.equal(count("goal"),1);
 clock+=1000;const goal={type:"goal",side:"home"};a.event(goal);a.event(goal);
 assert.equal(count("goal"),2);
 const roar=items.findLast(i=>i.id==="goal");
 assert.ok(Math.abs(roar.node.level.points.at(-1)[1]-roar.t-4.65)<.001);
 a.event({type:"foul",decisionId:"last"});
 session.finished=true;session.fulltimeShown=true;a.final();a.final();assert.equal(count("referee-long12"),6);
 assert.ok(Math.abs(items.at(-3).t-clock/1000-.44)<.001);
 const calls=items.filter(x=>x.id==="referee-long12"&&!isKickoff(x));
 assert.ok(calls.every(x=>x.node.level.points[0][0]>=.4));
 assert.deepEqual(calls.map(x=>Math.round((x.node.stopAt-x.t)*1000)),[490,590,790,530,620,930]);
 const crowd=items.find(i=>i.id==="stands8").node;
 scene="postmatch";a.stop();a.event({type:"foul",decisionId:"late"});assert.equal(count("referee-short12"),2);
 clock+=2600;poll();assert.ok(!crowd.stopped);
 clock+=800;poll();assert.ok(crowd.stopped);
 handlers.click({target:{closest:()=>true},stopPropagation(){}});
 a.event({type:"foul",decisionId:"three"});assert.equal(count("referee-short12"),2);
 const muted=items.length;a.event({type:"miss",woodwork:"post"});a.event({type:"goal"});
 assert.equal(items.length,muted);
});

test("critical calls survive kickoff, accelerated play and missing whistle files without stacking",async()=>{
 const scheduled=[],handlers={},match={};let ctx,clock=1000;
 const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){}});
 class AudioContext{
  constructor(){ctx=this}
  state="running";currentTime=1;sampleRate=48000;
  createBuffer(_,length,rate){const data=new Float32Array(length);return {duration:length/rate,getChannelData:()=>data}}
  createGain(){return {gain:param(),connect(){}}}
  createBufferSource(){return {playbackRate:param(),connect(g){this.level=g.gain;return g},start(at,offset){scheduled.push({at,offset,volume:this.level.value,buffer:this.buffer,node:this})},stop(t){this.stopAt=t}}}
 }
 const document={currentScript:{src:"https://example.org/game/stadium-audio.js"},addEventListener(k,f){handlers[k]=f},getElementById(){},querySelectorAll(){return []}};
 const root={AudioContext,document,URL,performance:{now:()=>clock},setInterval(){},addEventListener(){},fetch:async()=>({ok:false,status:404})};
 root.window=root;
 vm.runInNewContext(fs.readFileSync(__dirname+"/../game/stadium-audio.js","utf8"),root);
 const a=root.ForzaStadium;a.watch(()=>match,()=>"live");
 a.event({type:"penalty",decisionId:"locked"});assert.equal(scheduled.length,0);
 handlers.click({target:{}});a.entry();a.kickoff();await new Promise(setImmediate);
 const call=(id,type,extra={})=>a.event({decisionId:id,type,...extra});
 call("first","foul");call("first","freekick",{direct:true});
 call("card","red");call("card","freekick",{direct:true});
 call("box","var",{subject:"penalty",stage:"checking"});call("box","penalty");a.penaltyWhistle();
 call("slide","foul",{challengeKind:"slide"});call("slide","yellow");
 assert.equal(scheduled.length,5);
 assert.equal(scheduled[0].at,1);assert.equal(scheduled[0].offset,0);
 assert.ok(Math.abs(scheduled[1].at-1.82)<1e-6);
 assert.ok(scheduled.every(({at,volume},i)=>volume>=.4&&(!i||at>scheduled[i-1].node.stopAt)));
 assert.ok(scheduled.slice(1).every(({at,node})=>Math.abs(node.stopAt-at-.49)<.001));
 assert.ok(scheduled[0].buffer.getChannelData(0).some(v=>Math.abs(v)>.05));
 ctx.currentTime=5;call("pk","penalty");call("pk","penalty");assert.equal(scheduled.length,6);
 call("indirect","freekick");call("indirect","freekick");
 assert.equal(scheduled.length,7);assert.ok(scheduled[6].at>scheduled[5].node.stopAt);
 assert.ok(scheduled[6].volume<scheduled[5].volume&&scheduled[6].buffer.duration<.2);
 ctx.currentTime=6;call("yellow","yellow");call("yellow","freekick");
 a.halftime();a.halftime();assert.equal(scheduled.length,10);
 assert.ok(scheduled[8].at>scheduled[7].node.stopAt);
 ctx.currentTime=10;a.kickoff();a.kickoff();a.final();a.final();
 assert.equal(scheduled.length,14);
 assert.ok(scheduled.slice(7).every(({buffer,offset})=>buffer===scheduled[0].buffer&&offset===0));
 ctx.currentTime=16;
 ctx.state="suspended";call("suspended","red");ctx.state="running";
 document.hidden=true;call("hidden","penalty");document.hidden=false;
 match.quick=true;call("quick","penalty");a.kickoff();a.halftime();match.quick=false;
 assert.equal(scheduled.length,14);
 // An interrupted mobile audio context may take one turn to resume.
 // Recover immediately, discard stale requests and respect mute meanwhile.
 ctx.resume=async()=>{await Promise.resolve();ctx.state="running"};
 ctx.state="suspended";call("resume","red");call("resume","freekick");
 await new Promise(setImmediate);assert.equal(scheduled.length,15);
 ctx.state="suspended";call("stale","red");clock+=1000;
 await new Promise(setImmediate);assert.equal(scheduled.length,15);
 ctx.state="suspended";call("before-mute","red");
 handlers.click({target:{closest:()=>true},stopPropagation(){}});
 await new Promise(setImmediate);
 call("muted","red");assert.equal(scheduled.length,15);
});

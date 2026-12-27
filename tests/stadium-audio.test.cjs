const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
test("interpolated ball contact, woodwork, ducking and mute",async()=>{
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
 a.watch(()=>session,()=>"live");handlers.click({target:{}});a.prepare();await new Promise(setImmediate);a.kickoff();
 const count=id=>items.filter(v=>v.id===id).length;
 const frame=step=>{session.spatialProgress=step/4;a.frame(session)};
 frame(.99);assert.equal(count("pass"),0);frame(1);frame(2);assert.equal(count("pass"),1);
 clock+=400;frame(4);assert.equal(count("kick"),1);
 const miss=(y,h)=>({type:"miss",end:{x:1,y:y/68,height:h*4}});
 for(const e of [miss(38,1),miss(34,2.8),miss(34,1),{...miss(37.7,1),blocked:true}])a.event(e);
 assert.equal(count("post"),0);
 assert.equal(count("groan"),2);
 a.event(miss(40,1));a.event(miss(34,4));
 assert.equal(count("groan"),2);
 a.event({type:"corner",decisionId:"corner1",side:"home"});
 a.event({type:"corner",decisionId:"corner1",side:"home"});
 assert.equal(count("corner"),1);
 const post=miss(37.7,1);a.event(post);a.event(post);
 assert.equal(count("post"),1);assert.ok(Math.abs(items.at(-1).t-1.442)<.001);
 clock+=1000;a.event(miss(34,2.5));assert.equal(count("post"),2);
 const bar=items.at(-1);assert.equal(count("groan"),2);
 assert.ok(bar.node.playbackRate.value<1);
 assert.ok(items.find(x=>x.id==="post").node.playbackRate.value>1);
 const challenge={time:7,id:"defender",kind:"tackle",age:.1};
 clock+=500;
 session.frames[0]=[{step:0},{step:2,challenge},{step:4,challenge:{...challenge,age:.3}}];
 frame(.99);assert.equal(count("tackle"),0);
 frame(1);clock+=350;frame(4);assert.equal(count("tackle"),1);
 for(const kind of ["missed-tackle","handball","trip","slide"]){
  clock+=400;
  session.frames[0]=[{step:0},{step:4,challenge:{...challenge,kind,time:clock,age:0}}];
  frame(4);
 }
 assert.equal(count("tackle"),2);
 const save={type:"save",contact:{gather:true}};
 a.event(save);a.event(save);
 assert.equal(count("save"),1);
 const catchGain=items.at(-1).node.level.value;
 a.event({type:"save",contact:{parry:true}});
 assert.ok(items.at(-1).node.level.value>catchGain);
 a.event({type:"goal",side:"home"});let first=items.at(-1).node;
 assert.equal(items.find(v=>v.id==="crowd").node.level.points.at(-2)[0],.075);
 a.event({type:"goal",side:"away"});assert.ok(first.stopped);
 for(const type of ["foul","yellow","freekick"])a.event({type,decisionId:"fk1"});
 assert.equal(count("foul"),1);
 a.event({type:"freekick",decisionId:"fk1"});
 assert.equal(count("freekick"),1);
 assert.ok(Math.abs(items.at(-1).t-clock/1000-.165)<.001);
 const review={type:"var",subject:"penalty",decisionId:"pk1",result:"confirmed"};
 a.event(review,"checking");assert.equal(count("penalty"),0);assert.equal(count("var"),0);
 a.event(review,"result");a.event({...review,stage:"result"});
 a.event({type:"penalty",decisionId:"pk1"});
 assert.equal(count("penalty"),1);
 assert.ok(Math.abs(items.at(-1).t-clock/1000-.115)<.001);
 assert.equal(count("foul"),2);assert.equal(count("var"),1);
 a.event({type:"offside",decisionId:"os1"});assert.equal(count("offside"),1);assert.ok(Math.abs(items.at(-1).t-clock/1000-.09)<.001);
 a.event({type:"var",subject:"goal",decisionId:"goal1"},"checking");
 assert.equal(count("var"),1);assert.equal(count("foul"),2);
 handlers.click({target:{closest:()=>true},stopPropagation(){}});a.final();assert.equal(count("final"),0);
});

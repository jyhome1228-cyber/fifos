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
 const post=miss(37.7,1);a.event(post);a.event(post);
 assert.equal(count("post"),1);assert.ok(Math.abs(items.at(-1).t-1.442)<.001);
 clock+=1000;a.event(miss(34,2.5));assert.equal(count("post"),2);
 a.event({type:"goal",side:"home"});let first=items.at(-1).node;
 assert.equal(items.find(v=>v.id==="crowd").node.level.points.at(-2)[0],.075);
 a.event({type:"goal",side:"away"});assert.ok(first.stopped);
 handlers.click({target:{closest:()=>true},stopPropagation(){}});a.final();assert.equal(count("final"),0);
});

const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
test("net flutter has soft onset, sustained tail, no duplicate impact and works in 2D/3D",async()=>{
 const items=[],handlers={};let match={matchViewStatus:"2d"};
 class AudioContext{
  state="running";sampleRate=48000;currentTime=1;
  createBuffer(ch,len,rate){const data=new Float32Array(len);return {duration:len/rate,getChannelData:()=>data}}
  createGain(){return {gain:{value:0,setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){},setTargetAtTime(){}},connect(){}}}
  createBufferSource(){return {playbackRate:{value:1},connect(g){return g},start(t){items.push({t,buffer:this.buffer})},stop(){}}}
  decodeAudioData(x){return x}
 }
 const doc={currentScript:{src:"https://example.org/game/stadium-audio.js"},getElementById(){},querySelectorAll(){return []},addEventListener(k,f){handlers[k]=f}};
 const root={AudioContext,document:doc,URL,performance:{now:()=>1},setInterval(){},addEventListener(){},fetch:async()=>({arrayBuffer:()=> "sample"})};root.window=root;
 vm.runInNewContext(fs.readFileSync(__dirname+"/../game/stadium-audio.js","utf8"),root);
 const a=root.ForzaStadium;a.watch(()=>match,()=>"live");handlers.click({target:{}});await new Promise(setImmediate);
 const net=()=>items.filter(x=>typeof x.buffer==="object");
 const goal={type:"goal",side:"home"};a.event(goal);a.netHit(goal);assert.equal(net().length,1);assert.equal(net()[0].t,1.1);
 const buf=net()[0].buffer,s=buf.getChannelData(0);assert.ok(buf.duration>=.45);
 const rms=(a,b)=>Math.sqrt(s.slice(a,b).reduce((sum,v)=>sum+v*v,0)/(b-a));
 assert.ok(rms(0,240)<rms(1500,4000)*.45);assert.ok(rms(9000,14000)>.02);assert.ok(rms(21000,22000)<rms(1500,4000)*.2);
 match.matchViewStatus="3d";const g2={type:"goal",side:"away"};a.event(g2);assert.equal(net().length,1);a.netHit(g2,.9);a.netHit(g2,.9);assert.equal(net().length,2);
 handlers.click({target:{closest:()=>true},stopPropagation(){}});a.netHit({});assert.equal(net().length,2);
});

'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('passes, controls, shots and clearances never replay on redraw, rewind or pause',async()=>{
 const items=[],handlers={};let ac;const session={matchViewStatus:'3d'};
 class AudioContext {
  constructor(){ac=this;}
  state='running';currentTime=1;sampleRate=48000;destination={};
  createBuffer(ch,len,rate){const data=new Float32Array(len);return {duration:len/rate,getChannelData:()=>data};}
  createGain(){return {gain:{value:0,setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;},cancelScheduledValues(){},setTargetAtTime(){}},connect(){}};}
  createBufferSource(){let gain;return {playbackRate:{value:1},connect(g){gain=g;return g;},start(t){items.push({t,buffer:this.buffer,volume:gain.gain.value});},stop(){}};}
  decodeAudioData(x){return {id:x,duration:.15};}
 }
 const doc={currentScript:{src:'https://example.org/game/stadium-audio.js'},getElementById(){},querySelectorAll(){return [];},addEventListener(k,f){handlers[k]=f;}};
 const root={AudioContext,document:doc,URL,performance:{now:()=>1},setInterval(){},addEventListener(){},fetch:async u=>({arrayBuffer:()=>String(u)})};root.window=root;
 vm.runInNewContext(fs.readFileSync(__dirname+'/../game/stadium-audio.js','utf8'),root);
 const audio=root.ForzaStadium;audio.watch(()=>session,()=>'live');handlers.click({target:{}});await new Promise(setImmediate);
 audio.entry();
 const hits=()=>items.filter(x=>typeof x.buffer?.getChannelData==='function');
 const release=(time,kind='pass',age=.02)=>({release:{time,kind,age,playerId:'p'}});
 audio.action(session,release(1,'pass',-.1));assert.equal(hits().length,0);
 audio.action(session,release(1));audio.action(session,release(1));audio.action(session,release(1.5,'loose'));assert.equal(hits().length,1);
 const trap={trap:{id:'r',time:1.7,age:.02,pace:11},ball:{carrierId:'r'}};
 ac.currentTime+=.32;audio.action(session,trap);audio.action(session,trap);assert.equal(hits().length,2);
 ac.currentTime+=.5;audio.action(session,release(2,'shot'));audio.action(session,release(2,'shot'));assert.equal(hits().length,3);
 const [pass,control,shot]=hits();
 assert.ok(shot.volume>pass.volume&&pass.volume>control.volume);
 assert.ok(shot.buffer.duration>pass.buffer.duration&&pass.buffer.duration>control.buffer.duration);
 for(const h of hits())assert.ok(h.buffer.getChannelData(0).some(v=>Math.abs(v)>.1));
 ac.currentTime+=.5;audio.action(session,release(1,'shot'));assert.equal(hits().length,3);audio.action(session,release(2.5,'clearance'));assert.equal(hits().length,4);
 session.paused=true;audio.action(session,release(3,'shot'));assert.equal(hits().length,4);
 session.paused=false;audio.action(session,{release:{...release(3,'shot').release,restart:'throw'}});assert.equal(hits().length,4);
 const e={type:'foul',decisionId:'same',minute:2,at:.8};audio.event(e);audio.event({...e,type:'freekick'});await new Promise(setImmediate);
 const pips=items.filter(x=>x.buffer?.id?.endsWith('pip8.mp3'));
 assert.equal(pips.length,1);assert.ok(pips[0].volume<.12);
 audio.entry();ac.currentTime+=1;audio.action(session,release(1));assert.equal(hits().length,5);audio.action(session,release(2,'shot'));assert.equal(hits().length,6);
 ac.currentTime+=.5;
 const header={release:{...release(4,"shot").release,header:true,pace:22}};
 audio.action(session,header);audio.action(session,header);
 assert.equal(hits().length,7);
 const nod=hits().at(-1);
 assert.ok(nod.volume>pass.volume&&nod.volume<shot.volume);
 assert.ok(nod.buffer.duration<shot.buffer.duration);
});


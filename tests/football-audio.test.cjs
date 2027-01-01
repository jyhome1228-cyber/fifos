'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('only completed receptions tap softly, with no duplicate contact on pause, redraw or rewind',async()=>{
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
 audio.action(session,release(1));audio.action(session,release(1));audio.action(session,release(1.5,'loose'));assert.equal(hits().length,0);
 ac.currentTime+=.5;audio.action(session,release(2,'shot'));audio.action(session,release(2,'shot'));assert.equal(hits().length,1);assert.ok(hits()[0].volume>.2);
 ac.currentTime+=.5;audio.action(session,release(1,'shot'));assert.equal(hits().length,1);audio.action(session,release(2.5,'clearance'));assert.equal(hits().length,2);
 session.paused=true;audio.action(session,release(3,'shot'));assert.equal(hits().length,2);
 session.paused=false;audio.action(session,{release:{...release(3,'shot').release,restart:'throw'}});assert.equal(hits().length,2);
 const e={type:'foul',decisionId:'same',minute:2,at:.8};audio.event(e);audio.event({...e,type:'freekick'});await new Promise(setImmediate);
 const pips=items.filter(x=>x.buffer?.id?.endsWith('referee-short12.mp3'));
 assert.equal(pips.length,1);assert.ok(pips[0].volume<.12);
 audio.entry();ac.currentTime+=1;audio.action(session,release(1));assert.equal(hits().length,2);audio.action(session,release(2,'shot'));assert.equal(hits().length,3);
 const touch=time=>audio.action(session,{passTouch:time});
 ac.currentTime+=.5;touch(3);touch(3);touch(2);assert.equal(hits().length,4);
 const tap=hits().at(-1);assert.ok(tap.volume>0&&tap.volume<hits()[0].volume/3);
 assert.ok(tap.buffer.duration<.10&&tap.buffer.getChannelData(0).some(x=>Math.abs(x)>.03));
 ac.currentTime+=.1;touch(4);ac.currentTime+=.5;touch(4);assert.equal(hits().length,4);
 for(const state of ['paused','quick','finished','ruling','goalScene','medicalScene']){
  session[state]=true;ac.currentTime+=1;touch(ac.currentTime+5);session[state]=false;
 }
 assert.equal(hits().length,4);
 session.matchViewStatus='2d';touch(20);assert.equal(hits().length,5);
 ac.currentTime+=.5;audio.action(session,{...release(21,'shot'),passTouch:21});
 assert.equal(hits().length,6);assert.equal(hits().at(-1).volume,hits()[0].volume);
 doc.hidden=true;ac.currentTime+=.5;touch(22);doc.hidden=false;touch(22);assert.equal(hits().length,6);
 handlers.click({target:{closest:()=>true},stopPropagation(){}});touch(23);assert.equal(hits().length,6);
});

test('the actual pitch exposes a controlled pass only at the receiver contact step',()=>{
 for(const name of ['referees','engine','competitions','discipline','fitness','lineup','tactics','season-stats','ratings','ai','match','spatial-engine','live','roster','match-view'])require('../game/'+name+'.js');
 const league=FIFOSCore.world([require('../data/france-division-1.json')])[0];
 const career=FIFOSCore.createCareer('사운드 QA',league,league.teams[0].id,'audio-control');
 const s=FIFOSLive.create(career,league,'balanced'),seen=new Set();
 let checked=0,between=0;
 for(const [i,frames] of s.frames.entries()){
  for(const f of frames){
   if(!f.passTouch||seen.has(f.passTouch.time))continue;
   seen.add(f.passTouch.time);
   assert.ok(f.ball.carrierId);
   const step=f.step-f.passTouch.age*10,steps=frames.at(-1).step;
   if(step<=0)continue;
   if(Math.abs(step-2*Math.round(step/2))>1e-6)between++;
   const at=value=>FIFOSPitch.spatialFrame(s,i+1,value/steps).passTouch;
   assert.notEqual(at(step-.25),f.passTouch.time);
   assert.equal(at(step),f.passTouch.time);
   checked++;
  }
 }
 assert.ok(checked>20&&between>5);
});


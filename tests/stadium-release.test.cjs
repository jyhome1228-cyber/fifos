const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");

test("stadium disconnects ended and suspended chains once, including crossfades and shots",async()=>{
 const handlers={},nodes=[];
 let page="prematch",time=3,poll;
 const parameter=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}});
 class AudioContext{
  state="running";sampleRate=44100;
  get currentTime(){return time}
  createBuffer(n,len){return {getChannelData:()=>new Float32Array(len)}}
  decodeAudioData(x){return x}
  createGain(){return {gain:parameter(),connect(){},disconnections:0,disconnect(){this.disconnections++}}}
  createBufferSource(){
   const node={playbackRate:parameter(),disconnections:0,connect(g){this.out=g;return g},disconnect(){this.disconnections++},
    start(){nodes.push(this)},stop(t){this.stopAt=t}};
   return node;
  }
 }
 const document={currentScript:{src:"https://example.org/game/stadium-audio.js"},addEventListener(k,f){handlers[k]=f},getElementById(){},querySelectorAll(){return []}};
 const root={AudioContext,document,URL,performance:{now:()=>time*1000},setInterval(fn){poll=fn},addEventListener(){},fetch:async url=>({arrayBuffer:()=>url.pathname})};
 root.window=root;
 vm.runInNewContext(fs.readFileSync(__dirname+"/../game/stadium-audio.js","utf8"),root);
 const api=root.ForzaStadium,match={matchViewStatus:"3d"};
 api.watch(()=>page==="live"?match:null,()=>page);
 handlers.click({target:{}});api.prepare();await new Promise(setImmediate);
 const intro=nodes.find(n=>n.buffer.endsWith("/intro.mp3")),music=nodes.find(n=>n.loop);
 intro.onended();
 const disconnected=n=>{assert.equal(n.onended,null);assert.equal(n.disconnections,1);assert.equal(n.out.disconnections,1)};
 disconnected(intro);
 page="live";poll();
 assert.ok(music.stopAt>time);assert.equal(music.disconnections,0);
 const crowd=nodes.at(-1);
 time+=1;music.onended();disconnected(music);poll();
 assert.equal(crowd.disconnections,0);assert.equal(nodes.at(-1),crowd);
 api.action(match,{release:{kind:"shot",time:1,age:.01}});
 api.netHit({});
 assert.equal(nodes.length,5);
 const delayed=nodes.at(-1),ended=delayed.onended;
 document.hidden=true;handlers.visibilitychange();
 ended.call(delayed);
 for(const node of nodes)disconnected(node);
 document.hidden=false;handlers.visibilitychange();
 assert.equal(nodes.length,6);assert.ok(nodes.at(-1).loop);
});

// Short non-musical effects. Keep audio independent from draws and the game RNG.
(function(root){
 let ctx,bus,noiseBuffer,enabled=true;
 try{enabled=localStorage.getItem("fe-pack-sfx")!=="off";}catch{}
 function stop(){
  if(!bus)return;
  bus.disconnect();bus=null;
 }
 function toggle(){
  enabled=!enabled;
  try{localStorage.setItem("fe-pack-sfx",enabled?"on":"off");}catch{}
  if(!enabled)stop();
  return enabled;
 }
 // Prepare only on an explicit press. No audio or purchases happen until click.
 function prepare(){
  if(!enabled||!root.AudioContext||ctx)return;
  try{ctx=new root.AudioContext();}catch{}
 }
 function play(id,instant=false,turnMs){
  if(!enabled||!root.AudioContext)return;
  try{
   stop();
   ctx??=new root.AudioContext();
   if(ctx.state==="suspended")ctx.resume().catch(()=>{});
   bus=ctx.createGain();bus.gain.value=.24;bus.connect(ctx.destination);
   const start=ctx.currentTime+.015;
   function layer(delay,length,freq,end,volume,noise=false){
    const t=start+delay,env=ctx.createGain();
    env.gain.setValueAtTime(.0001,t);
    env.gain.exponentialRampToValueAtTime(volume,t+Math.min(.018,length*.2));
    env.gain.exponentialRampToValueAtTime(.0001,t+length);
    env.connect(bus);
    let src,pitch;
    if(noise){
     // All noise layers previously regenerated the same samples. Each source
     // stops at its own envelope length, so one immutable buffer suffices.
     if(!noiseBuffer){
      noiseBuffer=ctx.createBuffer(1,Math.ceil(1.1*ctx.sampleRate),ctx.sampleRate);
      const samples=noiseBuffer.getChannelData(0);
      let seed=3297;
      for(let i=0;i<samples.length;i++){seed=seed*16807%2147483647;samples[i]=seed/1073741824-1;}
     }
     src=ctx.createBufferSource();src.buffer=noiseBuffer;
     const band=ctx.createBiquadFilter();band.type="bandpass";pitch=band.frequency;
     src.connect(band);band.connect(env);
    }else{src=ctx.createOscillator();pitch=src.frequency;src.connect(env);}
    pitch.setValueAtTime(freq,t);pitch.exponentialRampToValueAtTime(end,t+length);
    src.start(t);src.stop(t+length);
   }
   const power=({special:1,elite:2,legend:3})[id]||0;
   const turn=turnMs??root.FIFOSPlayerPacks?.GRADES.find(g=>g.id===id)?.hit??830;
   const hit=instant?0:turn/1000;
   if(!instant){
    layer(.46,.35,7700,1100,.68,true);
    layer(.65,.16,3300,8600,.46,true);
    // Mechanical latches as each part of the reverse card lights up.
    const locks=power===3?[.89,1.13,1.41]:power===2?[.89,1.19]:power?[.89]:[];
    for(const time of locks){
     layer(time,.085,4200,900,.34,true);
     layer(time,.064,165,83,.19);
    }
    if(power)layer(hit-.23,.36,550,4600,.52,true);
    if(power===3)layer(hit-.5,.53,92,35,.23);
   }
   layer(hit,.22+power*.09,175,46,.45);
   layer(hit,.17,5200,620,.45,true);
   for(let i=0;i<power;i++)layer(hit+.04+i*.046,.34+i*.13,2540+i*637,2370+i*627,.072);
   if(!instant&&power===3){
    layer(hit+.16,.89,1280,260,.32,true);
    layer(hit+.21,1.1,5400,1600,.23,true);
   }
  }catch{/* A blocked audio device must not affect purchases or animation. */}
 }
 root.ForzaPackSound={prepare,play,stop,toggle,get enabled(){return enabled;}};
})(window);

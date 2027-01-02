"use strict";
(function(root){
 // The only source of a match frame is FIFOSPitch.spatialFrame (the career
 // engine's fixed-step samples). Both presentations receive that same object.
 const script=root.document?.currentScript?.src;
 // sessionStorage survives a renderer restart. Only record a timestamp,
 // never a fixture, user ID or score. A normal navigation clears it.
 const key="forza.match.active.v1";
 let interrupted=!!root.document?.wasDiscarded;
 try{
  const stamp=Number(root.sessionStorage?.getItem(key)),age=Date.now()-stamp;
  interrupted=interrupted||stamp>0&&age>=0&&age<3*60*60*1000;
  if(stamp)root.sessionStorage.removeItem(key);
 }catch{}
 const running=new Set();
 function mark(){
  try{
   if(running.size)root.sessionStorage?.setItem(key,String(Date.now()));
   else root.sessionStorage?.removeItem(key);
  }catch{}
 }
 const surfaceKey="forza.pitch.0";
 // Skip speculative model decoding and stadium textures when another
 // match already owns the GPU. The real mount still claims atomically.
 async function canPreload(){
  if(root.document?.hidden)return false;
  try{
   const state=await root.navigator?.locks?.query?.();
   return !state?.held.some(lock=>lock.name===surfaceKey);
  }catch{return true;}
 }
 // Yield before another window starts CPU-heavy fixture preparation,
 // not just when it eventually requests its own WebGL context.
 function pitchChannel(){
  try{if(root.BroadcastChannel&&root.navigator?.locks?.request)return new root.BroadcastChannel(surfaceKey);}catch{}
 }
 function watchMatch(preparing=true,allowWarm=true){
  let channel;
  try{
   if(preparing&&root.localStorage?.getItem("forza.matchView")==="3d"){
    channel=pitchChannel();
    channel?.postMessage("prepare");
   }
  }catch{}
  const ticket={};running.add(ticket);mark();
  // Overlap module and model fetch with fixture simulation. No GPU context
  // until mount, and no speculative work during crash recovery or quick play.
  try{
   if(allowWarm&&!interrupted&&!modulePromise&&root.localStorage?.getItem("forza.matchView")==="3d")canPreload().then(ready=>{
    if(ready&&running.has(ticket))return rendererModule().then(m=>m.fetchModel());
   }).catch(()=>{});
  }catch{}
  return ()=>{
   if(!running.delete(ticket))return;
   mark();channel?.postMessage("ready");channel?.close();
  };
 }
 root.addEventListener?.("pagehide",()=>{try{root.sessionStorage?.removeItem(key);}catch{}});
 root.addEventListener?.("pageshow",e=>{if(e.persisted)mark();});
 function initialView(session,preferred){
  if(!interrupted||preferred!=="3d")return preferred;
  interrupted=false;session.recoveryView=true;
  return "2d";
 }
 let modulePromise=null;
 // A replacement pitch can arrive while the previous controller is
 // inside compileAsync. Its GPU allocations live until mount unwinds.
 let mountingPitch=null;
 async function mountOne(renderer,host,options){
  while(mountingPitch){
   await mountingPitch;
   if(options.cancelled())return null;
  }
  if(options.cancelled())return null;
  let done;
  mountingPitch=new Promise(resolve=>{done=resolve;});
  try{
   const candidate=await renderer.mount(host,options);
   if(!options.cancelled())return candidate;
   candidate?.destroy?.();
   return null;
  }finally{
   mountingPitch=null;done();
  }
 }
 function rendererModule(){if(!modulePromise)modulePromise=import(new URL("match-3d.mjs?v=press2-trapcarry1-pivot5-control4-restore8-rhythm3b-pace11-endurance7-roll08-run2-plant1-setplay5-live4-balltouch3-live08-live07-live6-fe5-fe4a-fence-drain1-loft-touch1-foul-contact15-detail14-outlet17-detail13-duel11-physics10b-carry9-cheer13b-grip8-motion12-duel8-smother7-balance7-motion11-clean6-smooth6-motion10-landing5-impact4-motion9-motion7-gk8b-gk7-motion6-skills50r2-motion5b-steady4-drive4-duel3-play21-fit2-weight2-roll1-flow18-run17-guard16-duel15-first14-read13-wing12-footwork11-feint7-realism6-faces50a-perf13b-book11-perf13-perf12-flow10b-perf11c-mark9-perf11-perf10-hs9-hs8-hs7-hs6-hs5-hs4-skills30-keeper53-athlete9-goal11-carry6-keeper8-duels9-transition10-attack11-finish12-skill13-crew14-touch15-fe15-series16-flow17-ready16-whistle18-bulkbench1-boot17-touch20-rebound21-balance22-play18-queue18-memory24-pace25-corner19-duel26-aerial20-shape27-mark28-box21-pitch21-motion31-run32-fence33-pk22-order34-face35-neck36-ear37-stride37-tackle38-face40-dribble39-frame41-pass42-tv2-scan42b-pass43-volley43-arm45-finish48-rebound49-shot50-sight51-carry52-touch54-contact54-wx1-stride55-cardtone1-cardhair3-med55-step56-wx2-boot57-hair20b-head58-set56-wx5-lens59-net1-form60b-pk57-goal58-sole61-knees5b-assist62-cross12-profile63-profile64-face64-box13-detail65-huddle6-heads66-relax67-side68-expression69-rush15-group70-care71-sync28-tabs71-fence72-anatomy73-surface74-flowhuman1-identity3b-motionface7b-faceuv1-headwrap2-roundhead2-approved-head1b-fra-lower-live1-ita34live2-ger34live1-nedqa17-zdportrait1-shoulder1-elbow2-hands3-collar4-shirt5-release1-arms6",script).href).catch(e=>{modulePromise=null;throw e;});return modulePromise;}
 async function preload(s){
  if(!await canPreload())return;
  return rendererModule().then(m=>{
   const assets=m.preload();
   if(s?.matchView==="3d"&&s.frames?.length){
    const model=root.FIFOSPitch.spatialFrame(s,1,0);
    m.warmPortraits(model.players);
    m.warmStadium?.(model.colors);
   }
   return assets;
  });
 }
 // All timestamps are in the simulation's five-second units. The packets
 // at 45' and 90' can contain several extra minutes of actual movement.
 function viewClock(s,minute,progress){
  const span=m=>(s.frames?.[m-1]?.at(-1)?.step||root.FIFOSSpatial.STEPS)/root.FIFOSSpatial.STEPS;
  return minute-1+(minute>45?span(45)-1:0)+progress*(minute===45||minute===90?span(minute):1);
 }
 function keeperContact(s,minute,clock,scoop=null,claim=null,nearby=null){
  if(scoop?.seconds>=0)return scoop.seconds<(scoop.event.contact?.smother||(scoop.event.contact?.lunge?1.12:.87))?scoop:null;
  let last=claim?.seconds>=0?claim:null,next=scoop||(claim?.seconds<0?claim:null);
  for(const e of nearby||s.fixture.report.timeline){
   // Missed lob. The jump peaks at the keeper plane, not at the goal line.
   if(e.overhead&&e.keeperId&&Math.abs(e.minute-minute)<=1&&(minute>45)===(e.minute>45)){
    const h=e.overhead,t=5*(clock-viewClock(s,e.minute,e.at))+h.before;
    if(t>=-Math.min(.55,h.age-.12)&&t<.68){
     const contact={...h,claim:true,punch:true,yaw:h.dir*Math.PI/2,hang:Math.min(.31,Math.max(0,h.height-1.8)*.31)};
     const event={keeperId:e.keeperId,contact,end:{x:h.x+h.dir*.32/105,y:h.y+h.side/68}};
     const pose={event,seconds:t};
     if(t>=0){if(!last||last.seconds>t)last=pose;}
     else if(!next||next.seconds<t)next=pose;
    }
   }
   const dive=e.restart==="penalty"&&(e.type==="goal"||e.type==="miss");
   if(!dive&&e.type!=="save"&&!(e.type==="goal"&&e.attempt)||!e.keeperId||!e.end||!Number.isFinite(e.at)||Math.abs(e.minute-minute)>1||(minute>45)!==(e.minute>45))continue;
   const seconds=5*(clock-viewClock(s,e.minute,e.at));
   if(seconds>=-1e-6){
    if(seconds<Math.max(e.contact?.parry?2.85:1.58,(e.contact?.rise||0)+.53,(e.contact?.hold||0)-.16)&&(!last||seconds<last.seconds))last={event:e,seconds};
   }else if(seconds>=-1.58&&(!next||seconds>next.seconds))next={event:e,seconds};
  }
  // Match the turn back to the ball to the plant recorded by physics.
  // Timeline events are immutable across replay and tactical resimulation.
  if(last?.event.contact?.recoverBy)last.recoverBy=last.event.contact.recoverBy;
  // Finish the previous landing before the next wind-up. At the instant
  // of contact the current ball always wins, including close double saves.
  if(next){
   const e=next.event,lead=e.restart==="penalty"&&e.type!=="save"?.34+(e.attempt?.elapsed||0):e.attempt?e.attempt.lead+e.attempt.elapsed:e.contact?.reaction??.76;
   const gap=last?last.seconds-next.seconds:Infinity;
   const repeat=gap<2.85&&last?.event.contact?.parry&&last.event.keeperId===e.keeperId;
   // Keep the landing and the second take-off separate. A new attempt
   // starts at its own read time, including the trip to the goal line.
   // Reserve time to regain a neutral stance. Never anticipate the
   // direction of the next effort before its recorded reaction time.
   const windup=repeat&&e.contact&&!e.contact.claim?
    Math.min(gap*.45,lead):lead;
   if(next.seconds>=-windup&&(!last||last.seconds>1e-6))
    return repeat?{...next,windup,repeat:true}:next;
   if(repeat)last.recoverBy=Math.min(last.recoverBy??Infinity,gap-Math.min(gap*.45,Math.max(windup,.19)));
  }
  if(last?.event.restart==="penalty"&&last.event.type!=="save"){
   if(last.seconds>=1.42)return null;
  }else if(last?.event.attempt&&last.seconds>1e-6)return null;
  if(last?.event.contact?.parry&&last.seconds>=(last.event.contact.gather ? .64 :
    last.event.contact.rise?last.event.contact.rise+.53:1.44))return null;
  // 'next' becomes 'last' on contact. Keep the same second-effort rig
  // through impact and landing, even after the first spill has expired.
  // Resolve from event times so a replay seek needs no previous frame.
  if(last?.event.type==="save"&&last.event.contact&&!last.event.contact.claim){
   const e=last.event,at=viewClock(s,e.minute,e.at);
   let previous=null,gap=2.85;
   for(const prior of s.fixture.report.timeline){
    if(prior===e||prior.keeperId!==e.keeperId||prior.type!=="save"||
       (prior.minute>45)!==(e.minute>45)||e.minute-prior.minute>1)continue;
    const age=5*(at-viewClock(s,prior.minute,prior.at));
    if(age>1e-6&&age<gap){gap=age;previous=prior;}
   }
   if(previous?.contact?.parry){
    last.repeat=true;
    last.windup=Math.min(gap*.45,e.contact.reaction??.76);
   }
  }
  return last;
 }
 // Web Locks are scoped to this origin and released by the browser on
 // tab termination. Never wait in a lock queue while a pitch is hidden.
 function trySurface(locks){
  return new Promise((resolve,reject)=>{
   locks.request(surfaceKey,{ifAvailable:true},lock=>{
    if(!lock){resolve(null);return;}
    return new Promise(release=>resolve(release));
   }).catch(reject);
  });
 }
 function mount(canvas,host,onSelect,onStatus,loadRenderer=rendererModule){
  // When the intro owns the hidden canvas the live controller only needs
  // the frame for WebGL. Build the 2D stadium on demand for a visible
  // fallback or a deliberate mode switch.
  let flat,stopWatching;
  const flatView=()=>flat??=root.FIFOSPitch.mount(canvas,onSelect);
  let disposed=false,selected="2d",status="2d",camera="broadcast",zoom=1,view=null,last=null,appearance=null;
  let mounting=false,generation=0,releaseTimer=null;
  const report=(mode,message="")=>{status=mode;onStatus?.(mode,message);};
  function flatVisible(){canvas.style.visibility="visible";host.hidden=true;host.dataset.active="false";}
  function releaseFlat(){
   if(!flat)return;
   flat.destroy?.();flat=null;
   // The wrapper has its own aspect ratio. Mount restores the full
   // drawing buffer before the next 2D paint, including context loss.
   canvas.width=canvas.height=1;
  }
  function loadedVisible(){
   host.hidden=false;host.dataset.active="true";canvas.style.visibility="hidden";
   releaseFlat();
  }
  flatVisible();
  let nextWaitingDraw=0;
  // A paused seek or forced refresh bypasses the renderer's normal
  // frame throttle. Retain just the latest sample until the fence clears.
  let redraw=null;
  function cancelRedraw(){
   if(redraw!==null)root.cancelAnimationFrame(redraw);
   redraw=null;
  }
  // Keeper reactions can cross a minute boundary, never halftime.
  // Reuse the surrounding shot window while this immutable replay is
  // active. A seek, streamed order or replacement report invalidates it.
  let contacts=null;
  function frameContact(s,model,clock){
   if(model.penalty?.staging)return null;
   const minute=model.minute,report=s.fixture.report,timeline=report.timeline;
   if(!contacts||contacts.minute!==minute||contacts.report!==report||
      contacts.timeline!==timeline||contacts.length!==timeline.length){
    const nearby=timeline.filter(e=>Math.abs(e.minute-minute)<=1&&(minute>45)===(e.minute>45));
    contacts={minute,report,timeline,length:timeline.length,nearby};
   }
   return keeperContact(s,minute,clock,model.ball?.scoop,model.ball?.claim,contacts.nearby);
  }
  function drawCurrent(force=false,opening3d=false){
   if(disposed||parked||!last)return;
   if(status==="waiting"&&!force){
    const now=performance.now();
    if(now<nextWaitingDraw)return;
    nextWaitingDraw=now+66;
   }
   const {s,model,clock}=last;
   root.ForzaStadium?.action?.(s,model);
   if(status==="3d"&&view){
    try{
     if((force||s.paused||s.finished||redraw!==null)&&root.requestAnimationFrame&&view.busy?.()){
      if(redraw===null)redraw=root.requestAnimationFrame(()=>{
       redraw=null;
       if(!disposed&&!parked&&status==="3d"&&view)drawCurrent(true);
      });
      return;
     }
     if(redraw!==null){cancelRedraw();force=true;}
     const save=frameContact(s,model,clock);
     view.draw(model,{medical:s.medicalScene,orderPending:!!s.orderPending,ownHome:s.ownHome,clock,save,ruling:!!s.ruling,decisionPhase:s.ruling&&!s.goalScene&&s.ruling.durationMs>0?Math.min(1,Math.max(0,s.ruling.elapsedMs/s.ruling.durationMs)):0,celebration:s.goalScene||null,paused:s.paused||s.finished,forceFrame:force});}
    catch(e){fallback(e);}
   }else if(!canvas.hidden){
    // A slow or skipped intro may need a temporary 2D frame. Do not
    // build a second full stadium while the 3D pitch is still loading.
    flatView()?.drawModel?.(s,model,opening3d||status==="loading"||status==="waiting");
   }
  }
  function cancelRelease(){
   if(releaseTimer!==null){root.clearTimeout(releaseTimer);releaseTimer=null;}
  }
  // A background tab may continue simulating without holding a WebGL surface.
  let parked=false,parkTimer=null;
  function cancelPark(){
   if(parkTimer!==null)root.clearTimeout(parkTimer);
   parkTimer=null;
  }
  // A frozen tab cannot run the delayed background cleanup.
  function freezePitch(){
   cancelPark();
   if(disposed||parked)return;
   parked=true;releaseView();releaseFlat();host.dataset.active="false";
  }
  function resumePitch(){
   if(disposed||!parked||root.document?.hidden)return;
   parked=false;
   if(selected==="3d"){report("loading","3D 경기장 복귀 중");activate();}
   else drawCurrent(true);
  }
  // Safari can enter the back-forward cache without a freeze event.
  root.addEventListener?.("pagehide",freezePitch);
  root.addEventListener?.("pageshow",resumePitch);
  root.document?.addEventListener?.("freeze",freezePitch);
  root.document?.addEventListener?.("resume",resumePitch);
  function visibility(){
   cancelPark();
   if(disposed)return;
   if(!root.document?.hidden){resumePitch();return;}
   // No reason to keep the hidden return cache alive when leaving 2D.
   if(selected==="2d"&&view)releaseView();
   if(selected==="3d"&&!parked){
    if(root.navigator?.locks?.request){freezePitch();return;}
    parkTimer=root.setTimeout(()=>{
     parkTimer=null;
     if(disposed||selected!=="3d"||!root.document?.hidden)return;
     freezePitch();
    },root.navigator?.maxTouchPoints>0||root.navigator?.deviceMemory<=4?2500:15000);

   }
  }
  root.document?.addEventListener?.("visibilitychange",visibility);
  let surface=null,retry=null;
  const peers=pitchChannel();
  let recovered=false,waitingForGPU=false,healthySince=null;
  // An exception while polling a sync object happens before drawCurrent's
  // try block. Do not let it escape the match's animation callback, which
  // would stop both the match clock and the renderer permanently.
  function busy(){
   try{return view?.busy?.()||false;}
   catch(error){
    fallback(Object.assign(Error("GPU 프레임 확인 실패"),{code:"PITCH_GPU_LOST",cause:error}));
    return true;
   }
  }
  function checkRecovery(){
   if(!recovered||!view?.metrics)return;
   const now=root.performance?.now?.();
   if(!Number.isFinite(now))return;
   healthySince??=now;
   // A second loss while rebuilding still falls back to the safe view.
   // Re-arm only after sustained, successful rendering on the new surface.
   if(now-healthySince>=30000&&view.metrics()?.rendered>=450){
    recovered=false;healthySince=null;
   }
  }
  function waitForSurface(delay,recovering=false){
   cancelRetry();
   flatVisible();
   if(status!=="waiting"||waitingForGPU!==recovering){
    waitingForGPU=recovering;
    report("waiting",recovering?"3D 화면을 복구하고 있습니다. 경기는 계속 진행됩니다.":"다른 경기에서 3D 사용 중 · 자리가 나면 자동으로 3D로 전환합니다.");
    drawCurrent(true);
   }
   retry=root.setTimeout(()=>{
    retry=null;
    if(disposed||parked||selected!=="3d"||view)return;
    if(root.document?.hidden){freezePitch();return;}
    activate();
   },delay);
  }
  if(peers)peers.onmessage=({data})=>{
   if(disposed||parked||selected!=="3d")return;
   if(data==="prepare"){
    releaseView();
    waitForSurface(30000);
   }else if(data==="ready"&&status==="waiting"&&!waitingForGPU)waitForSurface(3600);
  };
  function cancelRetry(){
   if(retry!==null)root.clearTimeout(retry);
   retry=null;
  }
  function dropSurface(){
   surface?.();surface=null;
  }
  function releaseView(){
   cancelRetry();
   cancelRedraw();
   cancelRelease();
   generation++;healthySince=null;
   const old=view;view=null;
   try{old?.destroy?.();}finally{if(!mounting)dropSurface();}
  }
  function fallback(error){
   if(disposed)return;
   // Loss while warming the pitch has no mounted view yet. Invalidate
   // the partial generation, drain its lock and retry once, just as in play.
   const retryable=(view||mounting)&&!recovered&&error?.code==="PITCH_GPU_LOST"&&!last?.s.finished;
   releaseView();
   if(selected!=="3d")return;
   if(retryable){
    recovered=true;
    // A confirmed context loss has already invalidated its GPU objects.
    // Let the event and cleanup settle, then rebuild once. A hung fence
    // on a still-live context needs the full driver cooldown.
    waitForSurface(error.contextLost===true?160:1800,true);
    return;
   }
   stopWatching?.();stopWatching=null;selected="2d";flatVisible();
   report("2d","3D 환경을 사용할 수 없어 2D로 전환했습니다.");
   if(root.console)console.warn("Career 3D renderer",error);drawCurrent(true);
  }
  // A rapid 3D → 2D → 3D switch may happen while the model is decoding.
  // Keep at most one mount in flight. If it acknowledged cancellation,
  // finish releasing that context before starting a replacement.
  async function activate(){
   if(mounting||parked||disposed||retry!==null)return;
   mounting=true;
   const serial=view?generation:++generation;
   let aborted=false;
   const cancelled=()=>aborted||=disposed||serial!==generation||selected!=="3d";
   try{
    if(!view){
     if(root.navigator?.locks?.request){
      // A permissions error is different from a busy surface.
      surface=await trySurface(root.navigator.locks).catch(()=>()=>{});
      if(cancelled())return;
      if(!surface){waitForSurface(1800);return;}
     }
     const renderer=await loadRenderer();
     if(cancelled())return;
     // Keep 2D visible while measuring the replacement. A hidden host
     // otherwise warms a 1×1 buffer and stretches it until the next resize.
     host.hidden=false;
     const result=await mountOne(renderer,host,{onSelect,colors:last?.model.colors,model:last?.model,cancelled,retrying:recovered,
      onError:error=>{if(!disposed&&serial===generation&&!aborted)fallback(error);}
     });
     if(cancelled()){result?.destroy?.();return;}
     if(!result)throw Error("3D 경기장을 준비할 수 없습니다.");
     view=result;
    }
    view.setCamera(camera);view.setZoom?.(zoom);loadedVisible();report("3d");drawCurrent(true);
   }catch(error){if(!cancelled())fallback(error);}
   finally{
    mounting=false;
    if(!view)dropSurface();
    if(aborted&&!disposed&&selected==="3d"&&!view&&retry===null)activate();
   }
  }
  function setMode(mode){
   if(disposed||!["2d","3d"].includes(mode)||selected===mode)return;
   cancelRedraw();selected=mode;cancelRetry();cancelRelease();cancelPark();parked=false;
   stopWatching?.();stopWatching=mode==="3d"?watchMatch(false):null;
   if(mode==="2d"){
    // Keep a brief return path for camera comparisons, then release the
    // hidden WebGL canvas, textures, rigs and listeners for a long 2D stay.
    if(surface&&view)releaseView();
    else if(view)releaseTimer=root.setTimeout(releaseView,root.navigator?.maxTouchPoints>0||root.navigator?.deviceMemory<=4||root.document?.wasDiscarded?1200:8000);
    flatVisible();report("2d");drawCurrent(true);return;
   }
   flat?.dropStadium?.();
   host.hidden=false;host.dataset.active="false";report("loading","3D 경기장 준비 중 · 경기는 계속 진행됩니다.");
   if(root.document?.hidden){parked=true;return;}
   activate();
  }
  return {
   setMode,setZoom(value){zoom=value;view?.setZoom?.(value);drawCurrent(true);},setCamera(value){camera=value;view?.setCamera(value);drawCurrent(true);},
   // Poll before advancing the live clock. Leave independent seeks,
   // redraws and paused frames on the normal display path below.
   readyForFrame(s){
    if(disposed||parked||status!=="3d"||!view)return true;
    // A failed poll can release the surface. Keep the fallback clock running.
    return !busy()||!view;
   },
   spatial(s,minute,progress,force=false,ready=false){
    if(disposed)return;
    // Calls outside the live loop still need to check the GPU fence.
    const stage=s.ruling?.stage,held=s.medicalScene||s.goalScene||s.ruling;
    if(!force&&!s.paused&&!s.finished&&status==="3d"&&last?.s===s&&last.frames===s.frames&&last.model.minute===minute&&last.report===s.fixture.report){
     if(recovered)checkRecovery();
     // A celebration changes elapsed time only. Hold the exact shot sample
     // while the display animates its own copy. VAR stage changes still
     // resample, as do a replacement report, tactics and a new minute.
     if(held&&last.held===held&&last.stage===stage&&last.progress===progress){
      if(ready||!busy())drawCurrent();
      return;
     }
     if(!held&&!last.held){
      // A ready GPU owns this presentation slot. Suppress duplicate
      // samples at a confirmed boundary, never throttle a moving ball.
      if(s.orderPending&&!s.penaltyScene&&!last.model.penalty&&last.progress===progress)return;
      if(!ready&&(s.orderPending||progress>0&&progress<1)&&busy())return;
     }
    }
    // The setup has its own clock. Keep its scratch samples local to this
    // controller, and drop them on release, replay or a change of scene.
    const setup=status==="3d"&&s.penaltyScene?.minute===minute?s.penaltyScene:null;
    const sample=setup&&(last?.setup===setup?last.sample:root.FIFOSPenalty?.createSampler?.(setup));
    const model=sample?sample():root.FIFOSPitch.spatialFrame(s,minute,progress,appearance);
    appearance??={colors:model.colors,venue:model.venue};
    // A tactical edit reuses every completed packet. Do not force an
    // extra GPU submission for the exact same live packet.
    const changed=last&&last.frames!==s.frames&&
     !(last.s===s&&last.model.minute===minute&&last.frames?.[minute-1]===s.frames?.[minute-1]&&s.frames?.[minute-1]);
    const clock=Math.max(0,viewClock(s,minute,progress)),refresh=force||!last||changed||last.model.minute!==minute&&last.clock===clock;
    const opening3d=!last&&s.matchView==="3d";
    last={s,model,clock,frames:s.frames,report:s.fixture.report,held,stage,progress,setup,sample};drawCurrent(refresh,opening3d);
   },
   show(s){if(selected!=="2d")setMode("2d");if(!disposed)flatView()?.show(s);},
   play(...args){return !disposed&&flatView()?.play(...args)||0;},
   replay(...args){return !disposed&&flatView()?.replay(...args)||0;},
   metrics(){return view?.metrics()||null;},
   destroy(){if(disposed)return;disposed=true;peers?.close();cancelPark();root.removeEventListener?.("pagehide",freezePitch);root.removeEventListener?.("pageshow",resumePitch);root.document?.removeEventListener?.("freeze",freezePitch);root.document?.removeEventListener?.("resume",resumePitch);root.document?.removeEventListener?.("visibilitychange",visibility);stopWatching?.();releaseView();releaseFlat();last=appearance=null;host.hidden=true;host.dataset.active="false";}
  };
 }
 root.FIFOSMatchDisplay={mount,preload,viewClock,keeperContact,watchMatch,initialView};
})(globalThis);

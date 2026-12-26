"use strict";
(function(root){
 // The only source of a match frame is FIFOSPitch.spatialFrame (the career
 // engine's fixed-step samples). Both presentations receive that same object.
 const script=root.document?.currentScript?.src;
 let modulePromise=null;
 function rendererModule(){if(!modulePromise)modulePromise=import(new URL("match-3d.mjs?v=athlete9-goal11-carry6-keeper8-duels9-transition10-attack11-finish12-skill13-crew14-touch15-fe15-series16-flow17",script).href).catch(e=>{modulePromise=null;throw e;});return modulePromise;}
 function preload(){return rendererModule().then(m=>m.preload());}
 // All timestamps are in the simulation's five-second units. The packets
 // at 45' and 90' can contain several extra minutes of actual movement.
 function viewClock(s,minute,progress){
  const span=m=>(s.frames?.[m-1]?.at(-1)?.step||root.FIFOSSpatial.STEPS)/root.FIFOSSpatial.STEPS;
  return minute-1+(minute>45?span(45)-1:0)+progress*(minute===45||minute===90?span(minute):1);
 }
 function keeperContact(s,minute,clock){
  let best=null;
  for(const e of s.fixture.report.timeline){
   if(e.type!=="save"||!e.keeperId||!e.end||!Number.isFinite(e.at)||Math.abs(e.minute-minute)>1||(minute>45)!==(e.minute>45))continue;
   const seconds=5*(clock-viewClock(s,e.minute,e.at));
   if(seconds<-(e.contact?.reaction??.76)||seconds>=1.58||best&&Math.abs(best.seconds)<=Math.abs(seconds))continue;
   best={event:e,seconds};
  }
  return best;
 }
 function mount(canvas,host,onSelect,onStatus,loadRenderer=rendererModule){
  const flat=root.FIFOSPitch.mount(canvas,onSelect);
  let disposed=false,selected="2d",status="2d",camera="broadcast",zoom=1,view=null,request=0,last=null,appearance=null;
  const report=(mode,message="")=>{status=mode;onStatus?.(mode,message);};
  function flatVisible(){canvas.style.visibility="visible";host.hidden=true;host.dataset.active="false";}
  function loadedVisible(){host.hidden=false;host.dataset.active="true";canvas.style.visibility="hidden";}
  flatVisible();
  function drawCurrent(force=false){
   if(disposed||!last)return;
   const {s,model,clock}=last;
   if(status==="3d"&&view){
    try{
     const save=keeperContact(s,model.minute,clock);
     view.draw(model,{ownHome:s.ownHome,clock,save,celebration:s.goalScene||null,paused:s.paused||s.finished,forceFrame:force});}
    catch(e){fallback(e);}
   }else flat?.drawModel?.(s,model);
  }
  function fallback(error){
   request++;view?.destroy?.();view=null;selected="2d";flatVisible();
   report("2d","3D 환경을 사용할 수 없어 2D로 전환했습니다.");
   if(root.console)console.warn("Career 3D renderer",error);drawCurrent(true);
  }
  function setMode(mode){
   if(disposed||!["2d","3d"].includes(mode)||selected===mode)return;
   selected=mode;const serial=++request;
   if(mode==="2d"){flatVisible();report("2d");drawCurrent(true);return;}
   // Never pause the match while the model or WebGL context is loading.
   host.hidden=false;host.dataset.active="false";report("loading","3D 경기장 준비 중 · 경기는 계속 진행됩니다.");
   const ready=view?Promise.resolve(view):loadRenderer().then(m=>{if(disposed||serial!==request)return null;return m.mount(host,{onSelect,onError:fallback,colors:last?.model.colors});});
   ready.then(result=>{
    if(!result)return;if(disposed||serial!==request){if(result!==view)result.destroy();return;}
    view=result;view.setCamera(camera);view.setZoom?.(zoom);loadedVisible();report("3d");drawCurrent(true);
   }).catch(e=>{if(!disposed&&serial===request)fallback(e);});
  }
  return {
   setMode,setZoom(value){zoom=value;view?.setZoom?.(value);drawCurrent(true);},setCamera(value){camera=value;view?.setCamera(value);drawCurrent(true);},
   spatial(s,minute,progress,force=false){
    if(disposed)return;const model=root.FIFOSPitch.spatialFrame(s,minute,progress,appearance);
    appearance??={colors:model.colors,venue:model.venue};
    const clock=Math.max(0,viewClock(s,minute,progress)),refresh=force||!last||last.frames!==s.frames||last.model.minute!==minute&&last.clock===clock;
    last={s,model,clock,frames:s.frames};drawCurrent(refresh);
   },
   show(s){if(selected!=="2d")setMode("2d");flat?.show(s);},
   play(...args){return flat?.play(...args)||0;},
   replay(...args){return flat?.replay(...args)||0;},
   metrics(){return view?.metrics()||null;},
   destroy(){disposed=true;request++;flat?.destroy?.();view?.destroy?.();view=null;last=null;host.hidden=true;}
  };
 }
 root.FIFOSMatchDisplay={mount,preload,viewClock,keeperContact};
})(globalThis);

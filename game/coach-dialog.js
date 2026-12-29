"use strict";
(function(root){
 // In-session presentation only: the original saved tour and action handlers
 // remain the single source of progression. Closing the popup never skips a step.
 const seen=new Map();
 function reset(c){if(c?.id)seen.delete(c.id);}
 function mount(app,c,portrait,tab){
  const guide=app.querySelector(".coach-guide.om-welcome");
  if(!guide||!c||typeof HTMLDialogElement==="undefined")return;
  const copy=guide.querySelector(".coach-guide-copy"),actions=guide.querySelector(".coach-guide-actions");
  if(!copy||!actions)return;
  const ops=guide.classList.contains("operations-guide"),step=ops?Number(guide.dataset.opsStep):Number(guide.dataset.coachTourIndex??c.welcomeTour?.step??0);
  const id=(ops?"ops":"welcome")+":"+step+":"+tab;
  const activeStep=ops?root.FIFOSOperationsGuide?.step(c):root.FIFOSOnboardingMissions?.tourStep(c);
  let viewed=seen.get(c.id);if(!viewed){viewed=new Set();seen.set(c.id,viewed);}
  const dialog=document.createElement("dialog");dialog.className="coach-tour-dialog";dialog.setAttribute("aria-labelledby","coach-tour-title");
  const title=copy.querySelector("h2");if(title)title.id="coach-tour-title";
  const dock=document.createElement("aside");dock.className="coach-tour-dock";dock.setAttribute("aria-label","수석 코치 안내 이어보기");
  const stepText=copy.querySelector("header>span")?.textContent||"구단 운영 안내";
  dock.innerHTML='<span class="coach-dock-person">'+portrait+'</span><span class="coach-dock-label"><b>수석 코치</b><small></small></span><button type="button" class="coach-dock-open" aria-haspopup="dialog">안내 이어보기</button>';
  dock.querySelector("small").textContent=stepText;
  const trigger=dock.querySelector("button");
  guide.before(dock,dialog);dialog.append(guide);
  const top=document.createElement("div");top.className="coach-tour-top";top.innerHTML='<span class="coach-tour-person">'+portrait+'</span><span class="coach-tour-tag">수석 코치</span><button type="button" class="coach-tour-close" aria-label="안내 닫고 현재 화면 보기">×</button>';
  guide.prepend(top);
  // A short speech bubble, with all detailed guide actions still handled by the game.
  copy.classList.add("coach-speech");
  const primary=actions.querySelector(".coach-guide-next");
  const scan=document.createElement("button");scan.type="button";scan.className="coach-tour-inspect";
  scan.textContent=!primary&&tab==="match"?"경기 시작 버튼 확인":"현재 화면 확인";
  if(!primary)scan.classList.add("coach-tour-main");
  const skip=actions.querySelector('[data-onboard-tour="done"],[data-ops-tour="skip"]');
  if(primary)actions.insertBefore(scan,primary);else actions.insertBefore(scan,skip||null);
  (primary&&!primary.disabled?primary:scan).setAttribute("autofocus","");
  function show(){
   if(!dialog.isConnected||dialog.open||document.querySelector("dialog[open]"))return false;
   dialog.showModal();viewed.add(id);dock.setAttribute("aria-hidden","true");return true;
  }
  function inspect(){
   dialog.close("inspect");
   const selectors=tab==="match"?'[data-action="simulate"]:enabled':tab==="lineup"?'[data-slot]':tab==="packs"?'[data-pack-open="starter"]:enabled':tab==="market"?'[data-scout-budget]:enabled':null;
   const target=selectors?app.querySelector(selectors):null;
   if(target){target.scrollIntoView({block:"nearest",behavior:"instant"});target.focus({preventScroll:true});}
   else trigger.focus({preventScroll:true});
  }
  trigger.addEventListener("click",show);scan.addEventListener("click",inspect);top.querySelector("button").addEventListener("click",inspect);
  dialog.addEventListener("close",()=>{dock.removeAttribute("aria-hidden");if(dialog.returnValue!=="inspect"&&dialog.returnValue!=="league"&&dialog.isConnected)trigger.focus({preventScroll:true});});
  dialog.addEventListener("cancel",()=>{dialog.returnValue="escape";});
  // Only open when arriving at the active step, not on every account/save refresh,
  // revisited old page or a live match. Wait for the club appointment animation.
  if(!viewed.has(id)&&(step===activeStep||tab==="overview")){
   let attempts=0;
   const tryOpen=()=>{
    if(!dialog.isConnected||viewed.has(id))return;
    if(app.querySelector(".appointment-handoff")||document.querySelector("dialog[open]")){if(++attempts<30)setTimeout(tryOpen,180);return;}
    show();
   };
   setTimeout(tryOpen,0);
  }
 }
 function closeForGuide(button){const dialog=button.closest?.("dialog.coach-tour-dialog[open]");if(dialog)dialog.close("league");}
 root.FIFOSCoachDialog={mount,reset,closeForGuide};
})(globalThis);

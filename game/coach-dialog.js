"use strict";
(function(root){
 // Presentation only. The career's saved guides still own progression and
 // every training, pack, contract and match action still requires a user click.
 const seen=new Map();
 const welcomeActions={
  club:["구단 정보 살펴보기",".club-hero, .club-profile, .club-overview, .club-book, .club-summary, .menu-club"],
  squad:["선수단 확인하기",".squad-board, .squad-stage, .squad-player, [data-player]"],
  market:["이적시장 살펴보기","[data-scout-budget]:enabled"],
  lineup:["선발 명단 확인하기","[data-slot]"],
  match:["경기 시작 버튼 확인","[data-action='simulate']:enabled"]
 };
 const operationActions={
  1:["선수 성장 확인하기","[data-growth-stat]:enabled, .growth-player.active, [data-growth-player]"],
  2:["선수 체력 확인하기",".training-condition-table, .fitness-table, .condition-table, .training-section[data-training-active='condition']"],
  3:["팀 훈련 확인하기","[data-week-train='recovery']:enabled, .weekly-training"],
  4:["선수팩 확인하기","[data-pack-open='starter']:enabled, .coach-pack-offer"],
  5:["영입 선수 검색하기","[data-scout-budget]:enabled"],
  6:welcomeActions.lineup,7:welcomeActions.match
 };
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
  // At home, the forward action opens the next relevant page. On the page
  // itself, the prominent action exposes that page's real control first.
  const onTask=tab!=="overview"&&step>0;
  const task=ops?(tab==="squad"||tab==="cards"?["선수 확인하기","[data-player], .squad-board, .card-grid"]:operationActions[step]):welcomeActions[tab];
  const dialog=document.createElement("dialog");dialog.className="coach-tour-dialog";dialog.setAttribute("aria-labelledby","coach-tour-title");
  const title=copy.querySelector("h2");if(title)title.id="coach-tour-title";
  const dock=document.createElement("aside");dock.className="coach-tour-dock";dock.setAttribute("aria-label","수석 코치 안내 이어보기");
  const stepText=copy.querySelector("header>span")?.textContent||"구단 운영 안내";
  dock.innerHTML='<button type="button" class="coach-dock-open" aria-haspopup="dialog" aria-label="수석 코치 안내 다시보기"><span class="coach-dock-person">'+portrait+'</span><span class="coach-dock-label"><b>수석 코치 안내</b><small></small></span></button><div class="coach-dock-actions"></div>';
  dock.querySelector("small").textContent=stepText.replace(/^경기 후 구단 운영 |^구단 운영 /,"");
  const trigger=dock.querySelector("button"),dockActions=dock.querySelector(".coach-dock-actions");
  guide.before(dock,dialog);dialog.append(guide);
  const top=document.createElement("div");top.className="coach-tour-top";top.innerHTML='<span class="coach-tour-person">'+portrait+'</span><div class="coach-tour-meta"><b>수석 코치</b><small></small></div><button type="button" class="coach-tour-close" aria-label="안내 닫고 현재 화면 보기">×</button>';
  top.querySelector("small").textContent=stepText;
  guide.prepend(top);
  copy.classList.add("coach-speech");
  const primary=actions.querySelector(".coach-guide-next");
  const nextLabel=primary?.textContent.trim()||"";
  const marker=document.createComment("coach-next-action");
  if(primary)primary.before(marker);
  const scan=document.createElement("button");scan.type="button";scan.className="coach-tour-inspect";
  scan.textContent=onTask?(task?.[0]||"현재 화면 확인"):"홈 확인하기";
  const inspectFirst=onTask||!primary;
  if(inspectFirst)scan.classList.add("coach-tour-main");else primary.classList.add("coach-next-primary");
  const skip=actions.querySelector('[data-onboard-tour="done"],[data-ops-tour="skip"]');
  if(skip){skip.textContent="안내 종료";actions.append(skip);}
  const skipMarket=actions.querySelector(".om-tour-skip[data-onboard-tour='lineup']");if(skipMarket)skipMarket.textContent="영입 생략";
  if(primary)actions.insertBefore(scan,primary);else actions.insertBefore(scan,skip||null);
  (inspectFirst||primary?.disabled?scan:primary).setAttribute("autofocus","");
  function placeNext(inDialog){
   if(!primary)return;
   if(inDialog){
    marker.after(primary);primary.classList.remove("coach-dock-next");
    primary.textContent=inspectFirst?"다음: "+nextLabel:nextLabel;
   }else{
    dockActions.append(primary);primary.classList.add("coach-dock-next");
    primary.textContent=nextLabel;
   }
  }
  // Use the original button node, not a duplicate or synthetic action.
  // It stays available on the page after inspection, including after renders.
  function show(){
   if(!dialog.isConnected||dialog.open||document.querySelector("dialog[open]"))return false;
   placeNext(true);dialog.returnValue="";dialog.showModal();viewed.add(id);
   dock.setAttribute("aria-hidden","true");return true;
  }
  function expose(){
   dock.removeAttribute("aria-hidden");placeNext(false);
  }
  function inspect(){
   dialog.close("inspect");expose();
   let target=null;
   if(onTask&&task?.[1])for(const selector of task[1].split(",")){
    target=app.querySelector(selector.trim());if(target)break;
   }
   if(target){
    if(!target.matches("button,input,select,a,textarea,summary,[tabindex]"))target.setAttribute("tabindex","-1");
    target.scrollIntoView({block:"center",behavior:"instant"});target.focus({preventScroll:true});
   }else trigger.focus({preventScroll:true});
  }
  trigger.addEventListener("click",show);scan.addEventListener("click",inspect);top.querySelector("button").addEventListener("click",inspect);
  dialog.addEventListener("close",()=>{if(!dialog.isConnected)return;expose();if(dialog.returnValue!=="inspect"&&dialog.returnValue!=="league")trigger.focus({preventScroll:true});});
  dialog.addEventListener("cancel",()=>{dialog.returnValue="escape";});
  expose();
  // Wait for appointment, result, pack and other native dialogs. Never stack
  // coach popups or repeat the same stage just because account data refreshed.
  if(!viewed.has(id)&&(step===activeStep||tab==="overview")){
   const tryOpen=()=>{
    if(!dialog.isConnected||viewed.has(id))return;
    if(app.querySelector(".appointment-handoff")||document.querySelector("dialog[open]")){setTimeout(tryOpen,250);return;}
    show();
   };
   setTimeout(tryOpen,0);
  }
 }
 function closeForGuide(button){const dialog=button.closest?.("dialog.coach-tour-dialog[open]");if(dialog)dialog.close("league");}
 root.FIFOSCoachDialog={mount,reset,closeForGuide};
})(globalThis);

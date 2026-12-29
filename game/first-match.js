// One guide per career; the settings action resets only onboarding progress.
(() => {
 "use strict";
 const app=document.getElementById("game-app"),settings=document.getElementById("game-settings"),help=settings?.querySelector("nav");
 if(!app||!help||typeof state==="undefined")return;
 const replay=document.createElement("button");
 replay.type="button";replay.className="first-match-replay";replay.hidden=true;
 replay.innerHTML="수석 코치 안내<small>첫 경기 전 다시 보기</small>";
 help.prepend(replay);
 replay.onclick=()=>{
  if(state.page!=="dashboard"||!state.career)return;
  const c=state.career,M=window.FIFOSOnboardingMissions;
  if(!M||c.completedSeason)return;
  if(state.lineupDirty){settings.close();return opsNote("선발 명단을 먼저 저장하거나 취소하세요.");}
  try{
   const next=M.facts(c).match?window.FIFOSOperationsGuide.restart(c):M.restartTour(c);if(next===c)return;core.update(careerStorage(),c,next);
   state.career=next;readSaves();state.tab="overview";state.reportRound=null;
   settings.close();render();app.querySelector(".coach-guide")?.scrollIntoView({block:"nearest"});
  }catch(error){settings.close();opsNote(error.message||"안내 저장 실패");}
 };
 new MutationObserver(()=>{
  const c=state.career;
  replay.hidden=state.page!=="dashboard"||!c||c.completedSeason;
  replay.innerHTML="수석 코치 안내<small>"+(c&&window.FIFOSOnboardingMissions?.facts(c).match?"경기 후 구단 운영 다시 보기":"첫 경기 전 다시 보기")+"</small>";
 }).observe(app,{childList:true});
})();

"use strict";
(function(root){
 // The first-week guide is a separate, career-scoped receipt. It never grants
 // rewards, spends currency, modifies a player, or blocks normal navigation.
 const END=8;
 const steps=[
  {tab:"overview",name:"경기 정산",title:"첫 경기 완료",copy:"성장과 체력을 점검하거나 바로 다음 경기를 진행하세요.",next:"선수 성장 확인"},
  {tab:"training",section:"stats",name:"선수 성장",title:"성장 포인트",copy:"포인트가 있다면 능력치 옆 + 버튼으로 배분하세요.",next:"체력 확인"},
  {tab:"training",section:"condition",name:"체력 관리",title:"선수 체력",copy:"체력이 낮은 선수는 휴식이나 교체 출전을 고려하세요.",next:"팀 훈련 확인"},
  {tab:"training",section:"team",name:"팀 훈련",title:"팀 훈련",copy:"전술 훈련 또는 회복 훈련을 선택할 수 있습니다.",next:"기본 선수팩 보기"},
  {tab:"packs",name:"선수팩",title:"기본 선수팩 (선택)",copy:"원한다면 50팩 1개를 열어 선수를 만나보세요.",next:"이적시장 확인"},
  {tab:"market",name:"선수 영입",title:"선수 보강 (선택)",copy:"예산과 연봉을 확인한 뒤 필요한 선수만 영입하세요.",next:"선발 확인"},
  {tab:"lineup",name:"선발 점검",title:"다음 경기 선발",copy:"체력과 포지션을 보고 선발을 점검하세요.",next:"경기 준비"},
  {tab:"match",name:"다음 경기",title:"다음 경기 준비",copy:"준비가 끝났다면 경기 시작을 누르세요.",next:"안내 마치기"}
 ];
 const valid=c=>c?.postMatchTour?.version===1&&Number.isInteger(c.postMatchTour.step)&&c.postMatchTour.step>=0&&c.postMatchTour.step<=END;
 function step(c){return valid(c)&&!c.completedSeason&&c.postMatchTour.step<END?c.postMatchTour.step:null;}
 function played(c){return !!root.FIFOSOnboardingMissions?.facts(c)?.match;}
 function afterMatch(before,next){
  // Only a first match of an opted-in career starts this guide. Complete it
  // after the next match if the user reached the final preparation step.
  if(!before||!next||!played(next))return next;
  if(step(before)===END-1)return {...next,postMatchTour:{...before.postMatchTour,step:END}};
  if(played(before)||valid(before)||!before.welcomeTour||before.welcomeTour.version!==2||before.welcomeTour.step>=6)return next;
  return {...next,welcomeTour:{version:2,step:6},postMatchTour:{version:1,step:0}};
 }
 function restart(c){if(!played(c)||c.completedSeason)return c;return {...c,postMatchTour:{...c.postMatchTour,version:1,step:0}};}
 function move(c,target){
  const current=step(c);
  if(current===null||!Number.isInteger(target)||target!==current&&target!==current+1)return c;
  if(target===current)return c;
  return {...c,postMatchTour:{...c.postMatchTour,step:target}};
 }
 function dismiss(c){return step(c)===null?c:{...c,postMatchTour:{...c.postMatchTour,step:END}};}
 function destination(n){return steps[n]||null;}
 function onPage(n,tab,section){
  const d=steps[n];
  return !!d&&(tab===d.tab&&(!d.section||d.section===section)||tab==="squad"&&[4,5].includes(n)||tab==="cards"&&n===4);
 }
 function packAllowed(c){return step(c)===4;}
 function drawAllowed(c){return packAllowed(c)&&!c.postMatchTour.packOpened;}
 function context(c,n,team){
  if(n===1&&root.FIFOSGrowth&&team?.players?.length){
   try{const G=root.FIFOSGrowth,log=G.ledger(c),pt=team.players.reduce((sum,p)=>sum+G.info(c,p.id,log).points,0);return pt>0?"현재 배분 가능한 포인트 "+pt+" PT":"현재 배분 가능한 포인트 없음 · 다음 경기에서 성장하세요.";}catch{}
  }
  if(n===2&&team?.players?.length&&root.FIFOSFitness){
   const F=root.FIFOSFitness,players=team.players;return "평균 체력 "+Math.round(players.reduce((a,p)=>a+F.value(c.fitness,p.id),0)/players.length)+" / 100 · 체력 80 미만 "+players.filter(p=>F.value(c.fitness,p.id)<80).length+"명";
  }
  if(n===3&&c.weeklyTraining?.last?.season===c.season&&c.weeklyTraining.last.round===c.round)return "이번 라운드 훈련 완료";
  if(n===5&&root.FIFOSEnhancement){try{return "현재 영입 예산 "+Math.max(0,root.FIFOSEnhancement.ledger(c).balance).toLocaleString("ko-KR")+" EP";}catch{}}
  if(n===4&&c.postMatchTour.packOpened)return "기본 선수팩 개봉 완료 · 선수 보관함에서 확인하세요.";
  if(n===4&&root.FIFOSPlayerPacks){const P=root.FIFOSPlayerPacks;return "보유 티켓 "+Math.max(0,P.earned(c).total-(c.specialPacks?.spent||0))+"장 · 기본 50팩 1장";}
  return "";
 }
 const safe=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[x]);
 // Keep the existing stage and pack entitlement rules unchanged. This is
 // an optional inline suggestion, not a modal tour or an extra requirement.
 function view(c,tab,section,team,dirty=false,notice=""){
  const n=step(c);if(n===null)return "";
  const d=steps[n],current=onPage(n,tab,section),resume=!current;
  if(resume&&tab!=="overview")return "";
  const trained=current&&n===3&&c.weeklyTraining?.last?.season===c.season&&c.weeklyTraining.last.round===c.round;
  const opened=!!c.postMatchTour.packOpened;
  const status=n===0?context(c,1,team):context(c,n,team);
  const title=trained?"팀 훈련 완료":n===4&&opened?"기본 선수팩 개봉 완료":d.title;
  const copy=dirty?"변경한 선발을 저장하거나 취소하세요.":trained?"다음 경기를 준비해도 됩니다.":n===4&&opened?"획득한 선수는 보관함에서 확인하세요.":n===4&&["squad","cards"].includes(tab)?"기존 선수단으로도 경기를 진행할 수 있습니다.":resume?"필요하면 "+d.name+" 메뉴를 확인하세요.":d.copy;
  const action=resume?n:n+1,label=resume?d.name+" 보기":d.next;
  // On the final match step the fixture's real 경기 시작 button is the
  // action, so do not add another forward button.
  const next=n===7?"":'<button type="button" class="om-claim coach-guide-next" data-ops-tour="'+action+'" '+(dirty?"disabled":"")+'>'+label+'</button>';
  return '<section class="hub-panel om-welcome coach-guide coach-compact operations-guide" aria-label="수석 코치 안내" data-ops-step="'+n+'"><div class="coach-guide-copy"><header><strong>수석 코치</strong></header><h2>'+title+'</h2><p>'+copy+'</p>'+(status?'<p class="ops-guide-status">'+safe(status)+'</p>':"")+'</div><div class="coach-guide-actions">'+next+'<button type="button" class="om-tour-skip" data-ops-tour="skip">안내 닫기</button></div></section>';
 }

 root.FIFOSOperationsGuide={END,steps,step,afterMatch,restart,move,dismiss,destination,onPage,packAllowed,drawAllowed,view};
})(globalThis);

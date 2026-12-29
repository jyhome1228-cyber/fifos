"use strict";
(function(root){
 // The first-week guide is a separate, career-scoped receipt. It never grants
 // rewards, spends currency, modifies a player, or blocks normal navigation.
 const END=8;
 const steps=[
  {tab:"overview",name:"경기 정산",title:"첫 경기를 마쳤습니다!",copy:"감독님, 첫 경기 수고하셨습니다. 이제 선수들을 점검하고 다음 경기를 준비해 볼까요?",next:"선수 성장 확인"},
  {tab:"training",section:"stats",name:"선수 성장",title:"선수의 성장 가능성을 확인하세요",copy:"선수별 출전 기록과 성장 포인트(PT)를 확인하세요. 포인트가 생기면 능력치 옆 + 버튼을 눌러 배분할 수 있습니다.",next:"체력 관리"},
  {tab:"training",section:"condition",name:"체력 관리",title:"지친 선수부터 점검해 주세요",copy:"체력이 낮거나 출전할 수 없는 선수를 확인하세요. 회복이 필요하면 팀 훈련에서 관리할 수 있습니다.",next:"팀 훈련"},
  {tab:"training",section:"team",name:"팀 훈련",title:"이번 매치위크의 훈련을 정하세요",copy:"전술 훈련으로 숙련도를 높이거나, 회복 훈련으로 체력을 채울 수 있습니다. 이번 라운드에 한 번 선택해 보세요.",next:"선수팩 개봉 안내"},
  {tab:"packs",name:"선수팩",title:"선수팩으로 새 선수를 만나보세요",copy:"기본 50팩을 열어 새 선수를 만나보세요. 획득한 카드는 보관하거나 선수단에 등록할 수 있습니다. 개봉은 선택입니다.",next:"이적시장 확인"},
  {tab:"market",name:"선수 영입",title:"필요한 선수를 찾아볼까요?",copy:"보유 EP 이내 버튼으로 예산에 맞는 선수를 찾아보세요. 원하는 선수의 이적료와 연봉을 검토한 뒤 영입할 수 있습니다.",next:"다음 경기 선발 확인"},
  {tab:"lineup",name:"선발 점검",title:"다음 경기의 선발을 점검하세요",copy:"새로 영입한 선수와 체력이 좋은 선수를 배치해 보세요. 명단을 변경했다면 저장한 뒤 경기를 준비하세요.",next:"다음 경기 준비"},
  {tab:"match",name:"다음 경기",title:"이제 감독님의 두 번째 경기입니다",copy:"다음 경기를 준비할 차례입니다. 상대 팀을 확인하고 경기를 시작하세요. 앞으로도 경기 후 관리와 경기 준비를 반복하면 됩니다.",next:"안내 마치기"}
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
 function view(c,tab,section,team,dirty=false,notice=""){
  const n=step(c);if(n===null)return "";
  const d=steps[n],current=onPage(n,tab,section),resume=!current;
  // The home screen always offers a resume path. If the user navigated
  // elsewhere, don't hijack that screen; squad registration is the exception.
  if(resume&&tab!=="overview")return "";
  const trained=current&&n===3&&c.weeklyTraining?.last?.season===c.season&&c.weeklyTraining.last.round===c.round;
  const registered=tab==="squad"&&String(notice).includes("등록 완료"),signed=tab==="squad"&&String(notice).includes("영입 완료");
  const opened=!!c.postMatchTour.packOpened;
  const status=current?(n===4&&opened?"기본 선수팩 개봉 완료":context(c,n,team)):"";
  const title=trained?"이번 훈련을 마쳤습니다":current&&n===4&&(opened||registered)?"새 선수를 확인해 주세요":current&&n===5&&tab==="squad"?(signed?"영입한 선수를 확인하세요":"선수단을 점검하세요"):d.title;
  const copy=resume?"감독님, 남은 구단 운영 안내를 이어서 확인해 보세요.":trained?"선택한 훈련이 선수단에 적용되었습니다. 다음은 선수팩으로 전력을 보강할 차례입니다.":n===4&&tab==="squad"?(registered?"새 선수가 예비 명단에 등록되었습니다. 다음 경기에서 선발 또는 후보로 배치해 보세요.":opened?"획득한 선수는 예비 명단에서 확인할 수 있습니다. 원한다면 계속 구단을 보강해 보세요.":"선수단을 먼저 확인해도 좋습니다. 선수팩 개봉은 선택입니다."):n===4&&tab==="cards"?"선수 보관함에서 획득한 카드를 확인하세요. 원하는 선수는 선수단에 등록할 수 있습니다.":n===5&&tab==="squad"?(signed?"새 선수가 예비 명단에 추가되었습니다. 다음 경기에서 어떻게 활용할지 정해 볼까요?":"영입한 선수가 있다면 예비 명단에서 확인하세요. 기존 선수단으로도 경기를 진행할 수 있습니다."):n===4&&opened?"첫 선수팩을 개봉했습니다. 새 선수는 보관함이나 선수단에서 확인할 수 있어요.":d.copy;
  const action=resume?n:n+1,label=resume?d.name+" 이어보기":d.next;
  return '<section class="hub-panel om-welcome coach-guide operations-guide" aria-label="수석 코치 구단 운영 안내" data-ops-step="'+n+'"><div class="coach-guide-copy"><header><strong>수석 코치</strong><span>경기 후 구단 운영 '+(n+1)+' / '+END+' · '+d.name+'</span></header><h2>'+title+'</h2><p>'+copy+'</p>'+(status?'<p class="ops-guide-status">'+safe(status)+'</p>':"")+'</div><div class="coach-guide-actions"><button type="button" class="om-claim coach-guide-next" data-ops-tour="'+action+'" '+(dirty?"disabled":"")+'>'+label+'</button><button type="button" class="om-tour-skip" data-ops-tour="skip">안내 건너뛰기</button></div></section>';
 }
 root.FIFOSOperationsGuide={END,steps,step,afterMatch,restart,move,dismiss,destination,onPage,packAllowed,drawAllowed,view};
})(globalThis);

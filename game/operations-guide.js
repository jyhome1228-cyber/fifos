"use strict";
(function(root){
 // The first-week guide is a separate, career-scoped receipt. It never grants
 // rewards, spends currency, modifies a player, or blocks normal navigation.
 const END=8;
 const steps=[
  {tab:"overview",name:"경기 정산",title:"첫 경기를 마쳤습니다!",copy:"감독님, 경기 결과와 평점, 정산된 EP를 확인하셨나요? 이제 다음 경기를 준비하며 선수단을 관리해 볼 차례입니다.",next:"선수 성장 확인"},
  {tab:"training",section:"stats",name:"선수 성장",title:"선수의 성장 가능성을 확인하세요",copy:"출전 기록과 성장 포인트(PT)를 확인하세요. 사용 가능한 PT가 있으면 능력치 옆 + 버튼으로 배분할 수 있습니다. 포인트가 없다면 경기를 더 뛰며 모으면 됩니다.",next:"체력 관리"},
  {tab:"training",section:"condition",name:"체력 관리",title:"지친 선수부터 점검해 주세요",copy:"체력이 낮거나 부상·징계로 출전할 수 없는 선수를 확인하세요. 다음 경기에서 후보 선수와 교체하거나 회복 훈련을 선택할 수 있습니다.",next:"팀 훈련"},
  {tab:"training",section:"team",name:"팀 훈련",title:"이번 매치위크의 훈련을 정하세요",copy:"팀 조직, 빌드업, 압박, 개인 역할 훈련은 숙련도를 올리지만 체력을 사용합니다. 체력이 낮다면 회복 훈련을 선택하세요. 한 라운드에 한 번만 적용됩니다.",next:"선수팩 개봉 안내"},
  {tab:"packs",name:"선수팩",title:"선수팩으로 새 선수를 만나보세요",copy:"아래 기본 50팩 개봉 버튼으로 선수팩을 체험해 볼 수 있습니다. 카드 획득 후 보관하거나 선수단에 등록하세요. 개봉은 선택이며 티켓이 부족해도 계속 진행할 수 있습니다.",next:"이적시장 확인"},
  {tab:"market",name:"선수 영입",title:"필요한 선수를 찾아볼까요?",copy:"보유 EP 이내 버튼으로 예산에 맞는 선수를 찾고 포지션과 능력치를 비교하세요. 영입 제안 후 상대 구단과 합의하고 계약 기간과 연봉을 확인해야 등록됩니다. EP를 무리하게 쓰지 않아도 됩니다.",next:"다음 경기 선발 확인"},
  {tab:"lineup",name:"선발 점검",title:"다음 경기의 선발을 점검하세요",copy:"새로 등록한 선수와 체력이 좋은 선수를 선발 또는 후보에 배치하세요. 변경했다면 명단을 저장해 주세요. 기존 선발로 계속 진행해도 됩니다.",next:"다음 경기 준비"},
  {tab:"match",name:"다음 경기",title:"이제 감독님의 두 번째 경기입니다",copy:"상대와 경기 일정을 확인한 뒤 경기 시작을 눌러 주세요. 앞으로도 경기 → 성장·체력 → 훈련·선수 보강 → 다음 경기 순서로 구단을 운영하면 됩니다.",next:"안내 마치기"}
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
 function view(c,tab,section,team,dirty=false){
  const n=step(c);if(n===null)return "";
  const d=steps[n],current=onPage(n,tab,section),resume=!current;
  // The home screen always offers a resume path. If the user navigated
  // elsewhere, don't hijack that screen; squad registration is the exception.
  if(resume&&tab!=="overview")return "";
  const status=current?context(c,n,team):"";
  const copy=resume?"감독님, 남은 구단 운영 안내를 이어서 확인해 보세요.":d.copy;
  const action=resume?n:n+1,label=resume?d.name+" 이어보기":d.next;
  return '<section class="hub-panel om-welcome coach-guide operations-guide" aria-label="수석 코치 구단 운영 안내" data-ops-step="'+n+'"><div class="coach-guide-copy"><header><strong>수석 코치</strong><span>경기 후 구단 운영 '+(n+1)+' / '+END+' · '+d.name+'</span></header><h2>'+d.title+'</h2><p>'+copy+'</p>'+(status?'<p class="ops-guide-status">'+safe(status)+'</p>':"")+(n===4&&tab==="squad"?'<p>등록한 선수는 예비 명단에서 확인할 수 있습니다.</p>':"")+'</div><div class="coach-guide-actions"><button type="button" class="om-claim coach-guide-next" data-ops-tour="'+action+'" '+(dirty?"disabled":"")+'>'+label+'</button><button type="button" class="om-tour-skip" data-ops-tour="skip">안내 건너뛰기</button></div></section>';
 }
 root.FIFOSOperationsGuide={END,steps,step,afterMatch,restart,move,dismiss,destination,onPage,packAllowed,drawAllowed,view};
})(globalThis);

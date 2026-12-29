"use strict";
(function(root){
 const esc=v=>String(v??"—").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[x]);
 const finite=Number.isFinite,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),list=x=>Array.isArray(x)?x:[],signed=n=>n>0?"+"+n:String(n),fmt=n=>finite(n)?Math.round(n).toLocaleString("ko-KR"):"—";
 const weights=[["성장 여유",60],["육성 연령",15],["학습 특성",15],["부상 내구성",10]];
 function traitFactors(p){
  const T=root.FIFOSPlayerTraits,known=!!T?.entries(p)?.length;
  return {known,learning:known?T.learning(p):1,injury:known?T.injury(p):1};
 }
 function priorReport(r){return !!r&&finite(r.low)&&finite(r.high)&&r.low<=r.high&&(r.status==="complete"||r.status==="pending"&&r.stage===2);}
 function score(p,base,target,f=traitFactors(p)){
  if(!finite(base)||!finite(target)||!finite(p?.age)||p.age<=0)return null;
  const gap=Math.max(0,target-base),age=p.age<=21?15:p.age<=24?12:p.age<=27?7:p.age<=30?3:0;
  // A finished development target is not a reason to consume a limited training slot.
  const values=[Math.round(clamp(gap/15,0,1)*60),age,Math.round(clamp((f.learning-.90)/.22,0,1)*15),Math.round(clamp((1.35-f.injury)/.53,0,1)*10)];
  return {gap,parts:weights.map(([label,max],i)=>({label,max,value:values[i]})),index:gap>0?values.reduce((n,v)=>n+v,0):0};
 }
 function marketRank(p,report){
  if(!priorReport(report))return null;
  return score(p,p.overall,report.low)?.index??null;
 }
 const positionStats={GK:["reflexes","diving","handling","positioning","kicking"],CB:["defending","physical","pace","passing"],LB:["defending","pace","stamina","passing"],RB:["defending","pace","stamina","passing"],LWB:["stamina","pace","passing","defending"],RWB:["stamina","pace","passing","defending"],CDM:["defending","passing","physical","stamina"],CM:["passing","stamina","dribbling","defending"],CAM:["passing","dribbling","shooting"],LM:["pace","passing","dribbling","stamina"],RM:["pace","passing","dribbling","stamina"],LW:["dribbling","pace","shooting","passing"],RW:["dribbling","pace","shooting","passing"],CF:["shooting","dribbling","passing"],ST:["shooting","pace","physical","dribbling"]};
 function focusKey(p){return (positionStats[p.position]||["passing","physical","stamina"]).filter(k=>finite(p.stats?.[k])&&p.stats[k]<109).sort((a,b)=>p.stats[a]-p.stats[b])[0]||null;}
 function actual(c,p){
  const d=root.FORZAPlayerJourney?.read(c,p);if(!d)return null;
  const sections=d.sections||[],sum=k=>sections.reduce((n,s)=>n+(finite(s[k])?s[k]:0),0),ratingN=sum("rated");
  const rows=list(d.training),sessionCount=rows.filter(x=>x.trained).length,pt=rows.reduce((n,x)=>n+(finite(x.matchPT)?x.matchPT:0)+(finite(x.trainingPT)?x.trainingPT:0),0);
  return {played:sum("played"),covered:sum("covered"),apps:sum("appearances"),minutes:sum("minutes"),ratingN,rating:ratingN?sum("ratingSum")/ratingN:null,rows:rows.length,sessionCount,pt,injuries:sections.reduce((n,s)=>n+list(s.injuries).length,0),injuryCovered:sum("injuryCovered")};
 }
 function analyze(c,t,p,options={}){
  if(!c?.clubId||!t?.id||!p?.id||!list(t.players).some(x=>x.id===p.id))return null;
  const own=t.id===c.clubId,D=root.FIFOSDevelopment,factors=traitFactors(p);
  const report=own?null:D?.read(c).reports[p.id],observed=priorReport(report);
  const base=own?D?.trainingRating(c,p):p.overall,target=own?D?.potential(p):observed?report.low:null,high=own?target:observed?report.high:null;
  const evaluation=score(p,base,target,factors);
  const peers=list(options.ownTeam?.players|| (own?t.players:[])).filter(x=>x.id!==p.id&&x.position===p.position&&finite(x.overall)).sort((a,b)=>b.overall-a.overall||String(a.id).localeCompare(String(b.id)));
  const peer=peers[0]||null,delta=peer&&finite(p.overall)?p.overall-peer.overall:null;
  const q=own?null:options.quote,fee=finite(q?.price)&&q.price>=0?q.price:null,budget=finite(options.balance)?options.balance:null,shortfall=fee!==null&&budget!==null?Math.max(0,fee-budget):null;
  const state=own?c.discipline?.[p.id]||{}:{},fitness=own?root.FIFOSFitness?.value(c.fitness,p.id):null,growth=own?D?.growthReport(c,p):null;
  const records=own?actual(c,p):null;
  const form=records?.ratingN>=3?(records.rating>=7?"최근 평점 양호 · 기용 검토":records.rating<6.5?"최근 평점 보완 · 역할 재점검":"최근 평점 보통 · 출전 기회 검토"):records?.played>=3&&records.apps<3?"출전 표본 확보 우선":"평점 3경기 미만 · 판단 보류";
  const recommendation=own?(state.injury>0?"재활·복귀 우선":state.contractExpired?"계약 상태 확인":finite(fitness)&&fitness<60?"체력 회복 우선":evaluation?.gap===0?"집중 성장 목표 달성":evaluation?"육성 후보 비교":"육성 자료 확인"):(q?.unavailable?"현재 영입 제한":q==null?"영입 조건 확인":shortfall>0?"예산 확보 후 검토":!observed?"스카우팅 우선":evaluation?.gap===0?"즉시전력 여부 검토":"육성·전력 보강 검토");
  return {own,base,target,high,observed,report,evaluation,factors,peer,delta,fee,budget,shortfall,unavailable:!!q?.unavailable,recommendation,fitness,injury:state.injury||0,growth,records,form,key:focusKey(p)};
 }
 function meters(e){
  if(!e)return '<p class="value-empty">관찰 보고서 확보 후 육성우선지수를 산출합니다.</p>';
  if(e.gap===0)return '<p class="value-empty">보수적 성장 여유가 0입니다. 집중 성장 순위는 0점이며 즉시전력으로 평가하세요.</p>';
  return '<div class="value-bars">'+e.parts.map(x=>'<div><span>'+esc(x.label)+'</span><i aria-hidden="true"><em style="width:'+Math.round(x.value/x.max*100)+'%"></em></i><b>'+x.value+' / '+x.max+'</b></div>').join("")+'</div>';
 }
 const metric=(name,val)=>'<div><span>'+esc(name)+'</span><b>'+esc(val)+'</b></div>';
 function render(c,t,p,options={}){
  const a=analyze(c,t,p,options);if(!a)return "";
  const e=a.evaluation,scoreText=e?e.index+" / 100":"미확인",range=finite(a.target)?a.own?String(a.target):a.target+"–"+a.high:"미확인";
  const evidence=a.own?"내 구단 기존 육성 기준":a.observed?(a.report.status==="pending"?"기존 1차 보고서 · 정밀 관찰 중":a.report.stage===2?"정밀 관찰 완료":"1차 관찰 완료"):"잠재력 미확인";
  const trait=a.factors.known?metric("특성 학습 배율",a.factors.learning.toFixed(2)+"×")+metric("특성 부상 위험",a.factors.injury.toFixed(2)+"×"):metric("특성 학습 배율","미등록")+metric("특성 부상 위험","미등록");
  const peer=a.peer?'<div class="value-peer"><span>'+esc(a.own?"동일 포지션 동료":"내 구단 동일 포지션 최고 선수")+'</span><b>'+esc(a.peer.nameKo||a.peer.name||a.peer.id)+' · OVR '+esc(a.peer.overall)+'</b><span>현재 선수 OVR 차이 '+esc(finite(a.delta)?signed(a.delta):"—")+'</span></div>':'<p class="value-empty">같은 포지션의 비교 대상이 없습니다.</p>';
  const budget=a.own?"":'<section><h4>이적 조건 및 전력 비교</h4><div class="value-metrics">'+metric("희망 이적료",a.fee===null?"미확인":fmt(a.fee)+" EP")+metric("보유 EP",a.budget===null?"미확인":fmt(a.budget)+" EP")+metric("이적료 상태",a.unavailable?"영입 제한":a.shortfall===null?"미확인":a.shortfall>0?fmt(a.shortfall)+" EP 부족":"예산 이내")+'</div>'+peer+'<p class="value-hint">이적료는 현재 구단 희망가입니다. 연봉·협상 조건은 기존 이적 제안에서 별도 확인합니다.</p></section>';
  const r=a.records,g=a.growth,history=a.own?'<section><h4>실제 경기·훈련 확인</h4><div class="value-metrics">'+metric("출전 / 시간",r?r.apps+"경기 · "+r.minutes+"분"+(r.covered<r.played?"*":""):"미확인")+metric("평균 평점",r?.ratingN?r.rating.toFixed(2)+" · "+r.ratingN+"경기":"기록 없음")+metric("최근 성장 정산",r?.rows?r.pt+" PT · "+r.rows+"건":"기록 없음")+metric("집중 훈련 참여",r?.rows?r.sessionCount+" / "+r.rows+"건":"기록 없음")+metric("현재 성장 효율",g?.rate&&finite(g.rate.rate)?Math.round(g.rate.rate*100)+"%":"미확인")+metric("현재 체력",finite(a.fitness)?Math.round(a.fitness)+" / 100":"미확인")+metric("확인된 경기 부상",r?r.injuries+"건"+(r.injuryCovered<r.played?"*":""):"미확인")+metric("현재 부상",a.injury>0?a.injury+"경기 결장":"없음")+'</div>'+peer+'<p class="value-form">'+esc(a.form)+'</p><p class="value-hint">평점 3경기 이상 기준: 7.0 이상 양호, 6.5 미만 보완 검토. * 보고서가 없는 경기는 미집계. 실제 출전·훈련 기록은 참고 근거이며 지수의 잠재력 예측으로 환산하지 않습니다.</p></section>':'<section><h4>관찰 근거</h4><p class="value-hint">타 구단의 실제 훈련·부상 이력과 출전 평점은 확보하지 않았습니다. 능력치 탭의 스카우팅 의뢰로 잠재력 범위를 확인하세요.</p></section>';
  const focus=a.key&&e?.gap>0?(a.own&&a.injury>0?"부상 회복 후 "+(options.statName?.(a.key)||a.key):(options.statName?.(a.key)||a.key)+" 보완 훈련"):"성장 목표 및 출전 관리 검토";
  return '<section class="fe-player-value" aria-label="육성·영입 분석"><header><div><h3>'+(a.own?"육성 가치 분석":"영입·육성 가치 분석")+'</h3><p>'+esc(evidence)+'</p></div><div class="value-index"><span>육성우선지수</span><strong>'+esc(scoreText)+'</strong></div></header><div class="value-recommendation"><b>'+esc(a.recommendation)+'</b><span>'+esc(focus)+'</span></div><section><h4>성장 가능성</h4><div class="value-metrics">'+metric(a.own?"훈련 OVR":"현재 OVR",a.base)+metric(a.own?"기존 육성 목표 OVR":"관찰 잠재 범위",range)+metric("보수적 성장 여유",e?"+"+e.gap:"미확인")+trait+'</div>'+meters(e)+'<p class="value-hint">지수: 성장 여유 60 · 연령 15 · 학습 특성 15 · 부상 내구성 10점. '+(a.factors.known?"":"미등록 특성은 중립 배율을 사용. ")+'성장 여유가 없으면 순위는 0점입니다. 성공 확률이나 확정 성장 수치가 아닙니다.</p></section>'+budget+history+'</section>';
 }
 // Rankings are advisory only. The market never gets a hidden potential estimate.
 function marketCandidates(c,reports,resolve,quote,balance,limit=6){
  const results=[];for(const r of list(reports)){if(!priorReport(r))continue;const t=resolve(r.clubId),p=t?.players?.find(x=>x.id===r.id);if(!p||t.id===c.clubId)continue;
   const q=quote(t,p),rank=marketRank(p,r);if(rank===null||!q)continue;results.push({p,t,r,rank,fee:q.price,unavailable:q.unavailable,affordable:finite(balance)&&q.price<=balance});}
  return results.sort((a,b)=>Number(a.unavailable)-Number(b.unavailable)||b.rank-a.rank||a.fee-b.fee||a.p.id.localeCompare(b.p.id)).slice(0,limit);
 }
 function teamCandidates(c,t,limit=5){
  const D=root.FIFOSDevelopment;if(!D||t?.id!==c?.clubId)return [];
  const focused=new Set(D.read(c).focus);
  return list(t.players).map(p=>{const e=score(p,D.trainingRating(c,p),D.potential(p)),s=c.discipline?.[p.id]||{},fit=root.FIFOSFitness?.value(c.fitness,p.id);return {p,e,focus:focused.has(p.id),wait:!!(s.injury>0||s.contractExpired||finite(fit)&&fit<60)};}).filter(x=>x.e?.gap>0).sort((a,b)=>Number(a.wait)-Number(b.wait)||b.e.index-a.e.index||a.p.id.localeCompare(b.p.id)).slice(0,limit);
 }
 function marketDesk(c,reports,resolve,quote,balance){
  const rows=marketCandidates(c,reports,resolve,quote,balance);
  return '<section class="value-desk" aria-label="관찰 선수 육성 우선순위"><header><h3>관찰 선수 육성 우선순위</h3><small>관찰 보고서 기준</small></header>'+(rows.length?'<div class="value-list">'+rows.map(x=>'<button type="button" data-value-open="1" data-scout="'+esc(x.t.id)+'" data-pid="'+esc(x.p.id)+'"><span><b>'+esc(x.p.nameKo||x.p.name)+'</b><small>'+esc(x.p.position)+' · '+esc(x.p.age)+'세 · OVR '+esc(x.p.overall)+'</small></span><span><b>'+x.rank+'점</b><small>관찰 '+x.r.low+'–'+x.r.high+'</small></span><span><b>'+fmt(x.fee)+' EP</b><small>'+esc(x.unavailable?"영입 제한":x.affordable?"예산 이내":"예산 초과")+'</small></span></button>').join("")+'</div>':'<p class="value-empty">스카우팅 보고서가 확보되면 비교 순위가 표시됩니다.</p>')+'</section>';
 }
 function trainingDesk(c,t){
  const rows=teamCandidates(c,t);
  return '<section class="value-desk dash-card" aria-label="집중 육성 후보"><header><h3>집중 육성 후보</h3><small>기존 훈련 계획과 별개 · 최대 5명</small></header>'+(rows.length?'<div class="value-list">'+rows.map(x=>'<button type="button" data-value-open="1" data-scout="'+esc(t.id)+'" data-pid="'+esc(x.p.id)+'"><span><b>'+esc(x.p.nameKo||x.p.name)+'</b><small>'+esc(x.p.position)+' · '+esc(x.p.age)+'세</small></span><span><b>'+x.e.index+'점</b><small>성장 여유 +'+x.e.gap+'</small></span><span><b>'+esc(x.wait?"관리 우선":x.focus?"집중 훈련 중":"계획 검토")+'</b></span></button>').join("")+'</div>':'<p class="value-empty">현재 추가 집중 성장 목표가 남은 선수가 없습니다.</p>')+'</section>';
 }
 const api={traitFactors,score,marketRank,analyze,render,marketCandidates,teamCandidates,marketDesk,trainingDesk,focusKey};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.FORZAPlayerValue=Object.freeze(api);
})(globalThis);

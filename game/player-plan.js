"use strict";
(function(root){
 const VERSION=1,MAX_PLANS=80,MAX_HISTORY=3,DURATIONS=[4,8,12],MINUTES=[30,45,60,75],RISK=["balanced","cautious"];
 const list=v=>Array.isArray(v)?v:[],finite=Number.isFinite,integer=Number.isInteger,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),esc=v=>String(v??"—").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[x]);
 const own=(c,t,p)=>!!p&&t?.id===c?.clubId&&list(t.players).some(x=>x.id===p.id);
 function read(c){const d=c?.playerPlans;return d?.version===VERSION&&d.entries&&typeof d.entries==="object"&&!Array.isArray(d.entries)?d.entries:{};}
 function get(c,id){return Object.hasOwn(read(c),id)?read(c)[id]:null;}
 const done=f=>integer(f?.homeGoals)&&f.homeGoals>=0&&integer(f?.awayGoals)&&f.awayGoals>=0;
 const key=f=>JSON.stringify([f.round,f.home,f.away]);
 function upcoming(c){return list(c?.fixtures).filter(f=>(f.home===c.clubId||f.away===c.clubId)&&integer(f.round)&&!done(f)).slice().sort((a,b)=>a.round-b.round);}
 function durations(c){const n=upcoming(c).length;if(!n)return [];return [...new Set(DURATIONS.map(x=>Math.min(x,n)))];}
 function live(c,r){return !!r&&!r.endReason&&r.clubId===c.clubId&&r.season===c.season&&list(r.schedule).length>list(r.records).length;}
 function grade(c,p){const D=root.FIFOSDevelopment;const base=D?.trainingRating(c,p),cap=D?.potential(p);if(!finite(base)||!finite(cap))return null;return {base:Math.round(base),cap:Math.max(Math.round(base),Math.floor(cap))};}
 function allowedFocus(p){return ["manual",...new Set(list(root.FIFOSDevelopment?.planOptions(p)))].filter(x=>typeof x==="string");}
 function status(c,r){if(!r)return "none";if(r.endReason)return r.endReason;if(r.clubId!==c.clubId)return "club-ended";if(r.season!==c.season)return "season-ended";if(list(r.records).length>=list(r.schedule).length)return "deadline";return "active";}
 function ended(c,r,p,reason){const old=list(r.records).at(-1),same=r.clubId===c.clubId&&r.season===c.season,now=same&&p?grade(c,p)?.base:null;return {...r,endReason:reason,endRating:finite(now)?now:finite(old?.rating)?old.rating:r.baseline};}
 function save(c,t,p,input){
  if(!own(c,t,p))throw Error("내 구단 등록 선수만 육성 계획을 설정할 수 있습니다.");
  const prev=get(c,p.id);if(live(c,prev))throw Error("진행 중인 계획을 먼저 종료하세요.");
  if(!prev&&Object.keys(read(c)).length>=MAX_PLANS)throw Error("커리어 육성 계획 기록은 최대 "+MAX_PLANS+"명입니다.");
  const g=grade(c,p),duration=Number(input.duration),target=Number(input.target),minutes=Number(input.minutes),focus=String(input.focus),risk=String(input.risk);
  if(!g||!integer(target)||target<g.base||target>g.cap)throw Error("목표 OVR은 현재 훈련 OVR과 기존 육성 목표 사이에서 설정하세요.");
  if(!durations(c).includes(duration))throw Error("남은 리그 경기 내에서 계획 기간을 선택하세요.");
  if(!MINUTES.includes(minutes)||!allowedFocus(p).includes(focus)||!RISK.includes(risk))throw Error("출전 시간, 집중 훈련, 부상 관리 목표를 확인하세요.");
  const schedule=upcoming(c).slice(0,duration).map(key),older=prev?{...prev}:null;if(older)delete older.history;
  const history=prev?[...(list(prev.history)),older.endReason?older:ended(c,older,null,status(c,prev))].slice(-MAX_HISTORY):[];
  const plan={id:p.id,name:p.nameKo||p.name||p.id,clubId:t.id,season:c.season,leagueId:c.leagueId,baseline:g.base,target,minutes,focus,risk,schedule,records:[],history};
  return {...c,playerPlans:{version:VERSION,entries:{...read(c),[p.id]:plan}}};
 }
 function cancel(c,t,p){
  if(!own(c,t,p))throw Error("등록 선수만 계획을 종료할 수 있습니다.");
  const r=get(c,p.id);if(!live(c,r))throw Error("진행 중인 계획이 없습니다.");
  return {...c,playerPlans:{version:VERSION,entries:{...read(c),[p.id]:ended(c,r,p,"cancelled")}}};
 }
 function applyFocus(c,t,p){
  if(!own(c,t,p))throw Error("등록 선수만 훈련을 적용할 수 있습니다.");
  const r=get(c,p.id);if(!live(c,r))throw Error("진행 중인 계획이 없습니다.");
  const D=root.FIFOSDevelopment,g=grade(c,p);if(!g||g.base>=g.cap)throw Error("기존 육성 목표에 도달했습니다. 출전 및 상태 관리를 확인하세요.");
  if(!allowedFocus(p).includes(r.focus))throw Error("선택한 능력치가 기존 훈련 한도에 도달했습니다.");
  // Explicit user action; retain every existing training/PT rule and slot limit.
  if(!D?.setPlan)throw Error("집중 훈련 시스템을 불러올 수 없습니다.");
  return D.setPlan(c,t,p.id,r.focus);
 }
 // Persist extra evidence with new settlements. Historic v21 rows remain readable.
 const count=v=>integer(v)&&v>=0?v:null;
 function evidence(c,p,f,minutes){
  const side=f.home===c.clubId?"home":"away",r=f.report||{},row=r.ratings?.version===1?list(r.ratings[side]).find(x=>Array.isArray(x)&&x[0]===p.id):null;
  const receipt=[c.season,"league",f.id??f.round,f.home,f.away].join("|");
  const ledger=list(c.development?.history?.[p.id]).find(x=>x?.key===receipt&&x.season===c.season&&x.competition==="league");
  const performance=minutes>0&&finite(row?.[3])&&row[3]>=0&&row[3]<=10?row[3]:null;
  const training=ledger&&[ledger.matchPT,ledger.trainingPT,ledger.auto].every(x=>count(x)!==null)&&typeof ledger.trained==="boolean"?{matchPT:ledger.matchPT,trainingPT:ledger.trainingPT,auto:ledger.auto,trained:ledger.trained}:null;
  return {performance,training};
 }
 function matchRecord(c,p,f){
  const side=f.home===c.clubId?"home":"away",r=f.report||{},rated=r.ratings?.version===1?list(r.ratings[side]):[],fit=list(r.fitness?.[side]);
  const row=rated.find(x=>Array.isArray(x)&&x[0]===p.id),condition=fit.find(x=>x?.id===p.id||Array.isArray(x)&&x[0]===p.id),m=finite(row?.[2])?row[2]:Array.isArray(condition)?condition[2]:condition?.minutes;
  const covered=rated.length>0||fit.length>0,minutes=finite(m)&&m>=0?clamp(Math.floor(m),0,120):covered&&!row&&!condition?0:null;
  const injuryKnown=Array.isArray(r.incidents),injuries=injuryKnown?r.incidents.filter(e=>e?.type==="injury"&&e.playerId===p.id&&(!e.side||e.side===side)).length:null;
  return {key:key(f),round:f.round,minutes,injuries,rating:grade(c,p)?.base??null,...evidence(c,p,f,minutes)};
 }
 // Called from the existing match settlement for league games only. No change to
 // match engine, growth/PT, rewards, lineup, fatigue, injury or scout outcomes.
 function settle(c,f,cup,resolveTeam){
  if(cup||!done(f)||!(f.home===c.clubId||f.away===c.clubId))return c;
  const records=read(c),active=Object.values(records).filter(r=>live(c,r)&&list(r.schedule).includes(key(f))&&!list(r.records).some(x=>x.key===key(f)));
  if(!active.length)return c;
  const t=typeof resolveTeam==="function"?resolveTeam():resolveTeam;if(t?.id!==c.clubId)return c;
  const entries={...records};
  for(const r of active){
   const p=list(t.players).find(x=>x.id===r.id);
   if(!p){entries[r.id]=ended(c,r,null,"unavailable");continue;}
   const rows=[...list(r.records),matchRecord(c,p,f)],next={...r,records:rows};
   entries[r.id]=rows.length>=r.schedule.length?ended(c,next,p,"deadline"):next;
  }
  return {...c,playerPlans:{version:VERSION,entries}};
 }
 function summary(c,p,r){
  if(!r)return null;const state=status(c,r),g=grade(c,p||{}),rows=list(r.records),played=rows.length,total=list(r.schedule).length,covered=rows.filter(x=>finite(x.minutes)).length,minutes=rows.reduce((n,x)=>n+(finite(x.minutes)?x.minutes:0),0),injuryCovered=rows.filter(x=>finite(x.injuries)).length,injuries=rows.reduce((n,x)=>n+(finite(x.injuries)?x.injuries:0),0);
  const current=state==="active"?g?.base:r.endRating??rows.at(-1)?.rating??r.baseline;
  const delta=r.target-r.baseline,progress=finite(current)?delta===0?(current>=r.target?100:0):clamp(Math.round((current-r.baseline)/delta*100),0,100):0;
  return {state,current,progress,played,total,covered,minutes,goalMinutes:total*r.minutes,injuryCovered,injuries,met:finite(current)&&current>=r.target};
 }
 // Evaluate only observed records; no new progression, reward or selection logic.
 function report(c,p,r){
  if(!r)return null;
  const a=summary(c,p,r),rows=list(r.records),active=a.state==="active",finished=a.state==="deadline",same=r.clubId===c.clubId&&r.season===c.season;
  // v21 had no rating/PT snapshot. Recover only an exactly matching stored fixture
  // in the original season and club. Explicit null in v22 means unrecorded.
  const exact=new Map(same?list(c.fixtures).filter(f=>done(f)&&(f.home===r.clubId||f.away===r.clubId)).map(f=>[key(f),f]):[]);
  const observed=rows.map(x=>{
   if(Object.hasOwn(x,"performance")&&Object.hasOwn(x,"training"))return x;
   const f=exact.get(x.key),legacy=f?evidence(c,{id:r.id},f,x.minutes):{performance:null,training:null};
   return {...x,...(Object.hasOwn(x,"performance")?{}:{performance:legacy.performance}),...(Object.hasOwn(x,"training")?{}:{training:legacy.training})};
  });
  const elapsedGoal=a.played*r.minutes,remaining=Math.max(0,a.total-a.played),minutesMet=a.minutes>=a.goalMinutes,minutesComplete=a.covered===a.played,minutesPace=a.played===0?"pending":a.minutes>=elapsedGoal?"on":!minutesComplete?"unknown":"behind";
  const delta=finite(a.current)?a.current-r.baseline:null,expected=a.total>0?(r.target-r.baseline)*a.played/a.total:0;
  const growthPace=a.met?"met":!a.played||delta===null?"pending":delta>=expected-0.5?"on":"behind";
  const ratings=observed.filter(x=>x.minutes>0&&finite(x.performance)&&x.performance>=0&&x.performance<=10),rated=ratings.length,avg=rated?ratings.reduce((n,x)=>n+x.performance,0)/rated:null;
  const appearances=rows.filter(x=>finite(x.minutes)&&x.minutes>0).length;
  const ledger=observed.filter(x=>x.training&&[x.training.matchPT,x.training.trainingPT,x.training.auto].every(v=>count(v)!==null)&&typeof x.training.trained==="boolean").map(x=>x.training);
  const pt=ledger.reduce((v,x)=>({match:v.match+x.matchPT,training:v.training+x.trainingPT,auto:v.auto+x.auto,sessions:v.sessions+Number(x.trained)}),{match:0,training:0,auto:0,sessions:0});
  let label,kind;
  if(!active&&!finished){label="중단 · 참고 기록";kind="neutral";}
  else if(finished){
   if(a.met&&minutesMet){label="두 목표 달성";kind="good";}
   else if(!minutesComplete&&!minutesMet){label="출전 목표 판정 보류";kind="neutral";}
   else if(a.met||minutesMet){label="일부 목표 달성";kind="notice";}
   else {label="목표 재검토";kind="notice";}
  }else if(!a.played){label="첫 경기 대기";kind="neutral";}
  else if(a.met&&minutesMet){label="목표 달성 · 기간 진행";kind="good";}
  else if(minutesPace==="behind"||growthPace==="behind"){label="진척 점검 필요";kind="notice";}
  else if(minutesPace==="unknown"){label="기록 확인 필요";kind="neutral";}
  else {label="계획 진행 양호";kind="good";}
  const coach=[];
  if(active){
   const h=guidance(c,p,r),d=c.discipline?.[p.id]||{};
   if(h.blocked)coach.push({title:h.label,body:"현재 출전 제한이 있습니다. 회복·징계·계약 상태를 먼저 확인하세요.",priority:true});
   else if(finite(h.fitness)&&h.fitness<h.threshold)coach.push({title:"체력 회복 우선",body:"현재 체력 "+h.fitness+" / 권장 "+h.threshold+". 무리한 출전보다 회복과 교체를 검토하세요.",priority:true});
  }
  if(!a.played)coach.push({title:"실제 경기 기록 대기",body:"첫 리그 경기 정산 후 성장과 출전 현황을 평가합니다."});
  else{
   if(a.covered<a.played||a.injuryCovered<a.played)coach.push({title:"일부 기록 미집계",body:"출전 기록 "+a.covered+"/"+a.played+"경기 · 부상 보고 "+a.injuryCovered+"/"+a.played+"경기. 누락은 미출전이나 무부상으로 판단하지 않습니다."});
   if(a.injuries>0)coach.push({title:"부상 이력 점검",body:"확인된 경기 중 부상 "+a.injuries+"건. 보호형 관리와 회복 기간을 검토하세요.",priority:active});
   if(minutesPace==="behind")coach.push({title:"출전 기회 점검",body:"확인 출전 "+a.minutes+"분으로 경과 목표 "+elapsedGoal+"분보다 "+(elapsedGoal-a.minutes)+"분 부족합니다. 출전 자격과 컨디션을 고려해 "+(active?"다음 경기 계획을 검토하세요.":"다음 육성 계획을 조정하세요."),priority:active});
   else if(minutesPace==="on")coach.push({title:"출전 시간 경과 목표 충족",body:"확인 출전 "+a.minutes+"분 / 경과 목표 "+elapsedGoal+"분. "+(active?"체력에 맞춰 다음 출전을 검토하세요.":"확인된 기간의 출전 기록입니다.")});
   if(a.met)coach.push({title:"훈련 OVR 목표 달성",body:"목표 "+r.target+" OVR에 도달했습니다. "+(active?"남은 기간의 출전·체력 관리를 검토하세요.":"다음 목표를 기존 육성 상한 안에서 검토하세요.")});
   else if(growthPace==="behind")coach.push({title:"성장 진척 재검토",body:"현재 훈련 OVR "+(a.current??"미확인")+" / 목표 "+r.target+". PT 배분, 집중 훈련과 출전 기록을 점검하세요. 선형 경과 기준은 참고치이며 실제 성장 속도를 보장하지 않습니다.",priority:active});
   if(rated>=3)coach.push({title:avg>=7?"경기 평점 양호":avg<6.5?"경기 평점 보완 검토":"경기 평점 관찰",body:"확인된 "+rated+"경기 평균 "+avg.toFixed(2)+"/10. 포지션·전술·상대에 따른 편차도 함께 고려하세요."});
   else if(rated>0)coach.push({title:"경기 평점 추가 관찰",body:"확인 "+rated+"경기 평균 "+avg.toFixed(2)+"/10. 3경기 이상부터 참고 평가합니다."});
  }
  if(active&&a.met&&p){const g=grade(c,p);if(g&&g.base>=g.cap)coach.push({title:"기존 육성 상한 도달",body:"추가 성장 목표를 강제하지 않습니다. 출전과 컨디션 유지에 집중하세요."});}
  if(finished)coach.unshift({title:"기간 종료 평가",body:"계획 종료 당시 기록을 보존합니다. 새 계획은 감독이 직접 설정합니다."});
  else if(!active)coach.unshift({title:"종료 사유: "+(LABEL[a.state]||a.state),body:"정상 기간 완료가 아니므로 성공·실패를 확정하지 않습니다."});
  return {label,kind,active,finished,elapsedGoal,remaining,minutesMet,minutesComplete,minutesPace,growthPace,delta,expected,avg,rated,appearances,pt,ptCovered:ledger.length,coach,urgent:active&&coach.some(x=>x.priority)};
 }
 function guidance(c,p,r){
  const s=c.discipline?.[p.id]||{},f=root.FIFOSFitness?.value(c.fitness,p.id),T=root.FIFOSPlayerTraits,injury=T?.entries(p)?.length?T.injury(p):null,policy=r?.risk||(finite(injury)&&injury>=1.1?"cautious":"balanced"),threshold=policy==="cautious"?80:68;
  const label=s.contractExpired?"계약 갱신 확인":s.injury>0?"부상 회복 우선":s.ban>0?"출전 정지 확인":finite(f)&&f<threshold?"체력 회복 및 출전 시간 조절":"계획에 맞춰 출전·훈련 검토";
  return {label,policy,threshold,fitness:finite(f)?Math.round(f):null,injury:finite(injury)?injury:null,blocked:!!(s.contractExpired||s.injury>0||s.ban>0)};
 }
 const LABEL={active:"진행 중",deadline:"계획 기간 종료",cancelled:"감독 종료",unavailable:"등록 선수 아님","season-ended":"시즌 종료","club-ended":"구단 변경"};
 const fmt=x=>finite(x)?Math.round(x).toLocaleString("ko-KR"):"—";
 const opt=(value,label,selected)=>'<option value="'+esc(value)+'"'+(value===selected?' selected':'')+'>'+esc(label)+'</option>';
 const metric=(label,value)=>'<div><span>'+esc(label)+'</span><b>'+esc(value)+'</b></div>';
 const meter=(label,value,goal)=>'<div class="plan-meter"><span>'+esc(label)+'</span><progress max="100" value="'+clamp(Math.round(goal>0?value/goal*100:0),0,100)+'"></progress><b>'+fmt(value)+' / '+fmt(goal)+'</b></div>';
 function reportView(c,p,r){
  const v=report(c,p,r),a=summary(c,p,r);if(!v)return "";
  const signed=x=>finite(x)?(x>0?"+":"")+x:"—",covered=v.ptCovered+"/"+a.played+"경기";
  const outcome=(met,unknown=false)=>met?"달성":unknown?"판정 보류":v.finished?"미달":v.active?"진행 중":"미완료";
  const ratingText=v.avg===null?"미집계":v.avg.toFixed(2)+" / 10";
  return '<section class="plan-review" aria-label="육성 성과 리포트"><header><h4>육성 성과 리포트</h4><span class="plan-review-label" data-tone="'+v.kind+'">'+esc(v.label)+'</span></header>'+
   '<div class="plan-review-goals"><div><span>훈련 OVR 목표</span><b>'+esc(r.baseline)+' → '+esc(a.current)+' / '+esc(r.target)+'</b><small>성장 '+signed(v.delta)+' · '+outcome(a.met)+'</small></div><div><span>출전 시간 목표</span><b>'+fmt(a.minutes)+' / '+fmt(a.goalMinutes)+'분</b><small>경과 목표 '+fmt(v.elapsedGoal)+'분 · '+outcome(v.minutesMet,!v.minutesComplete)+'</small></div></div>'+
   '<div class="plan-metrics plan-review-metrics">'+metric("확인 출전",v.appearances+"경기"+(a.covered<a.played?"*":""))+metric("평균 평점",ratingText)+metric("평점 표본",v.rated+"경기")+metric("경기 획득 PT",v.ptCovered?v.pt.match+" PT":"미집계")+metric("훈련 획득 PT",v.ptCovered?v.pt.training+" PT":"미집계")+metric("자동 배분 PT",v.ptCovered?v.pt.auto+" PT":"미집계")+'</div>'+
   '<p>PT 정산 기록 '+covered+' · 확인된 집중 훈련 '+(v.ptCovered?v.pt.sessions+"회":"미집계")+' · '+(v.active?"잔여 "+v.remaining+"경기":"종료 기록")+'</p>'+
   '<div class="plan-coach"><h4>수석코치 피드백</h4>'+v.coach.map(x=>'<article'+(x.priority?' class="plan-coach-priority"':'')+'><b>'+esc(x.title)+'</b><p>'+esc(x.body)+'</p></article>').join("")+'</div>'+
   '<p class="plan-note">실제 저장된 리그 경기와 훈련 정산만 집계합니다. 경기 평점은 3경기 이상부터 참고 평가하며, 코치의 조언은 훈련·라인업을 자동 변경하지 않습니다.</p></section>';
 }
 function render(c,t,p,statName){
  if(!own(c,t,p))return "";const g=grade(c,p),r=get(c,p.id),a=summary(c,p,r),h=guidance(c,p,r),D=root.FIFOSDevelopment,train=D?.growthReport(c,p)?.plan||"off",focusName=x=>x==="manual"?"PT 수동 배분":x==="off"?"미지정":statName?.(x)||x;
  const action=(kind,label,disabled=false)=>'<button type="button" data-player-plan-action="'+kind+'" data-player-plan-id="'+esc(p.id)+'"'+(disabled?" disabled":"")+'>'+esc(label)+'</button>';
  const heading='<header><div><h3>맞춤 육성 계획</h3><p>리그 경기 기준 · 목표와 실제 성장 기록</p></div><span class="plan-status">'+esc(r?LABEL[a.state]||a.state:"미설정")+'</span></header>';
  const care='<section class="plan-advice"><h4>현재 관리 방향</h4><b>'+esc(h.label)+'</b><p>체력 '+(h.fitness===null?"미확인":h.fitness+" / 100")+' · 특성 부상 배율 '+(h.injury===null?"미등록":h.injury.toFixed(2)+"×")+' · '+(h.policy==="cautious"?"보호형":"균형형")+' 권장 체력 '+h.threshold+' 이상</p><p>권장 출전·체력 수치는 참고 목표입니다. 기존 부상·훈련 판정, 선발 및 교체는 변경하지 않습니다.</p></section>';
  let progress="";
  if(r){
   progress='<section class="plan-progress"><h4>현재 계획</h4><div class="plan-metrics">'+metric("시작 훈련 OVR",r.baseline)+metric("확인 훈련 OVR",a.current)+metric("목표 OVR",r.target)+metric("성장 목표",a.met?"도달":a.progress+"%")+metric("기간",a.played+" / "+a.total+"경기")+metric("확인된 부상",a.injuries+"건"+(a.injuryCovered<a.played?"*":""))+'</div>'+meter("OVR 성장률",a.progress,100)+meter("출전 시간 (분)"+(a.covered<a.played?"*":""),a.minutes,a.goalMinutes)+'<p>'+esc(r.season)+' 시즌 · 리그 '+a.total+'경기 · 경기당 목표 '+r.minutes+'분 · 출전 기록 '+a.covered+' / '+a.played+'경기 확인</p><p>목표 훈련: <b>'+esc(focusName(r.focus))+'</b> · 실제 집중 훈련: <b>'+esc(focusName(train))+'</b></p>';
   if(a.state==="active")progress+='<div class="plan-actions">'+action("apply",train===r.focus?"집중 훈련 적용됨":"기존 집중 훈련에 적용",train===r.focus||g&&g.base>=g.cap)+action("cancel","계획 종료")+'</div>';
   else progress+='<p>기간 종료 당시 확인된 훈련 OVR입니다. 새 계획은 이전 기록을 남깁니다.</p>';
   progress+=reportView(c,p,r);
   if(list(r.records).length)progress+='<details><summary>경기별 진행 기록 ('+r.records.length+'경기)</summary><div class="plan-log">'+r.records.slice().reverse().map(x=>'<div><b>'+esc(x.round)+'R</b><span>'+esc(finite(x.minutes)?x.minutes+"분":"출전 미집계")+'</span><span>'+esc(finite(x.rating)?"OVR "+x.rating:"OVR 미확인")+'</span><span>'+esc(finite(x.injuries)?"부상 "+x.injuries+"건":"부상 미집계")+'</span></div>').join("")+'</div></details>';
   if(list(r.history).length)progress+='<details class="plan-archives"><summary>지난 계획 ('+r.history.length+'건)</summary>'+r.history.slice().reverse().map(x=>'<details><summary>'+esc(x.season)+' · '+esc(x.baseline+" → "+(x.endRating??"—"))+' OVR · '+esc(LABEL[x.endReason]||"종료")+'</summary>'+reportView(c,p,x)+'</details>').join("")+'</details>';
   progress+='</section>';
  }
  const available=durations(c),canCreate=(!r||a.state!=="active")&&g&&available.length>0;
  const suggested=root.FORZAPlayerValue?.focusKey(p),foci=allowedFocus(p),defaultFocus=foci.includes(suggested)?suggested:"manual";
  const form=canCreate?'<section class="plan-editor"><h4>'+(!r?"새 육성 계획":"다음 육성 계획")+'</h4><div class="plan-form"><label>목표 훈련 OVR<input type="number" data-plan-field="target" min="'+g.base+'" max="'+g.cap+'" step="1" value="'+Math.min(g.cap,g.base+3)+'" aria-label="목표 훈련 OVR"></label><label>계획 기간<select data-plan-field="duration">'+available.map(n=>opt(n,n+"경기",available.includes(8)?8:available[0])).join("")+'</select></label><label>경기당 출전 목표<select data-plan-field="minutes">'+MINUTES.map(n=>opt(n,n+"분",p.age<=23?45:60)).join("")+'</select></label><label>권장 훈련<select data-plan-field="focus">'+foci.map(x=>opt(x,focusName(x),defaultFocus)).join("")+'</select></label><label>부상 관리<select data-plan-field="risk">'+opt("balanced","균형형 · 체력 68 이상",h.policy)+opt("cautious","보호형 · 체력 80 이상",h.policy)+'</select></label></div><p>현재 훈련 OVR '+g.base+' · 기존 육성 목표 '+g.cap+' · 스타 강화와 별도. 목표 설정만으로 훈련이나 출전이 자동 변경되지 않습니다.</p><div class="plan-actions">'+action("save","육성 계획 저장")+'</div></section>':(!r||a.state!=="active"?'<p class="plan-note">이번 시즌 남은 리그 경기가 없거나 성장 데이터를 확인할 수 없습니다. 다음 시즌에 계획을 설정하세요.</p>':"");
  return '<section class="fe-player-plan" aria-label="맞춤 육성 계획">'+heading+progress+care+form+'<p class="plan-message" role="status" hidden></p><p class="plan-note">* 저장된 리그 경기 보고서만 집계하며, 누락된 기록은 0분 또는 무부상으로 단정하지 않습니다. 계획의 종료는 훈련 슬롯을 자동 해제하지 않습니다.</p></section>';
 }
 function desk(c,t){
  if(t?.id!==c.clubId)return "";const rows=list(t.players).map(p=>({p,r:get(c,p.id)})).filter(x=>x.r&&x.r.clubId===c.clubId).map(x=>({...x,a:summary(c,x.p,x.r),v:report(c,x.p,x.r)})).sort((x,y)=>Number(y.v.urgent)-Number(x.v.urgent)||Number(y.a.state==="active")-Number(x.a.state==="active")||x.p.id.localeCompare(y.p.id)),n=rows.filter(x=>x.a.state==="active").length,urgent=rows.filter(x=>x.v.urgent).length;
  return '<section class="plan-desk dash-card" aria-label="선수 육성 계획 현황"><header><h3>선수 육성 계획</h3><span>진행 중 '+n+'명 · 코치 점검 '+urgent+'명 · 전체 '+rows.length+'명</span></header>'+(rows.length?'<div class="plan-desk-list">'+rows.map(({p,r,a,v})=>'<button type="button" data-plan-open="1" data-scout="'+esc(t.id)+'" data-pid="'+esc(p.id)+'"><span><b>'+esc(p.nameKo||p.name)+'</b><small>'+esc(p.position)+' · '+esc(LABEL[a.state]||a.state)+'</small><small class="plan-desk-review" data-tone="'+v.kind+'">'+esc(v.label)+(v.urgent?" · 코치 점검":"")+'</small></span><span><b>'+esc(a.current)+' / '+esc(r.target)+' OVR</b><small>'+a.played+' / '+a.total+'경기</small></span><span><b>'+a.progress+'%</b><small>'+fmt(a.minutes)+' / '+fmt(a.goalMinutes)+'분'+(a.covered<a.played?"*":"")+'</small></span></button>').join("")+'</div>':'<p class="plan-note">선수 상세의 육성 계획 탭에서 목표를 설정하면 여기에 진행 상황이 표시됩니다.</p>')+'</section>';
 }
 const api={read,get,save,cancel,applyFocus,settle,summary,report,guidance,durations,render,desk,status};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.FORZAPlayerPlan=Object.freeze(api);
})(globalThis);

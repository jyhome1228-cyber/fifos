"use strict";
(function(root){
 // Career-scoped receipts, independent of the account welcome bundle and existing prizes.
 const MISSIONS=Object.freeze([
  {id:"appointment",title:"새로운 감독의 시작",detail:"구단 부임을 완료하세요.",ep:500},
  {id:"pack",title:"첫 선수팩 개봉",detail:"선수팩을 열고 선수단을 보강하세요.",tickets:3,tab:"packs",action:"선수팩 열기"},
  {id:"lineup",title:"첫 선발 명단 완성",detail:"포메이션과 선발 11명을 확인하세요.",tickets:2,tab:"lineup",action:"선발 확인"},
  {id:"match",title:"감독 데뷔전",detail:"경기를 끝까지 진행하세요.",tickets:5,tab:"match",action:"경기 준비"},
  {id:"win",title:"첫 승리의 기쁨",detail:"첫 경기 승리를 달성하세요.",packs:{premium:1},tab:"match",action:"경기 준비"},
  {id:"growth",title:"첫 선수 성장",detail:"훈련에서 성장 포인트 1 PT 이상 배분하세요.",ep:1000,tab:"training",action:"선수 성장"}
 ].map(Object.freeze));
 const FINAL=Object.freeze({id:"complete",tickets:10,packs:{legendary:1}});
 const ALL=[...MISSIONS,FINAL],BY_ID=new Map(ALL.map(m=>[m.id,m]));
 const DAYS=Object.freeze([
  {id:"day1",title:"감독의 첫걸음",metric:"matches",target:1,detail:"경기 1회 완료",packs:{premium:1},tab:"match",action:"경기 준비"},
  {id:"day2",title:"전술의 시작",metric:"matches",target:2,detail:"경기 2회 완료",tickets:10,tab:"match",action:"경기 준비"},
  {id:"day3",title:"숨겨진 재능",metric:"growth",target:1,detail:"성장 포인트 1 PT 배분",packs:{sc60:1},tab:"training",action:"선수 성장"},
  {id:"day4",title:"강해지는 선수단",metric:"packs",target:1,detail:"선수팩 1회 개봉",ep:1000,tab:"packs",action:"선수팩 열기"},
  {id:"day5",title:"승리의 공식",metric:"wins",target:1,detail:"경기 1회 승리",packs:{sc70:1},tab:"match",action:"경기 준비"},
  {id:"day6",title:"득점의 기쁨",metric:"goals",target:3,detail:"리그에서 총 3골 득점",packs:{legendary:1},tab:"match",action:"경기 준비"},
  {id:"day7",title:"새로운 전설",metric:"matches",target:3,detail:"경기 3회 완료",packs:{special85:1},tickets:10,tab:"match",action:"경기 준비"}
 ].map(Object.freeze));
 const DAY_BY_ID=new Map(DAYS.map(m=>[m.id,m]));
 // Korea calendar day; no missed-day expiry or catch-up advance.
 const dayKey=now=>Math.floor((now+9*3600000)/86400000);
 function metrics(c){
  const own=(c.fixtures||[]).filter(f=>[f.home,f.away].includes(c.clubId)&&Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals)&&f.homeGoals>=0&&f.awayGoals>=0);
  const past=(c.seasonHistory||[]).map(h=>h.tables?.[h.ownLeague]?.find(r=>r.id===c.clubId)).filter(Boolean);
  const cups=Object.entries(c.matchRewards||{}).filter(([key,r])=>{const parts=key.split("|");return parts.length===5&&parts[1]==="cup"&&parts.slice(3).includes(c.clubId)&&r?.ticket===1;});
  const wins=own.filter(f=>f.home===c.clubId?f.homeGoals>f.awayGoals:f.awayGoals>f.homeGoals).length+past.reduce((n,r)=>n+(r.w||0),0)+cups.filter(([,r])=>r.ep===450).length;
  const goals=own.reduce((n,f)=>n+(f.home===c.clubId?f.homeGoals:f.awayGoals),0)+past.reduce((n,r)=>n+(r.gf||0),0);
  return {matches:root.FIFOSPlayerPacks?.managerProgress?.(c)?.played??((c.seasonCarry?.matches||0)+own.length+cups.filter(([k])=>k.startsWith(c.season+"|")).length),wins,goals,
   growth:Object.values(c.growth?.allocations||{}).reduce((n,s)=>n+Object.values(s||{}).reduce((a,v)=>a+(Number.isInteger(v)&&v>0?v:0),0),0),
   packs:(c.specialPacks?.history||[]).filter(r=>r?.playerId&&r.packId&&!["trade","reward"].includes(r.packId)).length};
 }
 function daily(c){const v=c.onboardingDays;return v?.version===1&&Array.isArray(v.visits)&&v.visits.length<=7?v:{version:1,visits:[],claimed:[]};}
 function dailyReceipts(c){const d=daily(c);return [...new Set(Array.isArray(d.claimed)?d.claimed:[])].filter(id=>DAY_BY_ID.has(id)&&DAYS.findIndex(m=>m.id===id)<d.visits.length);}
 function visit(c,now=Date.now()){
  const d=daily(c),date=dayKey(now),last=d.visits.at(-1);
  if(d.visits.length>=DAYS.length||last&&date<=last.date)return c;
  return {...c,onboardingDays:{version:1,visits:[...d.visits,{date,baseline:metrics(c)}],claimed:dailyReceipts(c)}};
 }
 function dailyStatus(c){
  const d=daily(c),claimed=new Set(dailyReceipts(c)),current=metrics(c);
  const rows=DAYS.map((m,i)=>{const v=d.visits[i],open=!!v,progress=open?Math.min(m.target,Math.max(0,current[m.metric]-(v.baseline?.[m.metric]||0))):0;return {...m,day:i+1,open,progress,done:open&&(progress>=m.target||claimed.has(m.id)),claimed:claimed.has(m.id)};});
  return {rows,day:d.visits.length,finished:rows.filter(m=>m.done).length,claimed:claimed.size};
 }
 function claimDaily(c,id){
  const d=daily(c),m=dailyStatus(c).rows.find(m=>m.id===id);
  if(!m?.open||!m.done)throw Error("해당 일차의 미션을 먼저 완료하세요.");
  if(m.claimed)throw Error("이미 받은 미션 보상입니다.");
  return {...c,onboardingDays:{...d,claimed:[...dailyReceipts(c),id]}};
 }
 // Presentation preference is browser-local; mission receipts live in the career.
 const folded=new Map(),selected=new Map();
 const prefKey=(c,section)=>"forza.mission.fold."+section+"."+c.id;
 function isFolded(c,section){const key=prefKey(c,section);if(folded.has(key))return folded.get(key);try{return root.localStorage?.getItem(key)==="1"}catch{return false}}
 function toggle(c,section){if(!["debut","daily"].includes(section))return;const key=prefKey(c,section),value=!isFolded(c,section);folded.set(key,value);try{root.localStorage?.setItem(key,value?"1":"0")}catch{}}
 function selectDay(c,id){if(DAY_BY_ID.has(id))selected.set(c.id,id);}
 function toggleMarkup(c,section){const open=!isFolded(c,section);return '<button type="button" class="om-fold" data-onboard-toggle="'+section+'" aria-expanded="'+open+'" aria-controls="om-body-'+section+'">'+(open?"접기":"펼치기")+'<span aria-hidden="true">'+(open?"−":"+")+'</span></button>';}
 function reward(c,id){return BY_ID.get(id)||DAY_BY_ID.get(id);}
 function receipts(c){return [...new Set(c.onboardingMissions?.version===1&&Array.isArray(c.onboardingMissions.claimed)?c.onboardingMissions.claimed:[])].filter(id=>BY_ID.has(id));}
 function facts(c){
  const own=f=>[f?.home,f?.away].includes(c.clubId)&&Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals)&&f.homeGoals>=0&&f.awayGoals>=0;
  const fixtures=[...(c.fixtures||[]),...Object.values(c.extraMatches||{}),...(c.crownCup?.rounds||[]).flatMap(r=>r.fixtures||[])].filter(own);
  const matchRewards=Object.entries(c.matchRewards||{}).filter(([key,r])=>{const parts=key.split("|");return parts.length===5&&["league","cup"].includes(parts[1])&&parts.slice(3).includes(c.clubId)&&r?.ticket===1;}).map(([,r])=>r);
  const past=(c.seasonHistory||[]).map(h=>h.tables?.[h.ownLeague]?.find(r=>r.id===c.clubId)).filter(Boolean);
  const played=!!(fixtures.length||matchRewards.length||c.seasonCarry?.matches>0||past.some(r=>r.p>0));
  const win=fixtures.some(f=>f.penaltyWinner?f.penaltyWinner===c.clubId:(f.homeGoals-f.awayGoals)*(f.home===c.clubId?1:-1)>0)||matchRewards.some(r=>r.ep===450)||past.some(r=>r.w>0);
  const growth=Object.values(c.growth?.allocations||{}).some(stats=>Object.values(stats||{}).some(n=>Number.isInteger(n)&&n>0));
  return {appointment:!!(c.id&&c.clubId&&c.manager),pack:(c.specialPacks?.history||[]).some(r=>r?.playerId&&r.packId&&!["trade","reward"].includes(r.packId)),lineup:!!(c.lineup?.ids?.length===11||played),match:played,win,growth};
 }
 function status(c){
  const done=facts(c),claimed=new Set(receipts(c));
  const rows=MISSIONS.map(m=>({...m,done:!!done[m.id]||claimed.has(m.id),claimed:claimed.has(m.id)}));
  return {rows,finished:rows.filter(m=>m.done).length,claimed:claimed.size,complete:rows.every(m=>m.done),finalClaimed:claimed.has(FINAL.id),finalReady:rows.every(m=>m.claimed)};
 }
 function claim(c,id){
  const s=status(c);
  if(!BY_ID.has(id)||receipts(c).includes(id))throw Error("이미 받았거나 존재하지 않는 미션 보상입니다.");
  if(id===FINAL.id?!s.finalReady:!s.rows.find(m=>m.id===id)?.done)throw Error("미션을 먼저 완료하세요.");
  return {...c,onboardingMissions:{version:1,claimed:[...receipts(c),id]}};
 }
 function totals(c){
  const out={tickets:0,ep:0,packs:{}};
  for(const m of [...receipts(c).map(id=>BY_ID.get(id)),...dailyReceipts(c).map(id=>DAY_BY_ID.get(id))]){out.tickets+=m.tickets||0;out.ep+=m.ep||0;for(const [key,n] of Object.entries(m.packs||{}))out.packs[key]=(out.packs[key]||0)+n;}
  return out;
 }
 function packKeys(c,packId){const keys=[];for(const id of receipts(c))for(let i=1;i<=(BY_ID.get(id).packs?.[packId]||0);i++)keys.push("onboarding/"+id+"/"+packId+"/"+i);for(const id of dailyReceipts(c))for(let i=1;i<=(DAY_BY_ID.get(id).packs?.[packId]||0);i++)keys.push("onboarding-days/"+id+"/"+packId+"/"+i);return keys;}
 function label(m){return [m.ep?m.ep.toLocaleString("ko-KR")+" EP":"",m.tickets?"티켓 "+m.tickets+"장":"",...Object.entries(m.packs||{}).map(([id,n])=>({premium:"70+ 선수팩",legendary:"80+ 선수팩",sc60:"스타 챌린저 60+",sc70:"스타 챌린저 70+",special85:"85+ 스페셜팩"}[id]||id)+" "+n+"개")].filter(Boolean).join(" · ");}
 function view(c){
  const s=status(c),closed=isFolded(c,"debut"),ready=s.rows.filter(m=>m.done&&!m.claimed).length+(s.finalReady?1:0),next=s.rows.find(m=>m.done&&!m.claimed)||s.rows.find(m=>!m.done);
  if(s.finalClaimed)return '<section class="hub-panel onboarding-missions om-complete" aria-label="신규 감독 미션"><svg class="om-medal" viewBox="0 0 40 44" aria-hidden="true"><path fill="#142e4b" d="M2 3h36v21q0 9-18 18Q2 33 2 24Z"/><path fill="none" stroke="#e7c980" stroke-width="1.5" d="M6 7h28v17q0 6-14 14Q6 30 6 24Z"/><path fill="none" stroke="#fff" stroke-width="3" d="m12 20 6 6 10-12"/></svg><div class="om-receipt"><h2>신규 감독 미션 완료</h2><p>모든 보상을 받았습니다.</p></div><div class="om-count" aria-label="전체 미션 완료"><b>'+MISSIONS.length+'</b> / '+MISSIONS.length+'</div></section>';
  const action=m=>m.claimed?'<span class="om-claimed">수령 완료</span>':m.done?'<button type="button" class="om-claim" data-onboard-claim="'+m.id+'">보상 받기</button>':'<button type="button" class="om-go" data-tab="'+m.tab+'">'+m.action+'</button>';
  const rows=s.rows.map(m=>'<li class="om-row '+(m.done?'is-done':'')+(m.id===next?.id?' is-next':'')+'"><span class="om-check" aria-hidden="true">'+(m.done?'✓':'')+'</span><div class="om-copy"><strong>'+m.title+'</strong><small>'+m.detail+'</small></div><span class="om-reward">'+label(m)+'</span>'+action(m)+'</li>').join("");
  return '<section class="hub-panel onboarding-missions" aria-label="신규 감독 미션"><header class="om-header"><div><h2>신규 감독 미션</h2><p>'+(ready?'받을 수 있는 보상 '+ready+'개':s.complete?'모든 미션 달성! 남은 보상을 수령하세요.':'첫 시즌을 시작하며 다음 목표를 달성하세요.')+'</p></div><div class="om-head-actions"><div class="om-count"><b>'+s.finished+'</b> / '+MISSIONS.length+'</div>'+toggleMarkup(c,"debut")+'</div></header><div id="om-body-debut" '+(closed?"hidden":"")+'><div class="om-track" role="progressbar" aria-label="신규 감독 미션 진척도" aria-valuemin="0" aria-valuemax="'+MISSIONS.length+'" aria-valuenow="'+s.finished+'"><i style="width:'+s.finished/MISSIONS.length*100+'%"></i></div><ul class="om-list">'+rows+'</ul><footer class="om-final"><div><strong>모든 미션 완료 보상</strong><small>'+label(FINAL)+'</small></div><button type="button" class="om-claim" data-onboard-claim="complete" '+(s.finalReady?'':'disabled')+'>'+ (s.finalReady?'특별 보상 받기':'모든 미션 보상 수령 후 지급')+'</button></footer></div></section>';
 }
 function dailyView(c){
  const s=dailyStatus(c),closed=isFolded(c,"daily"),active=s.rows.find(m=>m.id===selected.get(c.id))||s.rows.find(m=>m.open&&m.done&&!m.claimed)||s.rows[Math.max(0,s.day-1)];
  const dayButtons=s.rows.map(m=>'<button type="button" class="om-day '+(m.id===active.id?'active ':'')+(m.claimed?'is-paid':'')+'" data-onboard-day="'+m.id+'" aria-pressed="'+(m.id===active.id)+'"><b>'+m.day+'일차</b><span>'+(m.claimed?'수령 완료':m.done?'보상 가능':m.open?'진행 가능':'접속 대기')+'</span></button>').join("");
  const available=active.claimed?'<span class="om-claimed">수령 완료</span>':active.done?'<button type="button" class="om-claim" data-onboard-daily="'+active.id+'">보상 받기</button>':active.open?'<button type="button" class="om-go" data-tab="'+active.tab+'">'+active.action+'</button>':'<span class="om-day-wait">이전 접속일 이후 순차 진행</span>';
  const ready=s.rows.filter(m=>m.done&&!m.claimed).length;
  return '<section class="hub-panel onboarding-missions om-daily" aria-label="신규 감독 7일 미션"><header class="om-header"><div><h2>신규 감독 7일 미션</h2><p>'+(s.claimed===7?'7일 미션 보상 수령 완료':'누적 접속 '+s.day+'일 · 매일 접속하지 않아도 이어집니다.')+'</p></div><div class="om-head-actions"><div class="om-count" aria-label="수령한 보상"><b>'+s.claimed+'</b> / 7</div>'+toggleMarkup(c,"daily")+'</div></header><div id="om-body-daily" '+(closed?"hidden":"")+'><div class="om-track" role="progressbar" aria-label="7일 미션 보상 수령" aria-valuemin="0" aria-valuemax="7" aria-valuenow="'+s.claimed+'"><i style="width:'+s.claimed/7*100+'%"></i></div><div class="om-days" role="group" aria-label="일차별 미션">'+dayButtons+'</div><section class="om-day-detail"><div class="om-day-info"><small>'+active.day+'일차 · '+(active.open?'진행 '+active.progress+' / '+active.target:'다음 접속일 순차 공개')+'</small><strong>'+active.title+'</strong><span>'+active.detail+' · <b>'+label(active)+'</b></span></div>'+available+'</section>'+(ready>1?'<p class="om-day-ready">수령 가능한 보상 '+ready+'개 · 일차를 선택해 받으세요.</p>':'')+'</div></section>';
 }
 function lineupGuide(c,dirty){if(status(c).rows.find(m=>m.id==="lineup").done)return "";return '<section class="om-lineup-guide" aria-label="신규 감독 선발 미션"><div><strong>첫 선발 명단 완성</strong><p>기본 선발 11명을 그대로 사용하거나 전술을 변경하세요.</p></div><button type="button" class="om-go" data-onboard-lineup="1" '+(dirty?'disabled':'')+'>'+(dirty?'명단 저장 후 완료':'현재 명단 확인 완료')+'</button></section>';}
 root.FIFOSOnboardingMissions={MISSIONS,FINAL,DAYS,facts,status,claim,totals,packKeys,label,view,lineupGuide,dayKey,metrics,visit,dailyStatus,claimDaily,dailyView,toggle,selectDay,reward};
})(globalThis);

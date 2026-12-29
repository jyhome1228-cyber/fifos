"use strict";
(function(root){
 // Career-scoped receipts, independent of the account welcome bundle and existing prizes.
 const MISSIONS=Object.freeze([
  {id:"appointment",title:"새로운 감독의 시작",detail:"구단 부임을 완료하세요.",ep:500},
  {id:"pack",title:"첫 선수단 점검",detail:"선발 명단을 확인하세요.",tickets:3,tab:"lineup",action:"선발 확인"},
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
  {id:"day4",title:"강해지는 선수단",metric:"matches",target:1,detail:"경기 1회 완료",ep:1000,tab:"match",action:"경기 준비"},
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
  const cups=Object.entries(c.matchRewards||{}).filter(([key,r])=>{const parts=key.split("|");return parts.length===5&&parts[1]==="cup"&&parts.slice(3).includes(c.clubId)&&(r?.ticket===1||r?.careerMatch===true);});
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
  return {...c,fmMissionRewards:{...c.fmMissionRewards,["daily/"+id]:toEP(m)},onboardingDays:{...d,claimed:[...dailyReceipts(c),id]}};
 }
 // Presentation preference is browser-local; mission receipts live in the career.
 const folded=new Map(),selected=new Map();
 const prefKey=(c,section)=>"forza.mission.fold."+section+"."+c.id;
 function isFolded(c,section){const key=prefKey(c,section);if(folded.has(key))return folded.get(key);try{return root.localStorage?.getItem(key)==="1"}catch{return false}}
 function toggle(c,section){if(!["debut","daily","season"].includes(section))return;const key=prefKey(c,section),value=!isFolded(c,section);folded.set(key,value);try{root.localStorage?.setItem(key,value?"1":"0")}catch{}}
 function selectDay(c,id){if(DAY_BY_ID.has(id))selected.set(c.id,id);}
 function toggleMarkup(c,section,overlay){const open=!overlay&&!isFolded(c,section);return '<button type="button" class="om-fold" data-onboard-toggle="'+section+'" aria-expanded="'+open+'" aria-controls="om-body-'+section+'">'+(open?"접기":"펼치기")+'<span aria-hidden="true">'+(open?"−":"+")+'</span></button>';}
 function toEP(m){return (m.ep||0)+(m.tickets||0)*100+Object.values(m.packs||{}).reduce((n,v)=>n+v*1000,0)}
 function reward(c,id){const m=BY_ID.get(id)||DAY_BY_ID.get(id)||SEASON_BY_ID.get(id);return m?{id:m.id,ep:toEP(m)}:null;}
 function receipts(c){return [...new Set(c.onboardingMissions?.version===1&&Array.isArray(c.onboardingMissions.claimed)?c.onboardingMissions.claimed:[])].filter(id=>BY_ID.has(id));}
 function facts(c){
  const own=f=>[f?.home,f?.away].includes(c.clubId)&&Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals)&&f.homeGoals>=0&&f.awayGoals>=0;
  const fixtures=[...(c.fixtures||[]),...Object.values(c.extraMatches||{}),...(c.crownCup?.rounds||[]).flatMap(r=>r.fixtures||[])].filter(own);
  const matchRewards=Object.entries(c.matchRewards||{}).filter(([key,r])=>{const parts=key.split("|");return parts.length===5&&["league","cup"].includes(parts[1])&&parts.slice(3).includes(c.clubId)&&(r?.ticket===1||r?.careerMatch===true);}).map(([,r])=>r);
  const past=(c.seasonHistory||[]).map(h=>h.tables?.[h.ownLeague]?.find(r=>r.id===c.clubId)).filter(Boolean);
  const played=!!(fixtures.length||matchRewards.length||c.seasonCarry?.matches>0||past.some(r=>r.p>0));
  const win=fixtures.some(f=>f.penaltyWinner?f.penaltyWinner===c.clubId:(f.homeGoals-f.awayGoals)*(f.home===c.clubId?1:-1)>0)||matchRewards.some(r=>r.ep===450)||past.some(r=>r.w>0);
  const growth=Object.values(c.growth?.allocations||{}).some(stats=>Object.values(stats||{}).some(n=>Number.isInteger(n)&&n>0));
  return {appointment:!!(c.id&&c.clubId&&c.manager),pack:!!(c.lineup?.ids?.length===11||played)||(c.specialPacks?.history||[]).some(r=>r?.playerId&&r.packId&&!["trade","reward"].includes(r.packId)),lineup:!!(c.lineup?.ids?.length===11||played),match:played,win,growth};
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
  return {...c,fmMissionRewards:{...c.fmMissionRewards,["debut/"+id]:toEP(BY_ID.get(id))},onboardingMissions:{version:1,claimed:[...receipts(c),id]}};
 }
 function totals(c){
  const out={tickets:0,ep:0,packs:{}};
  for(const m of [...receipts(c).filter(id=>!Object.hasOwn(c.fmMissionRewards||{},"debut/"+id)).map(id=>BY_ID.get(id)),...dailyReceipts(c).filter(id=>!Object.hasOwn(c.fmMissionRewards||{},"daily/"+id)).map(id=>DAY_BY_ID.get(id)),...seasonReceipts(c).filter(x=>!Object.hasOwn(c.fmMissionRewards||{},"season/"+x.season+"/"+x.id)).map(x=>x.m)]){out.tickets+=m.tickets||0;out.ep+=m.ep||0;for(const [key,n] of Object.entries(m.packs||{}))out.packs[key]=(out.packs[key]||0)+n;}
  out.ep+=Object.values(c.fmMissionRewards||{}).reduce((n,v)=>n+(Number.isFinite(v)?v:0),0);return out;
 }
 function packKeys(c,packId){const keys=[];for(const id of receipts(c).filter(id=>!Object.hasOwn(c.fmMissionRewards||{},"debut/"+id)))for(let i=1;i<=(BY_ID.get(id).packs?.[packId]||0);i++)keys.push("onboarding/"+id+"/"+packId+"/"+i);for(const id of dailyReceipts(c).filter(id=>!Object.hasOwn(c.fmMissionRewards||{},"daily/"+id)))for(let i=1;i<=(DAY_BY_ID.get(id).packs?.[packId]||0);i++)keys.push("onboarding-days/"+id+"/"+packId+"/"+i);for(const {season,id,m} of seasonReceipts(c).filter(x=>!Object.hasOwn(c.fmMissionRewards||{},"season/"+x.season+"/"+x.id)))for(let i=1;i<=(m.packs?.[packId]||0);i++)keys.push("season-challenge/"+season+"/"+id+"/"+packId+"/"+i);return keys;}

 // Season challenges are independent from debut/daily receipts. Only seasons
 // visited after this feature was introduced are tracked; pending rewards survive rollover.
 const SEASON=Object.freeze([
  {id:"streak3",title:"승리의 흐름",detail:"정규 리그 3연승",target:3,metric:"streak",tickets:10,tab:"match",action:"경기 준비"},
  {id:"streak5",title:"멈출 수 없는 질주",detail:"정규 리그 5연승",target:5,metric:"streak",packs:{sc60:1},tab:"match",action:"경기 준비"},
  {id:"youth",title:"미래의 주역",detail:"23세 이하 선수 1명 리그 5경기 출전 및 성장 2 PT 배분",target:1,metric:"youth",packs:{sc70:1},tab:"training",action:"선수 성장"},
  {id:"wins10",title:"승점의 설계자",detail:"정규 리그 10승",target:10,metric:"wins",ep:2000,tab:"match",action:"경기 준비"},
  {id:"title",title:"리그 챔피언",detail:"정규 리그 최종 1위",target:1,metric:"title",packs:{special85:1},ep:5000,tab:"standings",action:"리그 순위"},
  {id:"promotion",title:"더 높은 무대로",detail:"시즌 결산에서 상위 리그 승격",target:1,metric:"promotion",packs:{legendary:1},tickets:20,tab:"world",action:"시즌 결산"},
  {id:"top4",title:"최고의 무대",detail:"1부 리그 정규 시즌 최종 4위 이내",target:1,metric:"top4",packs:{legendary:1},tickets:20,tab:"standings",action:"리그 순위"}
 ].map(Object.freeze));
 const SEASON_BY_ID=new Map(SEASON.map(m=>[m.id,m]));
 const seasonRecords=c=>c.seasonChallenges?.version===1&&c.seasonChallenges.records?c.seasonChallenges.records:{};
 const alloc=c=>Object.fromEntries(Object.entries(c.growth?.allocations||{}).map(([id,v])=>[id,Object.values(v||{}).reduce((n,x)=>n+(Number.isInteger(x)&&x>0?x:0),0)]));
 function leagueProgress(c){
  let wins=0,streak=0,run=0;const apps={};
  const managed=root.FIFOSJourney?.managed(c)|| (c.fixtures||[]).filter(f=>[f.home,f.away].includes(c.clubId)).map(f=>({f,club:c.clubId}));
  let last=null;
  for(const {f,club} of managed.slice().sort((a,b)=>a.f.round-b.f.round)){
   if(!Number.isInteger(f.homeGoals)||!Number.isInteger(f.awayGoals)||f.homeGoals<0||f.awayGoals<0){run=0;continue;}
   if(last!==null&&f.round!==last+1)run=0;
   last=f.round;
   const home=f.home===club,side=home?"home":"away";
   if(home?f.homeGoals>f.awayGoals:f.awayGoals>f.homeGoals){wins++;streak=Math.max(streak,++run);}else run=0;
   const rated=f.report?.ratings?.[side],fit=f.report?.fitness?.[side],rows=Array.isArray(rated)&&rated.length?rated:Array.isArray(fit)?fit:[];
   const ids=new Set(rows.filter(r=>Array.isArray(r)?Number(r[2])>0:Number(r?.minutes)>0).map(r=>Array.isArray(r)?r[0]:r.id).filter(Boolean));
   for(const id of ids)apps[id]=(apps[id]||0)+1;
  }
  return {wins,streak,apps};
 }
 function syncSeason(c,players=[]){
  if(!c?.season||!c.leagueId)return c;
  const records=seasonRecords(c),old=records[c.season],baseline=old?.baseline||alloc(c),a=alloc(c),p=leagueProgress(c);
  const candidates=players.filter(x=>Number.isFinite(x.age)&&x.age<=23&&x.age>=15&&!x.id?.startsWith("LEG-")).map(x=>({id:x.id,name:x.nameKo||x.name||"",played:p.apps[x.id]||0,pt:Math.max(0,(a[x.id]||0)-(baseline[x.id]||0))}));
  candidates.sort((x,y)=>(Math.min(5,y.played)/5+Math.min(2,y.pt)/2)-(Math.min(5,x.played)/5+Math.min(2,x.pt)/2));
  const best=candidates[0]||null,youth=!!old?.youth||candidates.some(x=>x.played>=5&&x.pt>=2);
  const final=root.FIFOSWorldSeason?.leagueRewardResult?.(c);
  const next={league:c.leagueId,clubId:c.clubId,baseline,wins:p.wins,streak:p.streak,youth,best,title:!!old?.title||final?.rank===1,top4:!!old?.top4||!!(final&&final.rank<=4&&String(c.leagueId).endsWith("1")),claimed:old?.claimed||[]};
  if(old&&JSON.stringify(old)===JSON.stringify(next))return c;
  return {...c,seasonChallenges:{version:1,records:{...records,[c.season]:next}}};
 }
 function seasonRows(c,season=c.season){
  const r=seasonRecords(c)[season];if(!r)return [];
  const history=(c.seasonHistory||[]).find(h=>h.season===season),old=history&&root.FIFOSWorldSeason?.seasonRecord?.(history,history.clubId||r.clubId||c.clubId);
  const promotion=!!old?.up,rank=old?.row?.rank,claimed=new Set(r.claimed||[]);
  const metrics={streak:r.streak,wins:r.wins,youth:r.youth?1:0,title:r.title||rank===1?1:0,promotion:promotion?1:0,top4:r.top4||!!(rank&&rank<=4&&String(r.league).endsWith("1"))?1:0};
  return SEASON.filter(m=>m.id!==(String(r.league).endsWith("1")?"promotion":"top4")).map(m=>({...m,progress:Math.min(m.target,metrics[m.metric]||0),done:(metrics[m.metric]||0)>=m.target||claimed.has(m.id),claimed:claimed.has(m.id),best:r.best,archived:season!==c.season}));
 }
 function seasonReceipts(c){return Object.entries(seasonRecords(c)).flatMap(([season,r])=>[...new Set(r.claimed||[])].filter(id=>SEASON_BY_ID.has(id)).map(id=>({season,id,m:SEASON_BY_ID.get(id)})));}
 function claimSeason(c,season,id){
  const records=seasonRecords(c),row=seasonRows(c,season).find(m=>m.id===id);
  if(!row?.done)throw Error("시즌 미션을 먼저 완료하세요.");
  if(row.claimed)throw Error("이미 받은 시즌 미션 보상입니다.");
  return {...c,fmMissionRewards:{...c.fmMissionRewards,["season/"+season+"/"+id]:toEP(row)},seasonChallenges:{version:1,records:{...records,[season]:{...records[season],claimed:[...(records[season].claimed||[]),id]}}}};
 }
 const seasonSelected=new Map();
 function selectSeason(c,season){if(Object.hasOwn(seasonRecords(c),season))seasonSelected.set(c.id,season);}
 const safe=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
 function seasonView(c,overlay=false){
  const records=seasonRecords(c),seasons=Object.keys(records).sort().reverse();if(!seasons.length)return "";
  const pending=seasons.find(s=>s!==c.season&&seasonRows(c,s).some(m=>m.done&&!m.claimed));
  const active=seasons.includes(seasonSelected.get(c.id))?seasonSelected.get(c.id):pending||c.season;
  const rows=seasonRows(c,active),done=rows.filter(m=>m.done).length,ready=rows.filter(m=>m.done&&!m.claimed).length,closed=overlay||isFolded(c,"season");
  const nav=seasons.length>1?'<div class="om-season-nav" aria-label="시즌 선택">'+seasons.map(s=>'<button type="button" class="om-fold '+(s===active?'is-current':'')+'" data-onboard-season-select="'+safe(s)+'" aria-pressed="'+(s===active)+'">'+safe(s)+(seasonRows(c,s).some(m=>m.done&&!m.claimed)?' · 보상':'')+'</button>').join("")+'</div>':"";
  const list=rows.map(m=>{
   const detail=m.id==="youth"&&!m.done&&m.best?m.detail+' · '+safe(m.best.name)+' '+Math.min(5,m.best.played)+'/5경기, '+Math.min(2,m.best.pt)+'/2 PT':m.detail;
   const action=m.claimed?'<span class="om-claimed">수령 완료</span>':m.done?'<button type="button" class="om-claim" data-onboard-season="'+m.id+'" data-mission-season="'+safe(active)+'">보상 받기</button>':m.archived?'<span class="om-claimed">시즌 종료</span>':'<button type="button" class="om-go" data-tab="'+m.tab+'">'+m.action+'</button>';
   return '<li class="om-row '+(m.done?'is-done':'')+'"><span class="om-check" aria-hidden="true">'+(m.done?'✓':'')+'</span><div class="om-copy"><strong>'+m.title+' <small>('+m.progress+'/'+m.target+')</small></strong><small>'+detail+'</small></div><span class="om-reward">'+label(m)+'</span>'+action+'</li>';
  }).join("");
  return '<section class="hub-panel onboarding-missions om-season" aria-label="시즌 도전 미션"><header class="om-header"><div><h2>시즌 도전 미션</h2><p>'+safe(active)+' 시즌 · '+(ready?'받을 수 있는 보상 '+ready+'개':'시즌 성적과 유망주 육성에 도전하세요.')+'</p></div><div class="om-head-actions"><div class="om-count"><b>'+done+'</b> / '+rows.length+'</div>'+toggleMarkup(c,"season",overlay)+'</div></header><div id="om-body-season" '+(closed?'hidden':'')+'>'+nav+'<div class="om-track" role="progressbar" aria-label="시즌 도전 진행률" aria-valuemin="0" aria-valuemax="'+rows.length+'" aria-valuenow="'+done+'"><i style="width:'+done/rows.length*100+'%"></i></div><ul class="om-list">'+list+'</ul></div></section>';
 }
 // The guide is independent of rewards. Persist only progress in this career.
 const TOUR_TABS=["overview","club","squad","market","lineup","match"];
 const TOUR_END=TOUR_TABS.length;
 function tourStep(c){
  const t=c?.welcomeTour;
  if(!t||!Number.isInteger(t.step)||t.step<0||c.completedSeason||t.version===2&&t.step>=TOUR_END||facts(c).match)return null;
  if(t.version===2)return t.step<TOUR_END?t.step:null;
  // A completed/dismissed old tour must not pop back up.
  return t.version===1&&t.step<3?t.step:null;
 }
 function advanceTour(c,tab){
  const old=tourStep(c),target=TOUR_TABS.indexOf(tab);
  if(old===null&&c?.welcomeTour?.version===2&&c.welcomeTour.step<TOUR_END&&facts(c).match)return {...c,welcomeTour:{version:2,step:TOUR_END}};
  if(old===null||target<0||target<=old&&c.welcomeTour.version===2)return c;
  return {...c,welcomeTour:{version:2,step:Math.max(old,target)}};
 }
 function dismissTour(c){return tourStep(c)===null?c:{...c,welcomeTour:{version:2,step:TOUR_END}};}
 function restartTour(c){return facts(c).match||c.completedSeason?c:{...c,welcomeTour:{version:2,step:0}};}
 function leagueHint(league,c){
  const rules=root.FIFOSCompetitions?.leagueRules?.(c.leagueId);
  const n=league?.teams?.length;
  const region=root.FIFOSCore?.COUNTRIES?.[c.leagueId.slice(0,3)];
  const name=(region?region+" "+c.leagueId.slice(3)+"부 · ":"")+(league?.nameKo||"소속 리그");
  const parts=[safe(name)+(n?" · "+n+"개 구단 · 팀당 "+(n-1)*2+"경기":"")];
  if(rules?.automatic)parts.push("1–"+rules.automatic+"위 자동 승격");
  if(rules?.playoff?.length)parts.push(rules.playoff.join("·")+"위 승격 플레이오프");
  if(rules?.relegation&&n)parts.push((n-3)+"·"+(n-2)+"위 잔류 플레이오프, 최하위 "+rules.relegation+"팀 강등");
  if(rules&&!rules.automatic)parts.push("리그 우승에 도전");
  return parts.join(" / ");
 }
 function tourView(c,club,tab,league,dirty=false){
  const step=tourStep(c),index=TOUR_TABS.indexOf(tab);
  if(step===null||index<0||index>0&&index<step&&!dirty)return "";
  const current=tab==="overview"?step:index;
  const names=["구단 부임","구단 이해","선수단 확인","이적시장","선발 및 전술","첫 경기 준비"];
  const titles=["부임을 환영합니다","우리 구단을 알아볼까요?","선수단을 확인해 주세요","이적시장을 살펴보세요","선발 11명과 전술을 확인하세요","이제 첫 경기를 시작할 차례입니다"];
  const copies=[
   safe(c.manager.endsWith("감독님")?c.manager:c.manager.endsWith("감독")?c.manager+"님":c.manager+" 감독님")+", "+safe(club?.nameKo||club?.name||"우리 구단")+"에서 함께할 수석 코치입니다. "+(String(c.leagueId).endsWith("1")?"리그 우승에 도전해 주세요.":"이번 시즌에는 승격에 도전해 봅시다."),
   "구단의 역사, 홈 경기장, 시즌 목표와 현재 전력을 확인하세요.",
   "선수별 포지션, 능력치와 컨디션을 확인하세요. 선수 이름을 눌러 상세 정보를 볼 수 있습니다.",
   "이적시장에서 새 선수를 영입할 수 있습니다. 보유 EP와 이적료를 확인하세요. 영입하지 않고도 기본 선수단으로 경기할 수 있습니다.",
   dirty?"선발 변경 사항을 먼저 저장하거나 취소하세요.":"기본 선발이 준비되어 있습니다. 포메이션을 변경하거나 자동 배치를 이용할 수 있고, 그대로 진행해도 됩니다.",
   "상대 구단과 최근 전적을 확인한 뒤 경기 시작을 누르세요. 첫 직접 경기를 완료하면 퀵매치를 사용할 수 있습니다."
  ];
  const resume=tab==="overview"&&step>0;
  const next=resume?TOUR_TABS[step]:TOUR_TABS[current+1];
  const labels={club:"구단 정보 확인",squad:"선수단 확인",market:"이적시장 확인",lineup:"선발 확인",match:"경기 준비"};
  const actions=next?'<button type="button" class="om-claim coach-guide-next" data-onboard-tour="'+next+'" '+(dirty?'disabled':'')+'>'+(tab==="lineup"&&next==="match"?"선발 확인 · 경기 준비":labels[next])+(resume?" 이어하기":"")+'</button>':"";
  return '<section class="hub-panel om-welcome coach-guide" data-coach-tour-index="'+current+'" aria-label="수석 코치 안내"><div class="coach-guide-copy"><header><strong>수석 코치</strong><span>구단 운영 '+(current+1)+' / '+TOUR_END+' · '+names[current]+'</span></header><h2>'+titles[current]+'</h2><p>'+(resume?'감독님, 남은 첫 경기 준비를 이어서 도와드리겠습니다.':copies[current])+'</p>'+(current===0?'<p class="coach-league">'+leagueHint(league,c)+'</p>':"")+'</div><div class="coach-guide-actions">'+(current===0?(root.FIFOSLeagueGuide?.button("리그·대회 안내 보기")||""):"")+actions+(tab==="squad"?'<button type="button" class="om-tour-skip" data-onboard-tour="lineup">영입 건너뛰기</button>':"")+'<button type="button" class="om-tour-skip" data-onboard-tour="done">안내 건너뛰기</button></div></section>';
 }

 function label(m){return toEP(m).toLocaleString("ko-KR")+" EP";}
 function view(c,overlay=false){
  const s=status(c),closed=overlay||isFolded(c,"debut"),ready=s.rows.filter(m=>m.done&&!m.claimed).length+(s.finalReady?1:0),next=s.rows.find(m=>m.done&&!m.claimed)||s.rows.find(m=>!m.done);
  if(s.finalClaimed)return '<section class="hub-panel onboarding-missions om-complete" aria-label="신규 감독 미션"><svg class="om-medal" viewBox="0 0 40 44" aria-hidden="true"><path fill="#142e4b" d="M2 3h36v21q0 9-18 18Q2 33 2 24Z"/><path fill="none" stroke="#e7c980" stroke-width="1.5" d="M6 7h28v17q0 6-14 14Q6 30 6 24Z"/><path fill="none" stroke="#fff" stroke-width="3" d="m12 20 6 6 10-12"/></svg><div class="om-receipt"><h2>신규 감독 미션 완료</h2><p>모든 보상을 받았습니다.</p></div><div class="om-count" aria-label="전체 미션 완료"><b>'+MISSIONS.length+'</b> / '+MISSIONS.length+'</div></section>';
  const action=m=>m.claimed?'<span class="om-claimed">수령 완료</span>':m.done?'<button type="button" class="om-claim" data-onboard-claim="'+m.id+'">보상 받기</button>':'<button type="button" class="om-go" data-tab="'+m.tab+'">'+m.action+'</button>';
  const rows=s.rows.map(m=>'<li class="om-row '+(m.done?'is-done':'')+(m.id===next?.id?' is-next':'')+'"><span class="om-check" aria-hidden="true">'+(m.done?'✓':'')+'</span><div class="om-copy"><strong>'+m.title+'</strong><small>'+m.detail+'</small></div><span class="om-reward">'+label(m)+'</span>'+action(m)+'</li>').join("");
  return '<section class="hub-panel onboarding-missions" aria-label="신규 감독 미션"><header class="om-header"><div><h2>신규 감독 미션</h2><p>'+(ready?'받을 수 있는 보상 '+ready+'개':s.complete?'모든 미션 달성! 남은 보상을 수령하세요.':'첫 시즌을 시작하며 다음 목표를 달성하세요.')+'</p></div><div class="om-head-actions"><div class="om-count"><b>'+s.finished+'</b> / '+MISSIONS.length+'</div>'+toggleMarkup(c,"debut",overlay)+'</div></header><div id="om-body-debut" '+(closed?"hidden":"")+'><div class="om-track" role="progressbar" aria-label="신규 감독 미션 진척도" aria-valuemin="0" aria-valuemax="'+MISSIONS.length+'" aria-valuenow="'+s.finished+'"><i style="width:'+s.finished/MISSIONS.length*100+'%"></i></div><ul class="om-list">'+rows+'</ul><footer class="om-final"><div><strong>모든 미션 완료 보상</strong><small>'+label(FINAL)+'</small></div><button type="button" class="om-claim" data-onboard-claim="complete" '+(s.finalReady?'':'disabled')+'>'+ (s.finalReady?'특별 보상 받기':'모든 미션 보상 수령 후 지급')+'</button></footer></div></section>';
 }
 function dailyView(c,overlay=false){
  const s=dailyStatus(c),closed=overlay||isFolded(c,"daily"),active=s.rows.find(m=>m.id===selected.get(c.id))||s.rows.find(m=>m.open&&m.done&&!m.claimed)||s.rows[Math.max(0,s.day-1)];
  const dayButtons=s.rows.map(m=>'<button type="button" class="om-day '+(m.id===active.id?'active ':'')+(m.claimed?'is-paid':'')+'" data-onboard-day="'+m.id+'" aria-pressed="'+(m.id===active.id)+'"><b>'+m.day+'일차</b><span>'+(m.claimed?'수령 완료':m.done?'보상 가능':m.open?'진행 가능':'접속 대기')+'</span></button>').join("");
  const available=active.claimed?'<span class="om-claimed">수령 완료</span>':active.done?'<button type="button" class="om-claim" data-onboard-daily="'+active.id+'">보상 받기</button>':active.open?'<button type="button" class="om-go" data-tab="'+active.tab+'">'+active.action+'</button>':'<span class="om-day-wait">이전 접속일 이후 순차 진행</span>';
  const ready=s.rows.filter(m=>m.done&&!m.claimed).length;
  return '<section class="hub-panel onboarding-missions om-daily" aria-label="신규 감독 7일 미션"><header class="om-header"><div><h2>신규 감독 7일 미션</h2><p>'+(s.claimed===7?'7일 미션 보상 수령 완료':'누적 접속 '+s.day+'일 · 매일 접속하지 않아도 이어집니다.')+'</p></div><div class="om-head-actions"><div class="om-count" aria-label="수령한 보상"><b>'+s.claimed+'</b> / 7</div>'+toggleMarkup(c,"daily",overlay)+'</div></header><div id="om-body-daily" '+(closed?"hidden":"")+'><div class="om-track" role="progressbar" aria-label="7일 미션 보상 수령" aria-valuemin="0" aria-valuemax="7" aria-valuenow="'+s.claimed+'"><i style="width:'+s.claimed/7*100+'%"></i></div><div class="om-days" role="group" aria-label="일차별 미션">'+dayButtons+'</div><section class="om-day-detail"><div class="om-day-info"><small>'+active.day+'일차 · '+(active.open?'진행 '+active.progress+' / '+active.target:'다음 접속일 순차 공개')+'</small><strong>'+active.title+'</strong><span>'+active.detail+' · <b>'+label(active)+'</b></span></div>'+available+'</section>'+(ready>1?'<p class="om-day-ready">수령 가능한 보상 '+ready+'개 · 일차를 선택해 받으세요.</p>':'')+'</div></section>';
 }
 function lineupGuide(c,dirty){if(status(c).rows.find(m=>m.id==="lineup").done)return "";return '<section class="om-lineup-guide" aria-label="신규 감독 선발 미션"><div><strong>첫 선발 명단 완성</strong><p>기본 선발 11명을 그대로 사용하거나 전술을 변경하세요.</p></div><button type="button" class="om-go" data-onboard-lineup="1" '+(dirty?'disabled':'')+'>'+(dirty?'명단 저장 후 완료':'현재 명단 확인 완료')+'</button></section>';}
 root.FIFOSOnboardingMissions={MISSIONS,FINAL,DAYS,facts,status,claim,totals,packKeys,label,view,lineupGuide,dayKey,metrics,visit,dailyStatus,claimDaily,dailyView,toggle,selectDay,reward,SEASON,syncSeason,seasonRows,seasonView,claimSeason,selectSeason,tourView,tourStep,advanceTour,dismissTour,restartTour};
})(globalThis);

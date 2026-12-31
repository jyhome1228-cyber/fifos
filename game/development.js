"use strict";
(function(root){
 const VERSION=1,FOCUS_LIMIT=5,SCOUT_LIMIT=3,REPORT_GAMES=2,DEEP_GAMES=3,SHORTLIST_LIMIT=80;
 const players=new Map();
 const hash=s=>{let h=2166136261;for(const ch of String(s)){h=Math.imul(h^ch.charCodeAt(0),16777619);}return h>>>0;};
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function configure(leagues){players.clear();for(const l of leagues||[])for(const t of l.teams||[])for(const p of t.players||[])players.set(p.id,p);}
 function source(p){return players.get(p.id)||p;}
 function withPortrait(p){const raw=players.get(p?.id);return !p?.portrait&&raw?.portrait?{...p,portrait:raw.portrait,face:raw.face}:p;}
 function potential(p){
  if(p.academy&&Number.isFinite(p.potential))return Math.max(p.growthBaseOverall??p.overall,p.potential);
  const raw=source(p),base=Number(raw.growthBaseOverall??raw.baseOverall??raw.overall)||50,age=Number(raw.age)||27;
  const r=hash("development-v1|"+p.id)%100;
  let gap=age<=19?10+r%14:age<=22?6+r%14:age<=24?4+r%10:age<=27?1+r%7:age<=30?r%4:r%2;
  if(age<=22&&r<8)gap+=5;
  return Math.max(base,Math.min(98,base+gap));
 }
 // The same immutable signings list is reused while searching and scouting.
 const signedIds=new WeakMap();
 function signed(c){
  const rows=c?.signings;
  if(!rows?.length)return null;
  if(!signedIds.has(rows))signedIds.set(rows,new Set(rows.map(x=>x.player.id)));
  return signedIds.get(rows);
 }
 function read(c){
  const d=c?.development;
  // Older saves retain watch entries and pending assignments for purchases.
  // Keep completed reports and the original snapshot used for conflict checks.
  const watched=d?.shortlist||[],owned=signed(c);
  const shortlist=owned&&watched.length?watched.filter(id=>!owned.has(id)):watched;
  let reports=d?.reports||{};
  if(owned&&d?.reports){
   for(const id of owned)if(reports[id]?.status==="pending"){
    if(reports===d.reports)reports={...reports};
    delete reports[id];
   }
  }
  return d?.version===VERSION?{...d,points:d.points||{},minutes:d.minutes||{},sessions:d.sessions||{},focus:d.focus||[],shortlist,reports,receipts:d.receipts||{},plans:d.plans||{},practice:d.practice||{},history:d.history||{}}:{version:VERSION,points:{},minutes:{},sessions:{},focus:[],shortlist:[],reports:{},receipts:{},plans:{},practice:{},history:{}};
 }
 function bonus(c,id){const d=c?.development,n=d?.version===VERSION?d.points?.[id]:0;return Number.isSafeInteger(n)&&n>=0?n:0;}
 function focus(c,team,id){
  if(team?.id!==c.clubId||!team.players?.some(p=>p.id===id))throw Error("등록 선수만 집중 훈련할 수 있습니다.");
  const d=read(c),on=d.focus.includes(id);
  if(!on&&d.focus.length>=FOCUS_LIMIT)throw Error("집중 훈련은 최대 "+FOCUS_LIMIT+"명입니다.");
  const plans={...d.plans};if(on)delete plans[id];
  return {...c,development:{...d,plans,focus:on?d.focus.filter(x=>x!==id):[...d.focus,id]}};
 }
 // Explicitly selected attribute plans spend only newly earned training PT,
 // never previously saved points or match-minute PT. Manual focus is retained.
 function planOptions(p){return (root.FIFOSGrowth?.KEYS||Object.keys(p.stats||{})).filter(k=>Number.isFinite(p.stats?.[k])&&p.stats[k]<109);}
 function setPlan(c,team,id,target){
  const p=team?.players?.find(p=>p.id===id);if(!p||team.id!==c.clubId)throw Error("등록 선수만 훈련 계획을 설정할 수 있습니다.");
  if(!["manual","off",...planOptions(p)].includes(target))throw Error("훈련할 능력치를 확인하세요.");
  const d=read(c),plans={...d.plans},focus=d.focus.filter(x=>x!==id);
  if(target==="off"){delete plans[id];return {...c,development:{...d,plans,focus}};}
  if(focus.length>=FOCUS_LIMIT)throw Error("집중 훈련은 최대 "+FOCUS_LIMIT+"명입니다.");
  plans[id]=target;focus.push(id);return {...c,development:{...d,plans,focus}};
 }
 function growthRate(c,p){
  const m=root.FIFOSMindset?.info(c,p)||{type:3,name:"성실형",trait:"",trust:65,morale:65,satisfaction:65,issue:0};
  const personality=[.035,.055,.025,.105,.07][m.type]??.04;
  // Trust, morale, satisfaction and personality alter learning speed only.
  const ageFactor=p.age<=21?1.08:p.age<=26?1:p.age<=30?.92:.80;
  const rate=clamp((1+personality+(m.trust-65)*.004+(m.morale-65)*.002+(m.satisfaction-65)*.0015-(m.issue||0)*.035)*ageFactor,.65,1.30)+(root.FIFOSSquadDevelopment?.mentorBoost(c,p)||0);
  const traitRate=root.FIFOSPlayerTraits?.learning(p)??1;
  return {...m,traitRate,rate:Math.round(rate*traitRate*100)/100};
 }
 function growthReport(c,p){
  const d=read(c),rows=Array.isArray(d.history[p.id])?d.history[p.id]:[],rate=growthRate(c,p),threshold=(Number(p.age)||27)<=23?135:(Number(p.age)||27)<=27?210:300;
  return {rows,rate,threshold,remainder:Math.round(d.minutes[p.id]||0),practice:Math.round((d.practice[p.id]??(d.sessions[p.id]||0)/2)*100),plan:d.focus.includes(p.id)?d.plans[p.id]||"manual":"off",pt:bonus(c,p.id)};
 }
 function shortlist(c,team,id){
  if(!team||team.id===c.clubId||signed(c)?.has(id)||!team.players?.some(p=>p.id===id))throw Error("다른 구단의 선수만 관심 명단에 추가할 수 있습니다.");
  const d=read(c),on=d.shortlist.includes(id);
  if(!on&&d.shortlist.length>=SHORTLIST_LIMIT)throw Error("관심 명단은 최대 "+SHORTLIST_LIMIT+"명입니다.");
  return {...c,development:{...d,shortlist:on?d.shortlist.filter(x=>x!==id):[...d.shortlist,id]}};
 }
 function reportGoal(r){return r?.stage===2?DEEP_GAMES:REPORT_GAMES;}
 function scout(c,team,id){
  const p=team?.players?.find(p=>p.id===id);
  if(!p||team.id===c.clubId||signed(c)?.has(id))throw Error("다른 구단의 선수만 스카우팅할 수 있습니다.");
  const d=read(c),old=d.reports[id];
  if(old?.status==="pending"||old?.status==="complete"&&old.stage===2)throw Error("이미 관찰 중이거나 정밀 보고서를 완료한 선수입니다.");
  if(Object.values(d.reports).filter(r=>r.status==="pending").length>=SCOUT_LIMIT)throw Error("동시 관찰 최대 "+SCOUT_LIMIT+"명입니다.");
  const stage=old?.status==="complete"?2:1;
  return {...c,development:{...d,reports:{...d.reports,[id]:{...old,id,clubId:team.id,name:p.nameKo||p.name,position:p.position,progress:0,stage,status:"pending",started:c.season}}}};
 }
 function estimate(p,stage,prior){
  const raw=source(p),target=potential(p),base=Math.min(target,Number(raw.overall)||50),age=Number(raw.age)||27,h=hash("scout7|"+p.id);
  const radius=stage===2?2+(age<=20?1:0):5+(age<=20?2:0)+(h%2),bias=(h%(2*radius-1))-(radius-1);
  // More observation narrows the simulated estimate; do not publish the
  // internal target to the market. Preserve a previous estimate's bounds.
  const center=target+Math.round(bias*(stage===2?.28:.55)),lo=Math.max(base,center-radius),hi=Math.max(target,Math.min(109,center+radius));
  const low=stage===2&&Number.isFinite(prior?.low)?Math.max(lo,Math.min(target,prior.low)):lo,high=stage===2&&Number.isFinite(prior?.high)?Math.min(hi,Math.max(target,prior.high)):hi;
  return {low:Math.min(target,low),high:Math.max(target,high),confidence:clamp((stage===2?96:78)-(high-low)*2,35,96),observations:stage===2?REPORT_GAMES+DEEP_GAMES:REPORT_GAMES};
 }
 function assessment(c,p){
  const d=read(c),r=d.reports[p.id];if(!r)return {status:"unknown",progress:0,goal:REPORT_GAMES};
  const goal=reportGoal(r),known=Number.isFinite(r.low)&&Number.isFinite(r.high);
  return {status:r.status,stage:r.stage||1,progress:r.status==="complete"?goal:r.progress,goal,low:known?r.low:undefined,high:known?r.high:undefined,confidence:r.confidence,observations:r.observations??(known?REPORT_GAMES:0),refine:r.status==="complete"&&r.stage!==2};
 }
 function trainingRating(c,p){
  const a=c.growth?.allocations?.[p.id]||{};
  return root.FIFOSGrowth?.overallProgress?.(p,a)?.overall??p.growthBaseOverall??p.overall;
 }
 function settle(c,fixture,key,team){
  if(!fixture||!Number.isInteger(fixture.homeGoals)||!Number.isInteger(fixture.awayGoals)||!key||team?.id!==c.clubId)return c;
  const side=fixture.home===c.clubId?"home":fixture.away===c.clubId?"away":null;if(!side)return c;
  const d=read(c);if(d.receipts[key])return c;
  const active=new Map((team.players||[]).map(p=>[p.id,p]));
  const rated=fixture.report?.ratings?.[side],fit=fixture.report?.fitness?.[side];
  const rows=Array.isArray(rated)&&rated.length?rated:Array.isArray(fit)?fit:[];
  const minutes=new Map();for(const row of rows){const id=Array.isArray(row)?row[0]:row?.id,n=Array.isArray(row)?row[2]:row?.minutes;if(active.has(id)&&Number.isFinite(n)&&n>0)minutes.set(id,Math.max(minutes.get(id)||0,clamp(Math.floor(n),0,120)));}
  const points={...d.points},remainder={...d.minutes},sessions={...d.sessions},reports={...d.reports},plans={...d.plans},practice={...d.practice},history={...d.history};
  const group=d.focus.filter(id=>active.has(id)),allocations={...(c.growth?.allocations||{})};let allocated=false;
  const isLeague=!String(key).includes("|cup|"); // Cup appearances still earn minutes, not an extra weekly training session.
  for(const [id,p] of active){
   const target=potential(p),rating=trainingRating(c,p);if(rating>=target)continue;
   const age=Number(p.age)||27,threshold=age<=23?135:age<=27?210:300,actual=minutes.get(id)||0;
   const mind=growthRate(c,p),n=(remainder[id]||0)+actual*mind.rate;
   const on=group.includes(id),selected=plans[id]||"manual",condition=root.FIFOSFitness?.value(c.fitness,id)??100;
   const ready=on&&isLeague&&condition>=60&&!root.FIFOSDiscipline?.blocked(c.discipline,id);
   const oldPractice=practice[id]??(sessions[id]||0)/2,earnedPractice=ready?Math.round(mind.rate*50)/100:0,credit=oldPractice+earnedPractice;
   const matchPT=Math.floor((n+1e-7)/threshold),trainingPT=Math.floor(credit+1e-7),add=matchPT+trainingPT;
   if(add)points[id]=(points[id]||0)+add;
   if(actual||remainder[id])remainder[id]=Math.round((n-matchPT*threshold)*100)/100;
   if(on||practice[id]||sessions[id]){practice[id]=Math.round((credit-trainingPT)*100)/100;delete sessions[id];}
   let auto=0;
   if(on&&selected!=="manual"&&trainingPT>0&&root.FIFOSGrowth?.KEYS.includes(selected)){
    const prev=allocations[id]||{},stat=root.FIFOSGrowth.overallProgress(p,prev).stats[selected],effective=Number(p.stats?.[selected]);
    if(Number.isFinite(stat)&&Number.isFinite(effective)){
     auto=Math.max(0,Math.min(trainingPT,109-stat,109-effective));
     if(auto){allocations[id]={...prev,[selected]:(prev[selected]||0)+auto};allocated=true;}
    }
   }
   if(actual||on){
    const rows=Array.isArray(history[id])?history[id]:[],after=root.FIFOSGrowth?.overallProgress(p,allocations[id]||{})?.overall??rating;
    history[id]=[...rows,{key,season:c.season,round:fixture.round,competition:isLeague?"league":"cup",minutes:actual,matchPT,trainingPT,auto,target:auto?selected:null,rate:mind.rate,trust:mind.trust,personality:mind.name,trained:!!ready,ovr:after,delta:after-rating}].slice(-8);
   }
  }
  for(const [id,r] of Object.entries(reports)){
   if(r.status!=="pending")continue;
   const goal=reportGoal(r),progress=Math.min(goal,(r.progress||0)+1);
   if(progress<goal){reports[id]={...r,progress};continue;}
   const p=players.get(id);
   if(!p){reports[id]={...r,progress,status:"unavailable"};continue;}
   reports[id]={...r,...estimate(p,r.stage===2?2:1,r),progress,status:"complete",completed:c.season};
  }
  const out={...c,development:{...d,points,minutes:remainder,sessions,focus:group,plans,practice,history,reports,receipts:{...d.receipts,[key]:1}}};
  if(allocated)out.growth={version:root.FIFOSGrowth.VERSION,allocations};
  return out;
 }
 root.FIFOSDevelopment=Object.freeze({configure,potential,withPortrait,read,bonus,focus,shortlist,scout,assessment,settle,trainingRating,setPlan,planOptions,growthRate,growthReport,reportGoal,FOCUS_LIMIT,SCOUT_LIMIT,REPORT_GAMES,DEEP_GAMES});
})(globalThis);

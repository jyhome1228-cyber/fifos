"use strict";
(function(root){
 const VERSION=1,FOCUS_LIMIT=5,SCOUT_LIMIT=3,REPORT_GAMES=2,SHORTLIST_LIMIT=80;
 const players=new Map();
 const hash=s=>{let h=2166136261;for(const ch of String(s)){h=Math.imul(h^ch.charCodeAt(0),16777619);}return h>>>0;};
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function configure(leagues){players.clear();for(const l of leagues||[])for(const t of l.teams||[])for(const p of t.players||[])players.set(p.id,p);}
 function source(p){return players.get(p.id)||p;}
 function withPortrait(p){const raw=players.get(p?.id);return !p?.portrait&&raw?.portrait?{...p,portrait:raw.portrait,face:raw.face}:p;}
 function potential(p){
  const raw=source(p),base=Number(raw.growthBaseOverall??raw.baseOverall??raw.overall)||50,age=Number(raw.age)||27;
  const r=hash("development-v1|"+p.id)%100;
  let gap=age<=19?10+r%14:age<=22?6+r%14:age<=24?4+r%10:age<=27?1+r%7:age<=30?r%4:r%2;
  if(age<=22&&r<8)gap+=5;
  return Math.max(base,Math.min(98,base+gap));
 }
 function read(c){
  const d=c?.development;
  return d?.version===VERSION?{...d,points:d.points||{},minutes:d.minutes||{},sessions:d.sessions||{},focus:d.focus||[],shortlist:d.shortlist||[],reports:d.reports||{},receipts:d.receipts||{}}:{version:VERSION,points:{},minutes:{},sessions:{},focus:[],shortlist:[],reports:{},receipts:{}};
 }
 function bonus(c,id){const n=read(c).points[id];return Number.isSafeInteger(n)&&n>=0?n:0;}
 function focus(c,team,id){
  if(team?.id!==c.clubId||!team.players?.some(p=>p.id===id))throw Error("등록 선수만 집중 훈련할 수 있습니다.");
  const d=read(c),on=d.focus.includes(id);
  if(!on&&d.focus.length>=FOCUS_LIMIT)throw Error("집중 훈련은 최대 "+FOCUS_LIMIT+"명입니다.");
  return {...c,development:{...d,focus:on?d.focus.filter(x=>x!==id):[...d.focus,id]}};
 }
 function shortlist(c,team,id){
  if(!team||team.id===c.clubId||!team.players?.some(p=>p.id===id))throw Error("다른 구단의 선수만 관심 명단에 추가할 수 있습니다.");
  const d=read(c),on=d.shortlist.includes(id);
  if(!on&&d.shortlist.length>=SHORTLIST_LIMIT)throw Error("관심 명단은 최대 "+SHORTLIST_LIMIT+"명입니다.");
  return {...c,development:{...d,shortlist:on?d.shortlist.filter(x=>x!==id):[...d.shortlist,id]}};
 }
 function scout(c,team,id){
  const p=team?.players?.find(p=>p.id===id);
  if(!p||team.id===c.clubId)throw Error("다른 구단의 선수만 스카우팅할 수 있습니다.");
  const d=read(c);
  if(d.reports[id])throw Error("이미 관찰 중이거나 완료된 선수입니다.");
  if(Object.values(d.reports).filter(r=>r.status==="pending").length>=SCOUT_LIMIT)throw Error("동시 관찰 최대 "+SCOUT_LIMIT+"명입니다.");
  return {...c,development:{...d,reports:{...d.reports,[id]:{id,clubId:team.id,name:p.nameKo||p.name,position:p.position,progress:0,status:"pending",started:c.season}}}};
 }
 function assessment(c,p){
  const d=read(c),r=d.reports[p.id];
  if(r?.status==="complete")return {status:"complete",low:r.low,high:r.high,progress:REPORT_GAMES};
  if(r?.status==="pending")return {status:"pending",progress:r.progress};
  return {status:"unknown",progress:0};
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
  const points={...d.points},remainder={...d.minutes},sessions={...d.sessions},reports={...d.reports};
  const group=d.focus.filter(id=>active.has(id));
  for(const [id,p] of active){
   if(trainingRating(c,p)>=potential(p))continue; // estimated target: extra acceleration ends, old PT remain usable.
   const age=Number(p.age)||27,threshold=age<=23?135:age<=27?210:300;
   const n=(remainder[id]||0)+(minutes.get(id)||0);
   const on=group.includes(id),s=(sessions[id]||0)+(on?1:0);
   const add=Math.floor(n/threshold)+Math.floor(s/2);
   if(add)points[id]=(points[id]||0)+add;
   if(minutes.has(id)||remainder[id])remainder[id]=n%threshold;
   if(on||sessions[id])sessions[id]=s%2;
  }
  for(const [id,r] of Object.entries(reports)){
   if(r.status!=="pending")continue;
   const progress=Math.min(REPORT_GAMES,r.progress+1);
   if(progress<REPORT_GAMES){reports[id]={...r,progress};continue;}
   const p=players.get(id);
   if(!p){reports[id]={...r,progress,status:"unavailable"};continue;}
   const target=potential(p),raw=source(p),base=Number(raw.overall)||50;
   reports[id]={...r,progress,status:"complete",low:Math.max(base,target-2),high:Math.max(target,Math.min(99,target+2)),completed:c.season};
  }
  return {...c,development:{...d,points,minutes:remainder,sessions,focus:group,reports,receipts:{...d.receipts,[key]:1}}};
 }
 root.FIFOSDevelopment=Object.freeze({configure,potential,withPortrait,read,bonus,focus,shortlist,scout,assessment,settle,trainingRating,FOCUS_LIMIT,SCOUT_LIMIT,REPORT_GAMES});
})(globalThis);

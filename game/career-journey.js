"use strict";
(function(root){
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),read=c=>({board:65,reputation:30,form:[],derbies:{},offers:[],history:[],receipts:{},prospects:{},clubs:{},...c?.journey});
 const hash=s=>{let h=2166136261;for(const x of String(s))h=Math.imul(h^x.charCodeAt(0),16777619);return h>>>0;};
 const ownFixtures=(c,t)=>c.fixtures.filter(f=>[f.home,f.away].includes(t.id)&&Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals));
 function managed(c){const d=read(c),past=d.history.filter(h=>h.season===c.season),out=[];for(const f of c.fixtures||[]){if(!Number.isInteger(f.homeGoals)||!Number.isInteger(f.awayGoals))continue;const old=past.find(h=>f.round>=(h.startRound||1)&&f.round<h.round),start=d.appointmentSeason===c.season?d.appointmentRound||1:1,club=old?.clubId||((f.round>=start)?c.clubId:null);if(club&&[f.home,f.away].includes(club))out.push({f,club});}return out;}
 function derby(t,other){return t?.rivalries?.find(r=>r.opponentTeamId===other?.id)||other?.rivalries?.find(r=>r.opponentTeamId===t?.id)||null;}
 function prospects(c,p){const v=read(c).prospects[p.id]||{};const target=root.FIFOSDevelopment?.potential(p)??p.overall;return {gain:v.gain||0,credit:v.credit||0,minutes:v.minutes||0,trained:v.trained||0,start:v.start??p.growthBaseOverall??p.overall,target};}
 function project(c,p){const row=read(c).prospects[p.id];if(!row?.gain||p.journeyGain===row.gain)return p;
  // Apply after existing allocated PT and age adjustments; no additional PT is consumed.
  const n=Math.max(0,Math.min(row.gain,(root.FIFOSDevelopment?.potential(p)??109)-p.overall)),stats=Object.fromEntries(Object.entries(p.stats||{}).map(([k,v])=>[k,Number.isFinite(v)?Math.min(109,v+n):v]));
  return {...p,overall:p.overall+n,stats,journeyGain:row.gain};
 }
 function develop(c,d,t,f){const rows=f.report?.ratings?.[f.home===t.id?"home":"away"]||[],minutes=new Map(rows.map(r=>Array.isArray(r)?[r[0],r[2]]:[r.id,r.minutes])),profiles={...d.prospects},dev=root.FIFOSDevelopment?.read(c);
  for(const p of t.players){if(p.age>23||p.specialOrigin||p.collection)continue;const target=root.FIFOSDevelopment?.potential(p)??p.overall;if(target<=p.overall)continue;
   const old=profiles[p.id]||{gain:0,credit:0,minutes:0,trained:0,start:p.overall},actual=clamp(Number(minutes.get(p.id))||0,0,120),focus=dev?.focus.includes(p.id)&&!(f.cup||f.competition)&&(!root.FIFOSDiscipline?.blocked(c.discipline,p.id)),rate=root.FIFOSDevelopment?.growthRate(c,p).rate||1;
   if(!actual&&!focus)continue;
   const quality=clamp((target-p.overall)/16,.45,1.35),credit=old.credit+(actual/90*1.1+(focus?.42+(root.FIFOSLegacy?.trainingBonus(c)||0):0))*rate*quality,step=Math.min(Math.floor(credit/7),Math.max(0,target-p.overall));
   profiles[p.id]={...old,gain:old.gain+step,credit:Math.round((credit-step*7)*100)/100,minutes:old.minutes+actual,trained:old.trained+Number(!!focus),lastGain:step,lastRound:f.round};
  }return profiles;
 }
 function settle(c,t,league,f,key){let d=read(c);if(!f?.report||d.receipts[key]||!league||!t||![f.home,f.away].includes(t.id))return c;
  const home=f.home===t.id,other=league.teams.find(x=>x.id===(home?f.away:f.home)),gf=home?f.homeGoals:f.awayGoals,ga=home?f.awayGoals:f.homeGoals,win=Math.sign(gf-ga),isDerby=derby(t,other),cup=String(key).includes("|cup|"),form=[...d.form,{key,gf,ga,win,clubId:t.id,opponent:other?.id,derby:!!isDerby}].slice(-8),recent=form.slice(-5),points=recent.reduce((n,x)=>n+(x.win>0?3:x.win===0?1:0),0);
  const standings=root.FIFOSCompetitions?.standings(league.teams.map(t=>t.id),c.fixtures)||[],rank=standings.find(x=>x.id===t.id)?.rank||Math.ceil(league.teams.length/2),target=c.seasonGoal?.target||Math.ceil(league.teams.length*.65);
  const played=ownFixtures(c,t).length,expect=played>=6?clamp((target-rank)*.22,-2,2):0,delta=(win>0?4:win<0?-4:0)+expect+(isDerby?win*2:0)+(gf-ga>=3?1:ga-gf>=3?-2:0);
  const board=clamp(Math.round(d.board+delta),0,100),reputation=clamp(d.reputation+(win>0?2:win<0?-1:0)+(isDerby&&win>0?2:0),0,100);
  const tenure=(d.tenure||0)+(cup?0:1),fired=!!d.fired||(!c.completedSeason&&!cup&&tenure>=8&&recent.length===5&&points<=3&&board<=25),warned=board<42;
  let offers=d.offers.filter(x=>x.expires>=c.round);
  if(!cup&&(fired||tenure>=6&&reputation>=42&&points>=10&&tenure%4===0)&&!offers.length&&!c.completedSeason){
   const options=standings.filter(x=>x.id!==t.id&&!d.clubs[x.id]&&(fired||x.rank<=rank+3)).sort((a,b)=>fired?b.rank-a.rank:a.rank-b.rank);
   offers=options.slice(0,fired?3:2).map(x=>({id:x.id,season:c.season,created:c.round,expires:c.round+4,reason:fired?"새 감독 선임":"감독 성과에 따른 영입 제안"}));
  }
  // A dismissed manager always has a viable new appointment, even after earlier moves.
  if(fired&&!offers.length&&!c.completedSeason){offers=standings.filter(x=>x.id!==t.id).slice(-3).map(x=>({id:x.id,season:c.season,created:c.round,expires:c.round+4,reason:"새 감독 선임"}));}
  const derbyStats={...d.derbies};if(isDerby){const id=isDerby.rivalryId||other.id,v=derbyStats[id]||{w:0,d:0,l:0};derbyStats[id]={...v,w:v.w+Number(win>0),d:v.d+Number(win===0),l:v.l+Number(win<0),last:[gf,ga]};}
  const bonus=isDerby?win*4:0,fans=clamp((c.fans??60)+bonus,0,100),reaction=isDerby?win>0?"더비 승리! 팬들이 도시의 자존심을 지켰다고 환호합니다.":win<0?"더비 패배에 팬들의 불만이 커졌습니다.":"더비 무승부, 팬들은 다음 맞대결을 기다립니다.":win>0?gf-ga>=3?"압도적인 승리에 팬들이 열광합니다.":"팬들이 승리를 축하합니다.":win<0?points<=3?"최근 부진에 팬들이 변화를 요구합니다.":"팬들이 다음 경기 반등을 원합니다.":"팬들은 승점 1점에 아쉬움을 표합니다.";
  return {...c,fans,journey:{...d,board,reputation,tenure,fired,warned,form,offers,derbies:derbyStats,prospects:develop(c,d,t,f),reaction,receipts:{...d.receipts,[key]:1}}};
 }
 // Move only between clubs in the same active division; keep the complete already-played
 // schedule, account ledgers and all prior club-specific records in an explicit archive.
 const scoped=["lineup","detailTactics","tactic","fitness","discipline","contracts","settledContracts","bids","market","signings","sales","leagueDeals","recruits","cardArchive","freeAgents","careerDevelopment","squadDevelopment","tacticalProgress","roleProgress","teamTraining","mindset","office","seasonGoal","kickers","press","fans"];
 function move(c,league,target,world){const d=read(c),offer=d.offers.find(o=>o.id===target&&o.season===c.season&&o.expires>=c.round);if(!offer||c.completedSeason||league.id!==c.leagueId||target===c.clubId)throw Error("유효한 감독 부임 제안이 아닙니다.");
  const old=league.teams.find(x=>x.id===c.clubId),dest=league.teams.find(x=>x.id===target);if(!old||!dest)throw Error("구단 정보가 없습니다.");
  // Freeze actual registration changes (not effective ratings) for affected clubs.
  const snapshots={...d.clubs},all=(world||[league]).flatMap(l=>l.teams),affected=new Set([c.clubId,target,...(c.signings||[]).map(x=>x.seller),...(c.sales||[]).map(x=>x.buyer),...(c.leagueDeals||[]).flatMap(x=>[x.seller,x.buyer])]);
  const loanFree=root.FIFOSSquadDevelopment?.returnAll(c)||c;
  for(const t of all.filter(t=>affected.has(t.id))){const raw=root.FIFOSRoster.baseTeam(loanFree,t);snapshots[t.id]={players:raw.players.map(p=>{const {growthSignature,journeyGain,enhancementLevel,starLevel,baseStats,baseOverall,growthBaseStats,growthBaseOverall,...rest}=p;return {...rest,stats:growthBaseStats||baseStats||p.stats,overall:growthBaseOverall??baseOverall??p.overall};}),startingXI:root.FIFOSLineup.defaultPlan(raw).ids,formation:raw.formation,...(t.players.some(p=>p.rosterExpansion===true)?{rosterExpansionIds:t.players.filter(p=>p.rosterExpansion===true).map(p=>p.id)}:{})};}
  const archive=Object.fromEntries(scoped.filter(k=>c[k]!==undefined).map(k=>[k,c[k]])),history=[...d.history,{clubId:c.clubId,season:c.season,round:c.round,startRound:d.appointmentSeason===c.season?d.appointmentRound||1:1,reason:d.fired?"경질":"이직",board:d.board,record:managed(c).filter(x=>x.club===c.clubId).map(x=>x.f).map(f=>({round:f.round,home:f.home,away:f.away,homeGoals:f.homeGoals,awayGoals:f.awayGoals})),archive}];
  const next={...c,clubId:target};for(const k of scoped)delete next[k];
  return {...next,careerDevelopment:{...root.FIFOSCareerDevelopment?.read(c),intakes:{},promoted:[],agents:{},leaders:{}},legendRecallV1:c.legendRecallV1?{...c.legendRecallV1,signingIndices:[],saleIndices:[]}:undefined,fitness:{},discipline:{},fans:60,journey:{...d,appointmentRound:c.round,appointmentSeason:c.season,transferIncome:(d.transferIncome||0)+(c.sales||[]).reduce((n,x)=>n+x.fee,0),transferSpent:(d.transferSpent||0)+(root.FIFOSPlayerPacks?.activeSignings(c)||c.signings||[]).reduce((n,x)=>n+x.fee,0),board:65,tenure:0,form:[],fired:false,warned:false,offers:[],history,clubs:snapshots,reaction:"새 구단에서 감독 생활을 시작합니다."}};
 }
 function rollover(c,next){const d=read(c);if(!c.journey)return next;return {...next,journey:{...d,offers:[],fired:false,warned:d.board<42,board:Math.max(42,d.board),form:[],tenure:0}};}
 function snapshot(c,t){const s=read(c).clubs[t.id];if(!s)return t;
  // Backfill newly released base-roster reserves into pre-expansion saves,
  // but never resurrect a player already covered by a newer saved roster.
  const covered=new Set(s.rosterExpansionIds||[]),present=new Set(s.players.map(p=>p.id)),
   added=t.players.filter(p=>p.rosterExpansion===true&&!covered.has(p.id)&&!present.has(p.id));
  if(!added.length)return {...t,...s};
  const used=new Set(s.players.map(p=>p.shirtNumber));
  const reserves=added.map(p=>{const number=used.has(p.shirtNumber)?Array.from({length:99},(_,i)=>i+1).find(n=>!used.has(n)):p.shirtNumber;
   if(number!=null)used.add(number);return {...p,shirtNumber:number??null};});
  return {...t,...s,players:[...s.players,...reserves]};
 }
 root.FIFOSJourney={read,managed,rollover,derby,prospects,project,settle,move,snapshot};
})(globalThis);

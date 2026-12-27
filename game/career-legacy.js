"use strict";
(function(root){
 const read=c=>({version:1,clubs:{},receipts:{},investments:[],...c?.clubLegacy});
 const club=(c,id=c.clubId)=>({scout:1,facility:1,players:{},tactics:{},race:null,stories:[],honours:[],interest:{},...read(c).clubs[id]});
 const prices={scout:[0,500,1000],facility:[0,700,1500]};
 const spent=c=>read(c).investments.reduce((n,x)=>n+x.cost,0);
 const observation=c=>club(c).scout>=2?1:2;
 const candidateCount=c=>5+club(c).scout;
 const trainingBonus=c=>(club(c).facility-1)*.16;
 const cost=(c,type)=>prices[type]?.[club(c)[type]];
 const save=(c,d,v)=>({...c,clubLegacy:{...d,clubs:{...d.clubs,[c.clubId]:v}}});
 function invest(c,type){const d=read(c),v=club(c),fee=cost(c,type);if(!fee||c.completedSeason)throw Error("현재 시설을 투자할 수 없습니다.");if(root.FIFOSEnhancement.ledger(c).balance<fee)throw Error("보유 EP가 부족합니다.");return save(c,{...d,investments:[...d.investments,{clubId:c.clubId,type,level:v[type]+1,cost:fee,season:c.season,round:c.round}]},{...v,[type]:v[type]+1});}
 const value=p=>Math.max(200,Math.round((Math.max(0,p.overall-40)**2*2.5*(p.age<=19?1.35:p.age<=23?1.2:1))/25)*25);
 const history=(c,p)=>{const r=club(c).players[p.id];return {current:value(p),initial:r?.initialValue??value({...p,overall:root.FIFOSJourney?.prospects(c,p).start??p.overall}),...r};};
 const label=p=>p.nameKo||p.name||p.id;
 const rating=t=>t.strength?.rating||t.players.reduce((n,p)=>n+p.overall,0)/Math.max(1,t.players.length);
 function race(c,league,t){if(!league)return null;const rows=root.FIFOSCompetitions.standings(league.teams.map(q=>q.id),c.fixtures),own=rows.find(r=>r.id===t.id),leader=rows[0],rival=rows.find(r=>r.id!==t.id);if(!own||!rival)return null;
  const remaining=c.fixtures.filter(f=>[f.home,f.away].includes(t.id)&&!Number.isInteger(f.homeGoals)).length;
  const rivalRemaining=c.fixtures.filter(f=>[f.home,f.away].includes(rival.id)&&!Number.isInteger(f.homeGoals)).length;
  const gap=leader.points-own.points,lead=own.points-rival.points;
  const status=own.rank===1&&(remaining===0&&leader.id===t.id||lead>rivalRemaining*3)?"champion":remaining===0?"finished":gap>remaining*3?"out":remaining<=8&&gap<=6?"race":own.rank===1?"leading":"season";
  return {season:c.season,leagueId:league.id,status,rank:own.rank,points:own.points,gap,lead,remaining,leader:leader.id,rival:rival.id};
 }
 function induct(p){return p.apps>=120||p.goals>=50||p.apps>=75&&p.titles>=1;}
 function settle(c,t,league,world,f,key){const d=read(c);if(!f?.report||!t||!key||d.receipts[key]||t.id!==c.clubId||![f.home,f.away].includes(t.id))return c;
  const v=club(c),side=f.home===t.id?"home":"away",gf=side==="home"?f.homeGoals:f.awayGoals,ga=side==="home"?f.awayGoals:f.homeGoals;
  const report=f.report,rows=report.ratings?.[side]||[],players={...v.players},tactics={...v.tactics},stories=[...v.stories],honours=[...v.honours],interest={...v.interest};
  const current=root.FIFOSRoster.withTeam(c,t);const ids=new Map(current.players.map(p=>[p.id,p]));
  for(const r of rows){const id=Array.isArray(r)?r[0]:r.id,minutes=Number(Array.isArray(r)?r[2]:r.minutes)||0,p=ids.get(id);if(!p||minutes<=0)continue;
   const old=players[id]||{id,name:label(p),apps:0,minutes:0,goals:0,titles:0,initialValue:value({...p,overall:root.FIFOSJourney?.prospects(c,p).start??p.overall}),firstSeason:c.season};
   const goals=(report.events||report.timeline||[]).filter(e=>e.type==="goal"&&(e.playerId===id||e.scorerId===id||e.player===id)).length;
   players[id]={...old,apps:old.apps+1,minutes:old.minutes+minutes,goals:old.goals+goals,lastSeason:c.season,overall:p.overall,lastValue:value(p),position:p.position};
  }
  const keyT=report[side+"Tactic"]||c.tactic||"balanced",stat=tactics[keyT]||{p:0,w:0,d:0,l:0,gf:0,ga:0};tactics[keyT]={p:stat.p+1,w:stat.w+Number(gf>ga),d:stat.d+Number(gf===ga),l:stat.l+Number(gf<ga),gf:stat.gf+gf,ga:stat.ga+ga};
  let title=v.race;const isCup=String(key).includes("|cup|");
  if(!isCup&&league){title=race(c,league,t);if(title&&(!v.race||v.race.season!==title.season||v.race.status!==title.status||v.race.rank!==title.rank&&title.remaining<=8)){
   const names={champion:"리그 우승 확정",finished:"시즌 최종 순위 확정",out:"우승 경쟁 종료",race:"막판 우승 경쟁",leading:"리그 선두 등극",season:"시즌 경쟁 진행 중"};
   stories.push({season:c.season,round:f.round,text:names[title.status],rank:title.rank,gap:title.gap,remaining:title.remaining});
  }
  if(title?.status==="champion"&&!honours.some(x=>x.season===c.season&&x.leagueId===league.id)){honours.push({season:c.season,leagueId:league.id});for(const p of Object.values(players))if(p.lastSeason===c.season&&ids.has(p.id))players[p.id]={...p,titles:p.titles+1};}
  }
  for(const p of Object.values(players))if(!p.inducted&&induct(p))players[p.id]={...p,inducted:c.season};
  let market=c.market;
  if(!isCup&&!c.completedSeason&&f.round%4===0&&market){
   const week=market.week||0;const candidates=current.players.filter(p=>p.age<=23&&!p.specialOrigin&&!p.collection&&!p.loanOrigin&&!market.offers?.[p.id]&&(market.wait?.[p.id]??-1)<week&&(interest[p.id]??-10)+6<=week&&players[p.id]?.minutes>=270&&(p.overall>=75||root.FIFOSJourney?.prospects(c,p).gain>=2)).sort((a,b)=>value(b)-value(a));
   const p=candidates[0];if(p){const teams=(world||[league]).filter(l=>/1$/.test(l.id)).flatMap(l=>l.teams).filter(x=>x.id!==t.id&&rating(x)>=rating(t)+2&&rating(x)>=75&&p.overall>=rating(x)-14).sort((a,b)=>rating(b)-rating(a));const buyer=teams.slice(0,8).map(x=>root.FIFOSRoster.withTeam(c,x)).find(x=>x.players.length<35&&!x.players.some(q=>q.id===p.id)&&p.overall>=rating(x)-14);
    if(buyer){const fee=Math.ceil(value(p)*1.25/25)*25;market={...market,offers:{...market.offers,[p.id]:{buyer:buyer.id,fee,until:week+3,limit:15,kind:"youth-interest"}}};interest[p.id]=week;stories.push({season:c.season,round:f.round,text:label(p)+"에게 상위 구단 영입 제안 도착",rank:title?.rank});}
   }
  }
  return save({...c,market},{...d,receipts:{...d.receipts,[key]:1}},{...v,players,tactics,race:title,stories:stories.slice(-20),honours,interest});
 }
 root.FIFOSLegacy={read,club,spent,observation,candidateCount,trainingBonus,cost,invest,value,history,race,induct,settle};
})(globalThis);

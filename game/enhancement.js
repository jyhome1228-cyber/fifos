"use strict";
(function(root){
 const START=1000, MATCH=300, WIN=150, MAX=10, CAP=109, HIDDEN_REROLL_COST=500;
 function hiddenRerollSpent(c){const n=c.hiddenSkills?.rerolls??0;if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(n*HIDDEN_REROLL_COST))throw Error("히든 스킬 재추첨 기록 오류");return n*HIDDEN_REROLL_COST;}
 const STEPS=Object.freeze([100,90,80,70,60,50,40,30,20,10].map((probability,i)=>Object.freeze({level:i+1,probability,cost:[100,150,200,300,400,500,650,800,1000,1250][i]})));
 function earned(c){const managed=root.FIFOSJourney?.managed(c)|| (c.fixtures||[]).filter(f=>(f.home===c.clubId||f.away===c.clubId)&&Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals)).map(f=>({f,club:c.clubId})),played=managed.map(x=>x.f),wins=managed.filter(({f,club})=>f.home===club?f.homeGoals>f.awayGoals:f.awayGoals>f.homeGoals).length;const cup=Object.entries(c.matchRewards||{}).reduce((n,[key,r])=>n+(key.startsWith(c.season+"|cup|")&&[MATCH,MATCH+WIN].includes(r.ep)?r.ep:0),0);return START+(c.seasonCarry?.ep||0)+(root.FIFOSPlayerPacks?.saleIncome(c)||0)+(c.sponsorIncome||0)+Object.values(c.finances||{}).reduce((v,r)=>v+r.gate+r.tv+r.sponsor,0)+played.length*MATCH+wins*WIN+cup+(root.FIFOSSpecialCompetitionRewards?.totals(c).ep||0)+(root.FIFOSOnboardingMissions?.totals(c).ep||0)+(c.sales||[]).reduce((v,s)=>v+s.fee,0)+(c.journey?.transferIncome||0);}
 function ledger(c){const history=c.enhancement?.history??[];if(!Array.isArray(history))throw Error("강화 기록 오류");const levels=new Map();let spent=0;
  for(const r of history){const level=levels.get(r?.id)||0,step=STEPS[level];if(!r||typeof r.id!=="string"||!r.id||!step||r.from!==level||r.cost!==step.cost||typeof r.success!=="boolean"||(!r.success&&step.probability===100))throw Error("강화 기록 오류");spent+=r.cost;if(r.success)levels.set(r.id,level+1);}
  for(const payment of c.contractPayments||[])spent+=payment.cost;
  for(const deal of (root.FIFOSPlayerPacks?.activeSignings(c)||c.signings||[]))spent+=deal.fee;
  spent+=c.journey?.transferSpent||0;
  spent+=root.FIFOSPlayerPacks?.purchaseSpent(c)||0;
  spent+=hiddenRerollSpent(c);
  spent+=root.FIFOSLegacy?.spent(c)||0;
  const stars=new Map(),used=new Set([...(c.cardSales||[]).map(x=>x.cardId),...(c.specialPacks?.history||[]).flatMap(x=>(x.tradeInputs||[]).map(v=>v.cardId))]);
  for(const a of c.starAttempts||[]){
   const n=stars.get(a.id)||0,idx=Number(String(a.cardId).slice(5))-1;
   if(!a.id||a.from!==n||n>=5||typeof a.success!=="boolean"||used.has(a.cardId)||a.cardId!=="card-"+(idx+1)||!a.material||c.specialPacks?.history?.[idx]?.playerId!==a.material)throw Error("스타 강화 기록 오류");
   used.add(a.cardId);spent+=2000;if(a.success)stars.set(a.id,n+1);
  }
  const total=earned(c);if(spent>total)throw Error("강화 포인트 기록 오류");spent+=Object.values(c.finances||{}).reduce((n,r)=>n+r.wages,0);return {history,levels,stars,spent,total,balance:total-spent};
 }
 function apply(p,level){if(!Number.isInteger(level)||level<0||level>MAX)throw Error("강화 단계 오류");if(!level&&!p.enhancementLevel)return p;const overall=p.baseOverall??p.overall,stats=p.baseStats??p.stats??{};if(p.enhancementLevel===level)return p;
  const boost=v=>Number.isFinite(v)?Math.min(CAP,v+level):v;
  return {...p,baseOverall:overall,baseStats:stats,enhancementLevel:level,overall:boost(overall),stats:Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,boost(v)]))};
 }
 function player(c,p,log=ledger(c)){const n=log.stars?.get(p.id)||0,q=apply(p,log.levels.get(p.id)||0);
  if(!n||q.starLevel===n)return q;
  const add=v=>Number.isFinite(v)?v+n-(q.starLevel||0):v;
  return {...q,starLevel:n,overall:add(q.overall),stats:Object.fromEntries(Object.entries(q.stats||{}).map(([k,v])=>[k,add(v)]))};}
 function pool(c,rawTeam,catalog=[]){if(!rawTeam||rawTeam.id!==c.clubId)throw Error("현재 구단을 찾을 수 없습니다.");const owned=new Set((c.legendRecallV1||c.cardSales?.length)?root.FIFOSPlayerPacks.cardCopies(c).filter(x=>c.legendRecallV1?["storage","registered"].includes(x.state):x.state!=="sold").map(x=>x.playerId):c.specialPacks?.owned||[]),base=new Map(rawTeam.players.map(p=>[p.id,p]));
  for(const deal of (root.FIFOSPlayerPacks?.activeSignings(c)||c.signings||[]))base.set(deal.player.id,deal.player);
  for(const p of c.recruits||[])if(owned.has(p.id))base.set(p.id,p);
  for(const p of catalog||[])if(owned.has(p.id)&&!base.has(p.id))base.set(p.id,p);
  return [...base.values()].filter(p=>!c.freeAgents?.some(x=>x.id===p.id)&&!c.sales?.some(s=>s.player.id===p.id));
 }
 // Read historical bonuses and charges only. No new attempts.
 root.FIFOSEnhancement={START,MATCH,WIN,MAX,CAP,STEPS,HIDDEN_REROLL_COST,hiddenRerollSpent,earned,ledger,apply,player,pool};
})(globalThis);

"use strict";
(function(root){
 const START=1000, MATCH=300, WIN=150, MAX=10, CAP=109;
 const STEPS=Object.freeze([100,90,80,70,60,50,40,30,20,10].map((probability,i)=>Object.freeze({level:i+1,probability,cost:[100,150,200,300,400,500,650,800,1000,1250][i]})));
 function earned(c){const played=(c.fixtures||[]).filter(f=>(f.home===c.clubId||f.away===c.clubId)&&Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals)),wins=played.filter(f=>f.home===c.clubId?f.homeGoals>f.awayGoals:f.awayGoals>f.homeGoals).length;const cup=Object.entries(c.matchRewards||{}).reduce((n,[key,r])=>n+(key.startsWith(c.season+"|cup|")&&[MATCH,MATCH+WIN].includes(r.ep)?r.ep:0),0);return START+(c.seasonCarry?.ep||0)+(root.FIFOSPlayerPacks?.saleIncome(c)||0)+(c.sponsorIncome||0)+Object.values(c.finances||{}).reduce((v,r)=>v+r.gate+r.tv+r.sponsor,0)+played.length*MATCH+wins*WIN+cup+(c.sales||[]).reduce((v,s)=>v+s.fee,0);}
 function ledger(c){const history=c.enhancement?.history??[];if(!Array.isArray(history))throw Error("강화 기록 오류");const levels=new Map();let spent=0;
  for(const r of history){const level=levels.get(r?.id)||0,step=STEPS[level];if(!r||typeof r.id!=="string"||!r.id||!step||r.from!==level||r.cost!==step.cost||typeof r.success!=="boolean"||(!r.success&&step.probability===100))throw Error("강화 기록 오류");spent+=r.cost;if(r.success)levels.set(r.id,level+1);}
  for(const payment of c.contractPayments||[])spent+=payment.cost;
  for(const deal of c.signings||[])spent+=deal.fee;
  spent+=root.FIFOSPlayerPacks?.purchaseSpent(c)||0;
  const total=earned(c);if(spent>total)throw Error("강화 포인트 기록 오류");spent+=Object.values(c.finances||{}).reduce((n,r)=>n+r.wages,0);return {history,levels,spent,total,balance:total-spent};
 }
 function apply(p,level){if(!Number.isInteger(level)||level<0||level>MAX)throw Error("강화 단계 오류");if(!level&&!p.enhancementLevel)return p;const overall=p.baseOverall??p.overall,stats=p.baseStats??p.stats??{};if(p.enhancementLevel===level)return p;
  const boost=v=>Number.isFinite(v)?Math.min(CAP,v+level):v;
  return {...p,baseOverall:overall,baseStats:stats,enhancementLevel:level,overall:boost(overall),stats:Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,boost(v)]))};
 }
 function player(c,p,log=ledger(c)){return apply(p,log.levels.get(p.id)||0);}
 function pool(c,rawTeam,catalog=[]){if(!rawTeam||rawTeam.id!==c.clubId)throw Error("현재 구단을 찾을 수 없습니다.");const owned=new Set(c.cardSales?.length?root.FIFOSPlayerPacks.cardCopies(c).filter(x=>x.state!=="sold").map(x=>x.playerId):c.specialPacks?.owned||[]),base=new Map(rawTeam.players.map(p=>[p.id,p]));
  for(const deal of c.signings||[])base.set(deal.player.id,deal.player);
  for(const p of c.recruits||[])if(owned.has(p.id))base.set(p.id,p);
  for(const p of catalog||[])if(owned.has(p.id)&&!base.has(p.id))base.set(p.id,p);
  return [...base.values()].filter(p=>!c.freeAgents?.some(x=>x.id===p.id)&&!c.sales?.some(s=>s.player.id===p.id));
 }
 function random(){if(root.crypto?.getRandomValues){const a=new Uint32Array(1);root.crypto.getRandomValues(a);return a[0]/4294967296;}return Math.random();}
 function attempt(c,rawTeam,catalog,id,rng=random){const log=ledger(c),raw=pool(c,rawTeam,catalog).find(p=>p.id===id),p=raw&&root.FIFOSGrowth?.hasAllocations(c)?root.FIFOSGrowth.apply(c,raw):raw;if(!p)throw Error("등록 선수 또는 획득한 카드만 강화할 수 있습니다.");const level=log.levels.get(id)||0,step=STEPS[level];if(!step)throw Error("최대 강화 단계입니다.");if(log.balance<step.cost)throw Error("강화 포인트가 부족합니다.");
  const n=rng();if(!Number.isFinite(n)||n<0||n>=1)throw Error("난수 오류");const success=n<step.probability/100,to=level+(success?1:0),record={id,from:level,cost:step.cost,success};
  return {next:{...c,enhancement:{history:[...log.history,record]}},record,step,before:apply(p,level),after:apply(p,to),target:apply(p,level+1)};
 }
 const tier=n=>n<=4?"bronze":n<=7?"silver":"gold";
 root.FIFOSEnhancement={START,MATCH,WIN,MAX,CAP,STEPS,earned,ledger,apply,player,pool,attempt,tier};
})(globalThis);

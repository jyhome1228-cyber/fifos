"use strict";
(function(root){
 const LEG="LEGENDARY",STAR="STAR-CHALLENGER";
 const legendary=Object.freeze([
  {stage:"16강",participation:[7,1800],win:[3,800]},
  {stage:"8강",participation:[8,2200],win:[4,1000]},
  {stage:"준결승",participation:[10,3000],win:[5,1500]},
  {stage:"결승",participation:[12,4000],win:[20,8000]}
 ].map(x=>Object.freeze({...x,participation:Object.freeze(x.participation),win:Object.freeze(x.win)})));
 const challenger=Object.freeze({participation:Object.freeze([2,500]),win:Object.freeze([1,250]),draw:Object.freeze([0,100]),milestones:Object.freeze([[1,0,0,1],[5,5,1000,1],[10,6,1500,2],[15,8,2000,2],[20,10,2500,3],[25,12,3000,3],[30,15,5000,4]].map(Object.freeze)),placement:Object.freeze([[1,20,7000,5],[4,12,4000,3],[8,8,2500,2],[16,4,1200,1]].map(Object.freeze))});
 const scored=f=>Number.isInteger(f?.homeGoals)&&f.homeGoals>=0&&Number.isInteger(f?.awayGoals)&&f.awayGoals>=0;
 const own=(c,f)=>f&&[f.home,f.away].includes(c.clubId);
 const same=(a,b)=>a&&b&&["id","round","home","away","competition","homeGoals","awayGoals"].every(k=>a[k]===b[k]);
 const item=(label,pair)=>({label,ticket:pair[0],ep:pair[1],...(pair[2]?{packs:pair[2]}:{})});
 function total(items){return items.reduce((a,r)=>({ticket:a.ticket+r.ticket,ep:a.ep+r.ep}),{ticket:0,ep:0});}
 function quoteLegendary(stage,won){
  const r=legendary[stage];if(!r)throw Error("레전더리 리그 라운드 보상 오류");
  const items=[item(r.stage+" 참가 보상",r.participation)];if(won)items.push(item(stage===3?"우승 보너스":"다음 라운드 진출 보너스",r.win));
  return {competition:LEG,stage:r.stage,items,...total(items)};
 }
 function quoteChallenger(played,result,rank=null){
  if(!Number.isInteger(played)||played<1||played>30||!["win","draw","loss"].includes(result)||rank!==null&&(played!==30||!Number.isInteger(rank)||rank<1||rank>16))throw Error("스타 챌린저 리그 보상 오류");
  const items=[item("경기 참가 보상",challenger.participation)];
  if(result!=="loss")items.push(item(result==="win"?"승리 보너스":"무승부 보너스",challenger[result]));
  const m=challenger.milestones.find(x=>x[0]===played);if(m)items.push(item(played+"경기 달성 보너스",m.slice(1)));
  if(rank!==null){const r=challenger.placement.find(x=>rank<=x[0]);items.push(item(rank===1?"우승 보너스":"최종 "+rank+"위 보너스",r.slice(1)));}
  return {competition:STAR,stage:played+" / 30 경기",items,...total(items),packs:items.reduce((n,x)=>n+(x.packs||0),0)};
 }
 // A reward is generated only after the authorised fixture has been committed to the
 // isolated competition snapshot. The ordinary reward record remains one match/one ticket.
 function forMatch(c,f,key){
  if(!scored(f)||!own(c,f)||typeof f.id!=="string"||key!==c.season+"|cup|"+f.id+"|"+f.home+"|"+f.away||c.matchRewards?.[key])return null;
  if(f.competition===LEG){
   const t=c.legendaryLeague;if(t?.season!==c.season||t?.clubId!==c.clubId)return null;
   const found=t.rounds?.flatMap(r=>r.fixtures).find(g=>same(g,f));if(!found||!Number.isInteger(found.stage)||!/^LL-[1-4]-[1-8]$/.test(found.id))return null;
   const win=found.homeGoals===found.awayGoals?found.penaltyWinner===c.clubId:(found.homeGoals>found.awayGoals?found.home:found.away)===c.clubId;
   return quoteLegendary(found.stage,win);
  }
  // The isolated double-round-robin competition has already committed this fixture.
  // The contract requires a persisted, unique 16-team / 240-fixture schedule.
  if(f.competition===STAR){
   const t=c.starChallengerLeague,all=t?.fixtures,entrants=t?.entrants;
   if(t?.season!==c.season||t?.clubId!==c.clubId||!Array.isArray(entrants)||entrants.length!==16||new Set(entrants).size!==16||!entrants.includes(c.clubId)||!Array.isArray(all)||all.length!==240||new Set(all.map(g=>g.id)).size!==240||!all.some(g=>same(g,f)))return null;
   const ownGames=all.filter(g=>own(c,g));if(ownGames.length!==30||new Set(ownGames.map(g=>g.round)).size!==30)return null;
   const played=ownGames.filter(scored).length,d=(f.homeGoals-f.awayGoals)*(f.home===c.clubId?1:-1);
   if(f.round!==played)return null;
   if(root.FIFOSStarChallengerLeague){try{root.FIFOSStarChallengerLeague.validate(t);}catch{return null;}}
   let rank=null;
   if(played===30&&all.every(scored)){
    const table=entrants.map(id=>{let points=0,gf=0,ga=0;for(const g of all.filter(x=>[x.home,x.away].includes(id))){const h=g.home===id,a=h?g.homeGoals:g.awayGoals,b=h?g.awayGoals:g.homeGoals;gf+=a;ga+=b;points+=a>b?3:a===b?1:0;}return {id,points,gf,gd:gf-ga};}).sort((a,b)=>b.points-a.points||b.gd-a.gd||b.gf-a.gf||a.id.localeCompare(b.id));rank=table.findIndex(x=>x.id===c.clubId)+1;
   }
   return quoteChallenger(played,d>0?"win":d<0?"loss":"draw",rank);
  }
  return null;
 }
 function totals(c){
  const items=[];
  for(const [key,r] of Object.entries(c.matchRewards||{})){
   const b=r?.specialBonus,parts=key.split("|");
   if(!b||r.ticket!==1||parts.length!==5||parts[1]!=="cup"||!parts.slice(3).includes(c.clubId)||![LEG,STAR].includes(b.competition)||!Array.isArray(b.items)||b.items.length<1||b.items.length>4||b.items.some(x=>!Number.isInteger(x.ticket)||x.ticket<0||x.ticket>20||!Number.isInteger(x.ep)||x.ep<0||x.ep>8000))continue;
   const n=total(b.items);if(n.ticket!==b.ticket||n.ep!==b.ep)continue;items.push(...b.items);
  }
  return total(items);
 }
 // Earned pack keys are stable across seasons; only recorded special rewards qualify.
 function packKeys(c){
  const keys=[];
  for(const [key,r] of Object.entries(c.matchRewards||{})){
   const b=r?.specialBonus,parts=key.split("|");
   if(r?.ticket!==1||b?.competition!==STAR||parts.length!==5||parts[1]!=="cup"||!/^SCL-\d{3}$/.test(parts[2])||!parts.slice(3).includes(c.clubId)||!Array.isArray(b.items))continue;
   const n=b.items.reduce((sum,x)=>sum+(Number.isInteger(x.packs)&&x.packs>=1&&x.packs<=5?x.packs:0),0);
   if(!Number.isInteger(b.packs)||b.packs!==n||n>9)continue;
   for(let i=1;i<=n;i++)keys.push("challenger-prize/"+key+"/"+i);
  }
  return keys;
 }
 function legendaryRows(){return legendary.map((r,i)=>({label:r.stage,participation:{ticket:r.participation[0]+1,ep:r.participation[1]+300},victory:{ticket:r.participation[0]+r.win[0]+1,ep:r.participation[1]+r.win[1]+450},isFinal:i===3}));}
 const api=Object.freeze({LEG,STAR,legendary,challenger,quoteLegendary,quoteChallenger,forMatch,totals,packKeys,legendaryRows});
 if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.FIFOSSpecialCompetitionRewards=api;
})(globalThis);

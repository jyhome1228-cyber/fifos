"use strict";
// Reproducible, production-engine A/B: identical opponents, formations,
// career seed and starting condition; only the story index is toggled.
const assert=require("node:assert/strict");
const root=globalThis;
for(const m of ["player-trait-index","player-traits","referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","growth","development","mindset","career-development"]) {
 require("../game/"+m+".js");
}
const T=FIFOSPlayerTraits, F=FIFOSFitness, D=FIFOSDiscipline, L=FIFOSLineup, A=FIFOSAI, index=FORZAPlayerTraitIndex;
const alpha="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const enc=ts=>ts.map(([id,g])=>alpha[T.ids.indexOf(id)]+g).join("");
const stats={pace:75,shooting:75,passing:75,dribbling:75,defending:75,physical:75,stamina:75,diving:75,handling:75,kicking:75,reflexes:75,positioning:75};
const synthetic=(id,age=25)=>({id,name:id,age,position:"CM",role:"CM",overall:75,stats:{...stats}});
const summary={profiles:0,maxAttribute:0,maxPositive:0,drain:[1,1],injury:[1,1],learning:[1,1]};
for(const [club,ps] of Object.entries(index))for(const slot of Object.keys(ps)){
 const p=synthetic(club+"-"+slot,29);
 for(const seed of ["one","two","three"]){
  const q=T.projectPlayer(p,seed,true),delta=Object.keys(p.stats).map(k=>q.stats[k]-p.stats[k]);
  summary.maxAttribute=Math.max(summary.maxAttribute,...delta.map(Math.abs));
  summary.maxPositive=Math.max(summary.maxPositive,delta.reduce((s,n)=>s+Math.max(n,0),0));
  assert.equal(q.overall,p.overall);
 }
 for(const name of ["drain","injury","learning"]){const n=T[name](p);summary[name][0]=Math.min(n,summary[name][0]);summary[name][1]=Math.max(n,summary[name][1]);}
 summary.profiles++;
}
const dutch=require("../data/netherlands-division-1.json").teams;
for(const club of dutch){
 const actual=Object.keys(index[club.id]).map(slot=>club.id+"-"+slot);
 assert.deepEqual(actual.sort(),club.players.map(p=>p.id).sort(),club.id);
}
const dutchAdded=dutch.flatMap(t=>t.players).filter(p=>p.rosterExpansion===true).length;
assert.equal(summary.profiles,8982+dutchAdded);
assert.ok(summary.maxAttribute<=2.601);assert.ok(summary.maxPositive<=6.001);
assert.ok(summary.injury[0]>=.82&&summary.injury[1]<=1.35);assert.ok(summary.learning[0]>=.90&&summary.learning[1]<=1.12);
console.log("Catalog envelope",JSON.stringify(summary));
const leagues=["england-division-1","england-division-3","england-division-4","germany-division-1","italy-division-3","italy-division-4"].map(n=>FIFOSCore.world([require("../data/"+n+".json")])[0]);
const blank=()=>({games:0,goals:0,shots:0,injuries:0,high5:0,fitnessLoss:0,fullMinutes:0,homeWins:0,awayWins:0,draws:0});
const enabled=blank(),disabled=blank(),byLeague={};
function game(h,a,i,on){
 root.FORZAPlayerTraitIndex=on?index:undefined;
 const career={id:"story17-paired-"+i,season:1,round:1,clubId:h.id,leagueId:h.id.split("-")[0],fitness:{},discipline:{},fixtures:[]};
 const fixture={round:1,home:h.id,away:a.id};
 return A.run(h,a,career,fixture,L.defaultPlan(h),"balanced",{},[],false).result;
}
function record(acc,r){
 assert.equal(r.report.engine,"spatial-v1");
 assert.equal(r.report.possessions.length,90);assert.ok(Number.isInteger(r.homeGoals)&&Number.isInteger(r.awayGoals));
 const goals=r.report.timeline.filter(e=>e.type==="goal"),perPlayer={};
 assert.equal(goals.length,r.homeGoals+r.awayGoals);
 for(const e of goals)perPlayer[e.playerId]=(perPlayer[e.playerId]||0)+1;
 acc.games++;acc.goals+=goals.length;acc.shots+=r.report.home.shots+r.report.away.shots;acc.injuries+=r.report.incidents.filter(e=>e.type==="injury").length;
 acc.high5+=Object.values(perPlayer).some(n=>n>=5)?1:0;
 for(const f of [...r.report.fitness.home,...r.report.fitness.away])if(f.minutes>=90){acc.fitnessLoss+=f.start-f.end;acc.fullMinutes++;}
 if(r.homeGoals>r.awayGoals)acc.homeWins++;else if(r.awayGoals>r.homeGoals)acc.awayWins++;else acc.draws++;
}
const pairs=6;
for(const league of leagues){
 const bucket=byLeague[league.id]={enabled:blank(),disabled:blank()};
 for(let i=0;i<(["ITA3","ITA4"].includes(league.id)?12:pairs);i++){
  const h=league.teams[(i*3)%league.teams.length],a=league.teams[(i*3+1+(i%3))%league.teams.length],snapshot=JSON.stringify([h,a]);
  const x=game(h,a,i,true),y=game(h,a,i,false);
  record(enabled,x);record(disabled,y);record(bucket.enabled,x);record(bucket.disabled,y);
  assert.equal(JSON.stringify([h,a]),snapshot,"source roster mutated");
 }
}
root.FORZAPlayerTraitIndex=index;
const reduce=x=>({...x,goalsPerGame:+(x.goals/x.games).toFixed(3),shotsPerGame:+(x.shots/x.games).toFixed(3),fitnessLossPer90:+(x.fitnessLoss/x.fullMinutes).toFixed(3)});
console.log("Paired match A/B",JSON.stringify({enabled:reduce(enabled),disabled:reduce(disabled),byLeague:Object.fromEntries(Object.entries(byLeague).map(([k,v])=>[k,{enabled:reduce(v.enabled),disabled:reduce(v.disabled)}]))}));
assert.ok(enabled.goals>0&&disabled.goals>0);
assert.ok(enabled.goals/disabled.goals>=.5&&enabled.goals/disabled.goals<=1.5,"aggregate goals must stay in a conservative envelope, small sample");
assert.ok(enabled.shots/disabled.shots>=.65&&enabled.shots/disabled.shots<=1.35,"shot opportunities must stay in a conservative envelope");
assert.ok(Math.abs(enabled.fitnessLoss/enabled.fullMinutes-disabled.fitnessLoss/disabled.fullMinutes)<3);
// Controlled, fixed-seed injury distribution. Every field player in a group
// has identical risk, so common random numbers measure the actual pathway.
const club="QAT1-Z",positions=["GK","LB","CB","CB","RB","CM","CM","CM","LW","ST","RW"];
const groups=[["neutral",[]],["durable",[["durable",3]]],["risk",[["injury-prone",3],["low-stamina",3]]]];
const synthIndex={[club]:{}};
for(let g=0;g<groups.length;g++)for(let i=0;i<11;i++)synthIndex[club][String(g*11+i+1).padStart(2,"0")]=enc(groups[g][1]);
root.FORZAPlayerTraitIndex=synthIndex;
const detail=FIFOSTactics.normalize({pressing:"high",tempo:"fast"}),injuries={};
for(let g=0;g<groups.length;g++){
 const players=positions.map((position,i)=>({...synthetic(club+"-"+String(g*11+i+1).padStart(2,"0")),position,role:position}));
 const team={id:club,players,startingXI:players.map(p=>p.id)};
 const model=F.model(team,Object.fromEntries(players.map(p=>[p.id,78])),detail,"balanced");
 let n=0;for(let i=0;i<1600;i++)n+=D.incidents(team,model,detail,"balanced","story17-injury-"+i,"home",0,[],null,true).filter(x=>x.type==="injury").length;
 injuries[groups[g][0]]=n;
}
assert.ok(injuries.durable<injuries.neutral&&injuries.neutral<injuries.risk,"injury risk should be ordered under paired conditions");
console.log("Injury incidents in 1600 samples per group",JSON.stringify(injuries));
// A player with identical skills and neutral mentality, 38 match receipts.
// No points or match actions are minted twice; cards and original PT survive.
const devIndex={[club]:{"41":enc([]),"42":enc([["gifted",3],["hard-worker",3]]),"43":enc([["lazy-training",3]])}};
// A hidden skill still fires at its original strength; the coincident
// story bonus is reduced, not stacked at full strength.
devIndex[club]["44"]=enc([["finisher",3],["composure",3],["crossing",3]]);
root.FORZAPlayerTraitIndex=devIndex;
const combo=synthetic(club+"-44");
assert.ok(T.action(combo,"shot","close")>0&&T.action(combo,"shot","close",3)<T.action(combo,"shot","close"));
assert.ok(T.action(combo,"pass","cross",4)<T.action(combo,"pass","cross"));
assert.equal(T.action(combo,"shot","long",3),0);
const real=leagues[0].teams[0];
root.FORZAPlayerTraitIndex=index;
const projected=T.projectTeam(real,"fractional-qa",true),plan=L.defaultPlan(projected),applied=L.apply(projected,plan);
assert.ok(applied.players.filter(p=>plan.ids.includes(p.id)).some(p=>Object.values(p.stats).some(v=>Number.isFinite(v)&&!Number.isInteger(v))),"graded bonuses must survive lineup rounding");
assert.equal(JSON.stringify(real),JSON.stringify(leagues[0].teams[0]));
root.FORZAPlayerTraitIndex=devIndex;
const mind=root.FIFOSMindset;root.FIFOSMindset=undefined;
const growth={};
for(const [slot,label] of [["41","neutral"],["42","gifted"],["43","lazy"]]){
 const p={...synthetic(club+"-"+slot,20),overall:60},team={id:club,players:[p],startingXI:[p.id]};
 let c={id:"development",clubId:club,season:1,round:1,development:{version:1,focus:[p.id],plans:{[p.id]:"manual"}},talents:{version:1,players:{[p.id]:"local"},baseline:{}},growth:{version:1,allocations:{}}};
 for(let i=1;i<=38;i++){
  const f={round:i,home:club,away:"OTHER",homeGoals:1,awayGoals:0,report:{fitness:{home:[{id:p.id,minutes:90}]}}},key="dev|"+i;
  const next=FIFOSDevelopment.settle(c,f,key,team);
  assert.equal(FIFOSDevelopment.settle(next,f,key,team),next);
  c=JSON.parse(JSON.stringify(next));
 }
 growth[label]={points:FIFOSDevelopment.bonus(c,p.id),rate:FIFOSDevelopment.growthRate(c,p).rate};
 assert.equal(FIFOSGrowth.trait(c,p.id),"local");assert.deepEqual(c.growth,{version:1,allocations:{}});
}
root.FIFOSMindset=mind;
assert.ok(growth.lazy.points<growth.neutral.points&&growth.neutral.points<growth.gifted.points);
console.log("38-match manual development receipts",JSON.stringify(growth));
root.FORZAPlayerTraitIndex=index;
console.log("Story traits balance QA passed");

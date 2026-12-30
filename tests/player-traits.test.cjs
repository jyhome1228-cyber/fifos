"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.resolve(__dirname,"..",p),"utf8");
const mods=["player-trait-index","player-traits","discipline","fitness","lineup","tactics","ratings","match","spatial-engine","growth","development","mindset","career-development","ai","live"];
const json=x=>JSON.parse(JSON.stringify(x));
function make(real=true){const ctx={console,structuredClone,performance,setTimeout,clearTimeout};vm.createContext(ctx);for(const m of mods)if(real||m!=="player-trait-index")vm.runInContext(read("game/"+m+".js"),ctx,{filename:m+".js"});return ctx;}
const root=make(),T=root.FIFOSPlayerTraits,keys=T.ids,alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const catalog=Object.keys(root.FORZAPlayerTraitIndex),counts=new Set();let total=0;
assert.equal(catalog.length,338);assert.equal(keys.length,50);
for(const club of catalog){
 const records=JSON.parse(read("data/player-stories/"+club.toLowerCase()+".json")).players;
 assert.equal(Object.keys(root.FORZAPlayerTraitIndex[club]).length,Object.keys(records).length);
 for(const [id,r] of Object.entries(records)){
  const expected=[...r.positive.map(t=>({id:t.id,level:["","bronze","silver","gold"].indexOf(t.grade)})),...r.negative.map(t=>({id:t.id,level:t.risk==="high"?3:2}))];
  assert.deepEqual(json(T.entries(id)),expected,id);assert.deepEqual(json(T.entries("PACK-"+id)),expected,id);
  for(const t of expected){assert.ok(T.describe(t.id));counts.add(t.id);}
  total++;
 }
}
const dutchAdded=JSON.parse(read("data/netherlands-division-1.json")).teams.flatMap(t=>t.players).filter(p=>p.rosterExpansion===true).length;assert.equal(total,8982+dutchAdded);assert.equal(counts.size,50);
assert.equal(T.entries("LEGEND-123").length,0);assert.equal(T.entries("GER3-A-01").length,4);assert.equal(T.entries("GER4-P-27").length,4);assert.equal(T.entries("GER4-Q-01").length,0);
assert.equal(T.entries("ITA3-A-01").length,4);assert.equal(T.entries("ITA4-P-27").length,4);assert.equal(T.entries("ITA4-Q-01").length,0);
const out={id:"ENG1-Z-01",name:"Test",age:25,position:"CM",overall:80,stats:{pace:80,shooting:80,passing:80,dribbling:80,defending:80,physical:80,stamina:80},matchSkills:["through"]};
const keeper={...out,position:"GK",role:"GK",stats:{diving:80,handling:80,kicking:80,reflexes:80,positioning:80}};
function synthetic(traits){const c=make(false);c.FORZAPlayerTraitIndex={"ENG1-Z":{"01":traits.map(([id,n])=>alphabet[keys.indexOf(id)]+n).join("")}};return c;}
const base=synthetic([["hard-worker",3]]),high=synthetic([["hard-worker",3],["gifted",3],["endurance",3],["finisher",3],["crossing",3],["two-footed",3],["durable",3],["leader",3]]),
 risk=synthetic([["injury-prone",3],["low-stamina",3],["lazy-training",3],["hothead",3],["transfer-ambition",3],["fragile-mentality",3]]),neutral=synthetic([]);
const H=high.FIFOSPlayerTraits,R=risk.FIFOSPlayerTraits,N=neutral.FIFOSPlayerTraits;
assert.equal(N.drain(out),1);assert.equal(N.injury(out),1);assert.equal(N.learning(out),1);
assert.ok(H.drain(out)<1&&R.drain(out)>1&&H.injury(out)<1&&R.injury(out)>1&&R.foul(out)>1);
assert.ok(H.recovery(out)>1&&R.recovery(out)<1&&H.learning(out)>1&&R.learning(out)<1);
assert.ok(H.action(out,"shot","close")>0&&H.action(out,"shot","long")===0&&H.action(out,"pass","cross")>0);
assert.ok(H.weakFoot(out)<1);assert.ok(H.mood(out,"morale")<1&&R.mood(out,"morale")>1&&R.mood(out,"ambition")>1);
assert.ok(high.FIFOSFitness.drain(out,{},"balanced")<neutral.FIFOSFitness.drain(out,{},"balanced"));
assert.ok(risk.FIFOSFitness.drain(out,{},"balanced")>neutral.FIFOSFitness.drain(out,{},"balanced"));
assert.ok(high.FIFOSDevelopment.growthRate({},out).rate>neutral.FIFOSDevelopment.growthRate({},out).rate);
assert.ok(risk.FIFOSDevelopment.growthRate({},out).rate<neutral.FIFOSDevelopment.growthRate({},out).rate);
const before=JSON.stringify(out),project=H.projectPlayer(out,"seed");
assert.equal(JSON.stringify(out),before);assert.equal(project.overall,out.overall);assert.deepEqual(project.matchSkills,out.matchSkills);
for(const [k,n] of Object.entries(project.stats))assert.ok(Math.abs(n-out.stats[k])<=3.001);
const projected=H.projectTeam({id:"TEST",players:[out]},"seed");assert.equal(H.projectTeam(projected,"another"),projected);
assert.deepEqual(json(H.projectPlayer(out,"seed")),json(project));assert.deepEqual(json(H.projectPlayer({...out,id:"PACK-"+out.id},"seed").stats),json(project.stats));
const rare=synthetic([["late-bloomer",3],["early-decline",3]]).FIFOSPlayerTraits;
assert.equal(rare.learning({...out,age:20}),1);assert.ok(rare.learning({...out,age:24})>1);assert.ok(rare.drain({...out,age:30})>rare.drain({...out,age:24}));
const reflex=synthetic([["reflex",3],["shot-stopper",3]]).FIFOSPlayerTraits;
const k=reflex.projectPlayer(keeper,"seed");assert.ok(k.stats.reflexes>keeper.stats.reflexes&&k.stats.diving>keeper.stats.diving);
assert.equal(Object.keys(k.stats).length,Object.keys(keeper.stats).length);
const big=synthetic([["big-game",3]]).FIFOSPlayerTraits;assert.ok(big.projectPlayer(out,"seed",true).stats.passing>big.projectPlayer(out,"seed",false).stats.passing);
assert.ok(big.important({cup:true},{},{})&&big.important({}, {rivalries:[{opponentTeamId:"B"}]}, {id:"B"}));
const career={id:"test",clubId:"TEST",season:1,round:1,development:{version:1,focus:[out.id],plans:{[out.id]:"manual"}},talents:{version:1,players:{[out.id]:"local"},baseline:{}},growth:{version:1,allocations:{}}};
const team={id:"TEST",players:[out],startingXI:[out.id]},fixture={home:"TEST",away:"OTHER",homeGoals:1,awayGoals:0,round:1,report:{fitness:{home:[{id:out.id,minutes:90}]}}};
const first=high.FIFOSDevelopment.settle(career,fixture,"test|1",team),again=high.FIFOSDevelopment.settle(first,fixture,"test|1",team);
assert.equal(first,again);assert.equal(high.FIFOSGrowth.trait(first,out.id),"local");assert.equal(JSON.stringify(career.growth),JSON.stringify(first.growth));
assert.ok(first.development.minutes[out.id]>0);assert.ok(first.development.practice[out.id]>0);
// Full fixture with active real catalog traits; identical seed/replay produces
// identical events/fitness, no base roster mutations and both sides play.
const [home,away]=JSON.parse(read("data/england-division-1.json")).teams.slice(0,2),snapshot=JSON.stringify([home,away]);
const plan=root.FIFOSLineup.defaultPlan(home),c={id:"story16-qa",season:1,round:1,clubId:home.id,leagueId:"ENG1",fitness:{},discipline:{},fixtures:[]};
const f={home:home.id,away:away.id,round:1},args=[home,away,c,f,plan,"balanced",{},[],false];
const played=root.FIFOSAI.run(...args).result,replay=root.FIFOSAI.run(...args).result;
assert.deepEqual(json(played),json(replay));assert.equal(played.report.possessions.length,90);
assert.ok(played.report.fitness.home.length>=11&&played.report.fitness.away.length>=11);
assert.equal(JSON.stringify([home,away]),snapshot);
const off=make(false),baseline=off.FIFOSAI.run(...args).result;
assert.notDeepEqual(json(played.report.fitness),json(baseline.report.fitness));
assert.ok(played.report.home.shots>=0&&played.report.away.shots>=0);
console.log(total+" trait profiles, 50 rules, grade/risk effects, legacy PT, training receipts, full seeded spatial fixture and deterministic replay passed");

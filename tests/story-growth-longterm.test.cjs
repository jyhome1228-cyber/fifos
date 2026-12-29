"use strict";
const assert=require("node:assert/strict");
for(const m of ["player-trait-index","player-traits","referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","match","spatial-engine","growth","development","career-development"])require("../game/"+m+".js");
require("../data/player-stories.js");
const {FIFOSPlayerTraits:T,FIFOSSpatial:S,FIFOSDevelopment:D,FIFOSGrowth:G,FIFOSCareerDevelopment:A,FORZAPlayerStories:Story,FIFOSCore:C}=globalThis;
const savedIndex=globalThis.FORZAPlayerTraitIndex,alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_",enc=(...ids)=>ids.map(id=>alphabet[T.ids.indexOf(id)]+"3").join("");
const club="QAT1-A",stats={pace:60,shooting:60,passing:60,dribbling:60,defending:60,physical:60,stamina:60,leadership:60};
const player=(slot,age=20)=>({id:club+"-"+slot,name:"QA "+slot,position:"CM",age,overall:60,stats:{...stats},academy:true,potential:92,lifecycleYear:2026});
const neutral=player("01"),gifted=player("02"),lazy=player("03"),big=player("04"),bench=player("05"),old=player("06",31);
globalThis.FORZAPlayerTraitIndex={[club]:{"01":"","02":enc("gifted","hard-worker"),"03":enc("lazy-training"),"04":enc("big-game"),"05":"","06":enc("early-decline")}};
const seed="story26-big-match";
const normal=T.projectPlayer(big,seed,false),important=T.projectPlayer(big,seed,true);
assert.equal(normal.storyTraitImportant,false);
assert.equal(important.storyTraitImportant,true);
assert.ok(S.mentalProfile(important,seed,"home").composure>S.mentalProfile(normal,seed,"home").composure);
assert.equal(S.mentalProfile(normal,seed,"home").composure,S.mentalProfile({...big},seed,"home").composure);
assert.equal(T.projectTeam({players:[big]},seed).players[0].storyTraitImportant,false);
assert.ok(T.important({cup:true},{},{})&&!T.important({}, {id:"A"}, {id:"B"}));
assert.equal(T.entries(gifted).length,2);
globalThis.FORZAPlayerTraitIndex={[club]:{"02":enc("lazy-training")}};
assert.equal(T.entries(gifted)[0].id,"lazy-training","index replacement must not use stale trait cache");
globalThis.FORZAPlayerTraitIndex={[club]:{"01":"","02":enc("gifted","hard-worker"),"03":enc("lazy-training"),"04":enc("big-game"),"05":"","06":enc("early-decline")}};
const baseTeam={id:club,players:[neutral,gifted,lazy,bench,old],startingXI:[]},baseJson=JSON.stringify(baseTeam);
let career={id:"growth26",clubId:club,season:"2026/27",round:1,careerDevelopment:{version:1,anchor:2026},fixtures:[],talents:{version:1,players:{[neutral.id]:"local",[gifted.id]:"local",[lazy.id]:"local"},baseline:{}},growth:{version:1,allocations:{}},development:{version:1,focus:[neutral.id,gifted.id,lazy.id,old.id],plans:{[neutral.id]:"manual",[gifted.id]:"manual",[lazy.id]:"manual",[old.id]:"manual"}}};
D.configure([{teams:[baseTeam]}]);
const result=[];
let roster=baseTeam.players;
const initial=JSON.stringify(career);
for(let season=0;season<3;season++){
 career={...career,season:(2026+season)+"/"+String(27+season),round:1};
 roster=baseTeam.players.map(p=>A.project(career,p));
 // The season's 30 receipts are simulated training inputs, not invented
 // results claimed as games. Auto/spend logic is the actual production path.
 const fixtures=Array.from({length:30},(_,i)=>({round:i+1,home:club,away:"OTHER-"+i}));
 for(const f of fixtures){
  const team={...baseTeam,players:roster.map(p=>G.apply(career,p))};
  const settled={...f,homeGoals:0,awayGoals:0,report:{fitness:{home:team.players.filter(p=>p.id!==bench.id).map(p=>({id:p.id,minutes:75,start:100,end:82}))}}};
  const receipt=career.season+"|league|"+f.round;
  career={...career,fixtures:[...career.fixtures,settled],round:f.round+1};
  const next=D.settle(career,settled,receipt,team);
  assert.equal(D.settle(next,settled,receipt,team),next,"repeat receipt");
  career=JSON.parse(JSON.stringify(next));
  for(const p of team.players){
   // Spend only development PT, leaving existing level/legacy PT untouched.
   const info=G.info(career,p.id),already=Object.values(info.allocations).reduce((n,v)=>n+v,0);
   const available=Math.min(info.points,Math.max(0,D.bonus(career,p.id)-already));
   if(!available)continue;
   const keys=Object.keys(stats).filter(k=>p.stats[k]<109);if(!keys.length)continue;
   const k=keys.sort((a,b)=>p.stats[a]-p.stats[b]||a.localeCompare(b))[0];
   career=G.spendMany(career,team,p.id,{[k]:Math.min(available,109-p.stats[k])});
  }
  G.ledger(career);
 }
 const row={season:career.season};
 for(const p of roster)row[p.name]={age:p.age,bonus:D.bonus(career,p.id),overall:D.trainingRating(career,p)};
 result.push(row);
 const g=roster.find(x=>x.id===gifted.id),curve=A.curve({...career,fixtures:career.fixtures.slice(-30)},g);
 assert.equal(curve.series[0].overall,D.trainingRating(career,g));
 assert.equal(curve.sample,8);assert.equal(curve.minutes,75);assert.equal(curve.seasonGames,30);
 const ben=A.curve({...career,fixtures:career.fixtures.slice(-30)},bench);
 assert.equal(ben.minutes,0);assert.equal(ben.practice,0);
}
assert.equal(JSON.stringify(baseTeam),baseJson);
assert.ok(D.bonus(career,gifted.id)>D.bonus(career,neutral.id)&&D.bonus(career,neutral.id)>D.bonus(career,lazy.id));
assert.equal(D.bonus(career,bench.id),0);
assert.equal(G.trait(career,neutral.id),"local");
assert.equal(JSON.parse(initial).development.version,career.development.version);
assert.equal(Object.keys(career.development.receipts).length,90);
assert.ok(A.project(career,old).overall<old.overall);
assert.equal(G.ledger(JSON.parse(JSON.stringify(career))).allocations[gifted.id].pace, G.ledger(career).allocations[gifted.id].pace);
console.log("Three-season real development settlement, 90 receipts per player",JSON.stringify(result));
// Real player scouting: external narrative cannot disclose the target or
// the legacy badge; phase 1 + phase 2 both use the existing report range.
globalThis.FORZAPlayerTraitIndex=savedIndex;
const league=C.world([require("../data/italy-division-4.json")])[0],own=league.teams[0],other=league.teams[1],p=other.players.find(x=>x.age<=23);
D.configure([league]);
let c={id:"report26",clubId:own.id,season:"2026/27",talents:{version:1,players:{[p.id]:"local"},baseline:{}}};
assert.equal(Story.potentialContext(p,null).kind,"catalog");
assert.equal(Story.potentialContext(p,c,true).value,String(D.potential(p)));
assert.equal(Story.potentialContext(p,c,false).value,"미확인");
assert.doesNotMatch(Story.render(p,c,false),/legacy-local|로컬보이|data-potential-value="\d/);
c=D.scout(c,other,p.id);
for(let i=1;i<=2;i++)c=D.settle(c,{round:i,home:own.id,away:other.id,homeGoals:0,awayGoals:0},"scout|"+i,own);
const first=D.assessment(c,p);assert.equal(Story.potentialContext(p,c,false).value,first.low+"–"+first.high);
c=D.scout(c,other,p.id);
assert.equal(Story.potentialContext(p,c,false).value,first.low+"–"+first.high);
for(let i=3;i<=5;i++)c=D.settle(c,{round:i,home:own.id,away:other.id,homeGoals:0,awayGoals:0},"scout|"+i,own);
const deep=D.assessment(c,p);assert.ok(deep.high-deep.low<=first.high-first.low);
assert.equal(Story.potentialContext(p,c,false).value,deep.low+"–"+deep.high);
assert.equal(Story.potentialContext(p,JSON.parse(JSON.stringify(c)),false).value,deep.low+"–"+deep.high);
console.log("Scouting and own narrative potential consistency",JSON.stringify({first,deep}));

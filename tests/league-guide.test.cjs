const test=require("node:test"),assert=require("node:assert/strict");
require("../game/engine.js");require("../game/competitions.js");require("../game/league-guide.js");
const core=FIFOSCore,comp=FIFOSCompetitions,G=FIFOSLeagueGuide;
const world=core.world(core.FILES.map(f=>require("../data/"+f+".json")));
test("active countries, all league counts, match counts and rank coverage are derived from the game",()=>{
 for(const code of Object.keys(core.COUNTRIES)){
  const m=G.model(world,code,{leagueId:"ENG3"});
  assert.equal(m.country.code,code);
  assert.equal(m.divisions.length,world.filter(l=>l.id.startsWith(code)).length);
  for(const d of m.divisions){
   const l=world.find(l=>l.id===d.id);
   assert.equal(d.count,l.teams.length);assert.equal(d.games,2*(d.count-1));
   assert.deepEqual(d.bands.flatMap(b=>Array.from({length:b.to-b.from+1},(_,i)=>b.from+i)),Array.from({length:d.count},(_,i)=>i+1));
   const rules=comp.leagueRules(d.id);
   assert.equal(d.bands.some(b=>b.kind==="up"),!!rules.automatic);
   assert.equal(d.bands.some(b=>b.kind==="down"),!!rules.relegation);
  }
 }
 const m=G.model(world,"ENG",{leagueId:"ENG3"});
 assert.equal(m.countries.length,6);assert.equal(m.divisions.find(d=>d.own).id,"ENG3");
 assert.deepEqual(m.divisions.map(d=>d.count),[20,24,18,18]);
});
test("playoff exact rank pairings, lowest tier and single-tier exceptions",()=>{
 for(const code of Object.keys(core.COUNTRIES)){
  const m=G.model(world,code);
  assert.equal(m.pairs.length,m.divisions.length-1);
  for(const p of m.pairs)assert.deepEqual(p.matches,[{upperRank:p.upper.count-3,lowerRank:3},{upperRank:p.upper.count-2,lowerRank:4}]);
  assert.ok(!m.divisions.at(-1).bands.some(b=>b.kind==="down"||b.kind==="retention"));
 }
 const m=G.model(world,"NED");assert.equal(m.pairs.length,0);assert.deepEqual(m.top.bands.map(b=>b.kind),["cec","conf","safe"]);
});
test("cup stages match live draw counts and two-leg rounds; Europe qualification matches season engine",()=>{
 for(const code of Object.keys(core.COUNTRIES)){
  const m=G.model(world,code);
  const draw=comp.cupDraw(world.filter(l=>l.id.startsWith(code)).flatMap(l=>l.teams.map(t=>t.id)),"guide");
  assert.equal(m.entrants,draw.entrants);
  if(m.cupStages[0].name==="예선"){assert.equal(m.cupStages[0].byes,draw.byes.length);assert.equal(m.cupStages[0].matches,draw.fixtures.length);}
  assert.deepEqual(m.cupStages.filter(s=>s.legs===2).map(s=>s.name),["8강","4강"]);
  assert.equal(m.cupStages.at(-1).name,"결승");assert.equal(m.cupStages.at(-1).legs,1);
  assert.deepEqual(m.top.bands.slice(0,2).map(b=>[b.kind,b.from,b.to]),[["cec",1,4],["conf",5,8]]);
  assert.equal(m.europe.teams,24);assert.equal(m.europe.games,5);assert.equal(m.europe.groups*m.europe.groupSize,24);
 }
});
test("guide defaults to user's country without changing world/save and reports season eligibility",()=>{
 const c={leagueId:"ITA2",clubId:"ITA2-A",seasonHistory:[{europe:{CEC:[],CONF:["ITA2-A"]}}]};
 const original=JSON.stringify(c),m=G.model(world,null,c);
 assert.equal(m.country.code,"ITA");assert.equal(m.clubEntry,"CONF");assert.equal(JSON.stringify(c),original);
});

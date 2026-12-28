"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.resolve(__dirname,"..",p),"utf8");
const leagues=[...([1,2,3,4].map(n=>JSON.parse(read("data/england-division-"+n+".json")))),JSON.parse(read("data/germany-division-1.json")),JSON.parse(read("data/germany-division-2.json")),JSON.parse(read("data/france-division-1.json")),JSON.parse(read("data/france-division-2.json")),JSON.parse(read("data/france-division-3.json")),JSON.parse(read("data/france-division-4.json")),JSON.parse(read("data/italy-division-1.json")),JSON.parse(read("data/italy-division-2.json")),JSON.parse(read("data/netherlands-division-1.json"))];
const all=new Map(),seen=new Set(),stories=new Set(),requests=[];
const scope={URL,document:{currentScript:{src:"https://example.test/fifos/data/player-stories.js"},querySelectorAll:()=>[]},fetch:async url=>{requests.push(url.href);return {ok:true,json:async()=>JSON.parse(read("data/player-stories/"+url.pathname.split("/").pop()))};},FIFOSGrowth:{trait:(c,id)=>c.trait}};
scope.window=scope;vm.runInNewContext(read("data/player-stories.js"),scope);
const api=scope.FORZAPlayerStories,traits=new Map(api.catalog.map(x=>[x.id,x]));
assert.equal(api.catalog.filter(t=>t.group!=="legacy").length,50);
assert.equal(traits.size,53);
for(const t of api.catalog){const svg=read("public/assets/traits/"+t.id+".svg");assert.match(svg,/<svg[^>]+viewBox="0 0 64 64"/);assert.match(svg,/<path/);}
for(const team of leagues.flatMap(l=>l.teams)){
 const data=JSON.parse(read("data/player-stories/"+team.id.toLowerCase()+".json"));assert.equal(data.schemaVersion,1);assert.equal(Object.keys(data.players).length,team.players.length);
 for(const p of team.players){
  const r=data.players[p.id];assert.ok(r,p.id);assert.equal(r.id,p.id);assert.equal(r.originClubId,team.id);assert.equal(r.baseOverall,p.overall);assert.equal(r.baseAge,p.age);assert.ok(r.potential.low>=p.overall&&r.potential.high>=r.potential.low&&r.potential.high<=99);
  assert.ok(r.background&&r.youth&&r.career&&r.goal&&r.developmentFocus);assert.ok(r.timeline.every((t,i)=>t.year<=2026&&(!i||t.year>=r.timeline[i-1].year)));
  const ids=[...r.positive,...r.negative].map(t=>t.id);assert.equal(ids.length,new Set(ids).size);
  for(const t of r.positive){assert.ok(traits.has(t.id)&&traits.get(t.id).group!=="risk"&&["bronze","silver","gold"].includes(t.grade));seen.add(t.id);}
  for(const t of r.negative){assert.equal(traits.get(t.id)?.group,"risk");assert.ok(["moderate","high"].includes(t.risk));seen.add(t.id);}
  if(team.id.startsWith("NED1-")){assert.equal(r.timeline.some(t=>t.label==="현재 구단 주장"),p.id===team.captainId);if(p.id===team.captainId)assert.ok(r.positive.some(t=>t.id==="leader"));}
  stories.add([r.background,r.youth,r.career,r.goal].join("|"));all.set(p.id,r);
 }
}
assert.equal(all.size,6228);assert.equal(stories.size,6228);assert.equal(seen.size,50);
(async()=>{
 const p={id:"ENG1-A-01"};
 const [a,b]=await Promise.all([api.get(p),api.get({id:"PACK-ENG1-A-02"})]);assert.equal(a.id,p.id);assert.equal(b.id,"ENG1-A-02");assert.equal(requests.length,1);
 assert.match(api.render(p,{trait:"local"}),/로컬보이/);assert.doesNotMatch(api.render(p),/로컬보이/);assert.match(api.render(p),/유소년 시절과 커리어/);assert.match(api.render({id:"ENG2-A-01"},{trait:"hidden"}),/히든스타플레이어/);const eng2=await api.get("ENG2-A-01");assert.equal(eng2.id,"ENG2-A-01");assert.match(api.render({id:"ENG2-A-01"}),/유소년 시절과 커리어/);assert.equal((await api.get("ENG2-X-27")).id,"ENG2-X-27");const eng3=await api.get("ENG3-A-01");assert.equal(eng3.id,"ENG3-A-01");assert.match(api.render({id:"ENG3-A-01"}),/유소년 시절과 커리어/);assert.equal((await api.get("ENG3-R-27")).id,"ENG3-R-27");const eng4=await api.get("ENG4-A-01");assert.equal(eng4.id,"ENG4-A-01");assert.match(api.render({id:"ENG4-A-01"}),/유소년 시절과 커리어/);assert.equal((await api.get("ENG4-R-27")).id,"ENG4-R-27");const ger1=await api.get("GER1-A-01");assert.equal(ger1.id,"GER1-A-01");assert.match(api.render({id:"GER1-A-01"}),/유소년 시절과 커리어/);assert.equal((await api.get("GER1-R-27")).id,"GER1-R-27");const ger2=await api.get("GER2-A-01");assert.equal(ger2.id,"GER2-A-01");assert.match(api.render({id:"GER2-A-01"}),/유소년 시절과 커리어/);assert.equal((await api.get("GER2-R-27")).id,"GER2-R-27");const fra1=await api.get("FRA1-A-01");assert.equal(fra1.id,"FRA1-A-01");assert.match(api.render({id:"FRA1-A-01"}),/유소년 시절과 커리어/);assert.equal((await api.get("FRA1-R-27")).id,"FRA1-R-27");const fra2=await api.get("FRA2-A-01");assert.equal(fra2.id,"FRA2-A-01");assert.match(api.render({id:"FRA2-A-01"}),/유소년 시절과 커리어/);assert.equal((await api.get("FRA2-R-27")).id,"FRA2-R-27");const fra3=await api.get("FRA3-A-01");assert.equal(fra3.id,"FRA3-A-01");assert.match(api.render({id:"FRA3-A-01"}),/유소년 시절과 커리어/);assert.equal((await api.get("FRA3-P-27")).id,"FRA3-P-27");const fra4=await api.get("FRA4-A-01");assert.equal(fra4.id,"FRA4-A-01");assert.match(api.render({id:"FRA4-A-01"}),/유소년 시절과 커리어/);assert.equal((await api.get("FRA4-P-27")).id,"FRA4-P-27");const ita1=await api.get("ITA1-A-01");assert.equal(ita1.id,"ITA1-A-01");assert.match(api.render({id:"ITA1-A-01"}),/유소년 시절과 커리어/);assert.equal((await api.get("ITA1-T-27")).id,"ITA1-T-27");const ita2=await api.get("ITA2-A-01");assert.equal(ita2.id,"ITA2-A-01");assert.match(api.render({id:"ITA2-A-01"}),/유소년 시절과 커리어/);assert.equal((await api.get("ITA2-P-27")).id,"ITA2-P-27");const ned1=await api.get("NED1-A-01");assert.equal(ned1.id,"NED1-A-01");assert.match(api.render({id:"NED1-A-01"}),/유소년 시절과 커리어/);assert.equal((await api.get("NED1-P-18")).id,"NED1-P-18");assert.equal(await api.get("ITA3-A-01"),null);assert.equal(await api.get("GER3-A-01"),null);assert.equal(await api.get("ENG5-A-01"),null);
 assert.match(read("app.js"),/pageSize=10/);assert.match(read("game/game.js"),/FORZAPlayerStories\?\.render\(p,s\)/);assert.match(read("game/player-packs.js"),/FORZAPlayerStories\?\.render\(p,career\)/);
 console.log("6228 immutable-source profiles · 236 clubs · 50 traits + 3 legacy badges · lazy loading and legacy isolation passed");
})().catch(e=>{console.error(e);process.exitCode=1;});

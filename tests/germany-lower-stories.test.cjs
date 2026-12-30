"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.resolve(__dirname,"..",p),"utf8"),json=p=>JSON.parse(read(p));
require("../game/player-trait-index.js");
require("../game/player-traits.js");
const T=global.FIFOSPlayerTraits,scope={URL,document:{currentScript:{src:"https://example.test/data/player-stories.js"},querySelectorAll:()=>[]},fetch:async url=>({ok:true,json:()=>json("data/player-stories/"+url.pathname.split("/").pop())}),FIFOSGrowth:{trait:()=> "local"},FIFOSPlayerTraits:T};
scope.window=scope;vm.runInNewContext(read("data/player-stories.js"),scope);
const api=scope.FORZAPlayerStories,known=new Map(api.catalog.map(t=>[t.id,t])),all=new Set(),stories=new Set(),risks=new Set(),positives=new Set(),gradeCounts={},clubCounts={},gkTech=new Set(["shot-stopper","reflex","anticipation","balance","lob-pass"]);
const conflict={"injury-prone":["durable"],"low-stamina":["endurance","durable"],volatile:["consistent"],"fragile-mentality":["big-game","composure"],hothead:["leader","consistent","composure"],individualist:["team-player","link-play"],"lazy-training":["hard-worker","gifted"],"transfer-ambition":["loyal"],"early-decline":["durable","late-bloomer"],"low-defence":["marking","tackle","anticipation"]};
(async()=>{
 for(const div of [3,4]){
  const l=json("data/germany-division-"+div+".json");assert.equal(l.league.id,"GER"+div);assert.equal(l.teams.length,16);
  let count=0;
  for(const t of l.teams){
   const records=json("data/player-stories/"+t.id.toLowerCase()+".json");assert.equal(records.schemaVersion,1);
   assert.equal(Object.keys(records.players).length,27);assert.equal(Object.keys(FORZAPlayerTraitIndex[t.id]).length,27);
   for(const p of t.players){
    const r=records.players[p.id],before=JSON.stringify(p);
    assert.ok(r,p.id);assert.equal(r.id,p.id);assert.equal(r.originClubId,t.id);assert.equal(r.originClub,t.nameKo);assert.equal(r.baseAge,p.age);assert.equal(r.baseOverall,p.overall);
    assert.ok(r.background.includes(p.nameKo),p.id);assert.ok(r.career.includes(t.nameKo));assert.ok(r.goal.includes(t.nameKo));assert.ok(r.youth.length>75&&r.career.length>70&&r.developmentFocus.length>20);
    assert.ok(r.potential.low>=p.overall&&r.potential.high>=r.potential.low&&r.potential.high<=99);
    assert.ok(p.age<30||r.potential.high<=p.overall+1);
    const years=r.timeline.map(x=>x.year),birth=+p.birthDate.slice(0,4);
    assert.ok(years.every((y,i)=>Number.isInteger(y)&&y>=birth+7&&y<=2026&&(!i||y>=years[i-1])),p.id);
    assert.equal(r.timeline.filter(x=>x.label==="현재 구단 합류").length,1);
    assert.ok(!r.timeline.some(x=>/^현재 구단 주장/.test(x.label)));
    assert.equal(r.positive.length,3);assert.equal(r.negative.length,1);
    const ids=r.positive.map(x=>x.id),neg=r.negative[0];
    assert.equal(new Set([...ids,neg.id]).size,4);
    for(const x of r.positive){assert.ok(known.has(x.id)&&known.get(x.id).group!=="risk");assert.ok(["bronze","silver","gold"].includes(x.grade));positives.add(x.id);gradeCounts[x.grade]=(gradeCounts[x.grade]||0)+1;}
    assert.equal(known.get(neg.id).group,"risk");assert.ok(["moderate","high"].includes(neg.risk));risks.add(neg.id);
    assert.ok(!ids.some(x=>conflict[neg.id].includes(x)),p.id);
    assert.equal(r.timeline.some(x=>x.label==="부상 이력"),neg.id==="injury-prone");
    assert.equal(r.timeline.some(x=>x.label==="유소년 주장"),ids.includes("leader"));
    if(p.position==="GK"){assert.ok(ids.slice(0,2).every(x=>gkTech.has(x)));assert.ok(!["injury-prone","low-defence","low-stamina"].includes(neg.id));}
    assert.ok(neg.id!=="early-decline"||p.age>=29);
    const exp=[...r.positive.map(x=>({id:x.id,level:["","bronze","silver","gold"].indexOf(x.grade)})),{id:neg.id,level:neg.risk==="high"?3:2}];
    assert.deepEqual(T.entries(p.id),exp,p.id);assert.deepEqual(T.entries("PACK-"+p.id),exp);
    for(const seed of ["story25-1","story25-2"]){const projected=T.projectPlayer(p,seed,true);assert.equal(projected.overall,p.overall);assert.ok(Object.keys(p.stats).every(k=>Math.abs(projected.stats[k]-p.stats[k])<=2.601));assert.ok(Object.keys(p.stats).reduce((a,k)=>a+Math.max(0,projected.stats[k]-p.stats[k]),0)<=6.001);}
    assert.equal(JSON.stringify(p),before);assert.ok(!all.has(p.id));all.add(p.id);stories.add([r.background,r.youth,r.career,r.goal].join("|"));count++;
   }
   const first=t.players[0],last=t.players.at(-1);
   assert.equal((await api.get(first.id)).id,first.id);assert.equal((await api.get("PACK-"+last.id)).id,last.id);
   assert.match(api.render(first),/유소년 시절과 커리어/);assert.doesNotMatch(api.render(first),/로컬보이/);assert.match(api.render(first,{}),/로컬보이/);
  }
  assert.equal(count,432);clubCounts["GER"+div]=count;
 }
 assert.equal(all.size,864);assert.equal(stories.size,864);assert.equal(risks.size,10);assert.ok(positives.size>=35);
 assert.equal(await api.get("GER4-Q-01"),null);assert.equal(await api.get("GER3-A-28"),null);
 assert.equal(T.entries("GER4-Q-01").length,0);assert.equal(T.entries("GER3-A-28").length,0);
 assert.ok(gradeCounts.gold<864*.1,"lower divisions should rarely receive gold traits");
 console.log("GER3/GER4 dossiers",JSON.stringify({players:all.size,unique:stories.size,clubCounts,positiveTraitTypes:positives.size,riskTypes:risks.size,grades:gradeCounts}));
})().catch(e=>{console.error(e);process.exitCode=1;});

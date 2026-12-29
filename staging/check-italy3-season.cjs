'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
const dir=path.resolve(process.argv[2]);
for(const n of ['engine','competitions','referees','fitness','discipline','lineup','tactics','ratings','season-stats','mindset','office','growth','player-packs','enhancement','roster','club-desk','finance','press','spatial-engine','match','ai','live','world-season'])require(dir+'/game/'+n+'.js');
require(dir+'/data/player-profiles.js');
const C=FIFOSCore,W=FIFOSWorldSeason,comp=FIFOSCompetitions,match=FIFOSMatch;
const world=C.world(C.FILES.map(n=>FORZAPlayerProfiles.enrichLeague(require(dir+'/data/'+n+'.json'))));
const tier=process.env.ITA_QA_TIER||'ITA3';
const l=world.find(l=>l.id===tier),teams=world.flatMap(l=>l.teams);
const src=fs.readFileSync(dir+'/game/game.js','utf8'),ctx={window:globalThis,comp,seasonLeagues:s=>W.leagues(s,world),match,rawClub:id=>teams.find(t=>t.id===id)};
vm.runInNewContext(src.slice(src.indexOf('function diaryDates('),src.indexOf('function playableCup('))+src.slice(src.indexOf('function playPens('),src.indexOf('\n}',src.indexOf('function playPens('))+2),ctx);
assert.equal(comp.leagueRules('ITA3').relegation,0);
assert.equal(comp.leagueRules('ITA2').relegation,2);
const national=world.filter(x=>x.id.startsWith('ITA')).flatMap(l=>l.teams);
assert.equal(national.length,52);
const oldLeague=world.find(l=>l.id==='ITA2'),old=C.createCareer('QA',oldLeague,oldLeague.teams[0].id,'legacy-ita-cup');
delete old.italyCupExpanded;old.round=5;old.worldMembership=Object.fromEntries(world.filter(l=>l.id!=='ITA3').map(l=>[l.id,l.teams.map(t=>t.id)]));
assert.equal(W.leagues(old,world).find(l=>l.id==='ITA3').teams.length,16);
assert.equal(ctx.crown(old).count,36,'Do not expand an already-started legacy cup');
old.italyCupExpanded=true;assert.equal(ctx.crown(old).count,52);
console.log('PASS: existing Italy career membership and legacy 36-club cup transition');
let promotions=0;
const selected=process.env.ITA3_QA_TEAMS?.split(',')||l.teams.map(t=>t.id);
for(const t of l.teams.filter(t=>selected.includes(t.id))){
 let s=C.createCareer('QA',l,t.id,'season-'+t.id);
 let cup=ctx.crown(s),first=cup.current;
 assert.equal(cup.count,national.length);
 assert.deepEqual(new Set([...first.byes,...first.fixtures.flatMap(f=>[f.home,f.away])]),new Set(national.map(t=>t.id)));
 assert.equal(s.fixtures.length,240);
 for(let round=1;round<=31;round++){
  s.round=round;
  for(cup=ctx.crown(s);cup.due;cup=ctx.crown(s)){
   const f=cup.due,res=match.simulate(ctx.rawClub(f.home),ctx.rawClub(f.away),{seed:t.id+f.id});
   s=ctx.cupSave(s,ctx.crown(s,{...f,...res}));
  }
  s=ctx.cupSave(s,cup);
 }
 assert(cup.champion);
 assert.equal(cup.rounds.length,8);
 s.fixtures=s.fixtures.map(f=>{const {homeGoals,awayGoals,addedTime}=match.simulate(ctx.rawClub(f.home),ctx.rawClub(f.away),{seed:t.id+f.home+f.away});return {...f,homeGoals,awayGoals,addedTime};});
 s.completedSeason=true;
 for(let f;(f=W.extraDue(s,world));)s=W.storeExtra(s,world,{...f,...match.simulate(ctx.rawClub(f.home),ctx.rawClub(f.away),{seed:t.id+f.id})});
 let next=W.advance(s,world),h=next.seasonHistory.at(-1);
 for(const tier of [2,3])assert.equal(h.playoffs['ITA'+tier].length,2);
 assert.equal(h.domesticChampion,cup.champion);
 const ids=next.worldMembership;
 for(const tier of [2,3]){const lower='ITA'+tier,upper='ITA'+(tier-1);for(const r of h.tables[lower].slice(0,2))assert(ids[upper].includes(r.id));for(const r of h.tables[upper].slice(-2))assert(ids[lower].includes(r.id));for(const f of h.playoffs[lower])assert(ids[upper].includes(f.winner));}
 assert.deepEqual([1,2,3].map(n=>ids['ITA'+n].length),[20,16,16]);
 assert.equal(new Set([1,2,3].flatMap(n=>ids['ITA'+n])).size,52);
 const league=W.leagues(next,world).find(x=>x.id===next.leagueId);
 assert.equal(next.fixtures.length,league.teams.length*(league.teams.length-1));
 const opener=next.fixtures.find(f=>[f.home,f.away].includes(t.id));assert(opener);
 const result=match.simulate(ctx.rawClub(opener.home),ctx.rawClub(opener.away),{seed:"opener-"+t.id});assert(result);
 if(Number(next.leagueId.slice(3))<Number(tier.slice(3)))promotions++;
 assert.equal(ctx.crown(next).count,52);
 console.log(t.id,h.tables[tier].find(r=>r.id===t.id).rank,next.leagueId,cup.champion,JSON.stringify({opener:[result.homeGoals,result.awayGoals],playoffs:h.playoffs.ITA3}));
}

console.log('Natural promotions:',promotions);

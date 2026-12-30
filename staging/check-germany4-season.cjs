'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
const dir=path.resolve(process.argv[2]);
for(const n of ['engine','competitions','referees','fitness','discipline','lineup','tactics','ratings','season-stats','mindset','office','growth','player-packs','enhancement','roster','club-desk','finance','press','spatial-engine','match','ai','live','world-season'])require(dir+'/game/'+n+'.js');
require(dir+'/data/player-profiles.js');
const C=FIFOSCore,W=FIFOSWorldSeason,comp=FIFOSCompetitions,match=FIFOSMatch;
const world=C.world(C.FILES.map(n=>FORZAPlayerProfiles.enrichLeague(require(dir+'/data/'+n+'.json'))));
const tier=process.env.GER_QA_TIER||'GER4';
const l=world.find(l=>l.id===tier),teams=world.flatMap(l=>l.teams);
const src=fs.readFileSync(dir+'/game/game.js','utf8'),ctx={window:globalThis,comp,seasonLeagues:s=>W.leagues(s,world),match,rawClub:id=>teams.find(t=>t.id===id)};
vm.runInNewContext(src.slice(src.indexOf('function diaryDates('),src.indexOf('function playableCup('))+src.slice(src.indexOf('function playPens('),src.indexOf('\n}',src.indexOf('function playPens('))+2),ctx);
assert.equal(comp.leagueRules('GER4').relegation,0);
assert.equal(comp.leagueRules('GER3').relegation,2);
assert.equal(comp.leagueRules('GER2').relegation,2);
assert.equal(comp.leagueRules('GER1').relegation,2);
const national=world.filter(x=>x.id.startsWith('GER')).flatMap(l=>l.teams);
assert.equal(national.length,68);
const oldLeague=world.find(l=>l.id==='GER2'),old=C.createCareer('QA',oldLeague,oldLeague.teams[0].id,'legacy-ita-cup');
delete old.germanyCupTierCount;delete old.germanyCupExpanded;old.round=5;old.worldMembership=Object.fromEntries(world.filter(l=>!['GER3','GER4'].includes(l.id)).map(l=>[l.id,l.teams.map(t=>t.id)]));
assert.equal(W.leagues(old,world).find(l=>l.id==='GER3').teams.length,16);
assert.equal(W.leagues(old,world).find(l=>l.id==='GER4').teams.length,16);
assert.equal(ctx.crown(old).count,36,'Do not expand an already-started legacy cup');
old.germanyCupTierCount=3;assert.equal(ctx.crown(old).count,52);
old.germanyCupTierCount=4;assert.equal(ctx.crown(old).count,68);
console.log('PASS: existing Germany career membership and legacy 36-club cup transition');
let promotions=0;
const selected=process.env.GER4_QA_TEAMS?.split(',')||l.teams.map(t=>t.id);
const seedPrefix=process.env.GER4_QA_SEED||'';
for(const t of l.teams.filter(t=>selected.includes(t.id))){
 let s=C.createCareer('QA',l,t.id,'season-'+seedPrefix+t.id);
 let cup=ctx.crown(s),first=cup.current;
 assert.equal(cup.count,national.length);
 assert.deepEqual(new Set([...first.byes,...first.fixtures.flatMap(f=>[f.home,f.away])]),new Set(national.map(t=>t.id)));
 assert.equal(s.fixtures.length,240);
 for(let round=1;round<=31;round++){
  s.round=round;
  for(cup=ctx.crown(s);cup.due;cup=ctx.crown(s)){
   const f=cup.due,res=match.simulate(ctx.rawClub(f.home),ctx.rawClub(f.away),{seed:seedPrefix+t.id+f.id});
   s=ctx.cupSave(s,ctx.crown(s,{...f,...res}));
  }
  s=ctx.cupSave(s,cup);
 }
 assert(cup.champion);
 assert.equal(cup.rounds.length,9);
 assert.deepEqual(Array.from(cup.rounds,r=>r.label),['예선','64강','32강','16강','8강 1차전','8강 2차전','4강 1차전','4강 2차전','결승']);
 assert.equal(cup.rounds[0].fixtures.length,4);assert.equal(cup.rounds[0].byes.length,60);
 for(const [first,second] of [[4,5],[6,7]]){const a=cup.rounds[first],b=cup.rounds[second];assert.equal(a.leg,1);assert.equal(b.leg,2);assert.equal(a.fixtures.length,b.fixtures.length);for(const f of a.fixtures)assert(b.fixtures.some(g=>g.home===f.away&&g.away===f.home));}
 s.fixtures=s.fixtures.map(f=>{const {homeGoals,awayGoals,addedTime}=match.simulate(ctx.rawClub(f.home),ctx.rawClub(f.away),{seed:seedPrefix+t.id+f.home+f.away});return {...f,homeGoals,awayGoals,addedTime};});
 s.completedSeason=true;
 for(let f;(f=W.extraDue(s,world));)s=W.storeExtra(s,world,{...f,...match.simulate(ctx.rawClub(f.home),ctx.rawClub(f.away),{seed:seedPrefix+t.id+f.id})});
 const storage={raw:null,getItem(){return this.raw},setItem(_k,v){this.raw=v}}; C.write(storage,s);
 let next=C.advanceSeason(storage,C.read(storage)[0],world),h=next.seasonHistory.at(-1);
 assert.deepEqual(C.read(storage)[0].worldMembership,next.worldMembership);
 for(const tier of [2,3,4])assert.equal(h.playoffs['GER'+tier].length,2);
 assert.equal(h.domesticChampion,cup.champion);
 const ids=next.worldMembership;
 for(const tier of [2,3,4]){const lower='GER'+tier,upper='GER'+(tier-1);for(const r of h.tables[lower].slice(0,2))assert(ids[upper].includes(r.id));for(const r of h.tables[upper].slice(-2))assert(ids[lower].includes(r.id));for(const f of h.playoffs[lower])assert(ids[upper].includes(f.winner));}
 assert.deepEqual([1,2,3,4].map(n=>ids['GER'+n].length),[18,18,16,16]);
 assert.equal(new Set([1,2,3,4].flatMap(n=>ids['GER'+n])).size,68);

 const league=W.leagues(next,world).find(x=>x.id===next.leagueId);
 assert.equal(next.fixtures.length,league.teams.length*(league.teams.length-1));
 const opener=next.fixtures.find(f=>[f.home,f.away].includes(t.id));assert(opener);
 const result=match.simulate(ctx.rawClub(opener.home),ctx.rawClub(opener.away),{seed:"opener-"+seedPrefix+t.id});assert(result);
 if(Number(next.leagueId.slice(3))<Number(tier.slice(3)))promotions++;
 assert.equal(ctx.crown(next).count,68);
 console.log(t.id,h.tables[tier].find(r=>r.id===t.id).rank,next.leagueId,cup.champion,JSON.stringify({opener:[result.homeGoals,result.awayGoals],playoffs:h.playoffs.GER4}));
}

console.log('Natural promotions:',promotions);


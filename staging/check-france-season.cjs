'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
const dir=path.resolve(process.argv[2]);
for(const n of ['engine','competitions','referees','fitness','discipline','lineup','tactics','ratings','season-stats','mindset','office','growth','player-packs','enhancement','roster','club-desk','finance','press','spatial-engine','match','ai','live','world-season'])require(dir+'/game/'+n+'.js');
require(dir+'/data/player-profiles.js');
const C=FIFOSCore,W=FIFOSWorldSeason,comp=FIFOSCompetitions,match=FIFOSMatch;
const world=C.world(C.FILES.map(n=>FORZAPlayerProfiles.enrichLeague(require(dir+'/data/'+n+'.json'))));
const l=world.find(l=>l.id==='FRA3'),teams=world.flatMap(l=>l.teams);
const src=fs.readFileSync(dir+'/game/game.js','utf8'),ctx={window:globalThis,comp,seasonLeagues:s=>W.leagues(s,world),match,rawClub:id=>teams.find(t=>t.id===id)};
vm.runInNewContext(src.slice(src.indexOf('function diaryDates('),src.indexOf('function playableCup('))+src.slice(src.indexOf('function playPens('),src.indexOf('\n}',src.indexOf('function playPens('))+2),ctx);
assert.equal(comp.leagueRules('FRA3').relegation,0);
assert.equal(comp.leagueRules('FRA2').relegation,2);
const national=world.filter(x=>x.id.startsWith('FRA')).flatMap(l=>l.teams);
for(const t of l.teams){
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
 s.fixtures=s.fixtures.map(f=>({...f,...match.simulate(ctx.rawClub(f.home),ctx.rawClub(f.away),{seed:t.id+f.home+f.away})}));
 s.completedSeason=true;
 for(let f;(f=W.extraDue(s,world));)s=W.storeExtra(s,world,{...f,...match.simulate(ctx.rawClub(f.home),ctx.rawClub(f.away),{seed:t.id+f.id})});
 let next=W.advance(s,world),h=next.seasonHistory.at(-1);
 assert.equal(h.playoffs.FRA3.length,2);
 assert.equal(h.domesticChampion,cup.champion);
 const ids=next.worldMembership;
 for(const r of h.tables.FRA3.slice(0,2))assert(ids.FRA2.includes(r.id));
 for(const r of h.tables.FRA2.slice(-2))assert(ids.FRA3.includes(r.id));
 for(const f of h.playoffs.FRA3)assert(ids.FRA2.includes(f.winner));
 assert.equal(ids.FRA3.length,16);assert.equal(ids.FRA2.length,18);
 const league=W.leagues(next,world).find(x=>x.id===next.leagueId);
 assert.equal(next.fixtures.length,league.teams.length*(league.teams.length-1));
 const opener=next.fixtures.find(f=>[f.home,f.away].includes(t.id));assert(opener);
 const result=match.simulate(ctx.rawClub(opener.home),ctx.rawClub(opener.away),{seed:"opener-"+t.id});assert(result);
 console.log(t.id,h.tables.FRA3.find(r=>r.id===t.id).rank,next.leagueId,cup.champion);
}

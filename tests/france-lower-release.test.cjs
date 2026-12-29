'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),crypto=require('node:crypto');
for(const n of ['engine','competitions','referees','fitness','discipline','lineup','tactics','ratings','season-stats','mindset','office','growth','player-packs','enhancement','roster','club-desk','finance','press','spatial-engine','match','ai','live','world-season'])require('../game/'+n+'.js');
require('../data/player-profiles.js');require('../data/stadium-assets.js');require('../game/portrait-identity.js');
const C=FIFOSCore,W=FIFOSWorldSeason,comp=FIFOSCompetitions,match=FIFOSMatch;
const data=C.FILES.map(name=>require('../data/'+name+'.json')),world=C.world(data.map(FORZAPlayerProfiles.enrichLeague)),all=world.flatMap(l=>l.teams),fr=world.filter(l=>l.id.startsWith('FRA'));
assert.equal(world.length,17);assert.equal(all.length,306);assert.equal(all.flatMap(t=>t.players).length,8118);
assert.deepEqual(fr.map(l=>[l.id,l.teams.length]),[['FRA1',18],['FRA2',18],['FRA3',16],['FRA4',16]]);
assert.deepEqual(fr.map(l=>comp.leagueRules(l.id).relegation),[2,2,2,0]);
const norm=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const upper=all.filter(t=>!/^FRA[34]/.test(t.id)).flatMap(t=>t.players).concat(require('../data/special-players.json').players);
const seen=[new Set(upper.map(p=>norm(p.name))),new Set(upper.map(p=>norm(p.nameKo)))],manifest=new Map(require('../data/portrait-manifest.json').files.map(x=>[x.path,x])),clips=require('../data/portrait-clips-france-lower.json').clips;
for(const l of fr.slice(2)){
 assert(l.ready&&l.enabled);assert.equal(l.teams.length,16);
 for(const t of l.teams){
  assert.equal(t.players.length,27);assert.equal(t.startingXI.length,11);assert.equal(t.players.filter(p=>p.role==='GK').length,3);assert(FORZAStadiums.resolve(t));assert(t.history.summary&&t.history.timeline.length);assert(t.strength.rank>0);
  for(const sh of t.portraitSheets){const b=fs.readFileSync(sh.path);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),sh.sha256);assert.deepEqual(manifest.get(sh.path),{path:sh.path,sha256:sh.sha256,bytes:sh.bytes});}
  for(const p of t.players){[p.name,p.nameKo].map(norm).forEach((name,k)=>{assert(!seen[k].has(name),p.id+' duplicate '+name);seen[k].add(name)});assert.equal(p.age,FORZAPlayerProfiles.ageAt(p.birthDate,l.ageReferenceDate));const clip=clips[p.id];assert(clip.length>=6&&clip.length%2===0&&clip.every(v=>v>=0&&v<=418));}
 }
 assert.equal(C.schedule(l.teams.map(t=>t.id)).length,240);
}
assert.equal(Object.keys(clips).length,864);
const old=world.filter(l=>!['FRA3','FRA4'].includes(l.id)),legacy=C.createCareer('QA',fr[1],fr[1].teams[0].id,'legacy-france');
delete legacy.franceCupExpanded;legacy.worldMembership=W.membership(old);legacy.round=6;
assert.deepEqual(W.leagues(legacy,world).map(l=>l.id),world.map(l=>l.id));assert.equal(Object.keys(legacy.worldMembership).length,15);
const source=fs.readFileSync('game/game.js','utf8'),ctx={window:globalThis,comp,seasonLeagues:s=>W.leagues(s,world),match,rawClub:id=>all.find(t=>t.id===id)};
vm.runInNewContext(source.slice(source.indexOf('function diaryDates('),source.indexOf('function playableCup('))+source.slice(source.indexOf('function playPens('),source.indexOf('\n}',source.indexOf('function playPens('))+2),ctx);
let cup=ctx.crown(legacy);assert.equal(cup.count,36);let persisted=ctx.cupSave(legacy,cup);assert.equal(persisted.crownCup.entrants.length,36);
assert.equal(ctx.crown(persisted).count,36);assert.deepEqual(JSON.stringify(ctx.crown(persisted).rounds),JSON.stringify(cup.rounds));
const first=C.createCareer('QA',fr[3],fr[3].teams[0].id,'new-france');cup=ctx.crown(first);assert.equal(cup.count,68);assert.equal(cup.current.fixtures.length,4);assert.equal(cup.current.byes.length,60);
assert.equal(new Set(cup.entrants).size,68);
console.log('PASS: 17 leagues, 306 clubs, 8118 profiles; 864 new players, 96 checked atlases and legacy 36-team cup preservation; new 68-team draw.');

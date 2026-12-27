"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),crypto=require("node:crypto"),path=require("node:path");
const root=path.resolve(__dirname,"..");
for(const n of ["engine","competitions","referees","fitness","discipline","lineup","tactics","ratings","season-stats","mindset","office","growth","player-packs","enhancement","roster","club-desk","finance","press","spatial-engine","match","ai","live","world-season"])require("../game/"+n+".js");
require("../data/player-profiles.js");require("../data/stadium-assets.js");
const C=FIFOSCore,W=FIFOSWorldSeason,K=FIFOSCompetitions;
const raw=C.FILES.filter(n=>!n.startsWith("spain")).map(n=>require("../data/"+n+".json")),spain=[1,2].map(n=>require("../data/spain-division-"+n+".json"));
const world=C.world(raw.concat(spain)),l=world.find(x=>x.id==='ESP2'),match=FIFOSMatch,comp=K,window=globalThis,rawClub=id=>world.flatMap(x=>x.teams).find(x=>x.id===id),seasonLeagues=s=>W.leagues(s,world);
const source=fs.readFileSync('game/game.js','utf8');
eval(source.slice(source.indexOf('function diaryDates('),source.indexOf('function playableCup('))+source.slice(source.indexOf('function playPens('),source.indexOf('\n}',source.indexOf('function playPens('))+2)+';runSeason(crown,cupSave)');
// Preserve the same cup draw across reloads, including both legs and byes.
function runSeason(crown,save){
 const labels=['예선','32강','16강','8강 1차전','8강 2차전','4강 1차전','4강 2차전','결승'];
 const team=l.teams.find(t=>crown(C.createCareer('Spain QA',l,t.id,'QAseason')).current.fixtures.some(f=>[f.home,f.away].includes(t.id)));
 let s=C.createCareer('Spain QA',l,team.id,'QAseason');
 const order=[s.clubId,...l.teams.map(t=>t.id).filter(id=>id!==s.clubId)];
 const played=[];
 for(let i=1;i<=34;i++){
  let c=crown(s);
  assert.deepEqual(c.labels,labels);
  assert.equal(new Set(c.dates).size,labels.length);
  while(c.due){
   const f=c.due;
   played.push(f.cup);
   c=crown(s,{...f,homeGoals:f.home===s.clubId?2:0,awayGoals:f.away===s.clubId?2:0});
   s=JSON.parse(C.decode(C.encode([save(s,c)])))[0];
   c=crown(s);
  }
  s={...save(s,c),round:i+1,completedSeason:i===34,fixtures:s.fixtures.map(f=>f.round!==i?f:{...f,homeGoals:order.indexOf(f.home)<order.indexOf(f.away)?2:0,awayGoals:order.indexOf(f.home)>order.indexOf(f.away)?2:0})};
 }
 assert.deepEqual(played,labels);
 assert.equal(s.crownCup.champion,s.clubId);
 const summary=W.complete(s,world);
 assert.equal(summary.domesticChampion,s.clubId);
 const next=JSON.parse(C.decode(C.encode([W.advance(s,world)])))[0];
 assert.equal(next.leagueId,'ESP1');
 assert.equal(next.fixtures.length,380);
 assert.equal(crown(next).rounds.length,0);
 console.log('PASS Spanish cup schedule, champion, promotion and reload');
}

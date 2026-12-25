const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
for(const n of ['engine','competitions','world-season','lineup','fitness','discipline','ratings','tactics','spatial-engine','match','ai','live','roster'])require('../'+n+'.js');
const W=FIFOSWorldSeason,comp=FIFOSCompetitions,core=FIFOSCore;
const world='ENG1 ENG2 ENG3 ENG4 GER1 GER2 FRA1 FRA2 ITA1 ITA2'.split(' ').map(id=>({id,teams:Array.from({length:16},(_,i)=>({id:id+'-'+i,players:Array.from({length:27},(_,j)=>({id:id+'-'+i+'-'+j,overall:70})),startingXI:Array.from({length:11},(_,j)=>id+'-'+i+'-'+j)}))}));
const src=fs.readFileSync(__dirname+'/../game.js','utf8'),ctx={playPens:(f)=>Object.assign(f,W.penalties(c,f)),window:globalThis,comp,seasonLeagues:s=>W.leagues(s,world),match:FIFOSMatch,rawClub:()=>null};
vm.runInNewContext(src.slice(src.indexOf('function diaryDates('),src.indexOf('function playableCup(')),ctx);
let c={id:'test',leagueId:'ENG2',clubId:'ENG2-2',season:'2026/27',fixtures:core.schedule(world[1].teams.map(t=>t.id)),signings:[{seller:'GER1-1',player:world[4].teams[1].players[15]}]};
for(let year=0;year<4;year++){
 c.fixtures=c.fixtures.map(f=>({...f,homeGoals:+(f.home<f.away),awayGoals:+(f.home>f.away)}));
 c.round=31;c.completedSeason=true;
 let cup=ctx.crown(c);assert(cup.champion);assert.equal(cup.rounds.filter(r=>r.leg).length,6);c=ctx.cupSave(c,cup);
 for(let i=0;i<20;i++){let f=W.extraDue(c,world);if(!f)break;c=W.storeExtra(c,world,{...f,homeGoals:1,awayGoals:0})}
 const check=W.complete(c,world);for(const arr of Object.values(check.playoffs)){assert.equal(arr.length,2);assert(arr.every(f=>!f.leg&&f.winner))}
 if(year)for(const t of Object.values(check.continental)){assert(t.champion);assert.equal(t.rounds.length,8);assert.equal(t.rounds.flatMap(r=>r.fixtures).length,30)}
 c=W.advance(c,world);assert.equal(c.signings.length,1);console.log(c.season,check.moves.length);
}

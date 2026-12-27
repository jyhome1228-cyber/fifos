"use strict";
const test=require('node:test'),assert=require('node:assert/strict');
for(const name of ['engine','competitions','world-season'])require('../'+name+'.js');
const LL=globalThis.FIFOSLegendaryLeague=require('../legendary-league.js');
const SC=globalThis.FIFOSStarChallengerLeague=require('../star-challenger-league.js');
const core=FIFOSCore,W=FIFOSWorldSeason;
const teams=Array.from({length:6},(_,i)=>{const id='ENG4-'+i,players=Array.from({length:11},(_,j)=>({id:id+'-'+j,overall:64}));return {id,players,startingXI:players.map(p=>p.id)};});
const league={id:'ENG4',ready:true,teams};
const special=prefix=>Array.from({length:15},(_,i)=>({id:prefix+String(i+1).padStart(2,'0'),players:Array(18).fill({})}));
function finish(c){return {...c,completedSeason:true,round:11,fixtures:c.fixtures.map(f=>({...f,homeGoals:f.home<f.away?2:0,awayGoals:f.away<f.home?2:0}))};}
test('season rollover closes both started events, archives attempts and allows a new attempt only after next final rank',()=>{
 const done=finish(core.createCareer('Test Coach',league,teams[0].id,'rollover'));
 let c=SC.start(LL.start(done,special('LEG-')),special('SC-'));
 const sentinel={receipt:{ticket:1,ep:300}};c={...c,matchRewards:sentinel};
 let raw='';const mem={getItem:()=>raw,setItem:(_,v)=>raw=v};core.write(mem,c);
 const next=core.advanceSeason(mem,c,[league]);
 assert.equal(next.season,'2027/28');assert.equal(next.completedSeason,false);assert.equal(next.legendaryHistory.at(-1).status,'withdrawn');assert.equal(next.starChallengerHistory.at(-1).status,'withdrawn');assert.equal(next.legendaryLeague.withdrawalReason,'season-ended');assert.equal(next.starChallengerLeague.withdrawalReason,'season-ended');assert.deepEqual(next.matchRewards,sentinel);
 assert.equal(LL.current(next),null);assert.equal(SC.current(next),null);assert.throws(()=>LL.start(next,special('LEG-')));assert.throws(()=>SC.start(next,special('SC-')));
 const restored=core.read(mem)[0];assert.deepEqual(restored,JSON.parse(JSON.stringify(next)));const ended=finish(restored);assert.equal(W.specialEligibility(ended,null,ended.legendaryHistory,1).canEnter,true);assert(LL.start(ended,special('LEG-')));assert(SC.start(ended,special('SC-')));
});

'use strict';
const assert=require('node:assert/strict');
for(const n of ['referees','engine','competitions','discipline','fitness','lineup','tactics','season-stats','ratings','ai','match','spatial-engine','live','roster','match-view','career-development'])require('../game/'+n+'.js');
const all=['england-division-1','england-division-3','netherlands-division-1','france-division-1'];
// Keep the original twelve fixtures per league in the report, then include
// each remaining club once at home and once away. Changes to reserve squads
// should be measured across all clubs with the same scoring target.
let originalGoals=0,originalMatches=0;
let matches=0,goals=0,large=0,lob=0,lobReceive=0,run=0,runReceive=0;const cases=[];
for(const source of all){const league=FIFOSCore.world([require('../data/'+source+'.json')])[0];let g=0,mx=0,l=0;
 const count=league.teams.length;
 for(let i=0;i<count;i++){const h=league.teams[i%league.teams.length],a=league.teams[(i+5)%league.teams.length],plan=FIFOSLineup.defaultPlan(h),c=FIFOSCore.createCareer('QA',league,h.id,'career9-flow-'+i),f={round:i+1,home:h.id,away:a.id},preset=Object.values(FIFOSTactics.PRESETS)[i%5];const {result,frames}=FIFOSAI.run(h,a,c,f,plan,preset.tactic,preset.detail,[],i<4);
 const n=result.homeGoals+result.awayGoals;g+=n;goals+=n;mx=Math.max(mx,n);l+=n>=8?1:0;large+=n>=8?1:0;matches++;
 if(i<12){originalGoals+=n;originalMatches++;}
 if(n>=8)cases.push({league:league.id,i,score:[result.homeGoals,result.awayGoals],xg:[result.report.home.xg,result.report.away.xg],types:result.report.timeline.filter(x=>x.type==='goal').map(x=>x.chance)});
 let prev,receiver,lobReceiver;for(const packet of frames)for(const t of packet){if(!t.step)continue;const r=t.release;if(r&&r.time!==prev){prev=r.time;if(r.kind==='pass'&&t.phase==='로빙 스루패스'){lob++;lobReceiver=t.trail?.receiver;}if(r.timedRun){run++;receiver=t.trail?.receiver;}}if(lobReceiver&&(t.ball.carrierId||t.restart)){lobReceive+=+(t.ball.carrierId===lobReceiver);lobReceiver=null;}if(receiver&&(t.ball.carrierId||t.restart)){runReceive+=+(t.ball.carrierId===receiver);receiver=null;}}
 }console.log('LEAGUE',JSON.stringify({id:league.id,matches:count,goals:g,avg:g/count,max:mx,large:l}));
}
assert.equal(originalMatches,48);
console.log('CAREER9 FIRST 48',JSON.stringify({matches:originalMatches,goals:originalGoals,avg:originalGoals/originalMatches}));
console.log('CAREER9 FLOW',JSON.stringify({matches,goals,avg:goals/matches,large,lob,lobReceive,run,runReceive,cases}));assert.ok(lob>0&&lobReceive>0&&runReceive>0);assert.ok(goals/matches>=2.5&&goals/matches<=3.0);

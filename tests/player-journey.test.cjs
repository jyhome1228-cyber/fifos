const assert=require("node:assert/strict"),J=require("../game/player-journey.js");
const p={id:"P",position:"ST"},gk={id:"G",position:"GK"},c={clubId:"A",season:"26/27",fixtures:[
 {round:1,home:"A",away:"B",homeGoals:2,awayGoals:0,report:{ratings:{version:1,home:[["P","ST",90,8.2,2,0,3,2,0],["G","GK",90,7.5,0,0,0,0,3]],away:[["P","ST",90,9,9,9]]},incidents:[{type:"injury",playerId:"P",side:"away",games:4}]}},
 {round:2,home:"B",away:"A",homeGoals:1,awayGoals:0,report:{fitness:{away:[{id:"P",minutes:41}]},incidents:[{type:"injury",playerId:"P",side:"away",games:2,minute:41}]}},
 {round:3,home:"A",away:"C",homeGoals:0,awayGoals:0},
 {round:4,home:"A",away:"D"},
 {round:2,home:"X",away:"Y",homeGoals:3,awayGoals:1,report:{ratings:{version:1,home:[["P","ST",90,10,3,1]]}}},
],crownCup:{season:"26/27",rounds:[{fixtures:[{id:"cup1",home:"A",away:"B",homeGoals:1,awayGoals:0,cup:"8강",report:{ratings:{version:1,home:[["P","ST",90,7.5,1,0]]},incidents:[]}}]}]},
 extraMatches:{e:{id:"e",home:"B",away:"A",homeGoals:0,awayGoals:0,competition:"PO",report:{ratings:{version:1,away:[["PACK-P","ST",90,9,0,1]]},incidents:[]}}},
 seasonHistory:[{season:"24/25"},{season:"25/26",ownLeague:"ENG3",clubStats:{played:20,rated:18,players:[{id:"P",appearances:12,minutes:1000,goals:4,assists:2,ratingTotal:840}]}}],
 discipline:{P:{injury:2}},development:{history:{P:[{season:"26/27",round:2,competition:"league",trained:true,matchPT:1,trainingPT:1,auto:1,target:"shooting",ovr:70,delta:1}]}}};
const original=JSON.stringify(c),d=J.read(c,p),l=d.sections[0];
assert.deepEqual([l.played,l.covered,l.statCovered,l.appearances,l.minutes,l.rated,l.goals,l.assists],[3,2,1,2,131,1,2,0]);
assert.equal(l.injuries.length,1);assert.equal(l.injuries[0].minute,41);assert.equal(l.injuryCovered,2);
assert.equal(d.sections[1].goals,1);assert.equal(d.sections[2].appearances,0);assert.equal(J.read(c,{id:"PACK-P"}).sections[2].appearances,1);
assert.equal(J.read(c,gk).sections[0].cleanSheets,1);assert.equal(J.read(c,gk).sections[0].saves,3);
assert.equal(d.archive[0].partial,true);assert.equal(d.missingArchives,1);assert.equal(d.training[0].ovr,70);
const html=J.render(c,p,()=>"<unsafe>",()=>"<skill>");assert.match(html,/성장 이력/);assert.match(html,/131\*분/);assert.match(html,/&lt;unsafe&gt;/);assert.match(html,/&lt;skill&gt;/);assert.doesNotMatch(html,/<unsafe>|<skill>/);assert.equal(JSON.stringify(c),original);
const empty=J.render({clubId:"A",season:"26/27"},p);assert.match(empty,/아직 완료한 경기가 없습니다/);assert.match(empty,/아직 저장된 성장 기록이 없습니다/);
assert.equal(J.read(c,{id:"MISSING"}).archive.length,0);
console.log("Player journey: league/cup/extra, partial coverage, actual training, injury, exact ID, GK, archived season, escaping and immutable save passed");

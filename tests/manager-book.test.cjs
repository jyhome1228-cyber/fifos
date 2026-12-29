"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const p of ["engine","competitions","world-season","growth","manager-book"])require("../game/"+p+".js");
const M=FIFOSManagerBook;
const hist=(season,league,next,rank,w,d,l)=>({season,ownLeague:league,newLeague:next,tables:{[league]:[{id:"A",rank,w,d,l,gf:w*2,ga:l}]},clubStats:{players:[{id:"Y",name:"이전 선수"}]}});
function career(){return {id:"a",manager:"테스트 감독",clubId:"A",leagueId:"ENG3",season:"2026/27",fixtures:[]}}
test("career totals, real successive promotions, league champions and reload",()=>{
 let c={...career(),leagueId:"ENG1",season:"2028/29",seasonHistory:[hist("2026/27","ENG3","ENG2",1,21,7,6),hist("2027/28","ENG2","ENG1",2,27,10,9)],fixtures:[{round:1,home:"A",away:"B",homeGoals:2,awayGoals:1},{round:2,home:"B",away:"A",homeGoals:1,awayGoals:1},{round:3,home:"A",away:"C"}]};
 const x=M.summarize(c);assert.equal(x.league.w,49);assert.equal(x.league.d,18);assert.equal(x.league.l,15);assert.equal(x.titles,1);assert.equal(x.promotions.length,2);assert.equal(x.path.done,true);assert.deepEqual(x.champions.get("ENG3"),["2026/27"]);assert.equal(x.medals.find(m=>m.id==="eng1").done,true);
 assert.equal(M.summarize(JSON.parse(JSON.stringify(c))).total.w,49);
 const direct=M.summarize({...career(),leagueId:"ENG1"});assert.equal(direct.path.done,false);assert.equal(direct.medals.find(m=>m.id==="eng1").done,false);
 const partial=M.summarize({...c,seasonHistory:[c.seasonHistory[1]]});assert.equal(partial.path.done,false);
});
test("pending standings cannot award title and archives do not double count current season",()=>{
 let c={...career(),fixtures:FIFOSCore.schedule(["A","B","C","D"]).map(f=>({...f,homeGoals:f.home==="A"?2:f.away==="A"?0:1,awayGoals:f.away==="A"?2:f.home==="A"?0:1}))};
 assert.equal(M.summarize(c).titles,0);
 c={...c,completedSeason:true};assert.equal(M.summarize(c).titles,1);assert.equal(M.summarize(c).promotions.length,0);
 c={...c,seasonHistory:[hist(c.season,"ENG3","ENG2",1,6,0,0)]};assert.equal(M.summarize(c).total.w,6);
});
test("cup and playoff wins are counted once, shootout winner counted, missing games ignored",()=>{
 const g={id:"cup1",round:1,home:"A",away:"B",homeGoals:1,awayGoals:1,tieWinner:"A"},po={id:"po1",home:"C",away:"A",homeGoals:0,awayGoals:2};
 const h={...hist("2026/27","ENG3","ENG2",2,20,8,6),domestic:[{fixtures:[g,g]}],playoffs:{ENG3:[po]}};
 const c={...career(),leagueId:"ENG2",season:"2027/28",seasonHistory:[h],extraMatches:{x:{id:"EU1",home:"A",away:"D",homeGoals:3,awayGoals:1}},fixtures:[{home:"A",away:"B",round:1,homeGoals:1,awayGoals:0}]};
 const x=M.summarize(c);assert.equal(x.league.w,21);assert.equal(x.cup.w,3);assert.equal(x.total.w,24);
});
test("growth allocations and retired/sold player names persist, no blank UI",()=>{
 const c={...career(),leagueId:"ENG2",season:"2027/28",seasonHistory:[hist("2026/27","ENG3","ENG2",1,20,8,6)],growth:{allocations:{Y:{pace:3,passing:2},P:{shooting:1}}},seasonCarry:{appearances:{Y:15,P:3},actualAppearances:{Y:15,P:3},actualAppearancesComplete:true}};
 const x=M.summarize(c,[{id:"P",nameKo:"현 소속"}]);assert.equal(x.dev.trained,2);assert.equal(x.dev.points,6);assert.equal(x.dev.rows[0].name,"이전 선수");assert.equal(x.dev.rows[0].matches,15);
 const html=M.view(c,[{id:"P",nameKo:"현 소속"}]);for(const label of ["감독 커리어 업적","3부에서 1부까지","리그별 우승 기록","선수 육성 기록","이전 선수","현 소속"])assert.ok(html.includes(label));assert.match(M.mini(c),/data-tab="achievements"/);
});
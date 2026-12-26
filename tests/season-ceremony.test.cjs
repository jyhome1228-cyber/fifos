"use strict";
const assert=require("node:assert/strict");
require("../game/ratings.js");
require("../game/season-stats.js");
const S=FIFOSSeasonStats;
globalThis.FIFOSMatch={played:f=>Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals)};
const positions=["GK","LB","CB","CB","RB","DM","CM","AM","LW","RW","ST"];
const teams=["A","B"].map(id=>({id,players:positions.map((position,i)=>({id:id+i,position,nameKo:"선수 "+id+i,age:20}))}));
const rows=t=>t.players.map((p,i)=>[p.id,p.position,90,7+i/10+(p.id==="B10"?.5:0),i===10?1:0,i===7?1:0]);
const report={ratings:{version:1,home:rows(teams[0]),away:rows(teams[1])}};
const fixture={home:"A",away:"B",round:1,homeGoals:1,awayGoals:1,report};
const c={clubId:"A",leagueId:"ENG1",fixtures:[fixture]},league={id:c.leagueId,teams};
const saved=JSON.parse(JSON.stringify(S.archive(c,league)));
assert.deepEqual(saved.awards.slice(0,3).map(x=>x.players.length),[2,2,1]);
assert.equal(saved.awards[2].players[0].id,"B10");
assert.deepEqual(saved.bestXI.map(g=>g.players.length),[1,4,3,3]);
assert.equal(new Set(saved.bestXI.flatMap(g=>g.players.map(p=>p.id))).size,11);
assert.deepEqual(S.podium(S.summarize(c,league)),{awards:saved.awards,bestXI:saved.bestXI});
for(const summary of [S.summarize(c,league,1),S.summarize({...c,fixtures:[fixture,{...fixture,round:2,report:null}]},league)]){
 assert.deepEqual(S.podium(summary),{awards:[],bestXI:[]});
}
console.log("PASS season ceremony shared leaders, MVP, best XI archive, partial records");

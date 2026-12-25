"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
for(const n of ["engine","competitions","referees","fitness","discipline","lineup","tactics","ratings","season-stats","mindset","office","growth","player-packs","enhancement","roster","club-desk","finance","press","spatial-engine","match","ai","live","world-season"])require(path.join(root,"game",n+".js"));
const C=FIFOSCore,W=FIFOSWorldSeason,L=FIFOSLive,P=FIFOSPlayerPacks,G=FIFOSGrowth;
const base=C.world(C.FILES.map(n=>JSON.parse(fs.readFileSync(path.join(root,"data",n+".json"))))),teams=base.flatMap(l=>l.teams),raw=id=>teams.find(t=>t.id===id);
const completeLeague=(c,order)=>({...c,completedSeason:true,round:Math.max(...c.fixtures.map(f=>f.round))+1,fixtures:c.fixtures.map(f=>({...f,homeGoals:order.indexOf(f.home)<order.indexOf(f.away)?2:0,awayGoals:order.indexOf(f.away)<order.indexOf(f.home)?2:0}))});
const first=base.find(l=>l.id==="ENG1"),lower=base.find(l=>l.id==="ENG2");
const finish=(l,i)=>completeLeague(C.createCareer("결산검사",l,l.teams[i].id,"record"+l.id+i),l.teams.map(t=>t.id));
for(const [i,ticket] of [[0,"CEC"],[3,"CEC"],[4,"CONF"],[7,"CONF"],[8,undefined],[19,undefined]]){
 const c=finish(first,i),r=W.seasonRecord(W.complete(c,base),c.clubId);
 assert.equal(r.ticket,ticket);
 assert.equal(r.down,i===19);
 assert.equal(r.trophies.length,i===0?1:0);
 assert.equal(r.title,i===0?"리그 우승":i===19?"자동 강등":"잔류");
}
for(const goals of [[1,0],[0,1],[1,1]]){
 let c=finish(first,17),f=W.extraDue(c,base);assert.equal(f.home,c.clubId);
 c=W.storeExtra(c,base,{...f,homeGoals:goals[0],awayGoals:goals[1]});
 const r=W.seasonRecord(W.complete(c,base),c.clubId);
 assert.equal(r.down,r.playoff.winner!==c.clubId);
 assert.equal(r.next,r.down?"ENG2":"ENG1");
}
const c=finish(lower,0),id=c.clubId,opp=first.teams[0].id;
const final={cup:"결승 2차전",leg:2,home:id,away:opp,homeGoals:0,awayGoals:1,aggregate:[3,1],tieWinner:id};
const rounds=[{label:final.cup,fixtures:[final]}];
const next=W.advance({...c,crownCup:{season:c.season,rounds}},base);
const archive=C.read({getItem:()=>C.encode([next])})[0].seasonHistory[0],r=W.seasonRecord(archive,id);
assert.equal(r.title,"리그 우승 · 자동 승격");assert.equal(r.league,"ENG2");assert.equal(r.next,"ENG1");assert.deepEqual(r.trophies,["ENG2","ENG-CUP"]);
assert.equal(W.seasonRecord({...archive,domestic:[{label:"결승 1차전",fixtures:[{...final,leg:1}]}]},id).cups[0].final,null);
const continental={CEC:{rounds,champion:id},CONF:{rounds:[],champion:opp}};
assert.equal(W.seasonRecord({...archive,continental},id).cups[1].stage,"우승");
assert.equal(W.seasonRecord({...archive,continental:{CEC:{rounds,champion:opp}}},id).cups[1].stage,"준우승");
console.log("PASS qualification boundaries, direct and playoff relegation, promotion, historic double and two-leg finals");
for(const label of ["준결승","8강 2차전"]){
 const previous=W.seasonRecord({...archive,domestic:[{label,fixtures:[final]}],domesticChampion:opp},id);
 assert.deepEqual(previous.trophies,["ENG2"]);
 assert.equal(previous.cups[0].final,null);
}
assert.deepEqual(W.seasonRecord({...archive,continental},id).trophies,["ENG2","ENG-CUP","CEC"]);
const source=fs.readFileSync(path.join(root,"game/game.js"),"utf8");
const context={FIFOSWorldSeason:W,esc:String,campaignLabel:String};
require("node:vm").runInNewContext(source.slice(source.indexOf("function clubHistory("),source.indexOf("function worldSeasonPanel(")),context);
const history=[archive,{...archive,season:"2027/28",continental}];
const html=context.clubHistory({clubId:id,seasonHistory:history});
assert.match(html,/2시즌 · 우승 5회 · 승격 2회/);
assert.match(html,/3관왕/);
assert.equal((html.match(/data-results="all up won"/g)||[]).length,2);
assert.equal((html.match(/<article>/g)||[]).length,3);
assert.ok(html.indexOf("2027/28")<html.indexOf("2026/27"));
assert.match(context.clubHistory({clubId:id}),/다음 시즌을 시작하면/);
assert.match(context.clubHistory({clubId:id,seasonHistory:[{...archive,tables:{}}]}),/0시즌/);

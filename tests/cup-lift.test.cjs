"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const src=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
const club={players:[{id:"keeper",shirtNumber:1},{id:"goal",shirtNumber:9},{id:"wing",shirtNumber:11}],startingXI:["keeper","goal","wing"]};
const ctx={URL,base:"https://game.test/",window:{navigator:{hardwareConcurrency:2}},LEAGUE_COLORS:{ENG1:"#171717"},
 esc:String,logo:()=>"<img>",stadiumPhoto:()=>"",rawClub:()=>club,clubColor:()=>"#171717",byClub:()=>club};
vm.runInNewContext(src.slice(src.indexOf("function competitionTrophy("),src.indexOf("function crownShow(")),ctx);
const game={home:"D",away:"W",homeGoals:1,awayGoals:1,shootout:"4–5",competition:"CEC",
 report:{awayXI:club.players,events:[{type:"goal",side:"home",playerId:"wrong"},{type:"goal",side:"away",playerId:"goal"}]}};
const render=f=>ctx.victoryStage(f,"W","", "우승","2027/28",String,"다음");
test("the winner lifts the competition cup wearing the scoring player's shirt",()=>{
 const html=render(game);
 assert.match(html,/data-compact="true"/);
 assert.match(html,/class="lift-captain"[\s\S]*CEC\.svg[\s\S]*>9<\/text>/);
 assert.match(html,/승부차기 4–5/);
 assert.equal((html.match(/class="lift-number"/g)||[]).length,3);
 assert.equal((html.match(/#cup-lift-grip"/g)||[]).length,2);
 assert.doesNotMatch(render({...game,competition:"PO"}),/cup-lift|CHAMPIONS/);
});
test("season and cup ceremonies keep separate SVG references, even for a replay",()=>{
 const cup=render(game),league=ctx.cupLift({},"W",club,"ENG1");
 assert.match(league,/ENG-CUP\.svg/);
 assert.match(league,/class="lift-captain"[\s\S]*>11<\/text>/);
 for(const html of [cup,league]){
  for(const [,id] of html.matchAll(/(?:href="|url\()#([\w-]+)/g)){
   assert.ok(html.includes('id="'+id+'"'),id);
   assert.ok(!(html===cup?league:cup).includes('id="'+id+'"'),id);
  }
 }
});

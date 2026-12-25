"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync(require("node:path").join(__dirname,"../game/game.js"),"utf8");
const ctx=vm.createContext({FIFOSWorldSeason:{yearAfter:()=>"2027/28"},esc:String,bookLabel:id=>'<button data-book="'+id+'">'+id+'</button>',countryFlag:id=>'<i>'+id+'</i>',leagueLogo:()=>"",cupLogo:()=>"",logo:()=>"",stadiumPhoto:()=>"",core:{NAMES:{ENG1:"1부",ENG2:"2부",FRA1:"프랑스 1부"},COUNTRIES:{ENG:"잉글랜드",FRA:"프랑스"}},comp:{EU:{CEC:{nameKo:"챔피언 컵"},CONF:{nameKo:"컨퍼런스 컵"}}}});
vm.runInContext(source.slice(source.indexOf("function worldMovementSummary("),source.indexOf("function worldSeasonPanel(")),ctx);
const save={clubId:"ENG2-A",season:"2026/27"};
const result={moves:[{id:"ENG2-A",from:"ENG2",to:"ENG1"},{id:"ENG1-B",from:"ENG1",to:"ENG2"}],tables:{ENG1:[{id:"ENG2-X",rank:1},{id:"ENG1-B",rank:18}],ENG2:[{id:"ENG2-A",rank:2}],FRA1:[{id:"FRA1-A",rank:3}]},europe:{CEC:["ENG2-X","FRA1-A"],CONF:["ENG1-B"]}};
test("each move appears exactly once in one division pair, with historical rank and own highlight",()=>{
 const html=ctx.worldMovementSummary(save,result);
 assert.equal((html.match(/class="world-move-pair"/g)||[]).length,1);
 assert.equal((html.match(/data-book="ENG2-A"/g)||[]).length,1);
 assert.match(html,/world-move-direction up[\s\S]*2부 → 1부[\s\S]*is-own[\s\S]*ENG2-A[\s\S]*2위/);
 assert.match(html,/world-move-direction down[\s\S]*1부 → 2부[\s\S]*ENG1-B[\s\S]*18위/);
});
test("qualification grouping uses archived standings, not original division of the club id",()=>{
 const html=ctx.worldEuropeanSummary(save,result);
 assert.equal((html.match(/class="world-eu-competition"/g)||[]).length,2);
 assert.equal((html.match(/class="world-eu-nation"/g)||[]).length,3);
 assert.match(html,/잉글랜드[\s\S]*ENG2-X[\s\S]*1위/);
 assert.match(html,/프랑스[\s\S]*FRA1-A[\s\S]*3위/);
});
test("home season completion shows real totals and opens world season summary",()=>{
 const html=ctx.homeSeasonSummary(save,{nameKo:"2부"},{nameKo:"페어몬트"}, {rank:5,points:55,p:34},Array(34),18,true);
 assert.match(html,/공동 5위[\s\S]*18팀[\s\S]*55점[\s\S]*34경기/);
 assert.match(html,/data-tab="world"[\s\S]*시즌 결산 보기/);
});

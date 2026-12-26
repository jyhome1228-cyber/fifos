"use strict";
const assert=require("node:assert/strict"),{test}=require("node:test"),vm=require("node:vm"),fs=require("node:fs");
const source=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
const seg=source.slice(source.indexOf("function broadcastDismissals("),source.indexOf("function broadcastCommands("));
const context={livePhase:()=>"후반전",formatLiveClock:()=>"23′",broadcastProgress:()=>75,minuteSpan:()=>1,byClub:id=>({nameKo:id}),logo:()=>'',esc:String,eventMinute:e=>e.minute+"′"};
vm.createContext(context);vm.runInContext(seg,context);
const {broadcastDismissals,broadcastRedCards,broadcastScore,broadcastScoreKey}=context;
const s={minute:68,fixture:{home:"HOME",away:"AWAY"}};
const red=(side,playerId,reason="direct")=>({type:"red",side,playerId,reason});
const snapshot=incidents=>({home:{goals:1},away:{goals:1},events:[],incidents});
const count=markup=>(markup.match(/class="broadcast-red-card"/g)||[]).length;
test("no dismissals and yellow cards do not display red cards",()=>{
 const v=snapshot([{type:"yellow",side:"home",playerId:"a"}]);
 assert.equal(broadcastRedCards(v,"home"),"");
 assert.equal(count(broadcastScore(s,v)),0);
 assert.equal(broadcastScoreKey(s,v),broadcastScoreKey(s,snapshot([])));
});
test("a direct red and second-yellow dismissal display two cards for the correct team",()=>{
 const v=snapshot([red("home","a"),red("home","b","second-yellow"),red("away","c")]);
 assert.equal(broadcastDismissals(v,"home"),2);
 assert.equal(broadcastDismissals(v,"away"),1);
 assert.equal(count(broadcastRedCards(v,"home")),2);
 assert.match(broadcastRedCards(v,"away"),/aria-label="퇴장 1명"/);
 assert.match(broadcastRedCards(v,"home"),/aria-label="퇴장 2명"/);
 const markup=broadcastScore(s,v);
 assert.equal(count(markup),3);
 assert.match(markup,/<strong>HOME<\/strong><span class="broadcast-red-cards"[^>]*퇴장 2명/);
 assert.match(markup,/<strong>AWAY<\/strong><span class="broadcast-red-cards"[^>]*퇴장 1명/);
});
test("score cache changes even if no goal was scored; duplicate record does not add a player",()=>{
 const before=snapshot([]),after=snapshot([red("away","a")]),two=snapshot([red("away","a"),red("away","b")]);
 assert.notEqual(broadcastScoreKey(s,before),broadcastScoreKey(s,after));
 assert.notEqual(broadcastScoreKey(s,after),broadcastScoreKey(s,two));
 assert.equal(broadcastDismissals(snapshot([red("away","a"),red("away","a")]),"away"),1);
});
test("red-card rendering consumes the revealed snapshot; later incidents are not shown early",()=>{
 s.fixture.report={incidents:[red("home","a")]};
 assert.equal(count(broadcastScore(s,snapshot([]))),0);
 assert.equal(count(broadcastScore(s,snapshot([red("home","a")]))),1);
});

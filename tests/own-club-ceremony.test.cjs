"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const src=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
const section=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const managed="OWN",rival="RIVAL",other="OTHER",leagueId="ENG1";
const career={clubId:managed,leagueId,season:"2027/28"};
const dialog={open:false,innerHTML:"",showModal(){this.open=true;this.shown=(this.shown||0)+1;},close(){this.open=false;}};
const click={target:{closest:s=>s==="[data-end-show]"}};
const ctx={
 state:{page:"postmatch",career},el:{querySelector:()=>dialog},document:{documentElement:{dataset:{}}},
 window:{matchMedia:()=>({matches:true})},setTimeout:()=>1,clearTimeout(){},
 match:{played:f=>Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals)},
 esc:x=>String(x??""),rawClub:id=>({nameKo:id}),fixtureLogo:()=>"",logo:()=>"",
 comp:{EU:{CEC:{nameKo:"유러피언 컵"},CONF:{nameKo:"컨퍼런스 컵"}},NATIONS:{ENG:{nameKo:"크라운 컵"}}},
 victoryStage:(f,title)=>"CHAMPIONS:"+title,cupLogo:()=>"",leagueLogo:()=>"",campaignLabel:k=>k,
};
vm.createContext(ctx);
vm.runInContext(section("function cupScore(","function playPens(")+section("function crownShow(","function cupBoard(")+section("function campaignSummary(","function clubHistory("),ctx);
const final=(home,away,homeGoals,awayGoals,props={})=>({id:"final",home,away,homeGoals,awayGoals,leg:0,knockout:true,cup:"결승",competition:"CEC",...props});
function reset(){dialog.open=false;dialog.innerHTML="";dialog.shown=0;}
function noWin(f){reset();ctx.showOwnCupOutcome(f,managed);assert.equal(dialog.shown,0);ctx.crownShow(f,true);assert.equal(dialog.shown,0);}
noWin(final(rival,other,3,1)); // AI-only final on an ordinary league matchday
noWin(final(managed,rival,0,2)); // managed club lost the final
noWin(final(rival,managed,1,0));
noWin(final(managed,rival,2,0,{leg:1,cup:"결승 1차전"})); // archived first leg
for(const competition of ["CEC","CONF",undefined]){
 for(const f of [final(managed,rival,2,1,{competition}),final(rival,managed,1,2,{competition})]){
  reset();ctx.showOwnCupOutcome(f,managed);assert.equal(dialog.shown,1);assert.match(dialog.innerHTML,/CHAMPIONS:OWN/);dialog.onclick(click);assert.equal(dialog.open,false);
 }
}
const pkLoss=final(managed,rival,1,1,{kicks:[true,true,false,true],shootout:"1–2",penaltyWinner:rival});
reset();ctx.showOwnCupOutcome(pkLoss,managed);assert.match(dialog.innerHTML,/승부차기/);assert.match(dialog.innerHTML,/결과 확인/);assert.doesNotMatch(dialog.innerHTML,/우승 연출/);dialog.onclick(click);assert.equal(dialog.open,false);
const pkWin={...pkLoss,penaltyWinner:managed,kicks:[true,false,true,true],shootout:"2–1"};
reset();ctx.showOwnCupOutcome(pkWin,managed);assert.match(dialog.innerHTML,/우승 연출/);dialog.onclick(click);assert.match(dialog.innerHTML,/CHAMPIONS:OWN/);dialog.onclick(click);assert.equal(dialog.open,false);
const rivalPk={...pkLoss,home:other,away:rival};
reset();ctx.crownShow(rivalPk);assert.equal(dialog.shown,0);
const legacy=final(managed,rival,0,2,{leg:2,cup:"결승 2차전",tieWinner:managed,aggregate:[4,3]});
reset();ctx.showOwnCupOutcome(legacy,managed);assert.match(dialog.innerHTML,/CHAMPIONS:OWN/);
const record={row:{id:managed,rank:2,points:70,w:22,d:4,l:12,gf:60,ga:42},league:leagueId,next:leagueId,season:career.season,cups:[{key:"CEC",stage:"준우승",final:pkLoss}]};
const runner=ctx.campaignSummary(record);assert.match(runner,/준우승/);assert.match(runner,/PK 1–2/);assert.doesNotMatch(runner,/data-final-cup/);
assert.match(ctx.campaignSummary({...record,cups:[{key:"CEC",stage:"우승",final:pkWin}]}),/data-final-cup/);

// Verify the actual league-match commit path still persists the AI championship,
// but does not display it to a manager of an unrelated club.
let stored,post,rendered=0;
const matchFixture={home:managed,away:rival,round:35,homeGoals:1,awayGoals:0};
Object.assign(ctx,{stopLiveTimer(){},closeFulltime(){},stopLivePitch(){},live:{forStorage:s=>({...s.previous,fixtures:[s.fixture]})},
 cupSave:(s,t)=>({...s,crownCup:t}),payMatch:s=>s,quickLeft:()=>2,core:{update:(storage,before,s)=>{stored=s;}},
 careerStorage:()=>({}),renderLive(){rendered++;},showPostmatch:(fixture,s)=>{post=fixture;},
 crown:()=>({champion:rival,rounds:[{fixtures:[final(rival,other,3,1)]}]})});
vm.runInContext(section("function commitLive(","function refreshSubSelection("),ctx);
ctx.liveSession={finished:true,previous:career,fixture:matchFixture,initialPlan:{ids:[]}};
reset();ctx.commitLive();assert.equal(stored.crownCup.champion,rival);assert.equal(post,matchFixture);assert.equal(rendered,0);assert.equal(dialog.shown,0);
ctx.crown=()=>({champion:managed,rounds:[{fixtures:[final(managed,rival,3,1)]}]});
ctx.liveSession={finished:true,previous:career,fixture:matchFixture,initialPlan:{ids:[]}};
reset();ctx.commitLive();assert.equal(stored.crownCup.champion,managed);assert.equal(dialog.shown,1);
console.log("PASS own-club only: league AI final persist, own win, loss, home/away, PK win/loss and historical aggregate");

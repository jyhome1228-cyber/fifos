"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const src=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
function slice(a,b){
 const start=src.indexOf("function "+a+"("),end=src.indexOf("function "+b+"(",start);
 assert.ok(start>=0&&end>start,a);
 return src.slice(start,end);
}
function ceremony(clubId){
 const dialog={open:false,innerHTML:"",showModal(){this.open=true;},close(){this.open=false;this.onclose?.();},
  next(){this.onclick({target:{closest:selector=>selector==="[data-end-show]"}});}};
 const ctx={URL,base:"https://game.test/",window:{matchMedia:()=>({matches:true})},clearTimeout(){},
  LEAGUE_COLORS:{ENG1:"#171717"},state:{page:"postmatch",career:{season:"2027/28",leagueId:"ENG1",clubId}},
  match:{played:f=>Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals)},
  comp:{EU:{CEC:{nameKo:"챔피언 유러피언 컵"}},NATIONS:{}},
  el:{querySelector:q=>q==="#crown-show"?dialog:null},esc:String,fixtureLogo:()=>"<i>competition</i>",
  rawClub:id=>({id,nameKo:"club "+id}),logo:(club,cls)=>'<img class="'+cls+'" data-club="'+club.id+'">'};
 vm.runInNewContext(slice("cupWinner","playPens")+slice("competitionTrophy","cupBoard"),ctx);
 return {ctx,dialog};
}
const game={home:"D",away:"W",cup:"결승",knockout:true,homeGoals:1,awayGoals:1,competition:"CEC",
 kicks:[true,true,true,true,true,true,true,true,false,true],penaltyWinner:"W",shootout:"4–5"};

test("shootout opens a photographic ceremony only for the managed winner",()=>{
 for(const id of ["D","W","spectator"]){
  const {ctx,dialog}=ceremony(id);
  ctx.showOwnCupOutcome(game,id);
  if(id==="spectator"){assert.equal(dialog.open,false);continue;}
  assert.match(dialog.innerHTML,/승부차기[\s\S]+club W 승리/);
  assert.equal((dialog.innerHTML.match(/<i class="in">/g)||[]).length,9);
  assert.doesNotMatch(dialog.innerHTML,/CHAMPIONS|victory-cinema/);
  dialog.next();
  if(id==="D"){
   assert.equal(dialog.open,false);
   ctx.crownShow(game,true,"2027/28");
   assert.equal(dialog.open,false);
   continue;
  }
  const html=dialog.innerHTML;
  assert.equal(dialog.open,true);
  assert.match(html,/class="victory-photo"[^>]+championship-night\.webp[^>]+loading="eager"/);
  assert.match(html,/class="victory-trophy"[^>]+trophies\/CEC\.svg/);
  assert.match(html,/2027\/28 · 챔피언 유러피언 컵 우승/);
  assert.match(html,/CHAMPIONS[\s\S]*class="victory-winning-crest" data-club="W"><span>club W<\/span>/);
  assert.match(html,/class="victory-score-crest" data-club="D">.*<b>1 : 1<\/b>.*class="victory-score-crest" data-club="W">/);
  assert.match(html,/단판 결승 · 승부차기 4–5/);
  assert.match(html,/data-end-show>경기 결과 보기</);
  dialog.next();
  assert.equal(dialog.open,false);
 }
});

test("replays preserve aggregate winners and switch artwork for each competition",()=>{
 const {ctx,dialog}=ceremony("D");
 const final={home:"D",away:"W",cup:"결승 2차전",knockout:true,leg:2,homeGoals:0,awayGoals:1,aggregate:[3,2],tieWinner:"D"};
 ctx.showOwnCupOutcome({...final,leg:1,homeGoals:1,awayGoals:0},"D");
 assert.equal(dialog.open,false);
 for(const competition of ["CONF","LEGENDARY","CEC",null,"PO"]){
  ctx.crownShow({...final,competition},true,"2025/26");
  assert.equal(dialog.open,true);
  const html=dialog.innerHTML;
  assert.match(html,/2025\/26 · /);
  assert.match(html,/class="victory-winning-crest" data-club="D"/);
  assert.match(html,/<b>3 : 2<\/b>/);
  assert.match(html,/두 경기 합계 · 2차전 0 : 1/);
  assert.doesNotMatch(html,/승부차기|단판 결승|undefined/);
  assert.match(html,/data-end-show>결산으로 돌아가기</);
  if(competition==="PO"){
   assert.match(html,/승격 확정[\s\S]*class="victory-trophy" data-club="D"[\s\S]*PROMOTED/);
   assert.doesNotMatch(html,/trophies|CHAMPIONS/);
  }else{
   assert.match(html,/CHAMPIONS/);
   const assets=[...html.matchAll(/trophies\/([\w-]+)\.svg/g)].map(m=>m[1]);
   assert.deepEqual(assets,[competition||"ENG-CUP"]);
   assert.ok(fs.existsSync(path.join(__dirname,"../public/assets/brand/trophies",assets[0]+".svg")));
  }
  dialog.next();
  assert.equal(dialog.open,false);
 }
 const photo=fs.readFileSync(path.join(__dirname,"../public/assets/match-scenes/championship-night.webp"));
 assert.equal(photo.toString("ascii",0,4),"RIFF");
 assert.equal(photo.toString("ascii",8,12),"WEBP");
 assert.equal(photo.readUInt32LE(4)+8,photo.length);
});

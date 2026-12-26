"use strict";
// Run: node tests/crown-ceremony.test.cjs
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const listeners=new Map(),node={setAttribute(k,v){this[k]=v},innerHTML:"",dataset:{},style:{setProperty(){}},addEventListener(k,fn){listeners.set(k,fn)},querySelector(){return null}},dialog={innerHTML:"",open:false,showModal(){this.open=true},close(){this.open=false}};
let scrolls=0;
const mem={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
const ctx=vm.createContext({URL,console,localStorage:mem,document:{addEventListener(){},getElementById(id){return id==="squad-player-dialog"?dialog:node},currentScript:{src:"https://example.test/fifos/game/game.js"}},window:null,setTimeout:()=>1,clearTimeout(){},scrollTo(){scrolls++}});ctx.window=ctx;
for(const n of ["referees","engine","competitions","world-season","legendary-league","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","player-packs","enhancement","roster","growth","coaches","mindset","club-desk","finance"])vm.runInContext(read("game/"+n+".js"),ctx);
for(const file of ["player-cards.js","data/player-profiles.js","data/stadium-assets.js"])vm.runInContext(read(file),ctx);
const world=ctx.FIFOSCore.world([1,2,3,4].map(n=>require('../data/england-division-'+n+'.json')));
const league=world[0],coach=ctx.FORZACoaches.profiles[0],career={...ctx.FIFOSCore.createCareer(coach.nameKo,league,league.teams[0].id,"hub-test"),managerProfileId:coach.id};
const players=ctx.FIFOSPlayerPacks.validate(require("../data/special-players.json"));
vm.runInContext(read("game/game.js").replace(/\binit\(\);\s*$/,"")+'\nwindow.setupCup=(s,l,p)=>{state.page="dashboard";state.career=s;state.tab="overview";leagues=l;packPlayers=p;core.write(localStorage,s);render();};',ctx);
ctx.setupCup(career,world,players);
for(const file of ['match-highlights','match-scenes','match-view'])vm.runInContext(read('game/'+file+'.js'),ctx);
let early=0,sudden=0;
for(let i=0;i<1000;i++){
 const f={home:"H",away:"A",homeGoals:1,awayGoals:1};
 ctx.playPens(f,ctx.FIFOSMatch.rng("pen-"+i));
 let h=0,a=0;
 f.kicks.forEach((goal,j)=>{
  if(j%2)a+=+goal;else h+=+goal;
  const over=j<10?h>a+5-Math.floor((j+1)/2)||a>h+5-Math.ceil((j+1)/2):!!(j%2&&h!==a);
  assert.equal(over,j===f.kicks.length-1);
 });
 assert.equal(f.shootout,h+"–"+a);assert.equal(ctx.cupWinner(f),h>a?"H":"A");
 early+=f.kicks.length<10;sudden+=f.kicks.length>10;
}
assert.ok(early&&sudden);
let games=0,pens=0,finals=0;
for(const t of league.teams){
 let s={...career,clubId:t.id};
 for(s.round=1;s.round<=38;s.round++){
  let c=ctx.crown(s);
  while(c.due){
   assert.ok(ctx.playableCup(c.due),c.due.id);
   const session=ctx.cupMatch(s,c.due);
   ctx.FIFOSLive.finish(session);
   const f=session.fixture;
   assert.ok(f.report);games++;if(f.cup==="결승")finals++;
   c=ctx.crown(s,f);
   assert.notEqual(c.due?.id,f.id);
   const result=c.rounds.flatMap(r=>r.fixtures).find(g=>g.id===f.id);
   assert.ok(result,f.id);
   s=ctx.cupSave(s,c);
   if(result.kicks){assert.ok(result.id);pens++}
  }
  s=ctx.cupSave(s,c);
 }
 const c=ctx.crown(s),final=c.rounds.at(-1);
 assert.equal(c.rounds.filter(r=>r.label.startsWith("결승")).length,1);
 assert.equal(final.label,"결승");
 assert.equal(final.fixtures.length,1);
 const game=final.fixtures[0];
 assert.equal(game.leg,0);
 assert.equal(game.knockout,true);
 assert.equal(game.aggregate,undefined);
 assert.equal(c.rounds.at(-2).leg,2);
 assert.equal(c.rounds.at(-2).fixtures.length,2);
 assert.ok(c.champion);assert.equal(ctx.cupWinner(game),c.champion);
 if(game.homeGoals===game.awayGoals){
  assert.ok(game.kicks.length);
  assert.equal(game.penaltyWinner,c.champion);
 }else{
  assert.equal(game.kicks,undefined);
  assert.equal(c.champion,game.homeGoals>game.awayGoals?game.home:game.away);
 }
 assert.match(ctx.bracket(s,c,final),/우승 · /);
 const ceremony=ctx.victoryStage(game,c.champion,"","크라운 컵 우승",s.season,id=>id,"대진표 보기");
 assert.match(ceremony,/class="victory-cinema"/);
 assert.match(ceremony,/class="victory-photo"[^>]+championship-night\.webp/);
 assert.match(ceremony,/class="victory-trophy"[^>]+trophies\/ENG-CUP\.svg/);
 assert.equal((ceremony.match(/class="victory-score-crest/g)||[]).length,2);
 assert.ok(ceremony.includes('<span>'+c.champion+'</span></h2>'));
 assert.ok(ceremony.includes('<b>'+game.homeGoals+' : '+game.awayGoals+'</b>'));
 assert.equal(ctx.ownCupVictory(game,c.champion),true);
 assert.equal(ctx.ownCupVictory(game,game.home===c.champion?game.away:game.home),false);
 assert.match(ceremony,/data-end-show>대진표 보기</);
 if(game.kicks)assert.ok(ceremony.includes("승부차기 "+game.shootout));
 assert.match(ceremony,/단판 결승/);
 assert.doesNotMatch(ceremony,/두 경기 합계/);
 assert.equal(ceremony.includes("승부차기"),!!game.kicks);
}
console.log({early,sudden,games,pens,finals})

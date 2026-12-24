"use strict";
// Run: node tests/crown-ceremony.test.cjs
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const listeners=new Map(),node={innerHTML:"",dataset:{},style:{setProperty(){}},addEventListener(k,fn){listeners.set(k,fn)},querySelector(){return null}},dialog={innerHTML:"",open:false,showModal(){this.open=true},close(){this.open=false}};
let scrolls=0;
const mem={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
const ctx=vm.createContext({URL,console,localStorage:mem,document:{getElementById(id){return id==="squad-player-dialog"?dialog:node},currentScript:{src:"https://example.test/fifos/game/game.js"}},window:null,setTimeout:()=>1,clearTimeout(){},scrollTo(){scrolls++}});ctx.window=ctx;
for(const n of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","player-packs","enhancement","roster","coaches"])vm.runInContext(read("game/"+n+".js"),ctx);
for(const file of ["player-cards.js","data/player-profiles.js","data/stadium-assets.js"])vm.runInContext(read(file),ctx);
const league=ctx.FIFOSCore.world([require("../data/england-division-1.json")])[0],team=league.teams[0],coach=ctx.FORZACoaches.profiles[0],career={...ctx.FIFOSCore.createCareer(coach.nameKo,league,team.id,"hub-test"),managerProfileId:coach.id},players=ctx.FIFOSPlayerPacks.validate(require("../data/special-players.json"));
vm.runInContext(read("game/game.js").replace(/\binit\(\);\s*$/,"")+'\nwindow.__hub={setup(s,l,p){state.page="dashboard";state.career=s;state.tab="overview";leagues=[l,...["GER","FRA","ITA","ESP"].map(code=>({id:code+"1",ready:false,teams:[{id:code+"-A",nameKo:code+" A"},{id:code+"-B",nameKo:code+" B"}]}))];packPlayers=p;core.write(localStorage,s);render();},rerender:()=>render(),dirty(){state.lineupDirty=true;render();},clean(){state.lineupDirty=false;render();},career(){return state.career},round(s){state.career=s;state.tab="overview";render();}};',ctx);
ctx.__hub.setup(career,league,players);
for(const file of ['match-highlights','match-scenes','match-view'])vm.runInContext(read('game/'+file+'.js'),ctx)
ctx.world5=ctx.FIFOSCore.world([1,2,3,4].map(n=>require('../data/england-division-'+n+'.json')));
vm.runInContext("leagues=world5.concat(leagues.slice(1))",ctx);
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
  if(c.due){
   let f=c.due;
   if(ctx.playableCup(f)){
    const session=ctx.cupMatch(s,f);ctx.FIFOSLive.finish(session);
    f=session.fixture;assert.ok(f.report);games++;if(f.cup==="결승")finals++;
   }
   c=ctx.crown(s,f);
   const result=c.rounds.at(-1).fixtures.find(g=>[g.home,g.away].includes(t.id));
   if(result.kicks){assert.ok(result.id);pens++}
  }
  s=ctx.cupSave(s,c);
 }
 const c=ctx.crown(s),final=c.rounds.at(-1);
 assert.ok(c.champion);assert.equal(ctx.cupWinner(final.fixtures[0]),c.champion);
 assert.match(ctx.bracket(s,c,final),/우승 · /);
}
console.log({early,sudden,games,pens,finals})

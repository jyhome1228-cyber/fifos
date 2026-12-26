"use strict";
// Run: node tests/crown-calendar.test.cjs
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const listeners=new Map(),node={setAttribute(){},innerHTML:"",dataset:{},style:{setProperty(){}},addEventListener(k,fn){listeners.set(k,fn)},querySelector(){return null}},dialog={innerHTML:"",open:false,showModal(){this.open=true},close(){this.open=false}};
let scrolls=0;
const mem={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
const ctx=vm.createContext({URL,console,localStorage:mem,document:{addEventListener(){},getElementById(id){return id==="squad-player-dialog"?dialog:node},currentScript:{src:"https://example.test/fifos/game/game.js"}},window:null,setTimeout:()=>1,clearTimeout(){},scrollTo(){scrolls++}});ctx.window=ctx;
for(const n of ["referees","engine","competitions","world-season","legendary-league","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","player-packs","enhancement","roster","growth","coaches","mindset","club-desk","finance"])vm.runInContext(read("game/"+n+".js"),ctx);
for(const file of ["player-cards.js","data/player-profiles.js","data/stadium-assets.js"])vm.runInContext(read(file),ctx);
const league=ctx.FIFOSCore.world([require("../data/england-division-1.json")])[0],team=league.teams[0],coach=ctx.FORZACoaches.profiles[0],career={...ctx.FIFOSCore.createCareer(coach.nameKo,league,team.id,"hub-test"),managerProfileId:coach.id},players=ctx.FIFOSPlayerPacks.validate(require("../data/special-players.json"));
vm.runInContext(read("game/game.js").replace(/\binit\(\);\s*$/,"")+'\nwindow.__hub={setup(s,l,p){state.page="dashboard";state.career=s;state.tab="overview";leagues=[l,...["GER","FRA","ITA","ESP"].map(code=>({id:code+"1",ready:false,teams:[{id:code+"-A",nameKo:code+" A"},{id:code+"-B",nameKo:code+" B"}]}))];packPlayers=p;core.write(localStorage,s);render();},rerender:()=>render(),dirty(){state.lineupDirty=true;render();},clean(){state.lineupDirty=false;render();},career(){return state.career},round(s){state.career=s;state.tab="overview";render();}};',ctx);
ctx.__hub.setup(career,league,players);
for(const file of ['match-highlights','match-scenes','match-view'])vm.runInContext(read('game/'+file+'.js'),ctx)
ctx.world5=ctx.FIFOSCore.world([1,2,3,4].map(n=>require('../data/england-division-'+n+'.json')));
vm.runInContext("leagues=world5.concat(leagues.slice(1))",ctx);
let stats5={cpu:0,live:0,pk:0};
for(const l of ctx.world5)for(const t of l.teams){
 const s={...career,leagueId:l.id,clubId:t.id,fixtures:ctx.FIFOSCore.schedule(l.teams.map(q=>q.id))};
 const {days,cups}=ctx.diaryDates(s);assert.equal(new Set([...days,...cups]).size,days.length+7);
 const c=ctx.crown(s);assert.equal(c.count,80);assert.equal(c.current.byes.length,48);
 for(s.round=1;s.round<=days.length;s.round++){
 let a=ctx.crown(s);
 while(a.due){
 let f=a.due;
 if(ctx.playableCup(f)){
 if(stats5.live<3){
 const session=ctx.cupMatch(s,f);ctx.FIFOSLive.finish(session);f=session.fixture;assert.ok(f.report);assert.match(ctx.prematchPreview(session),/크라운 컵/);stats5.live++;
 }else f={...f,homeGoals:1,awayGoals:1};
 }else stats5.cpu++;
 a=ctx.crown(s,f);assert.notEqual(a.due?.id,f.id);s.crownCup={season:s.season,rounds:a.rounds};
 }
 s.crownCup={season:s.season,rounds:a.rounds};
 }
 const z=ctx.crown(s);assert.ok(z.champion);assert.equal(z.rounds.flatMap(x=>x.fixtures).length,85);assert.equal(z.rounds.filter(r=>r.leg===2).length,2);assert.equal(z.rounds.at(-1).label,"결승");stats5.pk+=z.rounds.flatMap(x=>x.fixtures).filter(f=>f.penaltyWinner).length;
}
console.log(stats5)
const start=ctx.crown(career).current.fixtures.find(f=>f.home.startsWith('ENG1')&&ctx.playableCup(f))||ctx.crown(career).current.fixtures.find(f=>ctx.playableCup(f)&&f.away.startsWith('ENG1'));
assert.ok(start);if(start){
 const clubId=[start.home,start.away].find(id=>id.startsWith("ENG1"));
 let x={...career,clubId,id:'crown-save'};
 for(let r=0;r<3;r++)x=ctx.FIFOSMatch.advanceRound(x,league);
 mem.value=null;ctx.FIFOSCore.write(mem,x);ctx.__hub.round(x);

 const before=ctx.__hub.career();assert.ok(ctx.crown(before).due);
 const session=ctx.cupMatch(before,ctx.crown(before).due);
 ctx.FIFOSLive.finish(session);
 ctx.cupCommit(before,session.fixture,session.initialPlan.ids);
 const after=ctx.FIFOSCore.read(mem)[0];
 assert.equal(after.round,before.round);assert.equal(JSON.stringify(before.fixtures),JSON.stringify(after.fixtures));
 assert.equal(after.crownCup.rounds.length,1);assert.ok(!ctx.crown(after).due);assert.match(node.innerHTML,/크라운 컵/);
 console.log('Cup after three rounds:',clubId,after.crownCup.rounds[0].label);
}

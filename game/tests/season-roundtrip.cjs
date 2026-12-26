const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
for(const n of ['engine','competitions','world-season','lineup','fitness','discipline','ratings','tactics','spatial-engine','match','ai','live','roster'])require('../'+n+'.js');
const W=FIFOSWorldSeason,comp=FIFOSCompetitions,C=FIFOSCore,R=FIFOSRoster;
const positions="GK LB CB CB RB CM CDM CM LW ST RW GK CB LB RB CM CDM LW ST RW GK CM CB ST".split(" ");
function team(id){
 const players=positions.map((position,i)=>({position,id:id+"-"+i,overall:70,shirtNumber:i+1}));
 return {id,players,startingXI:players.slice(0,11).map(p=>p.id),formation:"4-3-3"};
}
const world='ENG1 ENG2 ENG3 ENG4 GER1 GER2 FRA1 FRA2 ITA1 ITA2'.split(' ').map((id,j)=>({id,ready:true,teams:Array.from({length:[20,20,18,18,18,18,18,16,20,16][j]},(_,i)=>team(id+"-"+String.fromCharCode(65+i)))}));
const src=fs.readFileSync(__dirname+'/../game.js','utf8'),ctx={window:globalThis,comp,seasonLeagues:s=>W.leagues(s,world),match:FIFOSMatch,rawClub:()=>null};
vm.runInNewContext(src.slice(src.indexOf('function diaryDates('),src.indexOf('function playableCup('))+src.slice(src.indexOf('function playPens('),src.indexOf('\n}',src.indexOf('function playPens('))+2),ctx);
globalThis.FIFOSEnhancement={ledger:()=>({balance:1e6,levels:new Map()}),player:(c,p)=>p};
let pairs=0,pk=0,transfers=0,playoffs=0;
function verify(fixtures){
 for(const f of fixtures.filter(f=>f.leg===2)){
  const first=fixtures.find(x=>x.id+'-L2'===f.id);
  assert(first&&!first.penaltyWinner&&first.home===f.away&&first.away===f.home);
  const a=first.awayGoals+f.homeGoals,b=first.homeGoals+f.awayGoals;
  assert.deepEqual([...f.aggregate],[a,b]);assert.equal(f.tieWinner,a===b?f.penaltyWinner:a>b?f.home:f.away);
  assert.equal(!!f.penaltyWinner,a===b);pairs++;pk+=+(a===b);
 }
}
for(const l of world.filter(x=>x.id.endsWith('2'))){
 let c=C.createCareer('검증감독',l,l.teams[2].id,'test-'+l.id),mem={setItem(k,v){this.value=v},getItem(){return this.value}};
 C.write(mem,c);
 for(let y=0;y<3;y++){
  const old=C.read(mem)[0],league=W.leagues(c,world).find(q=>q.id===c.leagueId),own=c.clubId;
  const seller=league.teams.find(t=>t.id!==own),id=R.withTeam(c,seller).players.find(p=>!seller.startingXI.includes(p.id)&&p.position==='CM'&&R.quote(c,seller,p))?.id;
  for(const action of ['100','sign'])c=R.bid(c,league,seller.id,id,action);
  assert(R.withTeam(c,league.teams.find(t=>t.id===own)).players.some(p=>p.id===id));
  const sell=R.withTeam(c,league.teams.find(t=>t.id===own)).players.find(p=>p.id===own+'-'+(17+y)).id;
  c=R.trade(c,league,sell,'list');c=R.offerRound(c,league,'week'+y);c=R.trade(c,league,sell,'accept');
  const order=[...league.teams.map(t=>t.id).filter(x=>x!==own)];order.splice(y?0:2,0,own);
  const max=Math.max(...c.fixtures.map(f=>f.round));
  for(c.round=1;c.round<=max+1;c.round++){
   let cup=ctx.crown(c);
   while(cup.due){const f=cup.due;cup=ctx.crown(c,{...f,homeGoals:f.home===own?2:0,awayGoals:f.away===own?2:0});c=ctx.cupSave(c,cup);cup=ctx.crown(c)}
   c=ctx.cupSave(c,cup);
   for(let f;(f=W.extraDue(c,world));)c=W.storeExtra(c,world,{...f,homeGoals:f.home===own?3:0,awayGoals:f.away===own?3:0});
  }
  c.round=max+1;c.completedSeason=true;c.fixtures=c.fixtures.map(f=>({...f,homeGoals:+(order.indexOf(f.home)<order.indexOf(f.away)),awayGoals:+(order.indexOf(f.home)>order.indexOf(f.away))}));
  for(let f;(f=W.extraDue(c,world));){playoffs++;c=W.storeExtra(c,world,{...f,homeGoals:f.home===own?3:0,awayGoals:f.away===own?3:0})}
  C.update(mem,old,c);c=C.read(mem)[0];const next=C.advanceSeason(mem,c,world);c=C.read(mem)[0];assert.equal(JSON.stringify(c),JSON.stringify(next));
  const h=c.seasonHistory.at(-1);assert.equal(h.moves.length,24+2*Object.values(h.playoffs).flat().filter(f=>f.away===f.winner).length);assert.equal(c.leagueId,l.id.slice(0,3)+'1');
  assert.equal(h.domestic.at(-1).fixtures[0].tieWinner,own);assert.equal(h.domestic.filter(r=>r.leg).length,4);if(y===2)assert.equal(h.continental.CEC.champion,own);
  for(const t of Object.values(h.playoffs)){assert.equal(t.length,2);for(const f of t){assert(!f.leg);assert.equal(h.tables[f.lower].find(r=>r.id===f.away).rank+h.tables[f.upper].find(r=>r.id===f.home).rank,h.tables[f.upper].length+2-(f.away===t[1].away?2:0));}}verify(h.domestic.flatMap(r=>r.fixtures));
  for(const t of Object.values(h.continental)){assert.equal(t.rounds.length,7);assert.equal(t.rounds.at(-1).label,"결승");verify(t.rounds.flatMap(r=>r.fixtures))}
  assert.equal(h.transfers.length,2);assert(h.transfers.every(t=>t.amount>0));transfers+=2;
  for(const key of [id,sell])assert.equal(world.flatMap(l=>l.teams).filter(t=>R.withTeam(c,t).players.some(p=>p.id===key)).length,1);
  for(const q of world)assert.equal(h.leagueResults[q.id].length,q.teams.length*(q.teams.length-1));
 }
}
console.log({pairs,pk,transfers,playoffs});
// Reproduce fourth place and both possible results from the same save.
Object.assign(ctx,{leagues:world,esc:String,button:(label,k,css,disabled)=>({label,disabled}),state:{lineupDirty:false}});
vm.runInNewContext(src.slice(src.indexOf("function quickLeft("),src.indexOf("function careerHome("))+src.slice(src.indexOf("function cupScore("),src.indexOf("function cupWinner(")),ctx);
assert.match(ctx.quickButton({},{}),/disabled/);
assert.doesNotMatch(ctx.quickButton({quickLeft:2},{}),/disabled/);
assert.equal(typeof ctx.quickButton({quickLeft:2},{cup:"결승"}),"string");
for(const [league,idx] of [[world[3],3],[world[0],17]]){
 const club=league.teams[idx],save=C.createCareer("검증감독",league,club.id,"check-"+league.id);
 save.fixtures=save.fixtures.map(f=>({...f,homeGoals:+(f.home<f.away),awayGoals:+(f.home>f.away)}));
 save.round=2*league.teams.length-1;save.completedSeason=true;
 const pending=W.extraDue(save,world),up=pending.away===club.id;
 assert.match(ctx.seasonVerdict(save).title,/플레이오프 진출/);
 assert.equal(ctx.divisionInfo(save,club.id),league.id.slice(3)+"부 · "+(idx+1)+"위");
 for(const won of [false,true]){
  const end=W.storeExtra(save,world,{...pending,homeGoals:+(up!==won),awayGoals:+(up===won)});
  assert.equal(ctx.seasonVerdict(end).title,up?(won?"승격 확정":"승격 실패"):(won?"잔류 확정":"강등 확정"));
  assert.equal(W.complete(end,world).newLeague!==league.id,up===won);
 }
 const tied=W.storeExtra(save,world,{...pending,homeGoals:1,awayGoals:1});
 assert.match(ctx.seasonVerdict(tied).detail,/PK/);
}

"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
for(const n of ["engine","competitions","referees","fitness","discipline","lineup","tactics","ratings","season-stats","mindset","office","growth","player-packs","enhancement","roster","club-desk","finance","press","spatial-engine","match","ai","live","world-season"])require(path.join(root,"game",n+".js"));
const C=FIFOSCore,W=FIFOSWorldSeason,M=FIFOSMatch,P=FIFOSPlayerPacks,E=FIFOSEnhancement,G=FIFOSGrowth;
const base=C.world(C.FILES.map(n=>JSON.parse(fs.readFileSync(path.join(root,"data",n+".json")))));
assert.equal(base.length,10);assert(base.every(l=>l.ready));
function resolveExtra(c){let f;while((f=W.extraDue(c,base)))c=W.storeExtra(c,base,{...f,homeGoals:1,awayGoals:0});return c;}
function finish(c,win=true){
 const own=c.clubId;
 // Controlled full table guarantees a particular club's promotion/relegation; other results are deterministic.
 return {...c,round:Math.max(...c.fixtures.map(f=>f.round))+1,completedSeason:true,fixtures:c.fixtures.map((f,i)=>({...f,homeGoals:f.home===own?(win?4:0):f.away===own?(win?0:4):i%3,awayGoals:f.away===own?(win?4:0):f.home===own?(win?0:4):(i*7)%3}))};
}
const R=FIFOSRoster,F=ClubFinance,D=ClubDesk,l=base[0],t=l.teams[0],seller=l.teams[1];
let c=C.createCareer("재정 검사",l,t.id,"budget-rollover");
const player=t.players.find(p=>p.position!=="GK"),target=seller.players.filter(p=>p.position!=="GK").sort((a,b)=>a.overall-b.overall)[0];
c=F.sign(c,"SP001");
const salary=F.payroll(c,t),start=E.ledger(c).balance;
assert.equal(salary.projected,salary.annual);
const listed=R.trade(c,l,player.id,"list");
const sold=R.trade(R.offerRound(listed,l,"one"),l,player.id,"accept");
const otherDivision={...l,id:"different"};
assert(R.withLeague(sold,otherDivision).teams.find(x=>x.id===sold.sales[0].buyer).players.some(p=>p.id===player.id));
const proposal=R.bid(sold,l,seller.id,target.id,"100");
const signed=R.bid(proposal,l,seller.id,target.id,"sign");
const squad=R.withTeam(signed,t),wage=D.terms(signed,target).demand;
const renewed=D.renew(signed,squad,target.id,3,wage);
assert.equal(F.transfers(renewed).net,E.ledger(renewed).balance-start);
assert.equal(F.transfers(renewed).contracts,wage);
const ended=resolveExtra(finish(renewed));
assert.equal(F.payroll(ended,squad).due,0);
assert.equal(F.payroll(ended,squad).projected,0);
const settled=D.settle(ended,t);
assert.throws(()=>D.renew(settled,squad,target.id,3,wage));
assert.throws(()=>D.settle(settled,t));
const pending=R.offerRound(R.trade(settled,l,target.id,"list"),l,"last");
assert(pending.market.offers[target.id]);
const next=W.advance(pending,base),reload=C.read({getItem:()=>C.encode([next])})[0];
assert.equal(E.ledger(reload).balance,E.ledger(pending).balance);
assert.deepEqual(reload.market.offers,{});
assert(reload.market.list[target.id]);
assert.equal(D.terms(reload,target).years,3);
assert(!D.terms(reload,target).renewed);
assert.deepEqual(F.transfers(reload),{sold:0,bought:0,contracts:0,net:0,partial:false});
assert.equal(F.current(reload),null);
assert.equal(F.transfers({...reload,contractPayments:[{cost:100}]}).partial,true);
console.log("PASS: sale, purchase, renewal, settlement, rollover and reload");

// Force a mix of released players and protected starters / keepers.
const source=resolveExtra(finish(C.createCareer("정산 검수",l,t.id,"settlement-preview")));
source.contracts=Object.fromEntries(t.players.map(p=>[p.id,{years:1,wage:500,renewedSeason:"previous"}]));
const immutable=JSON.stringify(source),preview=D.settlementPreview(source,t,true);
assert.equal(JSON.stringify(source),immutable);
assert.ok(preview.changes.some(x=>x.status==="protected"));
assert.ok(preview.changes.some(x=>x.status==="fa"));
const roundOne=W.advance(source,base),registered=R.withTeam(roundOne,t).players;
assert.equal(preview.total,registered.length);
assert.equal(registered.length,18);
assert.ok(registered.filter(p=>p.position==="GK").length>=2);
for(const x of preview.changes){
 assert.equal(registered.some(p=>p.id===x.player.id),x.status==="protected");
 assert.equal(roundOne.freeAgents.some(p=>p.id===x.player.id),x.status==="fa");
}
assert.deepEqual(D.settlementPreview(settled,t,true).changes,[]);
console.log("PASS: contract forecast matches opening squad, protected players and free agents");
const vm=require("node:vm"),src=fs.readFileSync(path.join(root,'game/game.js'),'utf8');
const ctx=vm.createContext({window:globalThis,leagues:base,seasonLeagues:s=>W.leagues(s,base),comp:FIFOSCompetitions,esc:String,rawClub:id=>base.flatMap(l=>l.teams).find(t=>t.id===id),cupScore:f=>f.winner||"VS"});
vm.runInContext(src.slice(src.indexOf('function seasonVerdict('),src.indexOf('function careerNotice(')),ctx);
for(const [leagueId,place,won,expected] of [["ENG2",1,true,"ENG1"],["ENG2",3,true,"ENG1"],["ENG2",4,false,"ENG2"],["ENG1",18,true,"ENG1"],["ENG1",17,false,"ENG2"],["ENG1",20,false,"ENG2"]]){
 const l=base.find(l=>l.id===leagueId),club=l.teams[place-1].id,order=l.teams.map(t=>t.id);
 let s=C.createCareer("시즌검수",l,club,"case-"+leagueId+place);
 s={...s,completedSeason:true,round:Math.max(...s.fixtures.map(f=>f.round))+1,fixtures:s.fixtures.map(f=>({...f,homeGoals:+(order.indexOf(f.home)<order.indexOf(f.away)),awayGoals:+(order.indexOf(f.home)>order.indexOf(f.away))}))};
 let f;while((f=W.extraDue(s,base))){ if(f.competition==="PO"){assert.match(ctx.seasonVerdict(s).title,/플레이오프/);assert.throws(()=>W.advance(s,base));}
 const homeWin=(f.home===club)===won; s=W.storeExtra(s,base,{...f,homeGoals:+homeWin,awayGoals:+!homeWin});}
 const verdict=ctx.seasonVerdict(s);
 assert.equal(W.advance(s,base).leagueId,expected);assert.equal(verdict.promoted,expected==="ENG1"&&leagueId==="ENG2");assert.ok(verdict.target.includes(expected.slice(3)+"부"));
}

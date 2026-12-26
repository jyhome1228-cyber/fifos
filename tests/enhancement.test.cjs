"use strict";
const assert=require("node:assert/strict");
for(const n of ["engine","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","player-packs","enhancement","roster"])require("../game/"+n+".js");
require("../player-cards.js");
const E=FIFOSEnhancement,C=FIFOSCore,P=FIFOSPlayerPacks,R=FIFOSRoster,L=FIFOSLineup;
const league=C.world([require("../data/england-division-1.json")])[0],team=league.teams[0],players=P.validate(require("../data/special-players.json")),career=C.createCareer("강화 테스트",league,team.id,"enhancement"),id=team.startingXI[0],original=team.players.find(p=>p.id===id);
assert.equal(E.attempt,undefined);
const legacy=(save,playerId,history)=>({...save,enhancement:{history:history.map(([from,cost,success])=>({id:playerId,from,cost,success}))}});
const first={next:legacy(career,id,[[0,100,true]])};
const pass={next:legacy(career,id,[[0,100,true],[1,150,false],[1,150,true]])};
assert.equal(E.ledger(pass.next).balance,600);
assert.throws(()=>E.ledger(legacy(career,id,[[0,0,true]])));
const effective=R.withLeague(pass.next,league),boosted=effective.teams[0].players.find(p=>p.id===id);
assert.equal(boosted.overall,original.overall+2);assert.equal(R.withLeague(pass.next,effective).teams[0].players.find(p=>p.id===id).overall,boosted.overall);
const beforeProfile=FIFOSMatch.profile(team),afterProfile=FIFOSMatch.profile(effective.teams[0]);assert.ok(["keeper","attack","defense","control","workrate"].some(k=>afterProfile[k]>beforeProfile[k]));
assert.equal(team.players.find(p=>p.id===id).overall,original.overall);assert.equal(R.withLeague(career,league),league);
const rich={...career,fixtures:career.fixtures.map(f=>f.home===team.id?{...f,homeGoals:2,awayGoals:0}:f.away===team.id?{...f,homeGoals:0,awayGoals:2}:f)};
assert.equal(E.earned(rich),1000+career.fixtures.filter(f=>f.home===team.id||f.away===team.id).length*450);
const cur=legacy(rich,id,[100,150,200,300,400,500,650,800,1000,1250].map((cost,i)=>[i,cost,true]));
assert.equal(E.ledger(cur).levels.get(id),10);
const capped=E.apply({id:"max",overall:99,stats:{pace:99}},10);assert.equal(capped.overall,109);assert.equal(capped.stats.pace,109);assert.equal(L.apply({...team,players:team.players.map(p=>p.id===id?{...p,overall:109}:p)},L.defaultPlan(team)).players.find(p=>p.id===id).overall,109);
const art=FIFOSPlayerCards.art(E.apply(original,10),team,new URL("https://example.test/"));assert.match(art,/card-position card-enhancement/);assert.doesNotMatch(art,/fe-enhance-badge/);assert.ok(art.includes("강화 +10"));
for(let n=1;n<=10;n++){const badge=FIFOSPlayerCards.enhancementBadge(n);assert.match(badge,new RegExp(n<=4?"bronze":n<=7?"silver":"gold"));assert.ok(badge.includes("+"+n));}
const draw=P.open(career,players,"standard",()=>0),special=draw.player,enhanced=legacy(draw.next,special.id,[[0,100,true]]);
assert.equal(E.player(enhanced,special).overall,special.overall+1);
assert.ok(P.view(enhanced,players,new URL("https://example.test/"),{surface:"collection"}).includes("강화 +1"));
const signed=R.register(enhanced,players,team,special.id),retained=R.withTeam(signed,team).players.find(p=>p.id===special.id);assert.equal(retained.overall,special.overall+1);assert.equal(signed.recruits[0].overall,special.overall);
const mem={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};C.write(mem,career);C.update(mem,career,first.next);assert.throws(()=>C.update(mem,career,first.next),/다른 창/);assert.equal(E.ledger(C.read(mem)[0]).levels.get(id),1);

const after=FIFOSMatch.advanceRound(first.next,league,"balanced");assert.equal(E.ledger(after).levels.get(id),1);assert.ok(E.earned(after)>=1300);
console.log("PASS legacy balances, levels, match roster and card data");

const wideCard=FIFOSPlayerCards.art({...original,overall:109,enhancementLevel:10},team,new URL("https://example.test/"));assert.match(wideCard,/data-wide="true"><strong>109<\/strong>/);assert.match(wideCard,/강화 \+10/);

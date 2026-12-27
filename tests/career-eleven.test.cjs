'use strict';
const assert=require('node:assert/strict');
for(const n of ['engine','competitions','lineup','tactics','fitness','discipline','ratings','growth','mindset','office','development','squad-development','career-development','career-journey','career-legacy','roster','enhancement','club-desk','ai','player-packs','world-season'])require('../game/'+n+'.js');
const L=FIFOSLegacy,C=FIFOSCore,J=FIFOSJourney,A=FIFOSCareerDevelopment,R=FIFOSRoster,D=FIFOSDevelopment,league=C.world([require('../data/england-division-1.json')])[0],team=league.teams.slice().sort((a,b)=>a.strength.rating-b.strength.rating)[0],opp=league.teams.find(t=>t.id!==team.id);
D.configure([league]);FIFOSGrowth.configureTraits([league],()=>null);
let c=C.createCareer('Career 11 QA',league,team.id,'legacy11');
assert.equal(A.intake(c,team).length,6);const initial=FIFOSEnhancement.ledger(c).balance;
c=L.invest(c,'scout');assert.equal(FIFOSEnhancement.ledger(c).balance,initial-500);assert.equal(A.intake(c,team).length,7);assert.equal(L.observation(c),1);assert.throws(()=>L.invest(c,'scout'));
c={...c,sponsorIncome:3000};c=L.invest(c,'facility');assert.equal(L.trainingBonus(c),.16);c=L.invest(c,'scout');assert.equal(A.intake(c,team).length,8);assert.equal(L.spent(c),2200);
c=A.openIntake(c,team);let intake=A.read(c).intakes[c.season];const raw=intake.reduce((a,b)=>a.potential>b.potential?a:b);c={...c,careerDevelopment:{...A.read(c),intakes:{[c.season]:intake.map(p=>({...p,sessions:1}))}}};c=A.promote(c,team,raw.id);
let own=R.withTeam(c,team),youth=own.players.find(p=>p.id===raw.id);c=D.focus(c,own,youth.id);let noFacility={...c,clubLegacy:{...L.read(c),clubs:{...L.read(c).clubs,[team.id]:{...L.club(c),facility:1}}}};
const fixture=(i,gf,ga,id=youth.id)=>({round:i,home:team.id,away:opp.id,homeGoals:gf,awayGoals:ga,report:{homeTactic:i%2?'balanced':'attack',ratings:{home:[{id,minutes:90}]},events:[{type:'goal',playerId:id}]}});
for(let i=1;i<=12;i++){const f=fixture(i,2,1);c=J.settle({...c,round:i+1,market:{week:i,offers:{}}},R.withTeam(c,team),league,f,'journey'+i);noFacility=J.settle(noFacility,R.withTeam(noFacility,team),league,f,'journey'+i);const next=L.settle(c,team,league,[league],f,'legacy'+i);assert.equal(L.settle(next,team,league,[league],f,'legacy'+i),next);c=next;}
let grown=R.withTeam(c,team).players.find(p=>p.id===youth.id);assert.ok(L.value(grown)>L.value(youth));assert.ok(J.prospects(c,grown).credit+7*J.prospects(c,grown).gain>J.prospects(noFacility,youth).credit+7*J.prospects(noFacility,youth).gain);
assert.equal(L.club(c).tactics.balanced.w,6);assert.equal(L.club(c).tactics.attack.p,6);assert.equal(L.club(c).players[youth.id].goals,12);
// Actual transfer offer from a stronger first-tier club, not requiring transfer listing.
const high=R.withTeam(c,team).players.filter(p=>p.age<=23&&p.overall>=75).sort((a,b)=>b.overall-a.overall)[0]||grown;
let buyerLeague={...league,id:'OTHER1',teams:[{...opp,id:'OTHER1-QA',strength:{rating:Math.max(75,team.strength.rating+3)},players:opp.players.map(p=>({...p,id:'QA-'+p.id})),startingXI:opp.startingXI.map(id=>'QA-'+id)}]};
let marketCareer={...c,market:{week:20,offers:{}},clubLegacy:{...L.read(c),clubs:{...L.read(c).clubs,[team.id]:{...L.club(c),players:{...L.club(c).players,[high.id]:{id:high.id,name:high.nameKo,apps:4,minutes:360,goals:2,titles:0,initialValue:L.value(high)}}}}}};
marketCareer=L.settle(marketCareer,team,league,[buyerLeague],fixture(20,1,0,high.id),'offer');const offer=Object.entries(marketCareer.market.offers).find(([,o])=>o.kind==='youth-interest');assert.ok(offer,'expected youth offer');
const [id,o]=offer;const ep=FIFOSEnhancement.ledger(marketCareer).balance;
const sold=R.trade(marketCareer,league,id,'accept',[league,buyerLeague]);assert.equal(FIFOSEnhancement.ledger(sold).balance,ep+o.fee);assert.ok(!R.withTeam(sold,team).players.some(p=>p.id===id));assert.ok(R.withTeam(sold,buyerLeague.teams[0]).players.some(p=>p.id===id));assert.throws(()=>R.trade(sold,league,id,'accept',[league,buyerLeague]));
for(let i=13;i<=50;i++)c=L.settle(c,team,league,[league],fixture(i,2,1),'legacy'+i);assert.equal(L.club(c).players[youth.id].goals,50);assert.equal(L.club(c).players[youth.id].inducted,c.season);
const fixtures=c.fixtures.map(f=>({...f,homeGoals:f.home===team.id?2:f.away===team.id?0:1,awayGoals:f.away===team.id?2:f.home===team.id?0:1}));
c=L.settle({...c,fixtures,completedSeason:true},team,league,[league],fixture(51,2,0),'title');assert.equal(L.club(c).race.status,'champion');assert.equal(L.club(c).honours.length,1);
assert.deepEqual(L.club(JSON.parse(JSON.stringify(c))),L.club(c));assert.equal(L.club({...c,clubId:opp.id}).scout,1);
console.log('CAREER11 SYSTEMS',JSON.stringify({scout:L.club(c).scout,facility:L.club(c).facility,spent:L.spent(c),youth:{start:youth.overall,end:grown.overall,valueStart:L.value(youth),valueEnd:L.value(grown)},offer:o,tactics:L.club(c).tactics,hall:L.club(c).players[youth.id],race:L.club(c).race}));

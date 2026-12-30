"use strict";
const assert=require("node:assert/strict");
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","spatial-engine","match","live","enhancement","growth","roster","player-packs"])require("../game/"+name+".js");
const {FIFOSCore:C,FIFOSLive:L,FIFOSPlayerPacks:P}=globalThis;
const league=C.world([require("../data/england-division-1.json")])[0],club=league.teams[0];
const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
let c=C.createCareer("Manager QA",league,club.id,"manager-live-qa");
C.write(storage,c);
const required=P.managerProgress(c).required;
// Keep the manager reward check independent of weekend challenge payouts.
const weekday=Date.parse("2026-12-23T03:00:00Z");
for(let i=1;i<=required;i++){
 const live=L.create(c,league,"balanced");
 assert.deepEqual(L.SPEEDS,[1.5,2,4]);assert.equal(live.speed,1.5);
 L.finish(live);
 const f=live.fixture;
 assert.equal(f.report.engine,"spatial-v1");
 L.snapshot(f,90);
 const key=c.season+"|league|"+(f.id??f.round)+"|"+f.home+"|"+f.away;
 const saved=P.reward(L.forStorage(live),[],f,key,()=>.9,weekday);
 C.update(storage,c,saved);c=C.read(storage)[0];
 const p=P.managerProgress(c);
 // earned() already includes cumulative level tickets. The match record must not credit them twice.
 assert.equal(p.played,i);assert.equal(p.level,i===required?2:1);
 assert.equal(P.earned(c).total,P.START+i+p.tickets+(c.eventCampaigns?.burningTickets||0));
 if(i===required){assert.equal(c.matchRewards[key].managerTickets,0);assert.ok(p.tickets>=4&&p.tickets<=10);}
 console.log("Round",i,f.homeGoals+":"+f.awayGoals,"LV",p.level,"next",p.progress+"/"+p.required,"tickets",P.earned(c).total);
}
const cards=P.catalog([], [league]),candidate=P.PACKS.find(k=>cards.some(p=>p.collection==="base"+k.name)&&k.cost<=P.earned(c).total);
assert.ok(candidate);
// Paid packs have been retired. Redeeming an earned pack must preserve
// the ticket ledger and the reloaded manager's progress.
assert.throws(()=>P.open(c,cards,candidate.id,()=>0),/선수팩 판매가 종료/);
const grant={...c,matchRewards:{...c.matchRewards,"award/test":{packId:candidate.id}}};
const opened=P.open(grant,cards,candidate.id,()=>0);
assert.equal(opened.record.matchKey,"award/test");
assert.equal(P.earned(opened.next).total-P.ledger(opened.next,cards).spent,P.earned(c).total);
assert.deepEqual(P.managerProgress(opened.next),P.managerProgress(c));
console.log("Completed live matches, reloaded manager and redeemed reward pack:",required);

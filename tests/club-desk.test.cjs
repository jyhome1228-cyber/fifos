"use strict";
const assert=require("node:assert/strict");
for(const name of ["engine","lineup","discipline","fitness","growth","enhancement","player-packs","roster","mindset","club-desk"])require("../game/"+name+".js");
const C=FIFOSCore,l=C.world([require("../data/england-division-3.json")])[0],t=l.teams[5],c=C.createCareer("테스트",l,t.id,"desk"),D=ClubDesk;
const start=Date.UTC(2026,11,24,16),r={day:D.date(start),ms:0,last:start,items:[],seq:0};
D.advance(r,start+D.step-1,D.step-1);
assert.equal(r.items.length,0);
D.advance(r,start+D.step,1,()=>0);
D.advance(r,start+D.step*6,D.step*5,()=>.999);
assert.deepEqual(r.items.map(x=>x.value),[2,10,10,10]);
D.advance(r,start+24*3600000,D.step,()=>0);
assert.equal(r.ms,D.step);
const claimed=D.claim(c,r);
assert.equal(claimed.giftTickets,34);
assert.equal(D.claim(claimed,r),claimed);
// This device may have an older gift counter than the saved career.
global.localStorage={getItem:()=>JSON.stringify({...r,ms:0,seq:1,items:r.items.slice(0,1)})};
const resumed=D.load(claimed,start+24*3600000);
delete global.localStorage;
assert.equal(resumed.items.length,0);
D.advance(resumed,start+24*3600000+D.step,D.step,()=>0);
assert.equal(resumed.items[0].id,claimed.giftTaken+1);
const collected=D.claim(claimed,resumed);
assert.equal(collected.giftTickets,36);
assert.equal(D.claim(collected,resumed),collected);
const p=t.players.find(x=>D.terms(c,x)?.years===1);
assert.equal(D.terms(c,{...p,specialOrigin:"pack"}).years,3);
const pair=t.players.slice(0,2),ids=pair.map(p=>p.id),batch=D.renewMany(c,t,ids,3);
assert.equal(batch.contractPayments.length,2);
assert.equal(FIFOSEnhancement.ledger(c).balance-FIFOSEnhancement.ledger(batch).balance,pair.reduce((v,p)=>v+D.terms(c,p).demand,0));
assert.throws(()=>D.renewMany(c,t,[...ids,ids[0]],3));
assert.throws(()=>D.renewMany(c,t,t.players.map(x=>x.id),5),/부족/);
assert.ok(!c.contractPayments?.length);
assert.throws(()=>D.renew(c,t,p.id,3,1),/거절/);
const renewed=D.renew(c,t,p.id,3,D.terms(c,p).demand);
const done=D.settle({...renewed,completedSeason:true},t);
assert.ok(done.freeAgents.length);
assert.ok(!done.freeAgents.some(x=>x.id===p.id));
const id=done.freeAgents[0].id;
assert.ok(!FIFOSRoster.withTeam(done,t).players.some(x=>x.id===id));
assert.ok(FIFOSRoster.withTeam(D.sign(done,id),t).players.some(x=>x.id===id));
const E=FIFOSEnhancement;
assert.equal(E.ledger(c).balance-E.ledger(renewed).balance,D.terms(c,p).demand);
assert.throws(()=>D.renew(c,t,p.id,5,10000),/부족/);
assert.equal(D.fee(1000,5),1400);
assert.equal(D.fee(1000,1),600);
assert.ok(E.pool(renewed,t).length);
assert.ok(D.terms(c,{...p,overall:90}).demand>D.terms(c,{...p,overall:70}).demand);
const pool=FIFOSPlayerPacks.validate(require("../data/special-players.json"));
const draw=FIFOSPlayerPacks.open(c,pool,"standard",()=>0),pid=draw.player.id;
const registered=FIFOSRoster.register(draw.next,pool,t,pid);
assert.equal(registered.contracts[pid].years,3);
const expired=D.settle({...registered,completedSeason:true,contracts:{[pid]:{years:1,wage:480,renewedSeason:null}}},t);
assert.ok(!expired.recruits.some(p=>p.id===pid));
assert.ok(expired.cardArchive.some(p=>p.id===pid));
assert.ok(!expired.freeAgents.some(p=>p.id===pid));
assert.ok(expired.contracts[pid].expired);

{
 const funded={...c,sponsorIncome:20000},balance=E.ledger(funded).balance;
 const rows=pair.map(player=>{const x=D.terms(funded,player);return {...x,offer:x.demand}});
 for(const years of [1,3,5]){
  const q=D.estimate(rows,years,balance);
  assert.equal(q.reason,"");
  assert.equal(q.delta,rows.reduce((n,r)=>n+r.offer-r.wage,0));
  assert.equal(E.ledger(D.renewMany(funded,t,ids,years)).balance,q.after);
  assert.equal(D.estimate(rows,years,q.total).after,0);
  assert.equal(D.estimate(rows,years,q.total).reason,"");
  assert.match(D.estimate(rows,years,q.total-1).reason,/부족/);
 }
 assert.ok(D.estimate([],3,balance).reason);
 for(const offer of [0,rows[0].demand-1,rows[0].demand+0.5]){
  assert.ok(D.estimate([{...rows[0],offer}],3,balance).reason);
 }
}

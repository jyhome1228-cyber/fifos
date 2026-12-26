"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
require("../game/player-packs.js");require("../game/enhancement.js");
const P=globalThis.FIFOSPlayerPacks,E=globalThis.FIFOSEnhancement;
const base=new URL("https://example.test/"),players=P.catalog(P.validate(require("../data/special-players.json")),[require("../data/england-division-1.json")]);
const career={id:"box-qa",season:"2026/27",fixtures:[],clubId:"A",seasonCarry:{ep:10000}};
const rolls=[.1,.6,.81,.97,.999,.04,.55,.82,.98,.995],clock=()=>{let n=0;return ()=>new Date(1780000000000+n++).toISOString()};
test("ten ticket boxes use the independent single-box odds, one ledger settlement and no partial mutation",()=>{
 const saved=JSON.stringify(career),r=P.openTen(career,players,"ticket-box",()=>rolls.shift(),clock());
 assert.equal(JSON.stringify(career),saved);assert.equal(r.quote.free,0);assert.equal(r.quote.paid,10);assert.equal(r.quote.cost,6000);
 assert.deepEqual(r.boxAmounts,[1,2,3,4,5,1,2,3,4,5]);assert.equal(r.boxTickets,30);
 assert.equal(P.purchaseSpent(r.next),6000);assert.equal(E.ledger(r.next).balance,E.ledger(career).balance-6000);
 assert.equal(P.earned(r.next).total,P.earned(career).total+30);
 let single=career,i=0;const values=[.1,.6,.81,.97,.999,.04,.55,.82,.98,.995],now=clock();
 for(let j=0;j<10;j++)single=P.open(single,players,"ticket-box",()=>values[i++],now).next;
 assert.deepEqual(r.next,single);
 assert.throws(()=>P.openTen({...career,seasonCarry:{ep:100}},players,"ticket-box",()=>{throw Error("must not draw");}),/부족/);
 let count=0;assert.throws(()=>P.openTen(career,players,"ticket-box",()=>++count===10?NaN:.1),/난수/);assert.equal(JSON.stringify(career),saved);
 const view=(c,reveal)=>P.view(c,players,base,{surface:"shop",reveal});
 assert.match(view(career),/data-ten-review="ticket-box"/);
 const review=view(career,{phase:"review",packId:"ticket-box",quote:P.batchQuote(career,"ticket-box")});
 assert.match(review,/6,000 EP/);assert.match(review,/10개 개봉 확정/);
 const receipt=view(r.next,{phase:"revealed",packId:"ticket-box",boxTickets:r.boxTickets,boxAmounts:r.boxAmounts,quote:r.quote});
 assert.equal((receipt.match(/번째 박스 티켓 /g)||[]).length,10);assert.match(receipt,/\+30</);assert.match(receipt,/6,000 EP/);
 const opening=view(r.next,{phase:"opening",packId:"ticket-box",boxTickets:r.boxTickets,boxAmounts:r.boxAmounts,quote:r.quote});
 assert.equal((opening.match(/class="fe-admit"/g)||[]).length,5);assert.match(opening,/10개 개봉/);
});

test("five box tiers validate old receipts and independently settle tier-specific payouts",()=>{
 const rich={...career,seasonCarry:{ep:200000},packBoxes:[{ep:600,tickets:5}]};
 assert.equal(P.purchaseSpent(rich),600);
 assert.equal(P.TICKET_BOXES.length,5);
 for(const k of P.TICKET_BOXES){
  assert.ok(Math.abs(k.payouts.reduce((sum,x)=>sum+x.probability,0)-100)<1e-9);
  assert.equal(P.open(rich,players,k.id,()=>0).boxTickets,k.payouts[0].tickets);
  assert.equal(P.open(rich,players,k.id,()=>.999999).boxTickets,k.payouts.at(-1).tickets);
  const g=P.openTen(rich,players,k.id,()=>.23,clock());
  assert.equal(g.quote.cost,k.ep*10);assert.equal(P.purchaseSpent(g.next),600+k.ep*10);
  assert.equal(P.earned(g.next).total-P.earned(rich).total,g.boxTickets);
  assert.equal(g.next.packBoxes.length,11);
  const reloaded=JSON.parse(JSON.stringify(g.next));
  assert.equal(E.ledger(reloaded).balance,E.ledger(rich).balance-k.ep*10);
  assert.equal(P.earned(reloaded).total,P.earned(g.next).total);
 }
 const premium=P.TICKET_BOXES.at(-1);assert.equal(premium.payouts.find(x=>x.tickets===100).probability,5);
 assert.equal(P.open(rich,players,premium.id,()=>.95).boxTickets,100);
 assert.ok(P.open(rich,players,premium.id,()=>.949999).boxTickets<100);
 assert.throws(()=>P.purchaseSpent({...rich,packBoxes:[{packId:"ticket-box-bronze",ep:600,tickets:10}]}),/기록 오류/);
});
test("85 and 85+ special packs have the exact legend odds, 85 minimum and no extra welcome entitlement",()=>{
 const rich={...career,giftTickets:500,welcomeBundle:1};
 assert.deepEqual(P.HIGH_PACKS.map(k=>[k.cost,k.chance]),[[20,6],[30,7]]);
 assert.equal([...P.SHOP_PACKS,...P.SHOP_EP_PACKS].reduce((n,k)=>n+P.freeCount(rich,k.id),0),14);
 for(const k of P.HIGH_PACKS){
  const groups=P.eligible(players,[],k.id);assert.ok(groups.length);
  assert.ok(groups.every(g=>g.players.every(p=>p.overall>=85)));
  assert.ok(Math.abs(P.gradeOdds(P.odds(players,[],k.id)).find(g=>g.id==="legend").probability-k.chance)<1e-8);
  const single=P.open(rich,players,k.id,()=>.1);assert.ok(single.player.overall>=85);
  const batch=P.openTen(rich,players,k.id,()=>.7);assert.equal(batch.items.length,10);
  assert.equal(batch.quote.cost,10*k.cost);assert.equal(P.ledger(batch.next,players).spent,10*k.cost);
 }
});

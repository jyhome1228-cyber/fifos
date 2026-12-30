"use strict";
const assert=require("node:assert/strict");
for(const n of ["engine","player-packs","enhancement"])require("../game/"+n+".js");
const P=FIFOSPlayerPacks,E=FIFOSEnhancement;
const c={version:1,id:"shop-test",manager:"검수",clubId:"A",leagueId:"ENG1",season:"2026/27",fixtures:[],giftTickets:1000,sponsorIncome:10000};
const players=[{id:"rare",collection:"red",overall:95,position:"ST"},{id:"rare2",collection:"red",overall:93,position:"CB"},...["ST","CM","GK","CB"].flatMap(position=>[55,65,75,85].map(overall=>({id:position+overall,position,overall,collection:"base"+Math.floor(overall/10)*10})))];
assert.equal(P.PACKS.length,4);assert.equal(P.EP_PACKS.length,4);
assert.deepEqual(P.PACKS.map(p=>p.material||"NEUTRAL"),["NEUTRAL","BRONZE","SILVER","GOLD"]);
for(const k of [...P.SHOP_PACKS,...P.SHOP_EP_PACKS]){
 assert.throws(()=>P.open(c,players,k.id,()=>0),/판매가 종료/);
 assert.throws(()=>P.openTen(c,players,k.id,()=>0),/보유 보상팩 10개/);
 assert.equal(P.batchQuote(c,k.id).allowed,false);
}
let saved={...c,welcomeBundle:1};
const startEP=E.ledger(saved).balance,startTickets=P.earned(saved).total;
for(const k of [...P.PACKS,...P.EP_PACKS.filter(k=>!k.box)]){
 assert.equal(P.freeCount(saved,k.id),2);
 for(let i=0;i<2;i++){
  const r=P.open(saved,players,k.id,()=>0);assert.equal(r.record.cost,0);
  if(k.ep)assert.equal(r.record.epCost,0);
  if(k.group)assert((k.group==="attack"?["ST","CM"]:["GK","CB"]).includes(r.player.position));
  const odds=P.odds(players,[],k.id);assert.ok(Math.abs(odds.reduce((s,x)=>s+x.probability,0)-100)<1e-8);
  saved=JSON.parse(JSON.stringify(r.next));assert.equal(P.freeCount(saved,k.id),1-i);
  assert.equal(E.ledger(saved).balance,startEP);assert.equal(P.earned(saved).total,startTickets);assert.equal(P.ledger(saved,players).spent,0);
 }
 assert.throws(()=>P.open(saved,players,k.id,()=>0),/판매가 종료/);
}
assert.equal(P.ledger(saved,players).history.length,14);
const grants={...c,matchRewards:Object.fromEntries(Array.from({length:10},(_,i)=>["old-reward-"+i,{packId:"standard"}]))};
const ten=P.openTen(grants,players,"standard",()=>0);
assert.equal(ten.items.length,10);assert.equal(P.freeCount(ten.next,"standard"),0);assert.equal(P.ledger(ten.next,players).spent,0);assert.equal(P.batchQuote(ten.next,"standard").allowed,false);
assert.throws(()=>P.openTen(ten.next,players,"standard"),/보유 보상팩 10개/);
// Genuine historical commercial receipts remain readable without making new sales.
const legacy={...c,packBoxes:[{ep:600,tickets:3}],specialPacks:{version:1,spent:0,owned:["ST55"],history:[{cardId:"card-1",packId:"attack-ep",playerId:"ST55",cost:0,epCost:900}]}};
assert.equal(P.purchaseSpent(legacy),1500);assert.equal(P.ledger(legacy,players).history.length,1);
assert.equal(P.earned(legacy).total,P.earned(c).total+3);
console.log("PASS: all paid purchase paths closed; 14 legacy welcome packs and 10-pack reward batch redeemed without debit; old receipts readable");

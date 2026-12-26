"use strict";
const assert=require("node:assert/strict");
require("../game/player-packs.js");
const P=globalThis.FIFOSPlayerPacks;
const players=[55,59,60,61,62,63,64,67,72,73,96,99].map(overall=>({id:"p"+overall,overall,nameKo:"선수 "+overall,position:"ST",collection:"base"+Math.floor(overall/10)*10,stats:{shooting:overall}}));
const records=[60,61,62,63,64].map((n,i)=>({cardId:"card-"+(i+1),playerId:"p"+n,packId:"standard",cost:2,priceVersion:2}));
const career={id:"trade-qa",clubId:"A",season:"2026/27",fixtures:[],specialPacks:{version:1,spent:10,owned:records.map(x=>x.playerId),history:records}};
const ids=records.map(x=>x.cardId);
assert.deepEqual(P.tradeRange([60,61,62,63,64]),{average:62,min:59,max:72});
assert.deepEqual(P.tradeRange([60,60,60,60,62]),{average:60.4,min:58,max:70});
assert.deepEqual(P.tradeRange([99,99,99,99,99]),{average:99,min:96,max:99});
const before=JSON.stringify(career);
for(const rng of [()=>0,()=>.99999]){
 const result=P.tradeCards(career,players,ids,rng,()=> "2026-12-26T00:00:00Z");
 assert.equal(result.player.overall,rng()===0?59:72);
 const next=JSON.parse(JSON.stringify(result.next));assert.equal(P.ledger(next,players).spent,10);
 assert.equal(P.cardCopies(next).filter(x=>x.state==="traded").length,5);
 assert.equal(P.cardCopies(next).filter(x=>x.state==="storage").length,1);
 assert.equal(P.earned(next).total,P.earned(career).total);
 assert.equal(P.purchaseSpent(next),P.purchaseSpent(career));
 assert.throws(()=>P.tradeCards(next,players,ids,()=>0),/이미 사용/);
 assert.throws(()=>P.sell(next,players,ids[0]),/보관 중/);
 assert.equal(P.tradeSelection(next,players).stored.length,1);
 const tampered=JSON.parse(JSON.stringify(next));tampered.specialPacks.history.at(-1).tradeOVR=99;
 assert.throws(()=>P.ledger(tampered,players),/OVR/);
 assert.equal(P.tradeMarkup(next,players).includes('보관 선수카드 1장'),true);
}
assert.equal(JSON.stringify(career),before);
assert.throws(()=>P.tradeCards(career,players,ids.slice(0,4),()=>0),/5장/);
assert.throws(()=>P.tradeCards(career,players,[ids[0],ids[0],...ids.slice(2)],()=>0),/서로 다른/);
const registered={...career,recruits:[{id:"p60"}]};
assert.throws(()=>P.tradeCards(registered,players,ids,()=>0),/등록된/);
const sold=P.sell(career,players,ids[0]).next;
assert.throws(()=>P.tradeCards(sold,players,ids,()=>0),/이미 사용/);
const dup={...career,specialPacks:{...career.specialPacks,owned:["p60"],history:records.map(r=>({...r,playerId:"p60"}))}};
assert.equal(P.tradeCards(dup,players,ids,()=>0).next.specialPacks.history.length,6);
console.log("5-copy exchange, exact OVR limits, no ticket/EP charge, registered/sold exclusion, duplicate-card use, receipt persistence PASS");

// Exact 5% independent legend roll, old receipt readability, and no double consumption.
const legend={id:"legend-test",nameKo:"검수 레전드",overall:97,position:"ST",collection:"legend",stats:{shooting:97}};
const withLegend=[...players,legend];
for(const [roll,expected] of [[0,true],[.049999,true],[.05,false],[.99999,false]]){
 let first=true;const result=P.tradeCards(career,withLegend,ids,()=>{if(first){first=false;return roll}return .5});
 assert.equal(result.record.tradeLegend,expected);
 assert.equal(result.player.id==="legend-test",expected);
 assert.equal(P.ledger(result.next,withLegend).spent,10);
 assert.equal(P.cardCopies(result.next).filter(c=>c.state==="traded").length,5);
}
console.log("Legend probability boundary 5% PASS");

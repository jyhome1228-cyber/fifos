"use strict";
const assert=require("node:assert/strict");
require("../game/player-packs.js");require("../game/enhancement.js");require("../game/engine.js");
const P=FIFOSPlayerPacks,E=FIFOSEnhancement;
const c={version:1,id:"shop-test",manager:"검수",clubId:"A",leagueId:"ENG1",season:"2026/27",fixtures:[],giftTickets:10};
const players=[{id:"rare",collection:"red",overall:95,position:"ST"},{id:"rare2",collection:"red",overall:93,position:"CB"},...["ST","CM","GK","CB"].flatMap(position=>[55,65,75,85].map(overall=>({id:position+overall,position,overall,collection:"base"+Math.floor(overall/10)*10})))];
assert.equal(P.PACKS.length,4);assert.equal(P.EP_PACKS.length,4);
assert.deepEqual(P.PACKS.map(p=>p.material||"NEUTRAL"),["NEUTRAL","BRONZE","SILVER","GOLD"]);
assert.deepEqual(P.EP_PACKS.filter(p=>p.group).map(p=>p.label),["ALL 공격수·미드필더 팩","ALL 수비수·골키퍼 팩"]);
const low=P.open(c,players,"starter",()=>0);assert.equal(low.player.overall,55);assert.equal(low.next.specialPacks.spent,1);assert.equal(E.ledger(low.next).balance,1000);
for(const k of P.EP_PACKS.filter(k=>!k.box)){
 const result=P.open(c,players,k.id,()=>0);
 assert.equal(E.ledger(result.next).balance,1000-k.ep);assert.equal(P.ledger(result.next,players).spent,0);assert.equal(P.earned(result.next).total,P.earned(c).total);assert.ok(["attack-ep","defence-ep"].includes(k.id)?(k.id==="attack-ep"?["ST","CM"].includes(result.player.position):["GK","CB"].includes(result.player.position)):true);
 const odds=P.odds(players,[],k.id);assert.ok(Math.abs(odds.reduce((s,x)=>s+x.probability,0)-100)<1e-8);
 assert.throws(()=>P.open(result.next,players,k.id,()=>0),/EP/);
 const save=JSON.parse(JSON.stringify(result.next));assert.equal(E.ledger(save).balance,1000-k.ep);assert.equal(P.ledger(save,players).owned[0],result.player.id);
}
for(const [rng,tickets] of [[0,1],[.51,2],[.81,3],[.96,4],[.999,5]]){
 const r=P.open(c,players,"ticket-box",()=>rng);assert.equal(r.boxTickets,tickets);
 assert.equal(P.earned(r.next).total,P.earned(c).total+tickets);assert.equal(E.ledger(r.next).balance,400);assert.throws(()=>P.open(r.next,players,"ticket-box"),/EP/);
 assert.equal(P.earned(JSON.parse(JSON.stringify(r.next))).total,P.earned(c).total+tickets);
}
const rich={...c,sponsorIncome:2000};const a=P.open(rich,players,"attack-ep",()=>0),b=P.open(a.next,players,"defence-ep",()=>0);assert.notEqual(a.player.id,b.player.id);assert.equal(E.ledger(b.next).balance,1200);assert.equal(P.ledger(b.next,players).owned.length,2);
const repeat=P.open(a.next,players,"attack-ep",()=>0);
assert.equal(repeat.player.id,a.player.id);
assert.notEqual(repeat.record.cardId,a.record.cardId);
assert.equal(P.ledger(repeat.next,players).history.length,2);
assert.deepEqual(P.odds(players,[a.player.id],"attack-ep"),P.odds(players,[],"attack-ep"));
assert.throws(()=>P.open({...c,packBoxes:[{ep:600,tickets:9}]},players,"starter"),/기록 오류/);
console.log("PASS: 50 pack, EP debit, positional pools, dynamic odds, ticket boxes and reload");

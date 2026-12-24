"use strict";
const assert=require("node:assert/strict");
require("../game/player-packs.js");
const P=globalThis.FIFOSPlayerPacks;
const legends=P.validate(require("../data/special-players.json"));
const leagues=[require("../data/england-division-1.json"),require("../data/england-division-2.json")];
const players=P.catalog(legends,leagues);
const s={id:"pack-edition-test",clubId:leagues[0].teams[0].id,season:"2026/27",fixtures:[],giftTickets:100};
const sum=xs=>xs.reduce((a,b)=>a+b,0);
for(const k of P.PACKS){
 const classRates=P.odds(players,[],k.id),rates=P.cardOdds(players,[],k.id),probability=id=>rates.find(p=>p.id===id).probability;
 assert.ok(Math.abs(sum(rates.map(p=>p.probability))-100)<1e-8);
 assert.ok(Math.abs(sum(legends.map(p=>probability(p.id)))-k.chance)<1e-8);
 assert.equal(Math.round(classRates.find(x=>x.id==="legend").probability),k.chance);
 const group=P.eligible(players,[],k.id),total=sum(group.map(g=>g.weight));let start=0;
 for(const g of group){
  for(const p of [g.players[0],g.players.at(-1)]){
   assert.ok(Math.abs(probability(p.id)-100*g.weight/total/g.players.length)<1e-10);
   const index=g.players.indexOf(p),values=[(start+g.weight/2)/total,(index+.5)/g.players.length];
   const opened=P.open(s,players,k.id,()=>values.shift());
   assert.equal(opened.player.id,p.id);
   const updated=P.cardOdds(players,[p.id],k.id);
   assert.equal(updated.find(x=>x.id===p.id).probability,0);
   assert.ok(Math.abs(sum(updated.map(x=>x.probability))-100)<1e-8);
  }
  start+=g.weight;
 }
 const owned=group.flatMap(g=>g.players.map(p=>p.id));
 assert.ok(P.cardOdds(players,owned,k.id).every(p=>p.probability===0));
 console.log(k.label,"legend",classRates.find(c=>c.id==="legend").probability,"regular",100-k.chance,"players",rates.filter(r=>r.probability>0).length);
}
const base=new URL("http://localhost:8123/");
const shop=P.view(s,players,base,{surface:"shop"});
assert.match(shop,/선수별 획득 확률/);
assert.match(shop,/data-pack-odds-search/);
assert.equal((shop.match(/data-odds-row/g)||[]).length,players.length);
assert.equal((shop.match(/class="pack-foil edition-foil/g)||[]).length,3);
assert.match(shop,/99%/);assert.match(shop,/97%/);assert.match(shop,/95%/);
const detail=P.view(s,players,base,{surface:"shop",reveal:{playerId:legends[0].id,packId:"standard",detail:true,phase:"revealed"}});
assert.match(detail,/pack-showcase/);assert.match(detail,/선수 상세정보/);
assert.match(detail,/legend-draw/);
console.log("PASS: detailed odds sum, actual draw boundary, owned/exhausted rates and updated pack/profile markup.");

"use strict";
const assert=require("node:assert/strict");
require("../game/player-packs.js");
const P=globalThis.FIFOSPlayerPacks;
const legends=P.validate(require("../data/special-players.json"));
const leagues=[require("../data/england-division-1.json"),require("../data/england-division-2.json")];
const players=P.catalog(legends,leagues);
const s={id:"pack-edition-test",clubId:leagues[0].teams[0].id,season:"2026/27",fixtures:[],giftTickets:100};
const grants=(c,packId,n=1)=>({...c,matchRewards:{...c.matchRewards,...Object.fromEntries(Array.from({length:n},(_,i)=>["legacy-prize/"+packId+"/"+i,{packId}]))}});
const sum=xs=>xs.reduce((a,b)=>a+b,0);
for(const k of P.PACKS){
 const classRates=P.odds(players,[],k.id),rates=P.cardOdds(players,[],k.id),probability=id=>rates.find(p=>p.id===id).probability;
 assert.ok(Math.abs(sum(rates.map(p=>p.probability))-100)<1e-8);
 assert.ok(Math.abs(sum(legends.map(p=>probability(p.id)))-k.chance)<1e-8);
 assert.ok(Math.abs(classRates.find(x=>x.id==="legend").probability-k.chance)<1e-8);
 const group=P.eligible(players,[],k.id),total=sum(group.map(g=>g.weight));let start=0;
 for(const g of group){
  for(const p of [g.players[0],g.players.at(-1)]){
   assert.ok(Math.abs(probability(p.id)-100*g.weight/total/g.players.length)<1e-10);
   const index=g.players.indexOf(p),values=[(start+g.weight/2)/total,(index+.5)/g.players.length];
   const opened=P.open(grants(s,k.id),players,k.id,()=>values.shift());
   assert.equal(opened.player.id,p.id);
   const updated=P.cardOdds(players,[p.id],k.id);
   assert.equal(updated.find(x=>x.id===p.id).probability,probability(p.id));
   assert.ok(Math.abs(sum(updated.map(x=>x.probability))-100)<1e-8);
  }
  start+=g.weight;
 }
 const owned=group.flatMap(g=>g.players.map(p=>p.id));
 assert.deepEqual(P.cardOdds(players,owned,k.id),rates);
 console.log(k.label,"legend",classRates.find(c=>c.id==="legend").probability,"regular",100-k.chance,"players",rates.filter(r=>r.probability>0).length);
}
const repeat1=P.open(grants(s,"legendary",3),players,"legendary",()=>0.99999);
const repeat2=P.open(repeat1.next,players,"legendary",()=>0.99999);
const repeat3=P.open(repeat2.next,players,"legendary",()=>0.99999);
const id=repeat1.player.id,log=P.ledger(repeat3.next,players);
assert.equal(repeat2.player.id,id);assert.equal(repeat3.player.id,id);
assert.deepEqual(log.owned,[id]);assert.equal(log.history.length,3);assert.equal(log.spent,0);
assert.deepEqual(P.cardCopies(repeat3.next).map(x=>x.cardId),["card-1","card-2","card-3"]);
const migrated={...repeat3.next,specialPacks:{...log,history:log.history.map(({cardId,...h})=>h)}};
assert.deepEqual(P.ledger(migrated,players).history,log.history);
assert.equal(P.cardCopies({...repeat3.next,recruits:[{id}]}).filter(c=>c.state==="storage").length,2);
assert.equal(P.cardCopies({...repeat3.next,sales:[{player:{id}}]}).filter(c=>c.state==="storage").length,2);
const base=new URL("http://localhost:8123/");
const collection=P.view({...repeat3.next,recruits:[{id}]},players,base,{surface:"collection"});
assert.match(collection,/×3/);assert.match(collection,/등록 · 보관 2장/);
assert.match(P.view(repeat3.next,players,base,{surface:"shop",reveal:{playerId:id,phase:"revealed",packId:"legendary"}}),/추가 카드 획득/);
for(const p of legends){assert.ok(+p.birthDate.slice(0,4)>=1920&&+p.birthDate.slice(0,4)<=1970);assert.ok(p.age>=55&&p.age<=106);}
const f={round:1,home:s.clubId,away:"RIVAL",homeGoals:1,awayGoals:1},key=s.season+"|league|1|"+f.home+"|"+f.away;
const reward=P.reward({...s,fixtures:[f]},players,f,key,()=>0);
assert.equal(reward.matchRewards[key].ticket,0);assert.equal(reward.matchRewards[key].packId,undefined);
assert.equal(P.earned(reward).total,P.earned(s).total+1);

const shop=P.view(grants(s,"legendary",3),players,base,{surface:"shop"});
assert.match(shop,/보유 보상팩/);assert.match(shop,/보유 3개/);
assert.match(shop,/data-pack-open="legendary"/);
assert.doesNotMatch(shop,/data-pack-open="starter"|EP 상점|티켓 랜덤박스/);
assert.throws(()=>P.open(s,players,"legendary"),/판매가 종료/);
assert.throws(()=>P.openTen(grants(s,"legendary",9),players,"legendary"),/보유 보상팩 10개/);
const oddsRows=P.oddsRows(players,[]);
assert.equal((oddsRows.match(/data-odds-row/g)||[]).length,players.length);
const detail=P.view(s,players,base,{surface:"shop",reveal:{playerId:legends[0].id,packId:"standard",detail:true,phase:"revealed"}});
assert.match(detail,/pack-showcase/);assert.match(detail,/선수 상세정보/);
assert.match(detail,/legend-draw/);
console.log("PASS: detailed odds sum, actual draw boundary, unchanged owned-card rates and updated pack/profile markup.");

// The animation contract uses the same duration for markup and the controller.
for(const k of [...P.PACKS,...P.EP_PACKS]){
 const p=k.box?null:players.find(p=>!P.isLegend(p)&&(!k.group|| (k.group==="defence"?["GK","CB","LB","RB"].includes(p.position):!["GK","CB","LB","RB"].includes(p.position))));
 const reveal={packId:k.id,playerId:p?.id,boxTickets:k.box?3:undefined,phase:"opening"};
 const opening=P.view(s,players,base,{surface:"shop",reveal}).split('<dialog class="pack-dialog').at(-1);
 assert.match(opening,/pack-cinematic/);
 assert.match(opening,/film-cap/);assert.match(opening,/film-body/);
 assert.match(opening,/pack-opening-prize/);assert.match(opening,/data-pack-skip/);
 assert.ok(opening.includes('--sequence-ms:'+P.revealMs(p,!!k.box)+'ms'));
 assert.doesNotMatch(opening,/data-pack-close/);
 const result=P.view(s,players,base,{surface:"shop",reveal:{...reveal,phase:"revealed"}}).split('<dialog class="pack-dialog').at(-1);
 assert.match(result,/data-pack-close/);assert.doesNotMatch(result,/pack-opening-progress/);
 assert.match(result,k.box?/보유 티켓에 3장이 추가되었습니다/:/pack-award-source/);
}
const legendOpening=P.view(s,players,base,{surface:"shop",reveal:{packId:"standard",playerId:legends[0].id,phase:"opening"}}).split('<dialog class="pack-dialog').at(-1);
assert.match(legendOpening,/legend-prize/);assert.match(legendOpening,/pack-legend-stamp/);
assert.ok(P.revealMs(legends[0],false)>P.revealMs(players.find(p=>!P.isLegend(p)),false));
assert.doesNotMatch(legendOpening,/legend-draw/);
console.log("PASS: all eight cinematic sequences, matching controller duration, legend reveal and ticket result");

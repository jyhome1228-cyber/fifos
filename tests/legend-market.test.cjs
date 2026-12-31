"use strict";
const assert=require("node:assert/strict");
require("../data/player-profiles.js");
for(const name of ["engine","lineup","discipline","fitness","growth","enhancement","player-packs","roster","mindset","club-desk"])require("../game/"+name+".js");
const C=FIFOSCore,P=FIFOSPlayerPacks,R=FIFOSRoster,E=FIFOSEnhancement,L=FIFOSLineup;
const leagues=C.world(C.FILES.map(file=>FORZAPlayerProfiles.enrichLeague(require("../data/"+file+".json"))));
const league=leagues[0],team=league.teams[0],legends=P.validate(require("../data/special-players.json"));
const players=P.catalog(legends,leagues),initial=C.createCareer("레전드 검수",league,team.id,"market-legend");
let found,count=0;
for(let week=0;week<10000;week++){
 const c={...initial,market:{week},sponsorIncome:50000};
 const offer=R.marketLegend(c,players,team);
 if(!offer)continue;
 count++;
 assert(P.isLegend(offer.player));
 assert(offer.fee>=20000&&offer.fee<=30000);
 assert.deepEqual(R.marketLegend(c,players,team),offer);
 found||={c,offer};
}
assert(count>=70&&count<=130,count);
const {c,offer}=found,id=offer.player.id,sign=(s,fee=offer.fee)=>R.signMarketLegend(s,players,team,id,offer.key,fee);
assert.throws(()=>sign({...c,sponsorIncome:0}));
assert.throws(()=>sign(c,offer.fee-100));
assert.throws(()=>sign({...c,market:{week:offer.week+1}}));
assert.throws(()=>sign({...c,specialPacks:{owned:[id]}}));
const signed=sign(c),signedTeam=R.withTeam(signed,team);
assert.equal(E.ledger(signed).balance,E.ledger(c).balance-offer.fee);
assert.equal(signedTeam.players.length,team.players.length+1);
assert.equal(signedTeam.players.find(p=>p.id===id).specialOrigin,"market");
assert.equal(new Set(signedTeam.players.map(p=>p.shirtNumber)).size,signedTeam.players.length);
L.validate(signedTeam,signed.lineup);
assert.equal(R.marketLegend(signed,players,team),null);
assert.throws(()=>sign(signed));
const reloaded=C.read({getItem:()=>C.encode([signed])})[0];
assert.strictEqual(P.recallLegends(reloaded,team),reloaded);
assert.equal(E.ledger(reloaded).balance,E.ledger(signed).balance);
assert.equal(R.marketLegend(reloaded,players,team),null);
assert.equal(R.withTeam(reloaded,team).players.find(p=>p.id===id).id,id);
const stored=R.returnToCards(signed,team,id);
assert(!R.withTeam(stored,team).players.some(p=>p.id===id));
assert(R.withTeam(R.register(stored,players,team,id),team).players.some(p=>p.id===id));
for(const [ovr,price] of [[63,280],[68,380],[71,600],[80,1250],[84,1750],[85,1875],[90,5000],[99,9500]])assert.equal(P.salePrice({overall:ovr}),price);
const draw=P.open({...initial,welcomeBundle:1},players,"standard",()=>0),sold=P.sell(draw.next,players,draw.record.cardId);
const legacy=n=>n>=90?1000+(n-90)*100:n>=80?400+(n-80)*20:n>=70?220+(n-70)*10:n>=60?120+(n-60)*5:60+Math.max(0,n-50)*5;
const {priceVersion,...record}=sold.record;
const old={...sold.next,cardSales:[{...record,ep:legacy(record.overall)}]};
assert.equal(P.saleIncome(old),legacy(record.overall));
assert.equal(P.saleIncome(sold.next),P.salePrice(draw.player));
assert.equal(E.ledger(C.read({getItem:()=>C.encode([old])})[0]).balance,E.ledger(old).balance);
assert.throws(()=>P.sell(sold.next,players,draw.record.cardId));
for(const k of P.EP_PACKS.filter(k=>!k.box)){
 const groups=P.eligible(players,[],k.id),weighted=groups.reduce((n,g)=>n+g.weight*g.players.reduce((v,p)=>v+P.salePrice(p),0)/g.players.length,0)/groups.reduce((n,g)=>n+g.weight,0);
 console.log(k.id,"resale average",weighted.toFixed(1),"cost",k.ep);
 assert(weighted<k.ep);
}
console.log("Legend market:",count,"/ 10000; prices, saved careers, budgets, non-duplicate purchases and resale passed");

// A market signing and later independent pack acquisition of the same
// player must not look like a second signable player or consume that copy.
const packId="legendary",groups=P.eligible(players,[],packId),total=groups.reduce((n,g)=>n+g.weight,0);
let offset=0,rolls;
for(const g of groups){
 const i=g.players.findIndex(p=>p.id===id);
 if(i>=0){rolls=[(offset+g.weight/2)/total,(i+0.5)/g.players.length];break;}
 offset+=g.weight;
}
assert(rolls,"same legend available in pack");
const duplicate=P.open({...signed,welcomeBundle:1},players,packId,()=>rolls.shift());
assert.equal(duplicate.player.id,id);
assert(P.marketInSquad(duplicate.next,id));
assert.equal(P.cardCopies(duplicate.next).find(x=>x.cardId===duplicate.record.cardId).state,"storage");
assert.throws(()=>R.register(duplicate.next,players,team,id));
const url=new URL("https://example.test/");
const view=P.view(duplicate.next,players,url,{surface:"collection",collectionMode:"owned",reveal:{playerId:id,cardId:duplicate.record.cardId,detail:true,phase:"revealed"}});
assert(view.includes("등록 · 보관 1장"));
assert(view.includes('data-pack-tactics="'+id+'"'));
assert(!view.includes('data-pack-register="'+id+'"'));
const resale=P.sell(duplicate.next,players,duplicate.record.cardId);
assert(R.withTeam(resale.next,team).players.some(p=>p.id===id));
assert.equal(E.ledger(resale.next).balance,E.ledger(duplicate.next).balance+P.salePrice(duplicate.player));
assert(P.marketInSquad(resale.next,id));
assert(!P.marketInSquad(R.returnToCards(resale.next,team,id),id));
console.log("Market signing + pack duplicate: labels, tactics link, registration block, sale and squad preservation PASS");

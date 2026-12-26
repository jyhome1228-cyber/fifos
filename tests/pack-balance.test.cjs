"use strict";
// Run with node tests/pack-balance.test.cjs
const assert=require("node:assert/strict");
require("../data/player-profiles.js");
for(const name of ["engine","lineup","discipline","fitness","growth","enhancement","player-packs","roster"])require("../game/"+name+".js");
const C=FIFOSCore,P=FIFOSPlayerPacks,R=FIFOSRoster,E=FIFOSEnhancement;
const leagues=C.world(C.FILES.map(file=>FORZAPlayerProfiles.enrichLeague(require("../data/"+file+".json"))));
const legends=P.validate(require("../data/special-players.json"));
const cards=P.catalog(legends,leagues),byId=new Map(cards.map(p=>[p.id,p]));
const team=leagues[0].teams[0],career={...C.createCareer("선수팩 검수",leagues[0],team.id,"balance-test"),welcomeBundle:1};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+" != "+b);
const role=p=>p.position==="GK"?"GK":["CB","LB","RB","LWB","RWB","DF","SW"].includes(p.position)?"DF":p.position.endsWith("M")?"MF":"FW";
const defensive=p=>["GK","DF"].includes(role(p));
const original=new Set(legends.map(p=>p.id)),source=new Map();
for(const t of leagues.flatMap(l=>l.teams)){
 for(const p of t.players)source.set("PACK-"+p.id,p);
 for(const pack of P.PACKS){
  const pool=t.players.filter(p=>Math.floor(p.overall/10)*10===Number(pack.name));
  for(const p of [pool[0],pool.find(defensive),pool.find(p=>!defensive(p))])if(p)original.add("PACK-"+p.id);
  for(const group of new Set(pool.map(role))){
   if(group!=="GK")assert.ok(pool.some(p=>role(p)===group&&byId.has("PACK-"+p.id)),t.id+" "+group);
  }
 }
}
assert.equal(cards.length,byId.size);
assert.equal(original.size,779);
for(const id of original)assert.ok(byId.has(id),id);
const slots=new Set();
for(const p of cards.slice(legends.length)){
 const player=source.get(p.id);
 assert.ok(player,p.id);
 for(const field of ["nameKo","position","overall","birthDate","preferredFoot","nationality","heightCm","weightKg","stats"]){
  assert.ok(player[field],p.id+" missing "+field);
  assert.deepEqual(p[field],player[field]);
 }
 assert.equal(p.collection,"base"+10*Math.floor(p.overall/10));
 assert.equal(p.face.path,player.portrait.path);
 assert.equal(p.face.x,player.portrait.column*50);
 assert.equal(p.face.y,player.portrait.row*50);
 const slot=[p.face.path,p.face.x,p.face.y].join("|");
 assert.ok(!slots.has(slot),slot);
 slots.add(slot);
}
for(const pack of [...P.PACKS,...P.EP_PACKS].filter(k=>!k.box)){
 const groups=P.eligible(cards,[],pack.id),rates=P.cardOdds(cards,[],pack.id);
 const playerRates=new Map(rates.map(r=>[r.id,r.probability]));
 assert.equal(playerRates.size,cards.length);
 const byPosition=Object.fromEntries(P.positionOdds(groups).map(r=>[r.id,r.probability]));
 const actual={GK:0,DF:0,MF:0,FW:0};
 let legend=0;
 for(const r of rates){
  const p=byId.get(r.id);
  actual[role(p)]+=r.probability;
  if(P.isLegend(p))legend+=r.probability;
  if(pack.group&&(pack.group==="defence")!==defensive(p))assert.equal(r.probability,0);
 }
 close(legend,pack.chance);
 close(Object.values(actual).reduce((a,b)=>a+b),100);
 for(const key in actual)close(actual[key],byPosition[key]);
 const weights=pack.group==="attack"?[0,0,30,25]:pack.group==="defence"?[10,35,0,0]:[10,35,30,25];
 const sum=weights.reduce((a,b)=>a+b);
 const tiers=pack.ep?[50,34,13,3]:P.PACKS.map(k=>k===pack?100:0);
 for(const [i,k] of P.PACKS.entries()){
  const regular=groups.filter(g=>g.id==="base"+k.name);
  Object.keys(actual).forEach((key,j)=>{
   const g=regular.find(g=>g.position===key);
   close(g?.weight||0,(100-pack.chance)*tiers[i]/100*weights[j]/sum);
  });
 }
 // Drive both RNG calls at every group's midpoint and at the last player.
 const total=groups.reduce((s,g)=>s+g.weight,0);
 let start=0;
 for(const g of groups){
  for(const p of g.players)close(playerRates.get(p.id),100*g.weight/total/g.players.length);
  const rolls=[(start+g.weight/2)/total,1-Number.EPSILON];
  const opened=P.open(career,cards,pack.id,()=>rolls.shift());
  assert.equal(opened.player.id,g.players.at(-1).id);
  assert.equal(opened.record.cost,0);
  assert.equal(E.ledger(opened.next).balance,1000);
  start+=g.weight;
 }
 console.log(pack.id,"GK",actual.GK.toFixed(2),"legend",legend.toFixed(2));
}
// A registered, enhanced card from the previous catalog must survive save/reload.
const old=cards.filter(p=>original.has(p.id));
const selected=old.find(p=>p.position==="GK"&&p.collection==="base70"&&!team.players.some(q=>"PACK-"+q.id===p.id));
const record={playerId:selected.id,cardId:"card-1",packId:"premium",matchKey:"welcome/premium/1",cost:0,priceVersion:2,openedAt:"2026-12-25T00:00:00Z"};
const saved={...career,specialPacks:{version:1,spent:0,owned:[selected.id],history:[record]}};
const registered=R.register(saved,old,team,selected.id);
const enhanced={...registered,enhancement:{history:[{id:selected.id,from:0,cost:100,success:true}]}};
const storage={getItem(){return this.data},setItem(k,v){this.data=v}};
C.write(storage,enhanced);
const [loaded]=C.read(storage);
R.setCatalog(cards);
assert.deepEqual(P.ledger(loaded,cards),P.ledger(enhanced,old));
assert.equal(P.cardCopies(loaded)[0].state,"registered");
assert.equal(E.ledger(loaded).levels.get(selected.id),1);
assert.equal(R.withTeam(loaded,team).players.find(p=>p.id===selected.id).overall,selected.overall+1);
assert.deepEqual(loaded.lineup,enhanced.lineup);
console.log("PASS",cards.length,"cards,",original.size,"legacy IDs, position rates, registered player and enhancement");

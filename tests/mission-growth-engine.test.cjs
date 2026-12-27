"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","player-packs","enhancement","growth","roster","mindset","onboarding-missions"])require("../game/"+m+".js");
test("seven completed engine fixtures award 3/5/7-tier growth and enable first allocation mission",()=>{
 const C=FIFOSCore,G=FIFOSGrowth,V=FIFOSLive,M=FIFOSOnboardingMissions;
 const l=C.world([require("../data/england-division-4.json")])[0],original=l.teams[0],ids=original.startingXI.slice(0,3),tiers=[69,70,90],needs=[3,5,7];
 // Controlled roster uses production players and formation, with three test OVR boundaries.
 const own={...original,players:original.players.map(p=>ids.includes(p.id)?{...p,overall:tiers[ids.indexOf(p.id)]}:p)},league={...l,teams:[own,...l.teams.slice(1)]};
 G.configureTraits([league],()=>null);
 let c=C.createCareer("QA Coach",league,own.id,"onboarding-engine");
 c.talents={version:1,players:{},baseline:{}};
 const store={v:null,getItem(){return this.v},setItem(k,v){this.v=v}};C.write(store,c);
 for(let i=1;i<=7;i++){
  // Isolate player growth from random injury/suspension in this boundary regression.
  const ready={...c,fitness:{},discipline:{},lineup:FIFOSLineup.defaultPlan(own)};
  C.update(store,c,ready);c=ready;
  const s=V.create(c,league,"balanced",true);V.finish(s);
  const next=V.forStorage(s);C.update(store,c,next);c=C.read(store)[0];
  for(let j=0;j<3;j++){const g=G.info(c,ids[j]);assert.equal(g.appearances,i);assert.equal(g.growthMatches,i);assert.equal(g.need,needs[j]);assert.equal(g.earned,Math.floor(i/needs[j]));}
  console.log("round",i,ids.map(id=>{const g=G.info(c,id);return [g.played,g.need,g.earned]}));
 }
 assert.equal(M.facts(c).match,true);assert.equal(M.facts(c).growth,false);
 const id=ids[0],key=Object.keys(own.players.find(p=>p.id===id).stats).find(k=>G.KEYS.includes(k));const next=G.spend(c,own,id,key);
 C.updateGrowth(store,c,next);c=C.read(store)[0];
 assert.equal(M.facts(c).growth,true);assert.equal(G.info(c,id).spent,1);
});

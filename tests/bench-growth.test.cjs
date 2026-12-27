"use strict";
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","player-packs","enhancement","growth","roster","mindset"])
 require("../game/"+m+".js");
const C=FIFOSCore,L=FIFOSLineup,V=FIFOSLive;
const league=C.world([require("../data/england-division-4.json")])[0],club=league.teams[0];
function setup(league,i){
 const staged={...league,teams:league.teams.slice(0,2)};
 const career=C.createCareer("후보 성장",staged,club.id,"growth-"+i);
 career.fixtures=career.fixtures.filter(f=>f.round===1);
 return {staged,career};
}
const G=FIFOSGrowth;
for(const quick of [false,true]){
const {career,staged}=setup(league,quick?1:0);
const s=V.create(career,staged,"balanced",quick),bench=s.plan.bench.slice(),xi=s.plan.ids.slice();
if(!quick){s.minute=45;s.paused=true;const index=L.slots(s.plan.formation).findIndex(sl=>L.fit(s.team.players.find(p=>p.id===bench[0]),sl.position)>0);V.substitute(s,index,bench[0]);}
V.finish(s);
const saved=V.forStorage(s),counts=G.matchCredits(saved),actual=G.appearances(saved);
assert.deepEqual(Object.keys(counts).sort(),[...bench,...xi].sort());
assert.ok(Object.values(counts).every(n=>n===1));
const actualRows=new Set(FIFOSRatings.rows(s.fixture.report,s.ownHome?'home':'away').filter(r=>r.minutes>0).map(r=>r.id));
assert.deepEqual(Object.keys(actual).sort(),[...actualRows].sort());
for(const id of bench.filter(id=>!actualRows.has(id))){assert.equal(G.info(saved,id).appearances,0);assert.equal(G.info(saved,id).growthMatches,1);}
const id=bench.at(-1),n=G.required(id,1);
const c={...saved,seasonCarry:{appearances:{[id]:n-1}}},store={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
C.write(store,c);const old=C.read(store)[0],p=club.players.find(p=>p.id===id),key=Object.keys(p.stats).find(k=>G.KEYS.includes(k)&&p.stats[k]<109);
const next=G.spend(old,club,id,key);C.updateGrowth(store,old,next);
const restored=C.read(store)[0];assert.equal(G.info(restored,id).points,0);assert.equal(G.apply(restored,p).stats[key],p.stats[key]+1);
console.log({quick,bench:bench.length,participants:Object.keys(counts).length,spent:key,id,n});
}
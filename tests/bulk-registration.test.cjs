"use strict";
const assert=require("node:assert/strict"),{test}=require("node:test");
for(const name of ["engine","lineup","discipline","fitness","growth","enhancement","player-packs","roster"])require("../game/"+name+".js");
const C=FIFOSCore,P=FIFOSPlayerPacks,R=FIFOSRoster,L=FIFOSLineup;
const league=C.world([require("../data/england-division-1.json")])[0],team=league.teams[0],players=P.validate(require("../data/special-players.json"));
const initial=C.createCareer("일괄등록 QA",league,team.id,"bulk-register");
function stored(n){
 let c={...initial,legacyWinTickets:100};
 const pools=P.eligible(players,[],"standard"),total=pools.reduce((sum,p)=>sum+p.weight,0),pool=pools.find(p=>p.players.length>=n),start=pools.slice(0,pools.indexOf(pool)).reduce((sum,p)=>sum+p.weight,0),ids=[];
 for(let i=0;i<n;i++){const rolls=[(start+pool.weight/2)/total,(i+.5)/pool.players.length],open=P.open(c,players,"standard",()=>rolls.shift());c=open.next;ids.push(open.player.id);}
 return {c,ids};
}
test("10 distinct stored cards register together, preserving the existing lineup and ownership",()=>{
 const {c,ids}=stored(10),before=L.defaultPlan(team),after=R.registerMany(c,players,team,ids),own=R.withTeam(after,team);
 assert.equal(new Set(ids).size,10);assert.equal(after.recruits.length,10);assert.deepEqual(after.lineup,before);assert.equal(own.players.length,team.players.length+10);assert.equal(new Set(own.players.map(p=>p.shirtNumber)).size,own.players.length);assert.equal(P.cardCopies(after).filter(x=>x.state==="registered").length,10);assert.deepEqual(after.specialPacks,c.specialPacks);assert.equal(R.recruits(c).length,0);
});
test("mixed reserve archive and pack registration, no partial save for invalid selection",()=>{
 const {c,ids}=stored(2),reserve=team.players.find(p=>!L.defaultPlan(team).ids.includes(p.id)&&!L.defaultPlan(team).bench.includes(p.id)&&p.position!=="GK"),archived=R.returnToCards(c,team,reserve.id),before=JSON.stringify(archived);
 assert.throws(()=>R.registerMany(archived,players,team,[ids[0],"not-owned"]));assert.equal(JSON.stringify(archived),before);
 assert.throws(()=>R.registerMany(c,players,team,[ids[0],ids[0]]));assert.throws(()=>R.registerMany(c,players,team,Array(11).fill(ids[0])));
 const after=R.registerMany(archived,players,team,[reserve.id,...ids]);assert.ok(R.withTeam(after,team).players.some(p=>p.id===reserve.id));assert.equal(R.clubCards(after).length,0);assert.deepEqual(after.lineup,archived.lineup);
});
test("transfer raise approved or rejected with a counter offer according to club limit",()=>{
 const p=team.players.find(p=>p.position!=="GK"),buyer=league.teams[1],m=limit=>({...initial,market:{week:1,offers:{[p.id]:{buyer:buyer.id,fee:1000,limit,until:3}}}});
 const approved=R.trade(m(15),league,p.id,"15").market.offers[p.id],counter=R.trade(m(5),league,p.id,"15").market.offers[p.id];
 assert.equal(approved.fee,1150);assert.equal(approved.counter,false);assert.equal(counter.fee,1050);assert.equal(counter.counter,true);assert.ok(approved.final&&counter.final);
});

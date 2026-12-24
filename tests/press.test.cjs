for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","spatial-engine","match","live","enhancement","growth","roster"])require("../game/"+name+".js");
// Run from the repository root. Same fixtures for live and background games.
const assert=require("node:assert/strict");
const C=FIFOSCore,L=FIFOSLineup;
const leagues=C.world(C.FILES.map(name=>require("../data/"+name+".json"))).filter(l=>l.ready);
require("../game/mindset");require("../game/press");require("../game/finance");require("../game/club-desk");
const R=FIFOSRoster,A=FIFOSAI,P=LeaguePress;
for(const l of leagues){
 const t=l.teams[0],p=t.players[0],base=C.createCareer("Coach",l,t.id,"media"),ids=l.teams.flatMap(x=>x.players.map(y=>y.id)).sort();
 let c=base,starts=0;
 for(let round=1;round<2*l.teams.length-2;round++){
  const f={round,home:t.id,away:l.teams[1].id,homeGoals:2,awayGoals:0},key="league"+round;
  c=P.settle({...c,matchRewards:{...c.matchRewards,[key]:{ticket:1}}},l,f,key,false);
  assert.equal(P.settle(c,l,f,key,false),c);
  if(round===1){
   const a=P.answer(c,key,0,t),b=P.answer(c,key,2,t);
   assert.ok(a.fans<b.fans);
   assert.ok(FIFOSMindset.info(a,p).morale>FIFOSMindset.info(b,p).morale);
   assert.throws(()=>P.answer(a,key,1,t));c=a;
  }
  const d=c.leagueDeals?.at(-1);
  if(d?.round!==round)continue;
  const world=R.withLeague(c,l),buyer=world.teams.find(x=>x.id===d.buyer),seller=world.teams.find(x=>x.id===d.seller);
  assert.deepEqual(world.teams.flatMap(x=>x.players.map(y=>y.id)).sort(),ids);
  assert.equal(new Set(buyer.players.map(x=>x.shirtNumber)).size,buyer.players.length);
  assert.ok(buyer.startingXI.includes(d.player.id));
  A.prepare(seller,c);
  assert.equal(new Set(seller.startingXI).size,11);assert.ok(seller.startingXI.every(id=>seller.players.some(p=>p.id===id)));
  if(A.prepare(buyer,c).plan.ids.includes(d.player.id))starts++;
 }
 assert.ok(starts>0);console.log(l.id,c.leagueDeals.length,starts);
}

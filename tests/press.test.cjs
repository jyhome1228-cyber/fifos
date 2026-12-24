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
// Exercise story choice, archived responses, and identical results without repeating prompts.
{
 const l=leagues[0],t=l.teams[0],other=l.teams[1],p=t.players[1];
 const c=C.createCareer("Press",l,t.id,"qa");
 function report(s,n,extra={}){
  const f={home:t.id,away:other.id,round:n,homeGoals:0,awayGoals:0,...extra};
  return P.settle({...s,matchRewards:{...s.matchRewards,[n]:{ticket:1}}},l,f,String(n),false);
 }
 let next=c;
 for(let n=1;n<=12;n++){
  const prev=next.press?.[0]?.qa;next=report(next,n);
  const q=next.press[0].qa;
  assert.notEqual(q.question,prev?.question);
  assert.equal(new Set(q.options.map(x=>x[0])).size,3);
 }
 const offer={buyer:other.id,fee:1280,until:4};
 const bid=report({...c,market:{offers:{[p.id]:offer}}},1);
 const h=bid.press[0];assert.ok(h.qa.question.includes(p.nameKo));assert.ok(h.qa.context.includes("1,280"));
 const saved=JSON.parse(JSON.stringify(bid));
 const result=P.answer(saved,h.key,1,t);
 assert.equal(result.fans,h.fans+h.qa.options[1][2]);
 assert.equal(result.press[0].qa.options[1][0],h.qa.options[1][0]);
 assert.notEqual(report(result,2).press[0].qa.id,"offer");
 assert.equal(report({...c,signings:[{player:other.players[2],seller:other.id}]},1).press[0].qa.id,"buy");
 assert.equal(report({...c,sales:[{player:p,buyer:other.id}]},1).press[0].qa.id,"sale");
 const rated={ratings:{home:[[p.id,"ST",90,9,2,0,4,3,0,0,0,0,false]]}};
 assert.equal(report(c,1,{homeGoals:2,report:rated}).press[0].qa.id,"goals");
 assert.equal(report(c,1,{awayGoals:1,report:{timeline:[{side:"away",type:"goal",minute:89}]}}).press[0].qa.id,"concede");
}

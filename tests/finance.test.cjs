for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","spatial-engine","match","live","enhancement","growth","roster"])require("../game/"+name+".js");
// Run from the repository root. Same fixtures for live and background games.
const assert=require("node:assert/strict");
const C=FIFOSCore,L=FIFOSLineup;
const leagues=C.world(C.FILES.map(name=>require("../data/"+name+".json"))).filter(l=>l.ready);
for(const n of ["mindset","club-desk","finance","player-packs"])require("../game/"+n+".js");
const F=ClubFinance,E=FIFOSEnhancement,P=FIFOSPlayerPacks;
const sponsors=require("../data/brand-asset-catalog.json").sponsors;
assert.deepEqual(F.partners.map(p=>p.name),sponsors.map(p=>p.name));
const simulate=process.env.FINANCE_AI==="1";
let runs=0;
for(const l of leagues){
 const nets=[];
 for(const t of l.teams){
  const initial=C.createCareer("Coach",l,t.id,"budget"+t.id);
  let c=F.sign(initial,"SP005");
  assert.throws(()=>F.sign(c,"SP002"));
  const fixtures=c.fixtures.filter(f=>[f.home,f.away].includes(t.id));
  let salaries=0;
  for(const f of fixtures){
   const home=l.teams.find(q=>q.id===f.home),away=l.teams.find(q=>q.id===f.away);
   const r=simulate?FIFOSAI.run(home,away,{...initial,clubId:"cpu"},f,L.defaultPlan(home),"balanced",{},[],false).result:{homeGoals:home.id===t.id?0:1,awayGoals:home.id===t.id?1:0};
   runs++;
   const game={...f,homeGoals:r.homeGoals,awayGoals:r.awayGoals},key=[c.season,"league",f.id??f.round,f.home,f.away].join("|");
   c={...c,fixtures:c.fixtures.map(x=>x===f?game:x)};
   c=F.post(c,game,key,t,l,false);
   assert.equal(F.post(c,game,key,t,l,false),c);
   const row=c.finances[key];assert.equal(row.gate>0,f.home===t.id);
   salaries+=row.wages;
  }
  assert.equal(salaries,F.payroll(c,t).annual);
  const xp=Object.values(c.finances).reduce((n,x)=>n+x.xp,0);
  assert.equal(xp,Math.floor(fixtures.length/3));
  const net=E.ledger(c).balance-1000;
  const noSponsor=net-c.sponsorIncome-Object.values(c.finances).reduce((n,x)=>n+x.sponsor,0);
  assert.ok(noSponsor>0);
  nets.push(noSponsor);
  assert.ok(P.managerProgress(c).level>=P.managerProgress({...c,finances:{}}).level);
  const cup=F.post(c,{home:t.id,away:"other",homeGoals:1,awayGoals:1},"cup",t,l,true);
  assert.equal(cup.finances.cup.wages,0);
 }
 console.log(l.id,nets.length,Math.min(...nets),Math.round(nets.reduce((x,y)=>x+y)/nets.length),Math.max(...nets));
}
console.log("matches",runs);

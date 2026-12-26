"use strict";
// Regression with registered, unmodified cards, alternating home/away,
// a promoted club's baseline squad, and the same engine used by the broadcast.
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","player-packs","enhancement","growth","roster","mindset"])
 require("../game/"+m+".js");
const C=FIFOSCore,L=FIFOSLineup,A=FIFOSAI,P=FIFOSPlayerPacks,R=FIFOSRoster,V=FIFOSLive;
const leagues=[3,1].map(n=>C.world([require("../data/england-division-"+n+".json")])[0]);
const club=C.world([require("../data/england-division-4.json")])[0].teams.find(t=>t.id==="ENG4-B");
// Use the actual pack + registration path, with fixed random rolls solely
// in this isolated QA career to obtain the same 97 card on every run.
const catalog=P.catalog(P.validate(require("../data/special-players.json")),leagues);
R.setCatalog(catalog);
const legend=catalog.find(p=>p.id==="ELEVOS-BALLON-005");
assert.equal(legend.overall,97);
function setup(league,i,target){
 const opponent=league.teams[i%league.teams.length],home=i%2===0?club:opponent,away=i%2===0?opponent:club;
 const staged={...league,teams:[club,opponent]},fixture={round:1,home:home.id,away:away.id};
 let career={...C.createCareer("밸런스 QA",staged,club.id,"elite-live-"+i),welcomeBundle:1};
 career={...career,fixtures:[FIFOSReferees.attach(career,fixture)]};
 let team=club,plan=L.defaultPlan(club),slot=L.slots(plan.formation).findIndex(s=>s.position==="ST");
 if(target){
  const groups=P.eligible(catalog,[],"legendary"),index=groups.findIndex(g=>g.players.some(p=>p.id===target.id)),group=groups[index];
  assert.ok(group);
  const sum=groups.reduce((s,g)=>s+g.weight,0),rolls=[(groups.slice(0,index).reduce((s,g)=>s+g.weight,0)+group.weight/2)/sum,(group.players.findIndex(p=>p.id===target.id)+.5)/group.players.length];
  const draw=P.open(career,catalog,"legendary",()=>rolls.shift());assert.equal(draw.player.id,target.id);
  career=R.register(draw.next,catalog,club,target.id);
  team=R.withTeam(career,club);
  plan=L.assign(team,plan,slot,target.id);
  const registered=team.players.find(p=>p.id===target.id);
  assert.deepEqual(registered.stats,target.stats);
  assert.equal(registered.overall,target.overall);
 }
 career={...career,lineup:plan};
 return {career,staged,home:home.id===club.id?team:home,away:away.id===club.id?team:away,plan,side:home.id===club.id?"home":"away",fixture:career.fixtures[0],id:plan.ids[slot]};
}
function sample(league,target){
 const count=24;let goals=0,teamGoals=0,conceded=0,high5=0,shots=0,one=0,oneGoal=0;
 for(let i=0;i<count;i++){
  const s=setup(league,i,target),{result}=A.run(s.home,s.away,s.career,s.fixture,s.plan,"balanced",{},[],false);
  assert.equal(result.report.engine,"spatial-v1");
  const events=result.report.timeline.filter(e=>e.side===s.side),ownShots=events.filter(e=>e.playerId===s.id);
  const n=ownShots.filter(e=>e.type==="goal").length;
  goals+=n;high5+=n>=5?1:0;shots+=ownShots.length;
  teamGoals+=events.filter(e=>e.type==="goal").length;conceded+=s.side==="home"?result.awayGoals:result.homeGoals;
  one+=ownShots.filter(e=>e.chance==="one-on-one").length;
  oneGoal+=ownShots.filter(e=>e.chance==="one-on-one"&&e.type==="goal").length;
 }
 return {goals:goals/count,teamGoals:teamGoals/count,conceded:conceded/count,shots:shots/count,high5,one,oneGoal};
}
const regular3=sample(leagues[0],null),legend3=sample(leagues[0],legend),regular1=sample(leagues[1],null),legend1=sample(leagues[1],legend);
console.log("Registered 97, mixed home/away, 24 fixtures each",{regular3,legend3,regular1,legend1});
assert.ok(legend3.goals>regular3.goals*1.5&&legend1.goals>regular1.goals*1.5,"elite striker should remain distinctly better");
assert.ok(legend3.goals<3.4&&legend3.high5<=4&&legend1.high5<=4,"five-goal performances should be exceptional");
assert.ok(legend1.goals<legend3.goals&&legend1.conceded>legend3.conceded,"higher-tier opponents must offer a real challenge");
// Run the production broadcast, quick result and save paths for each tier.
for(const league of leagues){
 const s=setup(league,1,legend),full=V.create(s.career,s.staged,"balanced"),quick=V.create(s.career,s.staged,"balanced",true);
 assert.equal(full.frames.length,90);assert.equal(quick.frames.length,0);
 assert.equal(full.fixture.homeGoals,quick.fixture.homeGoals);assert.equal(full.fixture.awayGoals,quick.fixture.awayGoals);
 assert.deepEqual(full.fixture.report.timeline,quick.fixture.report.timeline);
 assert.ok(FIFOSRatings.rows(full.fixture.report,s.side).some(row=>row.id===legend.id&&row.minutes>0));
 V.finish(full);const saved=V.forStorage(full),store={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
 C.write(store,s.career);C.update(store,s.career,saved);
 const restored=C.read(store)[0];
 assert.equal(restored.round,2);assert.equal(restored.recruits[0].overall,97);
 assert.deepEqual(restored.recruits[0].stats,legend.stats);
 assert.equal(restored.fixtures[0].homeGoals,full.fixture.homeGoals);
 assert.equal(restored.fixtures[0].awayGoals,full.fixture.awayGoals);
 console.log("Broadcast/quick/save parity",league.id,full.fixture.homeGoals,full.fixture.awayGoals);
}

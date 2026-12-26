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
const catalog=P.catalog(P.validate(require("../data/special-players.json")),[...leagues,...C.world([require("../data/germany-division-1.json")])]);
R.setCatalog(catalog);
const legend=catalog.find(p=>p.id==="ELEVOS-BALLON-005");
assert.equal(legend.overall,97);
const winger=catalog.find(p=>p.id==="PACK-GER1-A-16");
assert.equal(winger.overall,88);
function setup(league,i,target,addWinger=false){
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
 if(addWinger){
  const groups=P.eligible(catalog,[],"legendary"),index=groups.findIndex(g=>g.players.some(p=>p.id===winger.id)),group=groups[index];
  assert.ok(group,"88 winger in 80 pack");
  const sum=groups.reduce((n,g)=>n+g.weight,0),rolls=[(groups.slice(0,index).reduce((n,g)=>n+g.weight,0)+group.weight/2)/sum,(group.players.findIndex(p=>p.id===winger.id)+.5)/group.players.length];
  const draw=P.open(career,catalog,"legendary",()=>rolls.shift());assert.equal(draw.player.id,winger.id);
  career=R.register(draw.next,catalog,club,winger.id);
  team=R.withTeam(career,club);
  const lw=L.slots(plan.formation).findIndex(s=>s.position==="LW");assert.ok(lw>=0);
  plan=L.assign(team,plan,lw,winger.id);
  assert.deepEqual(team.players.find(p=>p.id===winger.id).stats,winger.stats);
 }
 career={...career,lineup:plan};
 return {career,staged,home:home.id===club.id?team:home,away:away.id===club.id?team:away,plan,side:home.id===club.id?"home":"away",fixture:career.fixtures[0],id:plan.ids[slot]};
}
function sample(league,target,addWinger=false){
 const count=24;let goals=0,teamGoals=0,conceded=0,high5=0,shots=0,one=0,oneGoal=0,otherGoals=0,mixed=0,otherMatches=0,scorers=new Set(),assists=0,uniqueOthers=new Set();
 for(let i=0;i<count;i++){
  const s=setup(league,i,target,addWinger),{result}=A.run(s.home,s.away,s.career,s.fixture,s.plan,"balanced",{},[],false);
  assert.equal(result.report.engine,"spatial-v1");
  const events=result.report.timeline.filter(e=>e.side===s.side),ownShots=events.filter(e=>e.playerId===s.id);
  const n=ownShots.filter(e=>e.type==="goal").length;
  goals+=n;high5+=n>=5?1:0;shots+=ownShots.length;
  const goalEvents=events.filter(e=>e.type==="goal");
  const others=goalEvents.filter(e=>e.playerId!==s.id);
  otherGoals+=others.length;otherMatches+=others.length>0?1:0;mixed+=others.length>0&&n>0?1:0;assists+=others.filter(e=>e.assistId===s.id).length;
  for(const e of goalEvents)scorers.add(e.playerId);
  for(const e of others)uniqueOthers.add(e.playerId);
  teamGoals+=goalEvents.length;conceded+=s.side==="home"?result.awayGoals:result.homeGoals;
  one+=ownShots.filter(e=>e.chance==="one-on-one").length;
  oneGoal+=ownShots.filter(e=>e.chance==="one-on-one"&&e.type==="goal").length;
 }
 return {goals:goals/count,teamGoals:teamGoals/count,conceded:conceded/count,shots:shots/count,high5,one,oneGoal,otherGoals:otherGoals/count,otherMatches,mixed,uniqueScorers:scorers.size,uniqueOthers:uniqueOthers.size,assists,share:goals/Math.max(1,teamGoals)};
}
const regular3=sample(leagues[0],null),legend3=sample(leagues[0],legend),regular1=sample(leagues[1],null),legend1=sample(leagues[1],legend);
const duo3=sample(leagues[0],legend,true),duo1=sample(leagues[1],legend,true);
console.log("Registered 97, with and without 88 LW, mixed home/away, 24 fixtures each",{regular3,legend3,regular1,legend1,duo3,duo1});
assert.ok(legend3.goals>regular3.goals*1.5&&legend1.goals>regular1.goals*1.5,"elite striker should remain distinctly better");
assert.ok(legend3.goals<3.4&&legend3.high5<=4&&legend1.high5<=4,"five-goal performances should be exceptional");
assert.ok(legend1.goals<legend3.goals&&legend1.conceded>legend3.conceded,"higher-tier opponents must offer a real challenge");
assert.ok(duo3.otherMatches>=10&&duo1.otherMatches>=8,"the 88 winger and other teammates must participate in scoring across both tiers");
assert.ok(duo3.uniqueOthers>=2&&duo1.uniqueOthers>=2&&duo3.share<.85&&duo1.share<.85,"the registered legend must not monopolize the team's goals");
assert.ok(duo3.high5<=4&&duo1.high5<=4,"adding another elite attacker must not turn five-goal matches into the norm");
// Run the production broadcast, quick result and save paths for each tier.
for(const league of leagues){
 const s=setup(league,1,legend,true),full=V.create(s.career,s.staged,"balanced"),quick=V.create(s.career,s.staged,"balanced",true);
 assert.equal(full.frames.length,90);assert.equal(quick.frames.length,0);
 assert.equal(full.fixture.homeGoals,quick.fixture.homeGoals);assert.equal(full.fixture.awayGoals,quick.fixture.awayGoals);
 assert.deepEqual(full.fixture.report.timeline,quick.fixture.report.timeline);
 assert.ok(FIFOSRatings.rows(full.fixture.report,s.side).some(row=>row.id===legend.id&&row.minutes>0));
 V.finish(full);const saved=V.forStorage(full),store={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
 C.write(store,s.career);C.update(store,s.career,saved);
 const restored=C.read(store)[0];
 assert.equal(restored.round,2);assert.equal(restored.recruits[0].overall,97);
 assert.deepEqual(restored.recruits[0].stats,legend.stats);
 assert.deepEqual(restored.recruits.find(p=>p.id===winger.id).stats,winger.stats);
 assert.equal(restored.fixtures[0].homeGoals,full.fixture.homeGoals);
 assert.equal(restored.fixtures[0].awayGoals,full.fixture.awayGoals);
 console.log("Broadcast/quick/save parity",league.id,full.fixture.homeGoals,full.fixture.awayGoals);
}

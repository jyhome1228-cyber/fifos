"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const name of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","spatial-engine","match","live","enhancement","growth","roster"])require("../game/"+name+".js");
const {FIFOSCore:C,FIFOSGrowth:G,FIFOSLive:L,FIFOSRoster:R,FIFOSLineup:LU,FIFOSRatings:RA,FIFOSMatch:M,FIFOSAI:A,FIFOSFitness:F}=globalThis;
const league=C.world([require("../data/england-division-1.json")])[0],club=league.teams.find(t=>t.id==="ENG1-A");
const striker=club.players.find(p=>p.position==="ST"&&club.startingXI.includes(p.id)),keeper=club.players.find(p=>p.position==="GK"&&club.startingXI.includes(p.id));
const player=(team,id)=>team.players.find(p=>p.id===id);
const side=s=>s.ownHome?"home":"away";
function tickTo(s,m){while(s.minute<m){s.paused=false;L.tick(s);}return s;}
function complete(s){tickTo(s,90);assert(s.finished);const result=L.snapshot(s.fixture,90);assert.equal(result.home.goals,s.fixture.homeGoals);assert.equal(result.away.goals,s.fixture.awayGoals);assert.equal(s.frames.length,90);assert.equal(s.fixture.report.engine,"spatial-v1");return L.forStorage(s);}
function storage(){const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};}
function spatialPlayers(c,s){const own=LU.apply(R.withTeam(c,club),s.plan),opp=LU.apply(s.opponent,A.prepare(s.opponent,c).plan),home=s.ownHome?own:opp,away=s.ownHome?opp:own;
 return M.simulate(home,away,{spatial:true,seed:"growth-attribute-check",endMinute:1,homeFitness:c.fitness,awayFitness:c.fitness}).spatialState.players;}
test("real 90-minute spatial league matches: appearances, substitution, level up, spend, reload, and improved shot quality",t=>{
 const disk=storage(),counts=new Map(),credits=new Map(),matches=[];let c=C.createCareer("Coach Kim",league,club.id,"growth-live-qa-2");C.write(disk,c);
 const save=s=>{const next=complete(s),rows=RA.rows(s.fixture.report,side(s));const actual=new Set(rows.filter(r=>r.minutes>0).map(r=>r.id)),eligible=new Set([...actual,...(s.fixture.report.growthBench?.ids||[])]);for(const id of actual)counts.set(id,(counts.get(id)||0)+1);for(const id of eligible)credits.set(id,(credits.get(id)||0)+1);
  C.update(disk,c,next);c=C.read(disk)[0];for(const p of club.players){const n=counts.get(p.id)||0,g=G.info(c,p.id),expected=G.progress(p.id,credits.get(p.id)||0);assert.equal(g.appearances,n,p.id);assert.equal(g.growthMatches,credits.get(p.id)||0,p.id);assert.equal(g.level,expected.level,p.id);assert.equal(g.points,expected.earned-g.spent,p.id);}
  matches.push({round:s.previous.round,result:s.fixture.homeGoals+":"+s.fixture.awayGoals,side:side(s),strikerApps:G.info(c,striker.id).appearances,level:G.info(c,striker.id).level});
 };
 const need=G.required(striker.id,1);assert(need>=5&&need<=7);
 for(let i=0;G.info(c,striker.id).growthMatches<need;i++){
  assert(i<15);
  if(!FIFOSDiscipline.blocked(c.discipline,striker.id)&&c.lineup&&!c.lineup.ids.includes(striker.id)){const n={...c,lineup:LU.defaultPlan(club)};C.update(disk,c,n);c=n;}
  const s=L.create(c,league,"balanced");if(i===0){tickTo(s,60);s.paused=true;
   const index=s.plan.ids.findIndex((id,j)=>id!==striker.id&&id!==keeper.id&&s.plan.bench.some(b=>LU.fit(player(club,b),LU.slots(s.plan.formation)[j].position)>0)&&!s.fixture.report.incidents.some(e=>e.type==="red"&&e.playerId===id&&e.minute<=60));
   assert(index>=0);const pos=LU.slots(s.plan.formation)[index].position,sub=s.plan.bench.find(b=>LU.fit(player(club,b),pos)>0),unused=s.plan.bench.find(id=>id!==sub);
   L.substitute(s,index,sub);save(s);
   const r=RA.rows(s.fixture.report,side(s)).find(x=>x.id===sub);assert(r.minutes>0&&r.minutes<=30);assert.equal(G.info(c,sub).appearances,1);assert.equal(G.info(c,unused).appearances,0);assert.equal(G.info(c,unused).growthMatches,1);t.diagnostic("substitution: "+sub+" "+r.minutes+" minutes counted once");
  }else save(s);
  assert.equal(G.info(c,striker.id).level,credits.get(striker.id)===need?2:1);assert.equal(G.info(c,striker.id).points,credits.get(striker.id)===need?1:0);
 }
 const old=player(R.withTeam(c,club),striker.id);assert.equal(old.stats.shooting,striker.stats.shooting);
 // Replay the same fixed finishing scenario either side of training.
 // Keep the persisted career ID for both replays, since the trained match is saved below.
 const scenario=career=>L.create(career,league,"balanced");
 const before=scenario(c);const trained=G.spend(c,club,striker.id,"shooting");
 assert.equal(G.info(trained,striker.id).points,0);assert.equal(G.info(trained,striker.id).level,2);
 C.update(disk,c,trained);const reload=C.read(disk)[0];const after=scenario(reload);
 assert.deepEqual(player(after.team,striker.id).stats,{...old.stats,shooting:old.stats.shooting+1});
 assert.equal(player(after.team,striker.id).overall,old.overall);
 assert.deepEqual(before.plan,after.plan);assert.equal(before.fixture.home,after.fixture.home);assert.equal(before.fixture.away,after.fixture.away);
 const shots=s=>s.fixture.report.timeline.filter(e=>e.side===side(s)&&e.playerId===striker.id&&e.restart!=="penalty");
 // e.at is the arrival time. Increased shooting can change ball speed,
 // so compare the actual release step, position and chance instead.
 function releaseStep(session,event){
  for(const frame of session.frames[event.minute-1]){
   const kick=frame.release||frame.goalContact?.release;
   if(kick?.kind==="shot"&&kick.playerId===striker.id&&kick.x===event.origin.x&&kick.y===event.origin.y)
    return frame.step-Math.round(kick.age*10);
  }
 }
 const other=shots(after);
 let pair;
 for(const a of shots(before)){
  const step=releaseStep(before,a);
  if(step==null)continue;
  const b=other.find(e=>e.minute===a.minute&&e.chance===a.chance&&e.origin.x===a.origin.x&&
   e.origin.y===a.origin.y&&releaseStep(after,e)===step);
  if(!b)continue;
  // Header quality uses physical strength. Training shooting must leave
  // that contact unchanged. Compare a finish with the foot for the gain.
  if(a.chance==="header"){
   assert.equal(b.xg,a.xg,"shooting alone must not change the same header");
   continue;
  }
  pair=[a,b];break;
 }
 assert(pair,"expected the same non-header release in the paired fixtures");
 assert.ok(pair[1].xg>pair[0].xg,"training should increase xG on the same attempt");
 t.diagnostic("same shot, minute "+pair[0].minute+": xG "+pair[0].xg.toFixed(6)+" -> "+pair[1].xg.toFixed(6)+"; shooting "+old.stats.shooting+" -> "+(old.stats.shooting+1));
 t.diagnostic("paired match score: "+before.fixture.homeGoals+":"+before.fixture.awayGoals+" -> "+after.fixture.homeGoals+":"+after.fixture.awayGoals+" (not a guaranteed win)");
 // Check every standard selectable stat against the actual spatial players for this fixture.
 const baseline=spatialPlayers(c,before),base=id=>baseline.find(p=>p.id===id);
 const fieldMap={pace:"pace",shooting:"shoot",passing:"pass",dribbling:"dribble",defending:"def",physical:"physical"};
 for(const [key,property] of Object.entries(fieldMap)){
  const branch=G.spend(c,club,striker.id,key),p=spatialPlayers(branch,before).find(p=>p.id===striker.id);assert.equal(p[property],base(striker.id)[property]+1,key);
 }
 assert(G.info(c,keeper.id).points>0);
 for(const [key,weight] of Object.entries({diving:.28,handling:.20,reflexes:.32,positioning:.20})){
  const branch=G.spend(c,club,keeper.id,key),p=spatialPlayers(branch,before).find(p=>p.id===keeper.id);assert(Math.abs(p.keeper-base(keeper.id).keeper-weight)<1e-9,key);
 }
 const kicking=G.spend(c,club,keeper.id,"kicking");assert.equal(spatialPlayers(kicking,before).find(p=>p.id===keeper.id).pass,base(keeper.id).pass+1);
 assert(F.drain(player(R.withTeam(G.spend(c,club,striker.id,"physical"),club),striker.id),{},"balanced")<F.drain(old,{},"balanced"));
 c=reload;save(after);
 while(matches.length<7)save(L.create(c,league,"balanced"));
 assert.equal(G.info(c,striker.id).level,2);assert.equal(G.info(c,striker.id).points,0);assert.equal(player(R.withTeam(c,club),striker.id).stats.shooting,old.stats.shooting+1);
 for(const threshold of [5,6,7])assert(club.players.some(p=>G.required(p.id,1)===threshold&&G.info(c,p.id).level>=2),"level up at "+threshold+" appearances");
 t.diagnostic("7 completed spatial league rounds: "+JSON.stringify(matches));
 // A late injury or suspension can carry over from the seventh match.
 // Serve it in actual rounds before testing a cup appearance.
 for(let round=0;FIFOSDiscipline.blocked(c.discipline,striker.id);round++){
  assert(round<10,"striker should become eligible again");
  t.diagnostic("Unavailable before cup: "+JSON.stringify(c.discipline[striker.id]));
  save(L.create(c,league,"balanced"));
 }
 if(!c.lineup?.ids.includes(striker.id)){
  const selected={...c,lineup:LU.defaultPlan(club)};
  C.update(disk,c,selected);c=selected;
 }
 // Cup sessions replace the temporary league fixture list. Retain previous credits,
 // then count the actual cup report only in the canonical persisted career.
 const rival=league.teams.find(t=>t.id!==club.id),cup={round:1,home:club.id,away:rival.id},previous=G.info(c,striker.id);
 const temp={...c,round:cup.round,fixtures:[cup],growthParticipationContext:G.participation(c)},cupLeague={...league,teams:[club,rival]};
 const cupSession=L.create(temp,cupLeague,"balanced");complete(cupSession);
 assert.equal(player(cupSession.team,striker.id).stats.shooting,old.stats.shooting+1);assert.equal(G.info(temp,striker.id).appearances,previous.appearances);
 const cupCareer={...c,crownCup:{season:c.season,rounds:[{round:1,fixtures:[cupSession.fixture]}]}};
 const cupRows=RA.rows(cupSession.fixture.report,"home"),played=cupRows.some(r=>r.id===striker.id&&r.minutes>0);assert(played);
 assert.equal(G.info(cupCareer,striker.id).appearances,previous.appearances+1);
 C.update(disk,c,cupCareer);assert.equal(G.info(C.read(disk)[0],striker.id).appearances,previous.appearances+1);
 t.diagnostic("completed cup match: previous league appearances + 1");
});

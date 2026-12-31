"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
for(const m of ["referees","engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","spatial-engine","live","roster","match-view"])require("../game/"+m+".js");
const league=FIFOSCore.world([require("../data/england-division-3.json")])[0];
const home=league.teams[0],away=league.teams.at(-1),S=FIFOSSpatial,D=FIFOSDiscipline;
const opts={seed:"rare-41|2026/27|1|ENG3-A|ENG3-R",endMinute:0,homeTactic:"balanced",awayTactic:"balanced",
 homeDetails:FIFOSTactics.normalize(),awayDetails:FIFOSTactics.normalize()};

test("violent conduct has one independent 1% fixture draw, retained across added time and halftime",()=>{
 const rng=FIFOSMatch.rng;
 let calls=0,roll;
 try{
  FIFOSMatch.rng=seed=>{
   if(!seed.endsWith("|violent-conduct-v1"))return rng(seed);
   calls++;
   let first=true;
   return ()=>{if(!first)return .99;first=false;return roll;};
  };
  for(const [value,selected] of [[.01,false],[.7,false],[.009999,true],[0,true]]){
   roll=value;
   const before=calls;
   const initial=S.run(home,away,opts).world;
   assert.equal(initial.conductMinute,selected?61:0);
   const extra=S.run(home,away,{...opts,seed:opts.seed+"|added|45|1",afterMinute:44,endMinute:45,addedMinute:1,previous:initial}).world;
   const second=S.run(home,away,{...opts,afterMinute:45,endMinute:46,previous:extra}).world;
   assert.equal(second.conductMinute,initial.conductMinute);
   assert.equal(calls,before+1);
  }
 }finally{FIFOSMatch.rng=rng;}
});

test("a real career match shows contact before a direct red, removes the player and applies a league ban",()=>{
 const c=FIFOSCore.createCareer("QA",league,home.id,"key");
 c.id="rare-27";
 const fixture={home:home.id,away:away.id,round:1};
 const {result,frames}=FIFOSAI.run(home,away,c,fixture,FIFOSLineup.defaultPlan(home),"balanced",{},[],true);
 const {report}=result,violent=report.incidents.filter(e=>e.violentConduct);
 assert.equal(frames.length,90);
 assert.equal(violent.length,1);
 const [e]=violent;
 assert.equal(e.type,"red");
 assert.equal(e.reason,"direct");
 assert.equal(e.games,3);
 assert.ok(e.foul&&e.at>e.contactAt&&e.challengeKind==="strike");
 const restart=report.decisions.filter(d=>d.decisionId===e.decisionId&&d.type!=="var");
 assert.equal(restart.length,1);
 assert.ok(["freekick","penalty"].includes(restart[0].type));
 assert.ok(restart[0].violentConduct&&restart[0].side!==e.side);
 const visible=FIFOSLive.snapshot(result,90);
 assert.equal(visible[e.side].red,report[e.side].red);
 assert.ok(visible[e.side].red>=1);
 const window=frames[e.minute-1],contact=window.filter(f=>f.challenge?.decisionId===e.decisionId);
 const {challenge:hit}=contact[0];
 assert.equal(hit.id,e.offenderId);
 assert.equal(hit.victim,e.victimId);
 assert.ok(hit.violentConduct&&hit.standing&&hit.fall&&!hit.slide&&!hit.pull);
 assert.equal(hit.card,"red");
 const player=(f,id)=>f.players.find(p=>p.id===id);
 const distance=f=>{
  const a=player(f,e.offenderId),b=player(f,e.victimId);
  return Math.hypot((a.x-b.x)*S.W,(a.y-b.y)*S.H);
 };
 const impact=contact.find(f=>Math.abs(f.challenge.age-.2)<1e-5);
 const recoil=contact.find(f=>Math.abs(f.challenge.age-.8)<1e-5);
 assert.ok(distance(impact)<1&&distance(recoil)>distance(impact)+.25);
 const setup=window.findIndex((f,i)=>f.restart&&i>window.indexOf(recoil));
 assert.ok(setup>0);
 assert.ok(!window.slice(setup).some(f=>player(f,e.playerId)));
 assert.ok(!frames.slice(e.minute).some(row=>row.some(f=>player(f,e.playerId))));
 const state=D.recover({},[home,away],[{...fixture,...result}],1);
 assert.equal(state[e.playerId].ban,3);
 assert.ok(D.blocked(state,e.playerId));
});

test("a cached or previously reported dismissal consumes the slot even if a segment is reloaded",()=>{
 const initial=S.run(home,away,opts).world;
 assert.ok(initial.conductMinute>0);
 const incident={violentConduct:true,minute:14,side:"home",type:"red",playerId:home.startingXI[2]};
 const segment={...opts,afterMinute:64,endMinute:65};
 const resumed=S.run(home,away,{...segment,incidents:[incident],previous:initial});
 assert.equal(resumed.world.conductMinute,0);
 assert.ok(!resumed.world.players.find(p=>p.id===incident.playerId).active);
 const replayed=S.run(home,away,{...segment,previous:resumed.world,incidents:[incident]});
 assert.deepEqual(replayed.incidents.filter(e=>e.violentConduct),[incident]);
 assert.equal(replayed.world.conductMinute,0);
});

test("contact in the box awards a penalty, subject to the same removal cap",()=>{
 const settings={...opts,seed:"rare-27|2026/27|1|ENG3-A|ENG3-R"};
 const w=S.run(home,away,settings).world;
 const p=w.players.find(q=>q.side==="home"&&q.row===1),o=w.players.find(q=>q.side==="away"&&q.row===1);
 Object.assign(p,{x:93,y:30,hold:0,vx:1.5,vy:0});
 Object.assign(o,{x:94.18,y:30,vx:-.25,vy:0});
 Object.assign(w.ball,{owner:p.id,side:p.side,x:p.x+.4,y:p.y});
 w.restart=null;
 const run=incidents=>S.run(home,away,{...settings,previous:w,incidents,afterMinute:7,endMinute:8});
 const regular=run([]);
 assert.ok(regular.incidents.some(e=>e.violentConduct&&e.playerId===o.id&&e.type==="red"));
 assert.ok(regular.decisions.some(e=>e.violentConduct&&e.type==="penalty"&&e.side===p.side));
 const full=away.startingXI.filter(id=>id!==o.id).slice(-D.MAX_REMOVALS)
  .map(playerId=>({playerId,minute:6,type:"red",side:"away"}));
 const capped=run(full);
 assert.ok(!capped.incidents.some(e=>e.violentConduct));
 assert.equal(D.counts(capped.incidents,"away").red,D.MAX_REMOVALS);
});

test("a paused substitution cannot replace either player during contact or undo a dismissal",()=>{
 const plan=FIFOSLineup.defaultPlan(home),slots=FIFOSLineup.slots(plan.formation);
 const eligible=(i,id)=>FIFOSLineup.fit(home.players.find(p=>p.id===id),slots[i].position);
 const index=slots.findIndex((s,i)=>s.position!=="GK"&&plan.bench.some(id=>eligible(i,id)));
 const id=plan.bench.find(id=>eligible(index,id));
 const red={type:"red",violentConduct:true,minute:30,playerId:plan.ids[index],victimId:away.startingXI[1],contactAt:.4,at:.5};
 const s={minute:30,paused:true,team:home,plan,subCount:0,windows:[],fixture:{report:{incidents:[red]}}};
 const sub=()=>FIFOSLive.substitute(s,index,id);
 s.spatialProgress=.4;
 assert.throws(sub,/경합 판정/);
 s.spatialProgress=.5;
 assert.throws(sub,/퇴장 선수/);
 s.spatialProgress=.49;
 [red.victimId,red.playerId]=[red.playerId,red.victimId];
 assert.throws(sub,/경합 판정/);
 assert.equal(s.subCount,0);
});

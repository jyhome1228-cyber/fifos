"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
for(const file of ["engine","lineup","discipline","fitness","enhancement","growth","player-packs","roster"])require("../game/"+file);
require("../data/player-profiles.js");
const {FIFOSCore:C,FIFOSLineup:L,FIFOSDiscipline:D,FIFOSPlayerPacks:P,FIFOSRoster:R}=globalThis;
const league=C.world([require("../data/england-division-1.json")])[0],club=league.teams[0],catalog=P.validate(require("../data/special-players.json")),base=new URL("https://example.test/");
function acquired(){const c=C.createCareer("Manager Test",league,club.id,"squad-editor-test");return P.open({...c,welcomeBundle:1},catalog,"standard",()=>0);}
test("recruit confirmation renders separately; registration never changes effective XI or bench",()=>{
 const result=acquired(),id=result.player.id,original=result.next,reveal={playerId:id,phase:"revealed",detail:true};
 const request=P.view(original,catalog,base,{surface:"collection",reveal});assert.match(request,/data-pack-register="/);assert.doesNotMatch(request,/data-pack-register-confirm=/);
 const confirm=P.view(original,catalog,base,{surface:"collection",reveal:{...reveal,confirmRegister:true}});assert.match(confirm,/선수단에 등록할까요/);assert.match(confirm,/예비 명단에 등록/);assert.match(confirm,/data-pack-register-confirm=/);assert.match(confirm,/data-pack-register-cancel=/);assert.equal(original.recruits,undefined);
 for(const previous of [original,{...original,lineup:L.defaultPlan(club)},{...original,lineup:L.defaultPlan(club),discipline:{[club.startingXI[1]]:{ban:1}}}]){
  const before=D.plan(club,previous.lineup,previous.discipline,previous.fitness),after=R.register(previous,catalog,club,id),team=R.withTeam(after,club);
  assert.equal(team.players.length,club.players.length+1);assert.deepEqual(after.lineup,before);assert.deepEqual(D.plan(team,after.lineup,after.discipline,after.fitness),before);
  assert(!after.lineup.ids.includes(id));assert(!after.lineup.bench.includes(id));assert(after.recruits.some(p=>p.id===id));
  assert.throws(()=>R.register(after,catalog,club,id),/이미/);assert.match(P.view(after,catalog,base,{surface:"collection",reveal}),/선수단 예비 명단/);
 }
});
test("selected roster player can trade starter, candidate or reserve positions without duplicates",()=>{
 const result=acquired(),id=result.player.id,c=R.register(result.next,catalog,club,id),team=R.withTeam(c,club),p=team.players.find(x=>x.id===id),plan=c.lineup;
 const valid=L.destinations(team,plan,id),slot=valid.find(v=>v.kind==="start"),bench=valid.find(v=>v.kind==="bench");assert(slot&&bench);
 let next=L.move(team,plan,id,slot.value);assert.equal(next.ids[Number(slot.value.slice(6))],id);assert(!next.bench.includes(id));assert.equal(next.bench.length,plan.bench.length);L.validate(team,next);
 next=L.move(team,plan,id,bench.value);assert.deepEqual(next.ids,plan.ids);assert(next.bench.includes(id));assert(!next.bench.includes(bench.player.id));assert.equal(next.bench.length,7);
 next=L.move(team,next,id,"reserve");assert(!next.bench.includes(id));assert.equal(next.bench.length,6);next=L.move(team,next,id,"bench:add");assert(next.bench.includes(id));assert.equal(next.bench.length,7);
 const starterIndex=plan.ids.findIndex(id=>L.destinations(team,plan,id).some(v=>v.kind==="bench")),starter=plan.ids[starterIndex],dest=L.destinations(team,plan,starter).find(v=>v.kind==="bench");next=L.move(team,plan,starter,dest.value);assert.equal(next.ids[starterIndex],dest.player.id);assert(next.bench.includes(starter));L.validate(team,next);
 assert.throws(()=>L.move(team,plan,id,"reserve"),/후보/);assert.throws(()=>L.move(team,plan,id,"bench:add"),/최대/);
 assert(!L.destinations(team,plan,id).some(v=>v.kind==="start"&&v.position==="GK")||p.position==="GK");
 assert.throws(()=>L.move(team,plan,"missing","start:1"),/선수/);
});

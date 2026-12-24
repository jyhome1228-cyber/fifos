"use strict";
const assert=require("node:assert/strict");
for(const module of ["discipline","mindset","office"])require("../game/"+module+".js");
const office=globalThis.FIFOSOffice,p={id:"F25"},team={players:[p]},xi=Array.from({length:11},(_,i)=>"s"+i);
let c={mindset:{F25:{morale:60,trust:60,satisfaction:40}}};
for(const k of ["1","2"])c=office.settle(c,c,team,k,xi);
assert.equal(c.office.active.status,"request");
for(const choice of ["challenge","explain"])assert.equal(office.answer(c,p,choice).office.active,null);
const promise=JSON.parse(JSON.stringify(office.answer(c,p,"promise")));
assert.throws(()=>office.answer(promise,p,"promise"));
for(const reason of ["injury","ban"]){
 const unavailable={...promise,discipline:{F25:{[reason]:1}}};
 assert.equal(office.settle(unavailable,promise,team,"3",xi).office.active.status,"promise");
}
for(const kept of [true,false]){
 const result=office.settle(promise,promise,team,"cup",kept?[p.id,...xi.slice(1)]:xi);
 assert.equal(result.office.active,null);
 assert.equal(result.office.history[0].title,kept?"약속 이행":"약속 불이행");
 assert.equal(result.mindset.F25.trust,kept?73:49);
 assert.equal(office.settle(result,result,team,"cup",xi),result);
}
console.log("PASS office requests, answers, injury and ban deferral, fulfilled and broken promises, replay guard");

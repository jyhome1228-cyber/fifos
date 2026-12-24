"use strict";
const assert=require("node:assert/strict");
require("../game/discipline.js");
const D=globalThis.FIFOSDiscipline,team={players:[{id:"A"},{id:"B"}]};
for(const games of [1,2,4]){
 const e={type:"injury",playerId:"A",games,minute:56};
 const cup={report:{incidents:[e,{...e,playerId:"C"}]}};
 let state=D.cupRecovery({C:{injury:2},B:{ban:1}},team,cup);
 assert.equal(state.C.injury,2);
 assert.equal(state.B.ban,1);
 assert.equal(state.A.diagnosis,D.diagnosis(e));
 for(let i=games;i>0;i--){
  assert.equal(state.A.injury,i);
  assert.equal(D.blocked(state,"A"),true);
  assert.match(D.medical(state.A),new RegExp(i+"경기 결장"));
  state=JSON.parse(JSON.stringify(state));
  state=i%2?D.recover(state,[team],[],1):D.cupRecovery(state,team,{});
 }
 assert.equal(state.A.returned,true);
 assert.equal(D.blocked(state,"A"),false);
 assert.equal(D.recover(state,[team],[],1).A,undefined);
}

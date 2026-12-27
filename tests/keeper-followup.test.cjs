"use strict";
const assert=require("node:assert/strict");
require("../game/match-display.js");
globalThis.FIFOSSpatial={STEPS:50};
const {keeperContact,viewClock}=FIFOSMatchDisplay;
function stop(minute,at,gather) {
 return {minute,at,type:"save",keeperId:"home-1",end:{x:.08,y:.47},
  contact:{gather,parry:true,reaction:.026,height:.3}};
}
const first=stop(13,.9665,true),second=stop(14,.065,true);
const s={fixture:{report:{timeline:[first,second]}}};
const at=t=>keeperContact(s,t<13?13:14,t);
const a=viewClock(s,13,first.at),b=viewClock(s,14,second.at);
assert.equal(at(a).event,first);
assert.equal(at(b).event,second);
assert.notEqual(at(b-.02)?.event,second);
assert.equal(at(b-.003).event,second);
assert.ok(Math.abs(at(a).recoverBy-((b-a)*5-.19))<1e-8);
assert.equal(at(b+.15),null);
second.minute=46;
assert.equal(keeperContact(s,45,44.99),null);

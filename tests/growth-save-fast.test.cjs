"use strict";
const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
require("../game/engine.js");
const core=globalThis.FIFOSCore;
const make=id=>({version:1,legacyWinTickets:0,id,manager:"QA",season:"2026/27",leagueId:"ENG1",clubId:"OWN",fixtures:Array.from({length:150},(_,round)=>({round:round+1,home:"OWN",away:"RIVAL",report:{events:Array.from({length:30},()=>({type:"pass",playerId:"qa-player-01",side:"home"}))}}))});
const old=make("first"),other=make("second"),next={...old,growth:{version:1,allocations:{"qa-player-01":{pace:1}}}};
let raw=core.encode([old,other]);assert.ok(raw.startsWith("FIFOSPACK1"));
const storage={getItem:()=>raw,setItem:(key,value)=>{raw=value;}};
assert.deepEqual(core.updateGrowth(storage,old,next),[next,other]);
assert.deepEqual(core.read(storage),[next,other]);
const savedRaw=raw;assert.throws(()=>core.updateGrowth(storage,old,next),/다른 창/);assert.equal(raw,savedRaw);
let directCalled=0;
assert.deepEqual(core.updateGrowth({getItem(){throw Error("unexpected full cloud encode");},updateCareer(previous,record){directCalled++;assert.equal(previous,old);assert.equal(record,next);return [next,other];}},old,next),[next,other]);assert.equal(directCalled,1);
// Exercise actual account slot adapter without Firebase or IndexedDB I/O.
const context=vm.createContext({FIFOSCore:core,console,window:{addEventListener(){}},initializeApp:()=>({}),getAuth:()=>({currentUser:{uid:"qa"}}),getFirestore:()=>({}),document:{getElementById:()=>null,addEventListener(){}},setTimeout:()=>1});
let account=fs.readFileSync(require.resolve("../game/account.js"),"utf8").replace(/^import .*;$/gm,"").replace(/\bexport\s+/g,"").replace(/function schedule\(s\)\{[^\n]*\}/,"function schedule(s){s.scheduled=true;}");
vm.runInContext(account+`\nwindowTest={
 start(old,other){session=makeSession("qa",[{slot:"slot1",record:old,revision:7},{slot:"slot2",record:other,revision:2},{slot:"slot3",record:null,revision:0}],{uid:"qa"});phase="cloud";return session;},
 removeWithoutConsent(){return deleteCareer("first","삭제에 동의합니다");}
};`,context);
const session=context.windowTest.start(old,other);
const result=core.updateGrowth(session.storage,old,next);
assert.equal(result.find(r=>r.id==="first"),next);assert.equal(session.slots[1].record,other);
assert.equal(session.pending.get("slot1").expected,7);assert.equal(session.scheduled,true);
const again={...next,growth:{version:1,allocations:{"qa-player-01":{pace:2}}}};
core.updateGrowth(session.storage,next,again);assert.equal(session.pending.get("slot1").record,again);assert.equal(session.pending.get("slot1").expected,7);
assert.throws(()=>core.updateGrowth(session.storage,old,next),/다른 창/);
assert.rejects(context.windowTest.removeWithoutConsent(),/동의 문구/).then(()=>console.log("PASS lossless local growth save, stale-write guard, cloud single-slot update, pending revision preservation, delete consent gate"));

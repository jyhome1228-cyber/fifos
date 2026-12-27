"use strict";
const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
require("../game/club-desk.js");require("../game/player-packs.js");
const a={id:"a",welcomeBundle:1},b={id:"b"},all=[a,b];
for(const mode of ["local","cloud"]){
 for(const [career,expected] of [[a,false],[b,true],[null,true],[{id:"a"},false],[{id:"qa",qaScenario:true},false]]){
  assert.equal(ClubDesk.welcomeAvailable(career,mode,all,{welcomePending:false}),expected);
 }
}
const sat=Date.parse("2026-12-26T10:00:00+09:00");
for(const c of all){
 const next=FIFOSPlayerPacks.weekendAccess(c,sat);
 assert.equal(next.eventCampaigns.weekendTickets,10);
 assert.equal(FIFOSPlayerPacks.weekendAccess(next,sat),next);
 assert.equal(FIFOSPlayerPacks.weekendAccess(next,sat+86400000).eventCampaigns.weekendTickets,20);
}
const db=new Map(),tx={
 async get(key){return {exists:()=>db.has(key),data:()=>db.get(key)}},
 set(k,v){db.set(k,v)},delete(k){db.delete(k)}
};
const ctx={window:{addEventListener(){}},initializeApp:()=>({}),getAuth:()=>({currentUser:{uid:"U"}}),getFirestore:()=>db,
 doc:(_, ...args)=>args.join("/"),runTransaction:(_,f)=>f(tx),serverTimestamp:()=>123,
 document:{addEventListener(){},getElementById:()=>null},FIFOSCore:{validSave:()=>true,encode:JSON.stringify},btoa,TextEncoder};
const code=fs.readFileSync(__dirname+"/../game/account.js","utf8").replace(/^import .*$/gm,"").replace(/^export /gm,"");
vm.runInNewContext(code+'\nglobalThis.start=slots=>session={uid:"U",pending:new Map(),slots};',ctx);
(async()=>{
 const slots=[{slot:"slot1",record:a,revision:1},{slot:"slot2",record:b,revision:1}];
 await ctx.writeSlot("U","slot1",0,a);await ctx.writeSlot("U","slot2",0,b);
 ctx.start(slots);
 const next={...b,welcomeBundle:1,welcomeLate:true};
 await ctx.claimWelcome(b,next);
 assert.equal(slots[1].record.welcomeBundle,1);
 assert.equal(slots[0].revision,1);
 await assert.rejects(ctx.claimWelcome(b,next));
 await assert.rejects(ctx.writeSlot("U","slot2",1,next));
 assert.equal(db.get("users/U/careers/slot2").revision,2);
 assert.equal(db.has("users/U"),false);
 console.log("Career gifts and stale cloud writes passed");
})().catch(e=>{console.error(e);process.exitCode=1});

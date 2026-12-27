"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const data=new Map(),ctx=vm.createContext({localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}});
for(const f of ["player-packs.js","club-desk.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"..","game",f),"utf8"),ctx);
const P=ctx.FIFOSPlayerPacks,D=ctx.ClubDesk,sat=Date.parse("2026-12-26T01:00:00Z");
const career=()=>({id:"events",clubId:"A",season:"2026/27",fixtures:[],weekendTickets:10,giftTickets:6,eventCampaigns:{burningTickets:30}});
test("career match rewards are EP, not tickets; old balances and receipts survive",()=>{
 let c=career();for(let i=1;i<=21;i++){
  const key="2026/27|"+(i%2?"league":"cup")+"|"+i+"|A|B",f={home:"A",away:"B",homeGoals:i%2,awayGoals:0};
  const next=P.reward(c,[],f,key,()=>.5,sat);
  assert.equal(next.matchRewards[key].ep,i%2?450:300);
  assert.equal(next.matchRewards[key].ticket,0);assert.equal(next.matchRewards[key].burning,undefined);
  assert.equal(P.reward(next,[],f,key,()=>.5,sat),next);c=next;
 }
 assert.equal(c.weekendTickets,10);assert.equal(c.giftTickets,6);assert.equal(c.eventCampaigns.burningTickets,30);
});
test("retired attendance and welcome cannot issue new tickets or packs on either device",()=>{
 const c=career(),r=D.load(c,sat);D.advance(r,sat,D.step,()=>.5);
 assert.equal(D.claim(c,r),c);
 const copied=JSON.parse(JSON.stringify(c));assert.equal(D.claim(copied,D.load(copied,sat)),copied);
 for(const mode of ["local","cloud"])assert.equal(D.welcomeAvailable(c,mode,[c],{welcomePending:true}),false);
 assert.equal(c.giftTickets,6);
});
test("legacy pack entitlements are retained without new welcome issuance",()=>{
 const c={...career(),welcomeBundle:1};assert.equal([...P.PACKS,...P.EP_PACKS].reduce((n,p)=>n+P.freeCount(c,p.id),0),14);
 assert.equal(D.welcomeAvailable(c,"local",[c]),false);
});

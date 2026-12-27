"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const data=new Map();
const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
const ctx=vm.createContext({localStorage:storage});
for(const f of ["player-packs.js","club-desk.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"..","game",f),"utf8"),ctx);
const P=ctx.FIFOSPlayerPacks,D=ctx.ClubDesk;
const saturday=Date.parse("2026-12-26T01:00:00Z"),sunday=saturday+86400000,monday=sunday+86400000;
const career=()=>({id:"events",clubId:"A",season:"2026/27",fixtures:[],weekendTickets:10});
test("weekend attendance is once daily in KST and retains old rewards",()=>{
 let c=P.weekendAccess(career(),saturday);
 assert.equal(c.eventCampaigns.weekendTickets,10);
 assert.equal(P.weekendAccess(c,saturday),c);
 c=P.weekendAccess(JSON.parse(JSON.stringify(c)),sunday);
 assert.equal(c.eventCampaigns.weekendTickets,20);
 assert.equal(P.weekendAccess(c,monday),c);
 assert.equal(P.weekendAccess(c,saturday),c);
 assert.equal(c.weekendTickets,10);
 assert.equal(P.earned(c).total,P.earned(career()).total+20);
});
test("burning reaches 10/20 once, includes league and cups, and resets weekly",()=>{
 let c=career();
 const f={home:"A",away:"B",homeGoals:1,awayGoals:0};
 for(let i=1;i<=21;i++){
  const key="2026/27|"+(i%2?"league":"cup")+"|"+i+"|A|B";
  c=P.reward(c,[],f,key,()=>.5,saturday);
  assert.equal(P.reward(c,[],f,key,()=>.5,saturday),c);
  if(i===9)assert.equal(c.eventCampaigns.burningTickets,0);
  if(i===10)assert.equal(c.matchRewards[key].burning.tickets,10);
  if(i===20)assert.equal(c.matchRewards[key].burning.tickets,20);
 }
 assert.equal(c.eventCampaigns.burningGames,20);
 assert.equal(c.eventCampaigns.burningTickets,30);
 c=P.reward(c,[],f,"2026/27|league|22|A|B",()=>.5,monday);
 assert.equal(c.eventCampaigns.burningGames,1);
 assert.equal(c.eventCampaigns.burningTickets,30);
});
test("daily login checkpoints survive a second device and cannot be claimed twice",()=>{
 data.clear();let c=career(),r=D.load(c,saturday);
 D.advance(r,saturday,D.step,()=>.5);
 c=D.claim(c,r);assert.equal(c.giftTickets,6);assert.equal(D.claim(c,r),c);
 const another=D.load(c,saturday);assert.equal(another.ms,D.step);assert.equal(another.items.length,0);
 D.advance(another,saturday+D.step,D.step,()=>0);
 assert.equal(another.items[0].index,2);assert.equal(D.claim(c,another).giftTickets,8);
});

test("welcome reward grants 50 tickets and 14 packs to each marked career, preserving legacy saves until claimed",()=>{
 const first={...career(),weekendTickets:0,welcomeBundle:1};
 const other={...career(),id:"second",weekendTickets:0};
 for(const c of [first,JSON.parse(JSON.stringify(first)),{...other,welcomeBundle:1}]){
  assert.equal(P.earned(c).total,50);
  assert.equal([...P.PACKS,...P.EP_PACKS].reduce((sum,k)=>sum+P.freeCount(c,k.id),0),14);
 }
 assert.equal(P.earned(other).total,3);
 assert.equal([...P.PACKS,...P.EP_PACKS].reduce((sum,k)=>sum+P.freeCount(other,k.id),0),0);
});
test("all four daily checkpoints pay at most once, with a daily reset",()=>{
 data.clear();let c=career(),r=D.load(c,saturday);
 for(let i=1;i<=4;i++){
  D.advance(r,saturday+i*D.step,D.step,()=>.5);
  const paid=D.claim(c,r);assert.equal(paid.giftTickets,6*i);
  assert.equal(D.claim(paid,r),paid);c=JSON.parse(JSON.stringify(paid));
 }
 D.advance(r,saturday+5*D.step,D.step,()=>.5);assert.equal(D.claim(c,r),c);
 const next=D.load(c,sunday);D.advance(next,sunday,D.step,()=>.5);
 assert.equal(D.claim(c,next).giftTickets,30);
});

test("attendance UI separates earned checkpoints, unclaimed gifts and saved receipts",()=>{
 data.clear();let c=career(),r=D.load(c,saturday);
 D.advance(r,saturday+D.step,D.step,()=>.5);
 let a=D.attendance(c,r);
 assert.equal(a.reached,1);assert.equal(a.received,0);assert.equal(a.pending.length,1);assert.equal(a.total,6);
 c=D.claim(c,r);r=D.load(c,saturday+D.step);
 a=D.attendance(c,r);assert.equal(a.reached,1);assert.equal(a.received,1);assert.equal(a.pending.length,0);assert.equal(a.complete,false);
 for(let i=2;i<=4;i++){D.advance(r,saturday+i*D.step,D.step,()=>.5);c=D.claim(c,r);r=D.load(c,saturday+i*D.step);}
 assert.equal(D.attendance(c,r).received,4);assert.equal(D.attendance(c,r).complete,true);
 const tomorrow=D.load(c,sunday);D.advance(tomorrow,sunday,0);
 assert.equal(D.attendance(c,tomorrow).received,0);assert.equal(D.attendance(c,tomorrow).complete,false);
});

test("inbox removes all completed rewards and offers unclaimed local/legacy welcome",()=>{
 data.clear();let c=career(),r=D.load(c,saturday);
 assert.equal(D.welcomeAvailable(c,"local",[c],{}),true);
 assert.equal(D.welcomeAvailable(c,"cloud",[c],{welcomePending:true}),true);
 assert.equal(D.welcomeAvailable({...c,qaScenario:"cec-final-v1"},"cloud",[],{welcomePending:true}),false);
 data.set("fe.welcome.received.v1","1");
 const paid={id:"another",welcomeBundle:1};
 for(const mode of ["local","cloud"]){
  assert.equal(D.welcomeAvailable(c,mode,[c,paid],{welcomePending:false}),true);
  assert.equal(D.welcomeAvailable(null,mode,[paid],{welcomePending:false}),true);
  assert.equal(D.welcomeAvailable(paid,mode,[paid],{welcomePending:true}),false);
  assert.equal(D.welcomeAvailable(c,mode,[{...c,welcomeBundle:1}],{}),false);
 }
 for(let i=1;i<=4;i++){D.advance(r,saturday+i*D.step,D.step,()=>.5);c=D.claim(c,r);r=D.load(c,saturday+i*D.step);}
 let v=D.giftView(c,r,{weekend:true,weekendPaid:true,games:20},false);
 assert.equal(v.showAttendance,false);assert.equal(v.showWeekend,false);assert.equal(v.showBurning,false);assert.equal(v.ready,0);
 v=D.giftView(c,r,{weekend:true,weekendPaid:false,games:15},false);
 assert.equal(v.showWeekend,true);assert.equal(v.burningGoal,20);
});

"use strict";
const assert=require("node:assert/strict");
require("../game/player-packs.js");
const P=globalThis.FIFOSPlayerPacks;
const initial={id:"career-manager-level",clubId:"A",season:"2026/27",fixtures:[],matchRewards:{}};
assert.deepEqual(P.managerProgress(initial),{level:1,played:0,progress:0,required:P.managerProgress(initial).required,tickets:0});
let s=initial,previous=P.managerProgress(s),lastLevelAt=0,levelUps=0;
const thresholds=new Set(),rewards=new Set();
for(let i=1;i<=110;i++){
 const cup=i%6===0;
 const f={id:"fixture-"+i,home:i%2?"A":"B",away:i%2?"B":"A",homeGoals:i%3,awayGoals:i%4};
 const key=s.season+"|"+(cup?"cup":"league")+"|"+f.id+"|"+f.home+"|"+f.away;
 if(!cup)s={...s,fixtures:[...s.fixtures,f]};
 s=P.reward(s,[],f,key,()=>0.9);
 const now=P.managerProgress(s),record=s.matchRewards[key];
 assert.equal(now.played,i);
 assert.ok(now.required>=7&&now.required<=10);
 assert.ok(now.progress>=0&&now.progress<now.required);
 assert.equal(P.earned(s).total,P.START+s.fixtures.length+now.tickets+(s.eventCampaigns?.burningTickets||0));
 assert.deepEqual(P.managerProgress(JSON.parse(JSON.stringify(s))),now);
 assert.equal(P.reward(s,[],f,key,()=>0),s);
 if(now.level>previous.level){
  assert.equal(now.level,previous.level+1);
  assert.equal(i-lastLevelAt,previous.required);
  assert.ok(i-lastLevelAt>=7&&i-lastLevelAt<=10);
  assert.ok(now.tickets-previous.tickets>=4&&now.tickets-previous.tickets<=10);
  assert.equal(record.managerLevel,now.level);
  assert.equal(record.managerTickets,0);
  thresholds.add(i-lastLevelAt);rewards.add(now.tickets-previous.tickets);
  lastLevelAt=i;levelUps++;
 }else{
  assert.equal(record.managerLevel,undefined);
  assert.equal(now.tickets,previous.tickets);
 }
 previous=now;
}
assert.ok(levelUps>=10&&thresholds.size>1&&rewards.size>1);
const historical=P.managerProgress(s);
assert.deepEqual(P.managerProgress({...s,season:"2027/28",fixtures:[]}),historical);
const legacy={...initial,fixtures:Array.from({length:10},(_,i)=>({id:"legacy-"+i,home:"A",away:"B",homeGoals:0,awayGoals:0}))};
assert.equal(P.managerProgress(legacy).level,2);
assert.ok(P.managerProgress(legacy).tickets>=4&&P.managerProgress(legacy).tickets<=10);
assert.equal(P.earned(legacy).total,P.START+10+P.managerProgress(legacy).tickets);
assert.deepEqual(P.managerProgress({...legacy,fixtures:[...legacy.fixtures,legacy.fixtures[0],{id:"future",home:"A",away:"B"},{id:"other",home:"B",away:"C",homeGoals:3,awayGoals:0}]}),P.managerProgress(legacy));
console.log("Manager levels: 110 completed league/cup matches,",levelUps,"level-ups, intervals",Array.from(thresholds).sort(),"historical ticket entitlement schedule",Array.from(rewards).sort((a,b)=>a-b),"; reload and duplicate protection OK.");

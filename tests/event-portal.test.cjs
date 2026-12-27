"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const root=path.join(__dirname,".."),{eventDates}=require("../events/events.js"),html=fs.readFileSync(path.join(root,"events/index.html"),"utf8");
const ctx=vm.createContext({localStorage:{getItem:()=>null,setItem:()=>{}}});for(const f of ["player-packs.js","club-desk.js","enhancement.js"])vm.runInContext(fs.readFileSync(path.join(root,"game",f),"utf8"),ctx);
const P=ctx.FIFOSPlayerPacks,E=ctx.FIFOSEnhancement,c={id:"events",clubId:"A",season:"2026/27",fixtures:[]};
test("portal mirrors active career EP and explicitly retires ticket promotions",()=>{
 const card=html.split('id="career-reward"')[1].split("</article>")[0],nums=[...card.matchAll(/<strong>([\d,]+)<small>/g)].map(r=>Number(r[1].replaceAll(",","")));
 const win=P.reward(c,[],{home:"A",away:"B",homeGoals:1,awayGoals:0},"win",()=>.5),draw=P.reward(c,[],{home:"A",away:"B",homeGoals:0,awayGoals:0},"draw",()=>.5);
 assert.deepEqual(nums,[E.ledger(c).balance,draw.matchRewards.draw.ep,win.matchRewards.win.ep]);assert.match(html,/티켓 보상은 정규 커리어에서 종료/);assert.doesNotMatch(html,/플레이 버닝 참여|선물함에서 직접 수령/);
});
test("KST calendar remains correct for archived legacy records",()=>{
 const dates=t=>eventDates(Date.parse(t));assert.deepEqual(dates("2026-12-25T14:59:59Z"),{weekend:false,day:5,week:"12.21–12.27",weekendRange:"12.26–12.27"});assert.equal(dates("2026-12-25T15:00:00Z").day,6);assert.equal(dates("2026-12-26T15:00:00Z").day,0);assert.deepEqual(dates("2026-12-27T15:00:00Z"),{weekend:false,day:1,week:"12.28–01.03",weekendRange:"01.02–01.03"});
});

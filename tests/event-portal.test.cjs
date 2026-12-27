"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const root=path.join(__dirname,"..");
const {eventDates}=require("../events/events.js");
const html=fs.readFileSync(path.join(root,"events/index.html"),"utf8");
const ctx=vm.createContext({localStorage:{getItem:()=>null,setItem:()=>{}}});
for(const f of ["player-packs.js","club-desk.js","enhancement.js"])vm.runInContext(fs.readFileSync(path.join(root,"game",f),"utf8"),ctx);
const P=ctx.FIFOSPlayerPacks,D=ctx.ClubDesk,E=ctx.FIFOSEnhancement;
const career={id:"event-portal",clubId:"A",season:"2026/27",fixtures:[],welcomeBundle:1};
function card(id){return html.split('id="'+id+'"')[1].split("</article>")[0]}
const values=id=>[...card(id).matchAll(/<strong>([\d,–]+)<small>(.*?)<\/small><\/strong>/g)].map(m=>m[1]);
test("portal displays the same welcome pack count, ticket count and base EP as the game",()=>{
 const count=[...P.PACKS,...P.EP_PACKS].reduce((n,p)=>n+P.freeCount(career,p.id),0);
 assert.deepEqual(values("welcome-reward"),[String(P.earned(career).total),String(count),E.ledger(career).balance.toLocaleString("en-US")]);
 assert.match(card("welcome-reward"),/기본 시작 금액/);
 assert.match(card("welcome-reward"),/커리어별 1회/);
});
test("attendance and weekly reward amounts mirror game logic",()=>{
 const saturday=Date.parse("2026-12-26T03:00:00Z"),sunday=saturday+86400000;
 let c={...career};const d=D.load(c,saturday);
 D.advance(d,saturday,D.step,()=>0);D.advance(d,saturday+D.step,D.step,()=>.999);
 assert.deepEqual(values("daily-login"),[d.items[0].value+"–"+d.items[1].value,"4",String(D.step*4/60000)]);
 c=P.weekendAccess(c,saturday);const first=c.eventCampaigns.weekendTickets;
 c=P.weekendAccess(c,sunday);const total=c.eventCampaigns.weekendTickets;
 assert.deepEqual(values("weekend"),[String(first),String(total-first),String(total)]);
 let ten,twenty;
 for(let i=1;i<=20;i++){const key="2026/27|league|"+i+"|A|B";c=P.reward(c,[],{home:"A",away:"B",homeGoals:1,awayGoals:0},key,()=>.5,saturday);if(i===10)ten=c.matchRewards[key].burning.tickets;if(i===20)twenty=c.matchRewards[key].burning.tickets;}
 assert.deepEqual(values("play-burning"),[String(ten),String(twenty),String(c.eventCampaigns.burningTickets)]);
});
test("calendar notices use KST with correct midnight and year boundary behavior",()=>{
 const dates=t=>eventDates(Date.parse(t));
 assert.deepEqual(dates("2026-12-25T14:59:59Z"),{weekend:false,day:5,week:"12.21–12.27",weekendRange:"12.26–12.27"});
 assert.equal(dates("2026-12-25T15:00:00Z").day,6);
 assert.equal(dates("2026-12-26T15:00:00Z").day,0);
 assert.deepEqual(dates("2026-12-27T15:00:00Z"),{weekend:false,day:1,week:"12.28–01.03",weekendRange:"01.02–01.03"});
 for(const t of ["2026-12-25T14:59:59Z","2026-12-25T15:00:00Z","2026-12-26T15:00:00Z","2026-12-27T15:00:00Z"]){
  assert.equal(dates(t).weekend,P.campaignStatus(career,Date.parse(t)).weekend);
 }
});

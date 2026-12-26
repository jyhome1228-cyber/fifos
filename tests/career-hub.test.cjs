"use strict";
// Run: node tests/career-hub.test.cjs
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const listeners=new Map(),node={setAttribute(){},innerHTML:"",dataset:{},style:{setProperty(){}},addEventListener(k,fn){listeners.set(k,fn)},querySelector(){return null}},dialog={id:"squad-player-dialog",querySelector(){return null},innerHTML:"",open:false,showModal(){this.open=true},close(){this.open=false}};
let scrolls=0,current;
node.querySelector=q=>q==="#player-transaction"?current:null;
node.insertAdjacentHTML=()=>{
 const handlers={};
 current={handlers,querySelector(){return null},addEventListener(k,fn){handlers[k]=fn},showModal(){},close(){},remove(){current=null}};
};
function confirmTx(){
 assert(current);
 current.handlers.click({target:{closest:()=>({hasAttribute:k=>k==="data-tx-confirm"})},stopPropagation(){}});
}
const mem={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
const ctx=vm.createContext({URL,console,localStorage:mem,document:{getElementById(id){return id==="squad-player-dialog"?dialog:node},currentScript:{src:"https://example.test/fifos/game/game.js"}},window:null,setTimeout:()=>1,clearTimeout(){},scrollTo(){scrolls++}});ctx.window=ctx;
for(const n of ["referees","engine","competitions","world-season","legendary-league","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","player-packs","enhancement","roster","coaches","growth","mindset","office"])vm.runInContext(read("game/"+n+".js"),ctx);
for(const file of ["player-cards.js","data/player-profiles.js","data/stadium-assets.js"])vm.runInContext(read(file),ctx);
const league=ctx.FIFOSCore.world([require("../data/england-division-1.json")])[0],team=league.teams[0],coach=ctx.FORZACoaches.profiles[0],career={...ctx.FIFOSCore.createCareer(coach.nameKo,league,team.id,"hub-test"),managerProfileId:coach.id},players=ctx.FIFOSPlayerPacks.validate(require("../data/special-players.json"));
vm.runInContext(read("game/game.js").replace(/\binit\(\);\s*$/,"")+'\nwindow.__hub={setup(s,l,p){state.page="dashboard";state.career=s;state.tab="overview";leagues=[l,...["GER","FRA","ITA","ESP"].map(code=>({id:code+"1",ready:false,teams:[{id:code+"-A",nameKo:code+" A"},{id:code+"-B",nameKo:code+" B"}]}))];packPlayers=p;core.write(localStorage,s);render();},rerender:()=>render(),dirty(){state.lineupDirty=true;render();},clean(){state.lineupDirty=false;render();},career(){return state.career},round(s){state.career=s;state.tab="overview";render();}};',ctx);
ctx.__hub.setup(career,league,players);
const click=dataset=>listeners.get("click")({target:{id:"",closest(){return {dataset,disabled:false}}}});
const nav=node.innerHTML.match(/<nav class="career-nav hub-nav"[^>]*>(.*?)<\/nav>/s)[1];
assert.deepEqual([...nav.matchAll(/data-tab="([^"]+)"/g)].map(m=>m[1]),["overview","news","match","club","squad","packs","market","cards","training"]);
// Every destination should be reachable without horizontally scrolling the tab bar.
{
 const before=mem.value;
 let menu;
 ctx.document.querySelector=()=>null;
 ctx.document.createElement=tag=>{
  assert.equal(tag,"dialog");
  return {setAttribute(){},addEventListener(){},showModal(){this.open=true}};
 };
 node.appendChild=d=>{menu=d};
 assert.match(node.innerHTML,/data-open-menu="1"/);
 click({openMenu:"1"});
 assert.ok(menu.open);
 const entries=[...menu.innerHTML.matchAll(/data-tab="([^"]+)"/g)].map(m=>m[1]);
 const expected=vm.runInContext("CAREER_NAV.flatMap(n=>n.tabs)",ctx);
 assert.deepEqual(entries.sort(),Array.from(expected).sort());
 assert.equal(new Set(entries).size,entries.length);
 assert.match(menu.innerHTML,/data-tab="overview" aria-current="page"/);
 assert.equal(mem.value,before);
 delete node.appendChild;
 delete ctx.document.createElement;
 delete ctx.document.querySelector;
}
assert.match(node.innerHTML,/첫 시즌 준비/);assert.ok(node.innerHTML.indexOf("hub-greeting-copy")<node.innerHTML.indexOf("hub-my-rank"));assert.match(node.innerHTML,/득점 · 실점/);assert.match(node.innerHTML,/득실 차/);assert.match(node.innerHTML,/첫 경기입니다/);assert.match(node.innerHTML,/경기 시작/);assert.match(node.innerHTML,/시즌 시작 전/);assert.equal((node.innerHTML.match(/class="hub-player"/g)||[]).length,3);
assert.equal(node.dataset.screenEnter,"true");const old=scrolls;ctx.__hub.rerender();assert.equal(node.dataset.screenEnter,"false");assert.equal(scrolls,old);
// A busy match day keeps the fixture visible and the original actions reachable.
assert.doesNotMatch(node.innerHTML,/class="hub-inbox"/);
// Suspension alone must open the news feed. Recovery does not cancel a ban.
{
 const plan=ctx.FIFOSLineup.defaultPlan(team);
 const [out,risk,back]=plan.ids.slice(1,4);
 const c={...career,lineup:plan,discipline:{[out]:{ban:2}}};
 const before=JSON.stringify(c);
 ctx.__hub.round(c);
 assert.match(node.innerHTML,/desk-dot/);
 assert.match(node.innerHTML,/availability-link/);
 click({tab:"news"});
 assert.match(node.innerHTML,/출전 정지 2경기 남음/);
 assert.doesNotMatch(node.innerHTML,/desk-dot/);
 assert.equal(JSON.stringify(c),before);
 click({tab:"overview"});
 const updated={...c,discipline:{[out]:{returned:true,ban:1},[risk]:{yellows:4},[back]:{returned:true}}};
 ctx.__hub.round(updated);
 assert.match(node.innerHTML,/desk-dot/);
 click({tab:"news"});
 const report=node.innerHTML.split('class="availability-report"')[1].split("</section>")[0];
 assert.match(report,/결장 1명/);
 assert.match(report,/부상 회복 · 출전 정지 1경기 남음/);
 assert.match(report,/경고 4\/5/);
 assert.match(report,/복귀 가능/);
 assert.equal((report.match(/is-out/g)||[]).length,1);
 assert.doesNotMatch(report,/undefined/);
 click({tab:"overview"});
 ctx.__hub.round(career);
}
const [injured,listed,waiting]=team.players;
const busy={...career,
 discipline:{[injured.id]:{injury:2,diagnosis:"발목 부상"}},
 market:{week:2,list:{},offers:{[listed.id]:{buyer:league.teams[1].id,until:2,fee:20000}}},
 office:{active:{id:waiting.id,status:"request"}}
};
ctx.__hub.round(busy);
assert.match(node.innerHTML,/desk-dot/);assert.doesNotMatch(node.innerHTML,/class="hub-inbox"/);click({tab:"news"});assert.doesNotMatch(node.innerHTML,/desk-dot/);
const briefing=node.innerHTML.match(/<details class="hub-inbox" open><summary>(.*?)<\/summary>/s)?.[1];
assert.match(briefing,/면담 요청/);
assert.match(briefing,/이적 제안 1건 · 이번 경기 후 마감/);
assert.match(briefing,/의무실 1명/);
assert.match(node.innerHTML,/data-deal="accept"/);
assert.match(node.innerHTML,/data-office-choice="promise"/);
assert.doesNotMatch(node.innerHTML,/undefined경기/);
click({tab:"overview"});
ctx.__hub.round(career);
assert.doesNotMatch(node.innerHTML,/class="hub-inbox"/);
const id=team.players.slice().sort((a,b)=>b.overall-a.overall||a.id.localeCompare(b.id))[0].id;
click({player:id});assert.equal(dialog.open,true);assert.match(dialog.innerHTML,/선수 상세정보/);
ctx.__hub.dirty();assert.match(node.innerHTML,/전술과 선발 명단을 저장한 후/);assert.match(node.innerHTML,/전술 저장하기/);ctx.__hub.clean();
click({tab:"squad"});assert.match(node.innerHTML,/전술 · 선발 명단/);assert.match(node.innerHTML,/data-squad-select=/);assert.equal(node.dataset.screenEnter,"true");assert.ok(scrolls>old);
click({squadFilter:"GK"});assert.equal(node.dataset.screenEnter,"false");assert.match(node.innerHTML,/명 표시/);
click({tab:"lineup"});assert.match(node.innerHTML,/전술 및 선발 명단/);assert.match(node.innerHTML,/data-motion-text="title"/);
click({tab:"match"});assert.match(node.innerHTML,/경기 준비/);assert.match(node.innerHTML,/리그 순위/);
assert.match(node.innerHTML,/빠른 결과 확인/);
const upcoming=career.fixtures.find(f=>f.round===career.round&&(f.home===career.clubId||f.away===career.clubId));
const assigned=ctx.FIFOSReferees.crew(career,upcoming);
assert.equal(assigned.length,3);assert.match(node.innerHTML,/배정 심판/);assert.match(node.innerHTML,/제1부심/);assert.match(node.innerHTML,/제2부심/);
for(const ref of assigned)assert.ok(node.innerHTML.includes('data-referee-id="'+ref.id+'"'));

for(const [tab,label] of [["schedule","다음 경기 준비"],["standings","순위표"],["records","아직 집계된 선수 기록"],["cups","크라운 컵"],["europe","출전권 확정 대기"]]){click({tab});assert.match(node.innerHTML,new RegExp(label));assert.match(node.innerHTML,/data-motion-text="title"/);assert.equal(node.dataset.screenEnter,"true");}
click({tab:"club"});assert.match(node.innerHTML,/구단 역사/);assert.match(node.innerHTML,/홈 경기장/);assert.equal((node.innerHTML.match(/class="hub-player"/g)||[]).length,3);click({player:id});assert.equal(dialog.open,true);
click({tab:"packs"});assert.match(node.innerHTML,/data-pack-open/);assert.doesNotMatch(node.innerHTML,/class="pack-collection-grid"/);
click({packOpen:"standard"});click({packSkip:"1"});
{
 const saved=mem.value,afterDraw=JSON.stringify(ctx.__hub.career());
 assert.match(node.innerHTML,/data-pack-replay="1"/);
 assert.match(node.innerHTML,/data-instant="true"/);
 click({packReplay:"1"});
 assert.match(node.innerHTML,/pack-cinematic/);
 assert.match(node.innerHTML,/다시 보기/);
 const firstReplay=vm.runInContext("packUI.reveal",ctx);
 click({packReplay:"1"});
 assert.equal(vm.runInContext("packUI.reveal",ctx),firstReplay);
 click({packSkip:"1"});
 assert.match(node.innerHTML,/data-pack-replay="1"/);
 ctx.matchMedia=()=>({matches:true});
 click({packReplay:"1"});
 assert.doesNotMatch(node.innerHTML,/pack-cinematic/);
 delete ctx.matchMedia;
 assert.equal(mem.value,saved);
 assert.equal(JSON.stringify(ctx.__hub.career()),afterDraw);
}
click({packClose:"1"});const got=ctx.__hub.career().specialPacks.owned[0];assert.ok(got);
click({tab:"cards"});assert.match(node.innerHTML,/class="pack-collection-grid"/);assert.doesNotMatch(node.innerHTML,/data-pack-open=/);
assert.doesNotMatch(node.innerHTML,/data-upgrade/);
click({tab:"market"});assert.match(node.innerHTML,/scout-query/);assert.match(node.innerHTML,/이적시장/);
click({tab:"upgrade"});assert.match(node.innerHTML,/scout-query/);
click({tab:"squad"});click({player:id});assert.doesNotMatch(dialog.innerHTML,/data-upgrade/);
click({tab:"training"});assert.match(node.innerHTML,/성장/);assert.match(node.innerHTML,/선수 컨디션/);assert.match(node.innerHTML,/선수단 평균 체력/);click({player:id});assert.match(dialog.innerHTML,/선수 상세정보/);
click({tab:"cards"});click({packPlayer:got});click({packRegister:got});click({packRegisterConfirm:got});assert.equal(ctx.__hub.career().recruits.length,1);click({packClose:"1"});
assert.doesNotMatch(node.innerHTML,/data-upgrade/);
click({tab:"overview"});assert.match(node.innerHTML,/첫 경기입니다/);
assert.equal((node.innerHTML.match(/class="hub-starter"/g)||[]).length,11);
assert.doesNotMatch(node.innerHTML,/class="hub-form"/);
const next=ctx.FIFOSMatch.advanceRound(ctx.__hub.career(),league,"balanced");ctx.__hub.round(next);
assert.equal((node.innerHTML.match(/class="hub-form"/g)||[]).length,2);
assert.equal((node.innerHTML.match(/class="prep-form-token /g)||[]).length,2);
assert.match(node.innerHTML,/다음 경기 준비/);assert.match(node.innerHTML,/직전 경기/);assert.match(node.innerHTML,/hub-result-row/);
assert.match(read("game/career-ui.css"),/repeat\(8,minmax\(0,1fr\)\)/);assert.match(read("game/career-ui.css"),/prefers-reduced-motion:reduce/);
console.log("PASS: nine tabs, personalized first and later round copy, navigation scroll and motion gating, clickable cards, dirty lineup, separated pack/card management, honest planned screens");

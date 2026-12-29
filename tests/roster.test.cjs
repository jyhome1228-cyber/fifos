"use strict";
// Run: node tests/roster.test.cjs
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const modules=["engine","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","player-packs","roster"];
for(const name of modules)require("../game/"+name+".js");
const C=FIFOSCore,P=FIFOSPlayerPacks,R=FIFOSRoster,L=FIFOSLineup,M=FIFOSMatch,V=FIFOSLive;
const data=require("../data/england-division-1.json"),players=P.validate(require("../data/special-players.json")),league=C.world([data])[0],team=league.teams[0];
const career=C.createCareer("테스트",league,team.id,"recruit-test"),other=C.createCareer("다른 감독",league,team.id,"other");
// 60팩 신규 판매는 종료되었습니다. 기존 보유 카드의 등록/보관/판매를
// 계속 검증하도록 유효한 과거 구매 영수증을 가진 저장 데이터를 구성합니다.
// 실제 거래 API 또는 판매 정책은 우회하거나 변경하지 않습니다.
assert.throws(()=>P.open(career,players,"standard",()=>0),/선수팩 판매가 종료/);
const pools=P.eligible(players,[],"standard"),standard=P.PACKS.find(p=>p.id==="standard");
const legacyPlayers=pools.flatMap(g=>g.players),legacyIds=new Set(legacyPlayers.map(p=>p.id));
function legacyStandard(c,player){
 assert.ok(legacyIds.has(player.id),"기존 60팩 지급 가능 선수");
 const log=P.ledger(c,players);
 const record={cardId:"card-"+(log.history.length+1),priceVersion:2,playerId:player.id,packId:standard.id,cost:standard.cost,openedAt:"2026-12-01T00:00:00.000Z"};
 const spent=log.spent+record.cost;
 assert.ok(P.earned(c).total>=spent,"과거 구매에 필요한 티켓 보유");
 const next={...c,specialPacks:{version:P.VERSION,spent,owned:[...new Set([...log.owned,player.id])],history:[...log.history,record]}};
 assert.deepEqual(P.ledger(next,players).history.at(-1),record);
 return {next,player,record};
}
const baseline=L.defaultPlan(team),count=team.players.length,draw=legacyStandard(career,legacyPlayers[0]),id=draw.player.id;
assert.throws(()=>R.register(career,players,team,id),/획득/);
assert.throws(()=>R.register(draw.next,players,league.teams[1],id),/구단/);
const registered=R.register(draw.next,players,team,id),effective=R.withTeam(registered,team);
assert.equal(registered.recruits.length,1);assert.deepEqual(registered.lineup,baseline);
assert.equal(effective.players.length,count+1);assert.equal(team.players.length,count);
assert.equal(R.withTeam(other,team),team);assert.equal(R.withLeague(registered,league).teams[1],league.teams[1]);
assert.equal(R.withTeam(registered,effective).players.length,count+1);
assert.deepEqual(registered.recruits[0].stats,draw.player.stats);
R.setCatalog(players);
const canon=draw.player,legacy={...registered,recruits:[{...registered.recruits[0],nationality:"이전 국적",age:undefined,birthDate:undefined,heightCm:undefined,weightKg:undefined,preferredFoot:undefined,profileEra:undefined,overall:96,stats:{...registered.recruits[0].stats,leadership:99}}]};
const refreshed=R.withTeam(legacy,team).players.find(p=>p.id===id);
assert.equal(refreshed.nationality,canon.nationality);assert.equal(refreshed.birthDate,canon.birthDate);assert.equal(refreshed.preferredFoot,canon.preferredFoot);assert.equal(refreshed.shirtNumber,legacy.recruits[0].shirtNumber);assert.equal(refreshed.overall,96);assert.equal(refreshed.stats.leadership,99);assert.equal(legacy.recruits[0].nationality,"이전 국적");assert.equal(legacy.recruits[0].birthDate,undefined);

assert.ok(!team.players.some(p=>p.shirtNumber===registered.recruits[0].shirtNumber));
assert.throws(()=>R.register(registered,players,team,id),/이미/);
const duplicate=legacyStandard({...registered,legacyWinTickets:1},draw.player);
assert.equal(duplicate.player.id,id);assert.throws(()=>R.register(duplicate.next,players,team,id),/이미/);assert.equal(P.cardCopies(duplicate.next).filter(c=>c.playerId===id&&c.state==="storage").length,1);
const second=legacyStandard({...registered,legacyWinTickets:1},legacyPlayers.find(p=>p.id!==id)),both=R.register(second.next,players,team,second.player.id);
assert.equal(both.recruits.length,2);assert.notEqual(both.recruits[0].shirtNumber,both.recruits[1].shirtNumber);
const store={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
C.write(store,career);C.update(store,career,draw.next);C.update(store,draw.next,registered);
const saved=C.read(store)[0];assert.deepEqual(saved,registered);
const base=new URL("https://example.test/fifos/"),ui={reveal:{playerId:id,packId:"standard",phase:"revealed"}};
assert.match(P.view(draw.next,players,base,ui),/data-pack-register/);
assert.doesNotMatch(P.view(saved,players,base,ui),/data-pack-register/);
assert.match(P.view(saved,players,base,ui),/data-pack-tactics/);
const slots=L.slots(baseline.formation),index=slots.map(s=>L.fit(draw.player,s.position)).reduce((best,fit,i,all)=>fit>all[best]?i:best,0);
const starting={...saved,lineup:L.assign(effective,baseline,index,id)};
assert.ok(starting.lineup.ids.includes(id));
const direct=M.advanceRound(starting,league,"balanced");
function ownFixture(c){return c.fixtures.find(f=>f.round===1&&(f.home===team.id||f.away===team.id))}
function rows(c){const f=ownFixture(c);return FIFOSRatings.rows(f.report,f.home===team.id?"home":"away")}
assert.ok(rows(direct).some(p=>p.id===id&&p.minutes>0));
const live=V.create(starting,league,"balanced");assert.ok(live.team.players.some(p=>p.id===id));V.finish(live);
const result=V.forStorage(live);assert.ok(rows(result).some(p=>p.id===id&&p.minutes>0));assert.deepEqual(result.recruits,saved.recruits);
const record=FIFOSSeasonStats.summarize(result,league).players.find(p=>p.id===id);
assert.equal(record.teamId,team.id);assert.equal(record.name,draw.player.nameKo);assert.equal(record.appearances,1);
const removed=L.toggleBench(effective,baseline,baseline.bench[0]),bench=L.toggleBench(effective,removed,id),sub=V.create({...saved,lineup:bench},league,"balanced");
sub.minute=1;sub.paused=true;V.substitute(sub,index,id);V.finish(sub);
const subResult=V.forStorage(sub);assert.ok(rows(subResult).some(p=>p.id===id&&p.minutes>0));assert.ok(sub.changes.some(p=>p.in===id));
// The entire collection is registerable, including all six classes and keepers.
let full={...career,fixtures:Array.from({length:400},(_,i)=>({round:i+1,home:team.id,away:league.teams[1].id,homeGoals:1,awayGoals:0}))};
for(const p of legacyPlayers){
 const opened=legacyStandard(full,p);
 full=R.register(opened.next,players,team,opened.player.id);
}
const fullTeam=R.withTeam(full,team),assigned=fullTeam.players.map(p=>p.shirtNumber).filter(Number.isInteger);
assert.equal(full.recruits.length,148);assert.equal(fullTeam.players.length,count+148);assert.equal(new Set(assigned).size,assigned.length);assert.ok(full.recruits.some(p=>p.position==="GK"));assert.deepEqual(full.lineup,baseline);
assert.equal(L.auto(fullTeam,baseline.formation,baseline).ids.length,11);
console.log("PASS: ownership, registration, isolation, jersey, preservation of lineup, reload, starter, substitution, season record, all 148 registrations");
// Verify the real delegated click route, including transition directly to the squad tab.
const listeners=new Map(),node={innerHTML:"",addEventListener(k,fn){listeners.set(k,fn)},querySelector(){return null}},mem={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
const ctx=vm.createContext({URL,console,localStorage:mem,document:{getElementById(){return node},currentScript:{src:"https://example.test/fifos/game/game.js"}},setTimeout:()=>1,clearTimeout(){},window:null});ctx.window=ctx;
for(const name of modules)vm.runInContext(fs.readFileSync(path.join(__dirname,"../game",name+".js"),"utf8"),ctx);
const game=fs.readFileSync(path.join(__dirname,"../game/game.js"),"utf8").replace(/\binit\(\);\s*$/,"");
vm.runInContext(game+'\nwindow.__test={setup(c,p,l){state.page="dashboard";state.tab="cards";state.career=c;leagues=[l];packPlayers=p;render=()=>{el.innerHTML=["packs","cards"].includes(state.tab)?packPanel(state.career):lineupPanel(state.career,byClub(state.career.clubId));};core.write(localStorage,c);render();},current:()=>state.career,tab:()=>state.tab,candidate:()=>state.squadSelected,portrait:(p)=>squadPortrait(p)};',ctx);
ctx.__test.setup(draw.next,players,league);
const click=dataset=>listeners.get("click")({target:{id:"",closest(selector){
 if(selector!=="button")return null;
 return {dataset,disabled:false,matches(selectors){return selectors.split(",").some(selector=>{
  const attr=selector.trim().match(/^\[data-([a-z-]+)\]$/)?.[1];
  return !!attr&&Object.hasOwn(dataset,attr.replace(/-([a-z])/g,(_,c)=>c.toUpperCase()));
 })}};
}}});
async function delegatedRegistration(){
 // The closed sales route must not draw another 60팩 via the click handler.
 await click({packOpen:"standard"});assert.equal(ctx.__test.current().specialPacks.history.length,1);
 await click({packPlayer:id});assert.match(node.innerHTML,/data-pack-register/);
 await click({packRegister:id});assert.match(node.innerHTML,/data-pack-register-confirm/);
 await click({packRegisterConfirm:id});assert.equal(ctx.__test.current().recruits.length,1);assert.equal(ctx.__test.tab(),"squad");assert.equal(ctx.__test.candidate(),id);
 assert.match(ctx.__test.portrait(ctx.__test.current().recruits[0]),/pack-face/);
 assert.equal(ctx.FIFOSCore.read(mem)[0].recruits[0].id,id);
 assert.ok(!ctx.__test.current().lineup.ids.includes(id));
 console.log("PASS: delegated register click, persistence, portrait, reserve squad navigation");
}
delegatedRegistration().catch(err=>{console.error(err);process.exitCode=1;});

// Repeated cards remain in storage; selling a spare never removes the registered player.
require("../game/enhancement.js");
const E=FIFOSEnhancement,dupe=duplicate.next,copy=P.cardCopies(dupe).find(x=>x.state==="storage");
assert.ok(copy);assert.equal(P.cardCopies(dupe).filter(x=>x.state==="registered").length,1);
assert.throws(()=>P.sell(dupe,players,P.cardCopies(dupe).find(x=>x.state==="registered").cardId),/보관/);
const disposal=P.sell(dupe,players,copy.cardId),afterSale=disposal.next;
assert.equal(E.ledger(afterSale).balance-E.ledger(dupe).balance,P.salePrice(duplicate.player));
assert.equal(P.cardCopies(afterSale).filter(x=>x.state==="storage").length,0);
assert.equal(P.cardCopies(afterSale).filter(x=>x.state==="registered").length,1);
assert.deepEqual(afterSale.lineup,dupe.lineup);
assert.equal(R.withTeam(afterSale,team).players.filter(x=>x.id===id).length,1);
assert.throws(()=>P.sell(afterSale,players,copy.cardId),/보관/);
assert.equal(P.ledger(afterSale,players).spent,P.ledger(dupe,players).spent);
const again=C.read({getItem:()=>C.encode([afterSale])})[0];
assert.equal(E.ledger(again).balance,E.ledger(afterSale).balance);
const only=P.sell(draw.next,players,P.cardCopies(draw.next)[0].cardId).next;
assert.throws(()=>R.register(only,players,team,id),/보관/);
assert.ok(!E.pool(only,team,players).some(x=>x.id===id));
assert.equal(P.cardCopies(only)[0].state,"sold");
console.log("PASS: storage-only sales, duplicate protection, EP ledger, save/reload, last-copy registration and enhancement blocked");


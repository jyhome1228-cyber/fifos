"use strict";
// Run: node tests/player-packs.test.cjs
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
require("../data/player-profiles.js");require("../game/player-packs.js");require("../game/engine.js");
const P=globalThis.FIFOSPlayerPacks,C=globalThis.FIFOSCore,raw=JSON.parse(fs.readFileSync(path.join(__dirname,"../data/special-players.json"),"utf8")),players=P.validate(raw);
const basic={legacyWinTickets:0,version:1,id:"test",manager:"테스트",season:"2026/27",leagueId:"ENG1",clubId:"A",round:1,fixtures:[]};
assert.equal(players.length,148);
assert.deepEqual(P.CLASSES.map(c=>c.id),["legend","star-challenger","base50","base60","base70","base80"]);
assert.ok(players.every(p=>p.collectionName==="레전드"));
const Profiles=FORZAPlayerProfiles,archive=new Map(require("../data/elevos-legends.json").players.map(p=>[p.id,p])),slots=new Set();
for(const p of players){
 const source=archive.get(p.id);assert.ok(source,p.id);assert.equal(p.overall,source.fifos.overall);assert.deepEqual(p.stats,source.fifos.stats);assert.deepEqual(p.face,source.face);assert.equal(p.name,source.en);
 assert.equal(Profiles.ageAt(p.birthDate,raw.profileReferenceDate),p.age);assert.ok(Profiles.facts(p).every(([,v])=>v!=="미등록"));assert.ok(Profiles.profileNote(p));assert.ok(+p.birthDate.slice(0,4)>=1920&&+p.birthDate.slice(0,4)<=1970);assert.ok(p.age>=55&&p.age<=106);
 assert.ok(["R","L","B"].includes(p.preferredFoot));assert.ok(p.heightCm>=150&&p.heightCm<=220);assert.ok(p.weightKg>=45&&p.weightKg<=125);
 if(p.collection==="pioneers"){assert.equal(p.profileEra.primeAge,source.age);assert.equal(p.profileEra.archiveBirthYear,source.birth);assert.equal(p.profileEra.archiveReferenceYear,source.year);}
 if(p.collection==="lost-nations"){assert.equal(p.nationality,source.nation);assert.equal(p.profileEra.archiveBirthYear,source.birth);assert.equal(p.profileEra.primeAge,p.profileEra.archiveReferenceYear-source.birth);}
 const f=p.face,k=(f.path||f.url)+"|"+f.x+"|"+f.y;assert.ok(!slots.has(k),p.id);slots.add(k);if(f.path)assert.ok(fs.existsSync(path.join(__dirname,"..",f.path)),p.id);
}
assert.equal(slots.size,148);
assert.equal(players.filter(p=>p.nationality!==archive.get(p.id).nation).length,64);
assert.throws(()=>P.validate({...raw,players:players.map((p,i)=>i===0?{...p,birthDate:"2000-02-30"}:p)}),/프로필 오류/);

assert.equal(P.earned(basic).total,3);
assert.equal(P.earned({...basic,fixtures:[{round:1,home:"A",away:"B",homeGoals:2,awayGoals:1},{round:2,home:"C",away:"A",homeGoals:1,awayGoals:1},{round:3,home:"B",away:"C",homeGoals:3,awayGoals:0},{round:4,home:"A",away:"C"}]}).total,5);
for(const k of P.PACKS)assert.ok(Math.abs(P.odds(players,[],k.id).reduce((n,p)=>n+p.probability,0)-100)<1e-8);
const first=P.open(basic,players,"standard",()=>0,()=> "test");
assert.equal(first.player.collection,"red");assert.equal(first.next.specialPacks.spent,2);assert.equal(basic.specialPacks,undefined);
const second=P.open({...first.next,fixtures:[{home:"A",away:"B",homeGoals:1,awayGoals:1}]},players,"standard",()=>0);
assert.equal(first.player.id,second.player.id);assert.equal(second.next.specialPacks.owned.length,1);assert.equal(second.next.specialPacks.history.length,2);assert.notEqual(first.record.cardId,second.record.cardId);
assert.throws(()=>P.open(second.next,players,"premium",()=>0),/부족/);
assert.throws(()=>P.open(basic,players,"unknown",()=>0));
assert.throws(()=>P.open(basic,players,"standard",()=>1),/난수/);
const allRed=players.filter(p=>p.collection==="red").map(p=>p.id);
assert.equal(P.eligible(players,allRed,"standard").some(c=>c.id==="red"),true);assert.deepEqual(P.cardOdds(players,allRed,"standard"),P.cardOdds(players,[],"standard"));
assert.equal(P.odds(players,allRed,"standard").find(c=>c.id==="legend").probability,100);
assert.ok(Math.abs(P.odds(players,allRed,"standard").reduce((n,p)=>n+p.probability,0)-100)<1e-8);
let rich={...basic,fixtures:Array.from({length:400},(_,i)=>({round:i+1,home:"A",away:"B",homeGoals:1,awayGoals:0}))};
assert.equal(P.open(rich,players,"legendary",()=>0).player.collection,"lost-nations");
for(let i=0;i<148;i++)rich=P.open(rich,players,"standard",()=>0).next;
assert.equal(new Set(rich.specialPacks.owned).size,1);assert.equal(rich.specialPacks.history.length,148);assert.equal(new Set(P.cardCopies(rich).map(c=>c.cardId)).size,148);assert.equal(P.open(rich,players,"standard",()=>0).next.specialPacks.history.length,149);
const fake={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
C.write(fake,basic);C.update(fake,basic,first.next);assert.deepEqual(C.read(fake)[0],first.next);assert.throws(()=>C.update(fake,basic,first.next),/다른 창/);
const base=new URL("https://example.test/fifos/");
assert.match(P.view(first.next,players,base),/보유 티켓/);
assert.match(P.view(first.next,players,base),/영입 후보/);
assert.match(P.view(first.next,players,base,{collectionMode:"all"}),/미획득/);
const legacyNames=/ONE MOMENT|BALLON D[’']OR|THE PIONEERS|LOST NATIONS|RED ELITE|LEGEND ELITE/;
const album=P.view(first.next,players,base,{surface:"collection",collectionMode:"all",filter:"legend"});
assert.equal((album.match(/data-pack-player=/g)||[]).length,148);
assert.equal((album.match(/data-pack-filter="legend"/g)||[]).length,1);
assert.match(album,/레전드 1\/148/);
assert.doesNotMatch(album,legacyNames);
assert.doesNotMatch(P.view(first.next,players,base,{surface:"collection",collectionMode:"all",filter:"moment"}),legacyNames);
assert.equal((P.view(first.next,players,base,{surface:"collection",collectionMode:"all",filter:"moment"}).match(/data-pack-player=/g)||[]).length,148);
const oldMoment={...players.find(p=>p.collection==="moment"),collectionName:"ONE MOMENT"};
const oldCards=players.map(p=>p.id===oldMoment.id?oldMoment:p);
assert.doesNotMatch(P.playerCard(oldMoment,base),legacyNames);
assert.doesNotMatch(P.view(first.next,oldCards,base,{surface:"collection",reveal:{playerId:oldMoment.id,detail:true,phase:"revealed"}}),legacyNames);
assert.match(P.view(first.next,players,base,{reveal:{playerId:first.player.id,packId:"standard",phase:"opening"}}),/pack-dialog/);
assert.match(P.view(first.next,players,base,{reveal:{playerId:first.player.id,packId:"standard",phase:"revealed"}}),/새로운 선수 획득/);
for(const p of players){
 const profile=P.view(first.next,players,base,{surface:"collection",reveal:{playerId:p.id,detail:true,phase:"revealed"}});
 const escaped=v=>v.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 assert.ok(profile.includes(escaped(p.nameKo)));assert.ok(profile.includes(escaped(p.name)));assert.match(profile,/pack-profile-dialog/);assert.match(profile,/생년월일/);assert.doesNotMatch(profile,/게임 생년월일/);assert.match(profile,/주발/);assert.match(profile,/전성기 재현 설정/);assert.match(profile,/능력치/);
 const detail=profile.slice(profile.indexOf('<dialog class="pack-dialog'));
 assert.doesNotMatch(detail,/미등록/);
}

const lastRed=players.filter(p=>p.collection==="red").at(-1);assert.match(P.face(lastRed,base),/height:100%;left:-200%;top:-0%/);
assert.match(P.face(players.find(p=>p.collection==="legend"),base),/https:\/\/example.test\/fifos\/public\/assets\/players\/legend-elite/);
for(const p of players){
 assert.ok(p.face.path && fs.existsSync(path.resolve(__dirname,"..",p.face.path)));
 assert.ok(P.face(p,base).includes(new URL(p.face.path,base).href));
 assert.doesNotMatch(P.face(p,base),/<b>|workers\.dev/);
}
assert.throws(()=>P.ledger({...basic,specialPacks:{version:1,spent:1,owned:[],history:[]}},players),/기록 오류/);
console.log("PASS: 148-player pool, ticket rules, exact odds, repeat acquisitions, unique card IDs, save/reload, portrait crop, reveal UI");

 // Exercise the actual game.js delegated click path with a simulated DOM and real career storage.
 const vm=require("node:vm"),listeners=new Map(),node={innerHTML:"",addEventListener(k,fn){listeners.set(k,fn)},querySelector(){return null}};
 const mem={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
 const ctx=vm.createContext({URL,console,localStorage:mem,document:{addEventListener(){},getElementById(){return node},currentScript:{src:"https://example.test/fifos/game/game.js"}},setTimeout:()=>1,clearTimeout(){},window:null});
 ctx.window=ctx;
 vm.runInContext(fs.readFileSync(path.join(__dirname,"../data/player-profiles.js"),"utf8"),ctx);
 for(const s of ["engine.js","player-packs.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../game",s),"utf8"),ctx);
 const game=fs.readFileSync(path.join(__dirname,"../game/game.js"),"utf8");
 assert.match(game,/data-pack-open|handlePackAction/);assert.match(fs.readFileSync(path.join(__dirname,"../game/index.html"),"utf8"),/player-packs\.js/);
 assert.match(game,/if\(state\.tab==="packs"\|\|state\.tab==="cards"\)body=packPanel\(s\)/);
 const setup=game.replace(/\binit\(\);\s*$/,"")+'\nwindow.__test={setup(career,players){state.page="dashboard";state.tab="packs";state.career=career;packPlayers=players;render=()=>{el.innerHTML=["packs","cards"].includes(state.tab)?packPanel(state.career):careerNav(state.tab);};core.write(localStorage,career);render();},nav:()=>careerNav("packs"),reopen(){state.career=core.read(localStorage)[0];render();},current:()=>state.career};';
 vm.runInContext(setup,ctx);ctx.__test.setup(basic,players);
 function click(dataset){listeners.get("click")({target:{id:"",closest(){return {dataset,disabled:false}}}})}
 assert.match(ctx.__test.nav(),/선수팩/);assert.match(node.innerHTML,/보유 티켓/);
 click({packOpen:"standard"});assert.equal(ctx.__test.current().specialPacks.owned.length,1);assert.match(node.innerHTML,/개봉 중/);
 click({packOpen:"standard"});assert.equal(ctx.__test.current().specialPacks.owned.length,1);
 click({packSkip:"1"});assert.match(node.innerHTML,/새로운 선수 획득/);click({packClose:"1"});assert.match(node.innerHTML,/보유 카드 보기/);click({tab:"cards"});assert.match(node.innerHTML,/영입 후보/);assert.doesNotMatch(node.innerHTML,/data-pack-open=/);
 ctx.__test.reopen();assert.equal(ctx.__test.current().specialPacks.spent,2);
 click({packMode:"all"});assert.equal((node.innerHTML.match(/data-pack-player=/g)||[]).length,148);
 click({packMode:"owned"});assert.equal((node.innerHTML.match(/data-pack-player=/g)||[]).length,1);
 click({tab:"overview"});assert.match(node.innerHTML,/data-tab="overview"/);
 console.log("PASS: actual game navigation hook, click, spend-before-reveal, double-click guard, skip, save/load, collection filtering");

const mixed=P.catalog(players,[{teams:[{players:[50,60,70,80].map(overall=>({id:String(overall),overall}))}]}]);
for(const k of P.PACKS){
 const paid={...basic,fixtures:Array(10).fill({home:"A",homeGoals:1,awayGoals:0})};
 const normal=P.open(paid,mixed,k.id,()=>0);
 assert.equal(normal.player.overall,Number(k.name));
 assert.ok(Math.abs(P.odds(mixed,[],k.id).find(c=>c.id==="base"+k.name).probability-(100-k.chance))<1e-8);
 assert.equal(Math.round(P.odds(mixed,[],k.id).find(c=>c.id==="legend").probability*100)/100,k.chance);
 assert.equal(P.odds(mixed,[],k.id).filter(c=>c.name==="레전드").length,1);
 assert.ok(players.includes(P.open(paid,mixed,k.id,()=>0.99999).player));
 assert.deepEqual(P.odds(mixed,normal.next.specialPacks.owned,k.id),P.odds(mixed,[],k.id));
}

const played={home:"A",away:"B",homeGoals:2,awayGoals:1};
const rewardKey="2026/27|cup|R1-1|A|B";
const bonus=P.reward(basic,mixed,played,rewardKey,()=>.299999);
assert.equal(bonus.matchRewards[rewardKey].ep,450);
assert.equal(P.ledger(bonus,mixed).spent,0);
assert.equal(bonus.specialPacks,undefined);
assert.equal(bonus.matchRewards[rewardKey].packId,undefined);
for(const roll of [0,.01,.3,.49999,.8,.95,.99999]){
 const won=P.reward(basic,mixed,played,rewardKey,()=>roll);
 assert.equal(won.matchRewards[rewardKey].ticket,1);
 assert.equal(won.matchRewards[rewardKey].packId,undefined);
}
 // Honor old pack entitlements without issuing any new ones.
for(const id of ["standard","premium","legendary"]){
 const legacyReward={...bonus,matchRewards:{[rewardKey]:{...bonus.matchRewards[rewardKey],packId:id}}};
 const {next}=P.open(JSON.parse(JSON.stringify(legacyReward)),mixed,id,()=>0);
 assert.equal(P.ledger(next,mixed).spent,0);
 assert.equal(next.specialPacks.history[0].matchKey,rewardKey);
 assert.equal(next.specialPacks.owned.length,1);
 if(id==="legendary")assert.throws(()=>P.open(next,mixed,id),/티켓/);
}
assert.equal(P.reward(bonus,mixed,played,rewardKey,()=>0),bonus);
assert.equal(P.reward(basic,mixed,played,rewardKey,()=>.5).matchRewards[rewardKey].packId,undefined);
assert.equal(P.ledger(JSON.parse(JSON.stringify(bonus)),mixed).owned.length,0);
assert.equal(P.reward(basic,mixed,{...played,homeGoals:1,penaltyWinner:"B"},rewardKey,()=>.5).matchRewards[rewardKey].ep,300);
require("../game/enhancement.js");
assert.equal(FIFOSEnhancement.earned(bonus)-FIFOSEnhancement.earned(basic),450);
assert.equal(FIFOSEnhancement.earned(P.reward({...basic,fixtures:[played]},mixed,played,"2026/27|league|1|A|B",()=>0))-FIFOSEnhancement.earned(basic),450);

assert.equal(P.earned(bonus).total,4);
for(const goals of [0,1,2]){
 const fixture={...played,homeGoals:goals};
 const result=P.reward({...basic,fixtures:[fixture]},mixed,fixture,"2026/27|league|1|A|B",()=>.8);
 assert.equal(P.earned(result).total,4);
}
const legacy=JSON.parse(JSON.stringify(first.next));
delete legacy.legacyWinTickets;
legacy.fixtures=[{...played,round:1}];
legacy.specialPacks.spent=legacy.specialPacks.history[0].cost=1;
delete legacy.specialPacks.history[0].priceVersion;
const migrated=C.read({getItem:()=>C.encode([legacy])})[0];
assert.equal(P.earned(migrated).total-P.ledger(migrated,players).spent,4);
assert.equal(P.earned({...migrated,fixtures:[...migrated.fixtures,played]}).total,6);

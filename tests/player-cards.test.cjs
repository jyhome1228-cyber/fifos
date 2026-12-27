"use strict";
// Run: node tests/player-cards.test.cjs
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
require("../player-cards.js");require("../game/player-packs.js");
const C=FIFOSPlayerCards,P=FIFOSPlayerPacks,base=new URL("https://example.test/fifos/"),raw=require("../data/england-division-1.json"),t=raw.teams[0],p=t.players[0];
const normal=C.art(p,t,base);
assert.match(normal,/viewBox="0 0 300 455"/);assert.match(normal,/card-crest/);assert.match(normal,/card-rating/);assert.match(normal,/26\/27/);assert.ok(normal.includes(p.nameKo));
const mini=C.art(p,t,base,{mini:true});
assert.match(mini,/fe-card-mini/);assert.match(mini,/card-portrait/);
assert.doesNotMatch(mini,/card-frame|card-name|card-rating|card-crest/);
assert.match(normal,/card-frame/); // Full cards keep their original frame.
assert.match(C.art({...p,enhancementLevel:3},t,base,{mini:true}),/강화 \+3/);
assert.doesNotMatch(C.art({...p,enhancementLevel:3},t,base,{mini:true}),/card-frame/);
const miniStyle=read("player-cards.css");
assert.match(miniStyle,/\.fe-card\.card-art\.fe-card-mini\{[^}]*background:transparent[^}]*border:0[^}]*box-shadow:none/);
assert.match(miniStyle,/\.fe-card\.card-art\.fe-card-mini::before\{content:none;display:none\}/);
assert.doesNotMatch(miniStyle,/\.fe-card-mini \.card-frame\{z-index:3/);
assert.match(C.art({...p,portrait:undefined},t,base),/card-initials/);
assert.match(C.art({...p,portrait:{path:"https://bad.example/image.webp"}},t,base),/card-initials/);
assert.equal(C.palette(p,{primaryColor:"#ffffff",secondaryColor:"#d6a521"}).accent,"#d6a521");
const classes=new Set();for(const s of P.validate(require("../data/special-players.json"))){const card=P.playerCard(s,base,true);assert.match(card,/fe-card/);assert.match(card,/card-face-custom/);assert.match(card,/pack-attributes/);assert.ok(card.includes(s.nameKo));const small=C.art(s,t,base,{mini:true,portraitHtml:P.face(s,base)});assert.match(small,/card-face-custom/);assert.doesNotMatch(small,/card-frame|card-name|card-rating|card-crest/);classes.add(C.palette(s,t).accent)}assert.deepEqual([...classes],["#ae7b20"]);
const oldMoment={...P.validate(require("../data/special-players.json")).find(p=>p.collection==="moment"),collectionName:"ONE MOMENT"};
assert.doesNotMatch(C.art(oldMoment,t,base,{caption:"ONE MOMENT"}),/ONE MOMENT/);
assert.match(C.art(oldMoment,t,base),/원 모먼트/);
const node={innerHTML:"",dataset:{},style:{setProperty(){}},addEventListener(){},querySelector(){return null}};
const ctx=vm.createContext({URL,console,document:{addEventListener(){},getElementById(){return node},currentScript:{src:"https://example.test/fifos/game/game.js"}},window:null,setTimeout:()=>1,clearTimeout(){}});ctx.window=ctx;
for(const n of ["engine","competitions","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","player-packs","roster","coaches","growth","development"])vm.runInContext(read("game/"+n+".js"),ctx);
vm.runInContext(read("player-cards.js"),ctx);vm.runInContext(read("data/player-profiles.js"),ctx);
const league=ctx.FIFOSCore.world([raw])[0],career=ctx.FIFOSCore.createCareer("테스트",league,t.id,"test-frame"),plan=ctx.FIFOSLineup.defaultPlan(t);
vm.runInContext(read("game/game.js").replace(/\binit\(\);\s*$/,"")+'\nwindow.__frame={setup(c,l){state.page="dashboard";state.career=c;leagues=[l];},squad:(s,l,t,p)=>squadPanel(s,l,t,p),tactics:(s,t)=>lineupPanel(s,t),select(id){state.lineupCandidate=id;state.squadSelected=id;},selectForPlan(s,t,plan,id,previous){state.slotIndex=previous;selectLineupPlayer(s,t,plan,id);return state.slotIndex;},place:(s,t,p,plan)=>placementActions(s,t,p,plan),stars:t=>starCards(t),detail:(s,l,t,p,plan)=>squadDetail(s,l,t,p,plan),highlights:f=>highlightPanel(f)};',ctx);
ctx.__frame.setup(career,league);
assert.equal((ctx.__frame.squad(career,league,t,plan).match(/data-squad-select=/g)||[]).length,t.players.length);
assert.equal((ctx.__frame.squad(career,league,t,plan).match(/class="squad-board-photo"/g)||[]).length,t.players.length);
const tactics=ctx.__frame.tactics(career,t),pitch=tactics.slice(tactics.indexOf('<div class="tac-pitch"'),tactics.indexOf('<section class="tac-bench"')),bench=tactics.slice(tactics.indexOf('<div class="tac-bench-grid"'),tactics.indexOf('<aside class="tac-management"'));
assert.equal((pitch.match(/class="card-art fe-card"/g)||[]).length,11);
assert.equal((pitch.match(/class="card-frame"/g)||[]).length,11);
assert.equal((bench.match(/class="card-art fe-card"/g)||[]).length,plan.bench.length);
assert.doesNotMatch(pitch+bench,/fe-card-mini/);
assert.match(tactics,/fe-card-mini/); // The compact roster list still uses portraits.
const reserves=t.players.filter(p=>!plan.ids.includes(p.id)&&!plan.bench.includes(p.id)),reserve=reserves.find(p=>p.position!=="GK");
assert(reserve);
const quick=ctx.__frame.place(career,t,reserve,plan);
assert.match(quick,/선발로 이동/);assert.match(quick,/후보로 이동/);assert.match(quick,/교체 선수 선택/);assert.doesNotMatch(quick,/<select|<option/);
const buttons=[...quick.matchAll(/data-squad-destination="([^"]+)" data-squad-source="([^"]+)"/g)].map(([,group,id])=>[group,id,ctx.FIFOSLineup.groupOptions(t,plan,id,group)[0].value]);
assert.equal(buttons[0][1],reserve.id);assert.match(buttons[0][2],/^start:/);assert.match(buttons[1][2],/^bench:/);
for(const [,id,target] of buttons.slice(0,2)){const next=ctx.FIFOSLineup.move(t,plan,id,target);ctx.FIFOSLineup.validate(t,next);assert.equal(next.ids.length,11);assert.equal(next.bench.length,7);assert.equal(new Set([...next.ids,...next.bench]).size,18);assert((target.startsWith("start:")?next.ids:next.bench).includes(reserve.id));}
// A move from reserve to a full bench must recommend the new player's natural slot,
 // not inherit a stale position from the preceding selection.
 const promotedBench=ctx.FIFOSLineup.move(t,plan,reserve.id,buttons[1][2]);
 const targetRoutes=ctx.FIFOSLineup.destinations(t,promotedBench,reserve.id).filter(d=>d.kind==="start");
 const previous=Number((targetRoutes.find(d=>d.fit<Math.max(...targetRoutes.map(v=>v.fit)))||targetRoutes.at(-1)).value.slice(6));
 const suggested=ctx.__frame.selectForPlan(career,t,promotedBench,reserve.id,previous);
 assert.equal(targetRoutes.find(d=>d.value==="start:"+suggested).fit,Math.max(...targetRoutes.map(d=>d.fit)));
 const benchQuick=ctx.__frame.place(career,t,reserve,promotedBench,suggested);
 assert.match(benchQuick,/후보<\/strong>/);
 const starter=t.players.find(x=>x.id===plan.ids[0]);
 assert.match(ctx.__frame.place(career,t,starter,plan),/선발<\/strong>/);
assert.match(quick,/data-squad-destination="bench"/);
 ctx.__frame.select(reserve.id);
assert.doesNotMatch(ctx.__frame.squad(career,league,t,plan),/<select/);
assert(ctx.__frame.tactics(career,t).includes('data-squad-source="'+reserve.id+'"'));
assert.equal((ctx.__frame.stars(t).match(/class="card-art fe-card"/g)||[]).length,3);
assert.match(ctx.__frame.detail(career,league,t,p,plan),/class="card-art fe-card"/);

const profileLeague=ctx.FIFOSCore.world([ctx.FORZAPlayerProfiles.enrichLeague(raw)])[0],norchester=profileLeague.teams.find(x=>x.id==="ENG1-N"),moreau=norchester.players.find(x=>x.id==="ENG1-N-18"),veteranCareer=ctx.FIFOSCore.createCareer("테스트",profileLeague,norchester.id,"profile-qa");
ctx.__frame.setup(veteranCareer,profileLeague);
const veteranDetail=ctx.__frame.detail(veteranCareer,profileLeague,norchester,moreau,ctx.FIFOSLineup.defaultPlan(norchester));
assert.match(veteranDetail,/34세/);assert.match(veteranDetail,/프랑스/);assert.match(veteranDetail,/생년월일/);assert.match(veteranDetail,/주발/);assert.equal((veteranDetail.match(/출전 가능/g)||[]).length,1);
assert.match(veteranDetail,/class="card-art fe-card"/);assert.match(veteranDetail,/assets\/crests\/N.svg/);
// The shared dossier keeps one compact profile rail and a separate statistics panel.
assert.match(veteranDetail,/squad-player-profile/);
assert.match(veteranDetail,/<aside class="profile-rail">/);
assert.match(veteranDetail,/class="profile-data"/);
assert.match(veteranDetail,/class="profile-abilities"/);
assert.match(veteranDetail,/class="profile-condition"/);
assert.match(veteranDetail,/class="profile-season"/);
assert.doesNotMatch(veteranDetail,/data-upgrade-go="ENG1-N-18"/);
assert.match(veteranDetail,/aria-valuenow="100"/);
assert.equal((veteranDetail.match(/class="squad-detail-stat(?: |")/g)||[]).length,8);
assert.doesNotMatch(veteranDetail,/squad-detail-watermark/);
const gk=norchester.players.find(p=>p.position==="GK");
const keeperDetail=ctx.__frame.detail({...veteranCareer,fitness:{[gk.id]:52},discipline:{[gk.id]:{injury:2,ban:0,yellows:0}}},profileLeague,norchester,gk,ctx.FIFOSLineup.defaultPlan(norchester));
assert.equal((keeperDetail.match(/class="squad-detail-stat(?: |")/g)||[]).length,7);
assert.match(keeperDetail,/선방/);assert.match(keeperDetail,/무실점/);
assert.match(keeperDetail,/aria-valuenow="52"/);assert.match(keeperDetail,/출전 불가/);
// An older stored event name must not override the corrected identity shown by its portrait.
const hartwell=profileLeague.teams.find(x=>x.id==="ENG1-H"),corrected=hartwell.players.find(x=>x.id==="ENG1-H-09");
const savedFixture={round:1,home:hartwell.id,away:norchester.id,report:{timeline:[{minute:11,side:"home",type:"on-target",xg:.22,playerId:corrected.id,playerName:"백민재"},{minute:12,side:"away",type:"on-target",xg:.20,playerId:"missing",playerName:"기록 보존"}]}};
const highlights=ctx.__frame.highlights(savedFixture);
assert.match(highlights,/올리버 베킷/);assert.doesNotMatch(highlights,/백민재|card-frame/);
assert.match(highlights,/기록 보존/);assert.match(highlights,/result-highlight-photo/);assert.match(highlights,/fe-card-mini/);
assert.equal(savedFixture.report.timeline[0].playerName,"백민재");
assert.match(read("game/index.html"),/player-profile\.css\?v=/);
assert.match(read("game/player-profile.css"),/prefers-reduced-motion/);


assert.match(read("database/index.html"),/player-cards\.js/);assert.match(read("game/index.html"),/player-cards\.js/);assert.match(read("app.js"),/FIFOSPlayerCards\.art/);
console.log("PASS: common database/career card, normal and special frames, all 148 special card portraits, compact variant, squad, tactics, club stars and player detail");

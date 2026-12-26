"use strict";
// Run: node tests/onboarding.test.cjs
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const listeners=new Map(),node={setAttribute(k,v){this[k]=v},innerHTML:"",dataset:{},style:{setProperty(){}},addEventListener(k,fn){listeners.set(k,fn)},querySelector(){return null}};
// The local welcome receipt and the career payload are separate keys.
const keys=new Map(),storage={getItem(k){return keys.get(k)??null},setItem(k,v){keys.set(k,String(v))}};
const ctx=vm.createContext({URL,console,localStorage:storage,document:{getElementById(){return node},currentScript:{src:"https://example.test/fifos/game/game.js"}},window:null,setTimeout:()=>1,clearTimeout(){},scrollTo(){}});ctx.window=ctx;
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
for(const file of ["engine","competitions","world-season","discipline","fitness","lineup","tactics","season-stats","ratings","ai","match","live","player-packs","roster","coaches","club-desk"])vm.runInContext(read("game/"+file+".js"),ctx);
for(const file of ["player-cards.js","data/stadium-assets.js"])vm.runInContext(read(file),ctx);
const core=ctx.FIFOSCore,world=core.world(core.FILES.map(file=>require("../data/"+file+".json")));
const league=world.find(l=>l.id==="ENG3");
// A country with only its top division ready must not offer a new career.
const partial=world.map(l=>l.id==="GER2"?{...l,ready:false,teams:[]}:l);
vm.runInContext(read("game/game.js").replace(/\binit\(\);\s*$/,"")+'\nwindow.__test={setup(l){accountMode="local";leagues=l;dashboard=()=>{el.innerHTML="dashboard";};render();},page:()=>state.page,step:()=>state.step,error:()=>state.error,career:()=>state.career,coach:()=>coaches.profiles[0],selection:()=>({manager:state.manager,coach:state.coachId,country:state.country,league:state.league,club:state.club}),rerender:()=>render()};',ctx);
ctx.__test.setup(partial);
const click=dataset=>listeners.get("click")({target:{id:"",closest(){return {dataset,disabled:false}}}});
const html=read("game/index.html"),bar=html.match(/<div class="game-utility-bar".*?<main/s)[0];
assert.doesNotMatch(bar,/game-utility-logo|forza-eleven-wordmark/);
assert.ok(bar.indexOf('id="career-status"')<bar.indexOf("game-utility-actions"));
assert.match(html,/class="forza-intro-mark"><img src="\.\/forza-eleven-wordmark\.svg"/);
assert.match(read("game/frame.css"),/\.game \.game-utility-actions\{[^}]*margin-left:auto/);
assert.match(bar,/id="game-logout" aria-label="로그아웃"/);assert.match(bar,/id="game-settings-open" aria-label="설정"/);assert.equal((bar.match(/<svg /g)||[]).length,2);
assert.match(node.innerHTML,/career-launch-scene/);assert.match(node.innerHTML,/감독 커리어/);assert.match(node.innerHTML,/새 커리어 시작/);assert.match(node.innerHTML,/class="career-slot-empty" type="button" data-action="new"/);assert.doesNotMatch(node.innerHTML,/data-save=|career-slot-delete/);assert.match(node.innerHTML,/fetchpriority="high"/);assert.doesNotMatch(node.innerHTML,/안녕하세요, 감독님/);
click({action:"new"});assert.equal(ctx.__test.step(),0);assert.match(node.innerHTML,/감독 이름 입력/);assert.match(node.innerHTML,/id="manager"/);assert.match(node.innerHTML,/placeholder="예: 포르자일레븐"/);assert.match(node.innerHTML,/spellcheck="false"/);assert.match(node.innerHTML,/manager-name-visual/);assert.match(node.innerHTML,/manager-name-count" aria-hidden="true">0 \/ 24/);assert.equal((node.innerHTML.match(/data-action="next"/g)||[]).length,1);assert.match(node.innerHTML,/manager-name-next" data-action="next" disabled/);assert.doesNotMatch(node.innerHTML,/박재영/);click({action:"next"});assert.equal(ctx.__test.step(),0);
listeners.get("input")({target:{id:"manager",value:"   "}});click({action:"next"});assert.equal(ctx.__test.step(),0);
listeners.get("input")({target:{id:"manager",value:"a".repeat(25)}});click({action:"next"});assert.equal(ctx.__test.step(),0);
// Name filter rejects Korean/English profanity, including spacing, jamo and leetspeak; legitimate names remain valid.
for(const bad of ["씨발럼","시 발","ㅅㅣㅂㅏㄹ","ㅅㅂ","개-새-끼","병 신","FUCK","F.u.c.k","f u c k","sh1t","b!tch","ＦＵＣＫ","asshole","f*ck","씨1발","shit123","you cunt"]){assert.match(ctx.FIFOSCore.managerNameError(bad),/비속어/,bad);listeners.get("input")({target:{id:"manager",value:bad}});click({action:"next"});assert.equal(ctx.__test.step(),0,bad);assert.throws(()=>ctx.FIFOSCore.createCareer(bad,league,league.teams[0].id,"bad"),/비속어/);}
for(const good of ["박재영","포르자일레븐","Alex Ferguson","Dick Advocaat","Scunthorpe","Nasser","Park Ji-Sung","José Mourinho"])assert.equal(ctx.FIFOSCore.managerNameError(good),"",good);
const manager="  테스트 감독  ";listeners.get("input")({target:{id:"manager",value:manager}});click({action:"next"});assert.equal(ctx.__test.step(),1);assert.equal(ctx.__test.selection().manager,manager.trim());assert.match(node.innerHTML,/감독 프로필 선택/);click({action:"back"});assert.equal(ctx.__test.step(),0);assert.match(node.innerHTML,/value="테스트 감독"/);click({action:"next"});assert.equal(ctx.__test.step(),1);assert.match(node.innerHTML,/coach-carousel-stage/);assert.equal((node.innerHTML.match(/class="coach-carousel-card"/g)||[]).length,27);assert.equal((node.innerHTML.match(/data-visible="true"/g)||[]).length,5);assert.match(node.innerHTML,/data-preview-enter="true"/);ctx.__test.rerender();assert.match(node.innerHTML,/data-preview-enter="false"/);assert.doesNotMatch(node.innerHTML,/onboarding-header/);
click({action:"next"});assert.equal(ctx.__test.step(),1);
const coach=ctx.__test.coach();click({coachMove:"-1"});assert.equal(ctx.__test.selection().coach,"COACH027");assert.match(node.innerHTML,/data-coach="COACH027" data-distance="0"/);click({coachMove:"1"});assert.equal(ctx.__test.selection().coach,coach.id);click({coachMove:"1"});assert.equal(ctx.__test.selection().coach,"COACH002");click({coach:"COACH018"});assert.equal(ctx.__test.selection().coach,"COACH018");assert.match(node.innerHTML,/data-coach="COACH018" data-distance="0"/);assert.doesNotMatch(node.innerHTML,/coach-carousel-jump|감독 바로 찾기/);listeners.get("keydown")({target:{closest:()=>true},key:"Home",preventDefault(){}});assert.equal(ctx.__test.selection().coach,coach.id);listeners.get("keydown")({target:{closest:()=>true},key:"End",preventDefault(){}});assert.equal(ctx.__test.selection().coach,"COACH027");listeners.get("pointerdown")({target:{closest:()=>true},pointerType:"touch",isPrimary:true,pointerId:1,clientX:200,clientY:10});listeners.get("pointerup")({pointerId:1,clientX:80,clientY:12});assert.equal(ctx.__test.selection().coach,coach.id);assert.match(node.innerHTML,/선택한 감독/);
const dragTrack={clientWidth:1000,querySelectorAll:()=>[],classList:{add(k){this[k]=true},remove(k){delete this[k]}},style:{setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}},setPointerCapture(id){this.captured=id},hasPointerCapture(id){return this.captured===id},releasePointerCapture(){this.captured=null}};
const dragTarget={closest:()=>dragTrack};
function pointer(type,x,y,id=9){listeners.get(type)({target:dragTarget,pointerType:"mouse",isPrimary:true,button:0,pointerId:id,clientX:x,clientY:y,cancelable:true,preventDefault(){}});}
pointer("pointerdown",300,50);pointer("pointermove",120,53);assert.equal(dragTrack.style["--carousel-drag-x"],"70px");assert.equal(ctx.__test.selection().coach,coach.id);pointer("pointerup",120,53);assert.equal(ctx.__test.selection().coach,"COACH002");assert.equal(dragTrack.style["--carousel-drag-x"],undefined);assert.equal(dragTrack.captured,null);
listeners.get("click")({detail:1,target:dragTarget,preventDefault(){}});assert.equal(ctx.__test.selection().coach,"COACH002");
pointer("pointerdown",100,50);pointer("pointermove",280,53);pointer("pointercancel",280,53);assert.equal(ctx.__test.selection().coach,"COACH002");
pointer("pointerdown",100,50);pointer("pointermove",280,53);pointer("pointerup",280,53);assert.equal(ctx.__test.selection().coach,coach.id);
const virtualCards=Array.from({length:27},()=>({dataset:{visible:"false"},style:{setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}}}));
dragTrack.querySelectorAll=()=>virtualCards;
pointer("pointerdown",1000,50);pointer("pointermove",100,53);
assert.equal(ctx.__test.selection().coach,coach.id);
assert.equal(virtualCards[4].dataset.railOffset,"0");
assert.equal(virtualCards[8].dataset.railVisible,"true");
assert.equal(virtualCards[9].dataset.railVisible,"false");
assert.equal(dragTrack.style["--carousel-drag-x"],"100px");
pointer("pointerup",100,53);assert.equal(ctx.__test.selection().coach,"COACH005");assert.equal(virtualCards[8].dataset.railVisible,undefined);
dragTrack.querySelectorAll=()=>[];
pointer("pointerdown",100,50);pointer("pointermove",1000,53);pointer("pointerup",1000,53);assert.equal(ctx.__test.selection().coach,coach.id);

click({action:"next"});assert.equal(ctx.__test.step(),2);assert.ok(node.innerHTML.includes(manager.trim()+"님"));assert.equal(ctx.__test.selection().manager,manager.trim());assert.match(node.innerHTML,/draft-region-preview/);assert.match(node.innerHTML,/리그 구성/);assert.match(node.innerHTML,/국가를 선택하세요/);assert.match(node.innerHTML,/career-setup/);assert.match(node.innerHTML,/onboarding-scene/);assert.match(node.innerHTML,/data-orbit-view="grid"/);assert.match(node.innerHTML,/setup-country-flag flag-eng/);assert.doesNotMatch(node.innerHTML,/draft-orbit-jump/);assert.match(node.innerHTML,/data-country="GER"[^>]*disabled/);
click({country:"GER"});assert.equal(ctx.__test.selection().country,"");click({action:"next"});assert.equal(ctx.__test.step(),2);
click({orbitView:"rail"});assert.match(node.innerHTML,/data-orbit-layout="rail"/);pointer("pointerdown",300,50);pointer("pointermove",100,53);pointer("pointerup",100,53);assert.equal(ctx.__test.selection().country,"FRA");pointer("pointerdown",100,50);pointer("pointermove",300,53);pointer("pointerup",300,53);assert.equal(ctx.__test.selection().country,"ENG");assert.match(node.innerHTML,/data-orbit-kind="country"/);assert.match(node.innerHTML,/data-region-reveal="true"/);click({orbitView:"grid"});assert.equal(ctx.__test.selection().country,"ENG");click({action:"next"});assert.equal(ctx.__test.step(),3);
assert.match(node.innerHTML,/draft-league-crests/);
assert.match(node.innerHTML,/data-orbit-layout="grid"/);
assert.match(node.innerHTML,/크라운 리그 원 · 잉글랜드 3부 리그 · 18개 구단/);
assert.match(node.innerHTML,/첫 시즌을 시작할 잉글랜드 3부 리그를 확인하세요/);
assert.equal(ctx.__test.selection().league,"ENG3");
click({orbitView:"rail"});
for(const [from,to] of [[300,100],[100,300]]){
 pointer("pointerdown",from,50);pointer("pointermove",to,53);pointer("pointerup",to,53);
 assert.equal(ctx.__test.selection().league,"ENG3");
}
click({orbitView:"grid"});
click({action:"back"});
ctx.__test.setup(world);
for(const [country,starter] of Object.entries({GER:"GER2",FRA:"FRA2",ITA:"ITA2",ENG:"ENG3"})){
 click({country});
 click({action:"next"});
 assert.equal(ctx.__test.step(),3);
 assert.equal(ctx.__test.selection().league,starter);
 assert.equal(ctx.__test.selection().club,"","changing country clears the previous club");
 assert.match(node.innerHTML,/data-orbit-kind="league"/);
 assert.doesNotMatch(node.innerHTML,/data-action="next" disabled/);
 for(const l of world.filter(l=>l.id.startsWith(country))){
  const tag=node.innerHTML.match(new RegExp('<button [^>]*data-league="'+l.id+'"[^>]*>'))?.[0];
  assert.ok(tag,l.id);
  assert.equal(tag.includes('aria-pressed="true"'),l.id===starter,l.id);
  assert.equal(tag.includes('disabled'),l.id!==starter,l.id);
  assert.ok(tag.includes(core.COUNTRIES[country]+" "+l.id.slice(3)+"부 리그"),l.id);
  click({league:l.id});
  assert.equal(ctx.__test.selection().league,starter);
 }
 click({league:country==="ENG"?"FRA2":"ENG3"});
 assert.equal(ctx.__test.selection().league,starter);
 click({action:"next"});
 assert.equal(ctx.__test.step(),4);
 if(country!=="ENG"){
  const id=world.find(l=>l.id===starter).teams[0].id;
  click({club:id});
  assert.equal(ctx.__test.selection().club,id);
  click({action:"back"});
  click({action:"back"});
 }
}
assert.match(node.innerHTML,/구단을 선택하세요/);assert.match(node.innerHTML,/구단 미리보기/);assert.match(node.innerHTML,/draft-club-rating/);assert.equal((node.innerHTML.match(/data-club="/g)||[]).length,league.teams.length);
click({action:"next"});assert.equal(ctx.__test.step(),4);
assert.match(node.innerHTML,/data-club-reveal="false"/);assert.doesNotMatch(node.innerHTML,/class="draft-club-reveal"/);
assert.match(node.innerHTML,/setup-star-list/);assert.match(node.innerHTML,/data-orbit-layout="grid"/);click({orbitView:"rail"});const team=league.teams[1];pointer("pointerdown",300,50);pointer("pointermove",100,53);pointer("pointerup",100,53);assert.equal(ctx.__test.selection().club,team.id);assert.ok(node.innerHTML.includes('data-club="'+team.id+'" data-orbit-id="'+team.id+'" data-distance="0"'));assert.ok(node.innerHTML.includes(team.nameKo));assert.match(node.innerHTML,/data-club-reveal="true"/);assert.match(node.innerHTML,/class="[^"]*\bdraft-reveal-crest\b[^"]*"/);assert.ok(node.innerHTML.indexOf("draft-club-story")<node.innerHTML.indexOf("대표 선수"));assert.match(node.innerHTML,/draft-footer-crest/);click({club:team.id});assert.match(node.innerHTML,/data-club-reveal="false"/);click({club:league.teams[2].id});assert.match(node.innerHTML,/data-club-reveal="true"/);click({club:team.id});assert.match(node.innerHTML,/data-club-reveal="true"/);ctx.__test.rerender();assert.match(node.innerHTML,/data-club-reveal="false"/);click({orbitView:"grid"});assert.equal(ctx.__test.selection().club,team.id);
// Browser-like DOM stub: updating a selection must preserve the carousel nodes and update only the preview/footer.
const cardNodes=league.teams.map(t=>({dataset:{},style:{setProperty(k,v){this[k]=v}},setAttribute(k,v){this[k]=v},focus(){this.focused=true}})),status={},count={},progress={style:{setProperty(k,v){this[k]=v}}},jump={},announce={},preview={},section={dataset:{}},footer={},next={disabled:true};
const lookup={".draft-orbit-status":status,".draft-orbit-count b":count,".draft-orbit-progress i":progress,"#draft-orbit-jump":jump,'[role="status"]':announce};
const orbit={querySelectorAll(){return cardNodes},querySelector(s){return lookup[s]||cardNodes[league.teams.findIndex(t=>s.includes(t.id))]}};
const origQuery=node.querySelector,before=node.innerHTML;
node.querySelector=s=>({".draft-orbit":orbit,".draft-orbit-preview":preview,".draft-onboarding":section,".onboarding-selection":footer,'[data-action="next"]':next}[s]||null);
click({club:league.teams[2].id});assert.equal(node.innerHTML,before);assert.equal(cardNodes[2].dataset.distance,"0");assert.equal(cardNodes[2]["aria-pressed"],"true");assert.match(preview.innerHTML,/data-club-reveal="true"/);assert.equal(next.disabled,false);assert.ok(footer.innerHTML.includes(league.teams[2].nameKo));click({club:team.id});assert.equal(cardNodes[1].dataset.distance,"0");node.querySelector=origQuery;ctx.__test.rerender();
click({action:"next"});assert.equal(ctx.__test.step(),5);assert.match(node.innerHTML,/부임 준비/);assert.match(node.innerHTML,/draft-appointment-hero/);assert.match(node.innerHTML,/신임 감독/);assert.match(node.innerHTML,/커리어 시작/);
click({action:"back"});assert.equal(ctx.__test.step(),4);assert.match(node.innerHTML,/aria-pressed="true"/);assert.equal(ctx.__test.selection().club,team.id);assert.match(node.innerHTML,/data-club-reveal="false"/);click({action:"next"});
assert.match(node.innerHTML,/appointment-identity/);assert.match(node.innerHTML,/appointment-manager-copy/);assert.ok(node.innerHTML.includes(manager.trim()));assert.ok(node.innerHTML.includes(team.nameKo));
let handoffs=0,removed=false,animationEnd;
const overlay={remove(){removed=true},addEventListener(type,fn){assert.equal(type,"animationend");animationEnd=fn}};
node.insertAdjacentHTML=(position,markup)=>{assert.equal(position,"beforeend");assert.match(markup,/appointment-handoff-crest/);assert.ok(markup.includes(team.nameKo));assert.ok(markup.includes(manager.trim()+"님, 부임"));assert.doesNotMatch(markup,/감독 감독님/);handoffs++};
node.querySelector=s=>s===".appointment-handoff"?overlay:null;
click({action:"start"});
assert.equal(ctx.__test.error(),"");
assert.equal(storage.getItem("fe.welcome.received.v1"),"1");
assert.equal(ctx.__test.career().welcomeBundle,1);
assert.equal(handoffs,1);animationEnd({target:overlay});assert.ok(removed);click({action:"start"});ctx.__test.rerender();assert.equal(handoffs,1);
assert.equal(ctx.__test.page(),"dashboard");assert.equal(ctx.__test.career().clubId,team.id);assert.equal(ctx.__test.career().managerProfileId,coach.id);assert.equal(ctx.__test.career().manager,manager.trim());assert.equal(ctx.FIFOSCore.read(storage).length,1);
// Launch after creating a career retains a working continue path and shows the saved club.
const savedId=ctx.__test.career().id;
click({action:"launch"});assert.equal(ctx.__test.page(),"launch");assert.ok(node.innerHTML.includes('data-save="'+savedId+'">'));assert.ok(node.innerHTML.includes(team.nameKo));assert.equal((node.innerHTML.match(/class="career-slot-open"/g)||[]).length,1);assert.match(node.innerHTML,/이어하기/);assert.ok(node.innerHTML.includes('data-career-id="'+savedId+'"'));
click({action:"saves"});assert.equal(ctx.__test.page(),"saves");assert.match(node.innerHTML,/data-welcome-mode="saves"/);assert.match(node.innerHTML,/저장된 커리어/);assert.ok(node.innerHTML.includes('data-save="'+savedId+'"'));click({save:savedId});assert.equal(ctx.__test.page(),"dashboard");assert.equal(ctx.__test.career().id,savedId);
// Startup restrictions must not hide a career already playing in another division.
const top=world.find(l=>l.id==="ENG1");
core.write(storage,core.createCareer("기존 감독",top,top.teams[0].id,"existing"));
click({action:"saves"});
assert.match(node.innerHTML,/data-save="existing"/);
click({save:"existing"});
assert.equal(ctx.__test.page(),"dashboard");
assert.equal(ctx.__test.career().leagueId,"ENG1");
assert.match(html,/career-launch\.css\?v=1/);assert.match(read("game/career-launch.css"),/font-weight:700/);assert.match(read("game/career-launch.css"),/prefers-reduced-motion:reduce/);
assert.match(html,/career-setup\.css\?v=1/);assert.match(read("game/career-setup.css"),/onboarding-scene/);assert.match(html,/onboarding\.css\?v=12-continuous-rail/);assert.match(read("game/onboarding.css"),/onboarding-step-1 \.onboarding-content\{[^}]*justify-content:center/);assert.match(read("game/onboarding.css"),/onboarding-step-1 \.coach-carousel-top\{[^}]*justify-content:center/);assert.match(read("game/onboarding.css"),/manager-name-entry input\{[^}]*font-weight:700/);assert.match(read("game/onboarding.css"),/manager-name-stage\{[^}]*grid-template-columns/);assert.match(read("game/onboarding.css"),/prefers-reduced-motion:reduce/);assert.match(read("game/onboarding.css"),/club-reveal-wipe/);assert.match(read("game/onboarding.css"),/draft-club-reveal\{display:none!important\}/);
console.log("PASS: six-stage career draft, 27 coaches, circular card selection, keyboard, centered coach carousel, grid/rail selection and swipe, preview motion gating, country/league availability, club rating and explicit choice, persisted back navigation, appointment and save");

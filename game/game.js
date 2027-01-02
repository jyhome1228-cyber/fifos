"use strict";
const core=window.FIFOSCore, comp=window.FIFOSCompetitions, match=window.FIFOSMatch, lineup=window.FIFOSLineup, details=window.FIFOSTactics, live=window.FIFOSLive, fitness=window.FIFOSFitness, discipline=window.FIFOSDiscipline, ai=window.FIFOSAI, ratings=window.FIFOSRatings, seasonStats=window.FIFOSSeasonStats, el=document.getElementById("game-app"), base=new URL("../",document.currentScript.src);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=v=>Number(v).toLocaleString("ko-KR"), state={page:"launch",step:1,manager:"",coachId:"",coachSet:1,country:"",league:"",club:"",career:null,tab:"overview",squadFilter:"all",squadQuery:"",cupCode:"",tactic:"balanced",reportRound:null,statMode:"rank",statMetric:"goals",statClub:"all",statAll:false,statRound:null,lineupDraft:null,detailDraft:null,lineupDirty:false,slotIndex:5,lineupCandidate:"",lineupFilter:"all",lineupAdvanced:false,error:"",storageError:""};
let postMatch=null;
let legendaryTeams=null,legendaryRequest=null,legendaryError="";
let challengerData=null,challengerTeams=null,challengerRequest=null,challengerError="";
let leagues=[],saves=[],liveSession=null,liveTimer=null,pitchController=null,tacticDrag=null,tacticDropTarget=null;
let packPlayers=null,packRequest=null,packLoadError="",packTimer=null,packUI={collectionMode:"owned",filter:"all",error:"",reveal:null};
const firstCareerRestricted=()=>{if(saves.length)return false;if(accountMode==="cloud")return accountInfo().welcomePending!==false;try{return localStorage.getItem("forza.firstCareerCreated")!=="1"}catch{return true}};
const canStartLeague=l=>!!l?.ready&&core.CAREER_LEAGUE_IDS.includes(l.id)&&(!firstCareerRestricted()||l.id==="ENG3");
const currentLeague=()=>leagues.find(l=>l.id===state.league);
// Indexed source clubs: the league array is replaced after data loads, never
// modified by a career. Special rosters remain independently loaded.
let rawClubSource=null,rawClubIndex=new Map(),menuClubs=null;
const rawClub=id=>{
 if(menuClubs)return menuClubs.get(id);
 if(rawClubSource!==leagues){rawClubSource=leagues;rawClubIndex=new Map();for(const league of leagues)for(const team of league.teams)if(!rawClubIndex.has(team.id))rawClubIndex.set(team.id,team);}
 return rawClubIndex.get(id)||legendaryTeams?.find(t=>t.id===id)||challengerTeams?.find(t=>t.id===id);
};
const seasonLeagues=s=>window.FIFOSWorldSeason.leagues(s,leagues);
const careerLeague=s=>{const l=seasonLeagues(s).find(x=>x.id===s?.leagueId);return window.FIFOSRoster?.withLeague(s,l)||l;};
// Resolve each roster once during a synchronous dashboard render. Do not
// retain the map across transfers, training, navigating, or live matches.
let dashboardTeams=null;
const byClub=id=>{
 if(!dashboardTeams||state.page!=="dashboard")return resolveClub(id);
 if(!dashboardTeams.has(id))dashboardTeams.set(id,resolveClub(id));
 return dashboardTeams.get(id);
};
const resolveClub=id=>{
 // A live fixture already has its two registered squads. Resolving each past
 // commentary entry through withTeam would replay the career ledgers again.
 // Keep those same squads through the final overlay. The commit path
 // clears frames before it projects any new career or transfer data.
 if(state.page==="live"&&liveSession&&(!liveSession.finished||liveSession.frames?.length)&&id){
  if(liveSession.team?.id===id)return liveSession.team;
  if(liveSession.opponent?.id===id)return liveSession.opponent;
 }
 const t=rawClub(id);
 if(t?.id?.startsWith("LEG-")||t?.id?.startsWith("SC-"))return t;
 return ["dashboard","live","prematch","match-loading","postmatch"].includes(state.page)&&state.career?window.FIFOSRoster?.withTeam(state.career,t)||t:t;
};
function logo(t,cls="club-mark",forceNight=false){
 const matchNight=["broadcast-team-crest","ft-team-crest","player-event-crest"].includes(cls),night=forceNight||matchNight||["hub-match-crest","club-hero-crest","draft-appointment-crest","appointment-handoff-crest","select-club-bigcrest","draft-reveal-crest","resume-mark","squad-header-crest","tac-header-crest","pm-crest","broadcast-crest","broadcast-art-crest","ft-crest","replay-crest","cup-night-mark"].includes(cls);
 const safe=p=>typeof p==="string"&&/^public\/assets\/[a-z0-9_./-]+$/i.test(p)&&!p.includes(".."),reverse=night&&safe(t?.crest?.reversePath)?t.crest.reversePath:null,p=reverse||t?.crest?.primaryPath;
 // Use the authored white crest in dark match UI; never paint a white tile behind it.
 const fallback=night&&!reverse&&safe(p)?(/\.svg$/i.test(p)?" crest-primary-fallback":" crest-raster-fallback"):"";
 return safe(p)?'<img class="'+cls+(night?" crest-on-dark":"")+fallback+'" src="'+esc(new URL(p+(reverse?"?v=white-outline1":""),base).href)+'" alt="">':'<span class="'+cls+' club-initial">'+esc(t?.shortName||"FC")+'</span>';
}
const coaches=window.FORZACoaches;
 const coachSheets=new Set();
 function watchCoachSheet(sheet,url){
  if(coachSheets.has(sheet)||typeof Image==="undefined")return;
  coachSheets.add(sheet);
  const image=new Image();
  image.onerror=()=>{
   image.onerror=null;
   setTimeout(()=>{
    const retry=url+"?coachRetry=1";
    image.onload=()=>document.documentElement.style.setProperty("--coach-sheet-"+sheet,'url("'+retry+'")');
    image.src=retry;
   },1300);
  };
  image.src=url;
 }
 function coachAvatar(id,cls="coach-avatar"){const p=coaches.byId(id);if(!p)return "";const url=new URL("public/assets/coaches/coach-set-"+String(p.sheet).padStart(2,"0")+".webp",base).href;watchCoachSheet(p.sheet,url);return '<span aria-hidden="true" class="'+cls+'" style="background-image:var(--coach-sheet-'+p.sheet+',url(\''+esc(url)+'\'));background-position:'+((p.position%3)*50)+'% '+(Math.floor(p.position/3)*50)+'%"></span>';}
// Reuse the existing original portrait atlas for a staff member distinct from the selected manager.
function assistantPortrait(c=state.career){const selected=state.page==="wizard"?state.coachId:c?.managerProfileId||state.coachId,p=coaches.profiles.find(x=>x.id==="COACH027"&&x.id!==selected)||coaches.profiles.find(x=>x.id!==selected);return p?coachAvatar(p.id,"coach-avatar assistant-face"):"";}
// Keep all portraits mounted; selection moves the existing cards rather than rebuilding the screen.
const coachIndex=()=>Math.max(0,coaches.profiles.findIndex(p=>p.id===state.coachId));
function coachOffset(index,active){const n=coaches.profiles.length;return ((index-active+Math.floor(n/2)+n)%n)-Math.floor(n/2);}
function coachPosition(index,active){
 const offset=coachOffset(index,active),distance=Math.abs(offset),visible=distance<=2;
 return {offset,distance:Math.min(distance,3),visible};
}
function coachPicker(){
 const active=coachIndex(),profiles=coaches.profiles,selected=coaches.byId(state.coachId);
 const cards=profiles.map((p,i)=>{const pos=coachPosition(i,active);return '<button type="button" class="coach-carousel-card" data-coach="'+esc(p.id)+'" data-distance="'+pos.distance+'" data-coach-offset="'+pos.offset+'" data-visible="'+pos.visible+'" style="--coach-offset:'+pos.offset+'" aria-hidden="'+!pos.visible+'" aria-pressed="'+(selected?.id===p.id)+'" tabindex="'+(i===active?0:-1)+'" aria-label="'+esc(p.nameKo+", "+p.country+", "+p.age+"세")+'"><span class="coach-carousel-frame">'+coachAvatar(p.id,"coach-avatar coach-carousel-photo")+'<span class="coach-carousel-selected" aria-hidden="true">✓</span></span><span class="coach-carousel-caption"><strong>'+esc(p.nameKo)+'</strong><small class="coach-carousel-english">'+esc(p.name)+'</small><small>'+esc(p.country)+' · '+p.age+'세</small></span></button>'}).join("");
 return '<section class="coach-carousel" aria-label="감독 선택"><div class="coach-carousel-top"><span class="coach-carousel-label">'+(selected?'선택한 감독':'감독을 선택하세요')+'</span><span class="coach-carousel-counter"><b>'+String(active+1).padStart(2,"0")+'</b><span> / '+profiles.length+'</span></span></div><div class="coach-carousel-stage" role="group" aria-label="감독 카드. 드래그 또는 좌우 방향키로 탐색"><div class="coach-carousel-track">'+cards+'</div><button type="button" class="coach-carousel-arrow coach-carousel-prev" data-coach-move="-1" aria-label="이전 감독"><i aria-hidden="true"></i></button><button type="button" class="coach-carousel-arrow coach-carousel-next" data-coach-move="1" aria-label="다음 감독"><i aria-hidden="true"></i></button></div><span class="coach-carousel-announcement" role="status" aria-live="polite">'+esc(selected?selected.nameKo+' 감독 선택됨':'감독을 선택하세요.')+'</span></section>';
}
function selectCoachAt(index,focusCard=false){
 if(state.page!=="wizard"||state.step!==1||!Number.isInteger(index))return;
 const profiles=coaches.profiles,n=profiles.length,p=profiles[(index%n+n)%n];if(!p)return;
 state.coachId=p.id;state.coachSet=p.sheet;
 const carousel=el.querySelector?.(".coach-carousel");
 // DOM-independent fallback for non-browser rendering and tests.
 if(!carousel?.querySelectorAll){render();return;}
 const active=coachIndex();
 carousel.querySelectorAll(".coach-carousel-card").forEach((card,i)=>{
  const pos=coachPosition(i,active);
  card.dataset.coachWrap=String(Math.abs(Number(card.dataset.railOffset??card.dataset.coachOffset??0)-pos.offset)>2);card.dataset.coachOffset=String(pos.offset);card.dataset.distance=String(pos.distance);card.dataset.visible=String(pos.visible);
  card.style.setProperty("--coach-offset",String(pos.offset));
  card.setAttribute("aria-hidden",String(!pos.visible));card.setAttribute("aria-pressed",String(i===active));card.tabIndex=i===active?0:-1;
 });
 const label=carousel.querySelector(".coach-carousel-label");if(label)label.textContent="선택한 감독";
 const count=carousel.querySelector(".coach-carousel-counter b");if(count)count.textContent=String(active+1).padStart(2,"0");
 const announcement=carousel.querySelector(".coach-carousel-announcement");if(announcement)announcement.textContent=p.nameKo+" 감독 선택됨";
 const selection=el.querySelector(".onboarding-selection");if(selection)selection.innerHTML='<span>선택</span><strong>'+esc(p.nameKo)+'</strong>';
 const next=el.querySelector('[data-action="next"]');if(next)next.disabled=false;
 lastWizardPreviewKey=[1,state.coachSet,state.coachId,state.country,state.league,state.club].join(":");
 if(focusCard)carousel.querySelector('[data-coach="'+p.id+'"]')?.focus?.({preventScroll:true});
}

const button=(label,action,classes="button",disabled=false)=>'<button type="button" class="'+classes+'" data-action="'+action+'" '+(disabled?"disabled":"")+'>'+esc(label)+'</button>';

// The tutorial follows actual match state, not a separate saved progress flag.
function firstMatchGuideActive(c){
 if(!c||c.seasonHistory?.length||c.seasonCarry?.matches>0||c.welcomeTour?.version===2&&c.welcomeTour.step>=6)return false;
 if(window.FIFOSOnboardingMissions?.facts?.(c)?.match)return false;
 return !(c.fixtures||[]).some(f=>[f.home,f.away].includes(c.clubId)&&match.played(f));
}
const FIRST_MATCH_HINTS={
 preview:"선발을 확인하세요.",
 lineup:"명단을 확인하고 경기장을 살펴보세요.",
 venue:"킥오프로 경기를 시작하세요."
};
function firstMatchAction(html,key,enabled){
 // Home/match and the result already have their actual next action and
 // an inline coach note. Only explain the current pre-match control.
 if(!enabled||!FIRST_MATCH_HINTS[key])return html;
 return html.replace("<button ",'<button aria-describedby="first-match-step-tip" data-first-match-target="'+key+'" ')+'<p class="first-match-step-tip" id="first-match-step-tip" role="status" data-guide-step="'+key+'">'+assistantPortrait()+'<strong>수석 코치</strong><span>'+FIRST_MATCH_HINTS[key]+'</span></p>';
}
function coachBrief(copy,stage){
 return '<aside class="coach-entry-note" aria-label="수석 코치 안내">'+assistantPortrait()+'<div class="coach-brief-speech"><strong>수석 코치</strong><span>'+esc(copy)+'</span>'+(stage?'<small>'+esc(stage)+'</small>':"")+'</div></aside>';
}

let accountApi=null,accountMode="gate",accountSignup=false,accountInitError="",accountBusy=false,accountFeedback="";
function careerStorage(){return accountMode==="cloud"?accountApi?.storage()||{getItem:()=>null,setItem(){throw Error("클라우드 저장소가 연결되지 않았습니다.");}}:localStorage;}
function legacySaves(){try{return core.read(localStorage).filter(c=>Object.hasOwn(core.NAMES,c.leagueId));}catch{return [];}}
function accountInfo(){return accountApi?.view()||{phase:accountInitError?"error":"loading",error:accountInitError,signedIn:false,count:0};}
function accountStatusBar(){
 if(document.getElementById("cloud-save-status"))return;
 const bar=document.createElement("div");bar.className="cloud-save-notice";bar.hidden=true;
 bar.innerHTML='<span id="cloud-save-status" role="status" aria-live="polite"></span><span class="cloud-save-controls" hidden><button type="button" data-sync="retry">재시도</button><button type="button" data-sync="backup">백업 다운로드</button></span>';
 bar.addEventListener("click",event=>{const action=event.target.closest("[data-sync]")?.dataset.sync;try{if(action==="retry")accountApi?.retry();if(action==="backup")accountApi?.downloadBackup();}catch(e){FIFOSDialogs.notice({title:"저장 안내",copy:e.message});}});
 document.body.append(bar);
}
// Warm the sign-in SDK alongside league data. Only start auth after the catalog is ready.
let accountModule;
function loadAccountModule(){
 return accountModule??=import("./account.js?v=live08-20261225-cloud2-welcome1-forza-quietsave1-prizes31-finalqa1-inbox2-growthfast-delete1-careergift2-sync28-postmatch8").catch(err=>{accountModule=null;throw err});
}
async function startAccounts(){
 accountMode="gate";state.page="account";accountStatusBar();render();
 try{
  accountApi=await loadAccountModule();
  accountApi.connect(()=>{
   const info=accountInfo();accountFeedback="";accountBusy=false;
   // A delayed Firebase response must never interrupt local play.
   if(accountMode==="local")return;
   if(info.phase==="cloud"){accountSignup=false;accountMode="cloud";state.page="launch";state.career=null;readSaves();}
   else{accountMode="gate";state.page="account";state.career=null;}
   render();
  });
 }catch(error){accountInitError="Firebase 연결을 시작하지 못했습니다. 로컬로 바로 플레이할 수 있습니다.";render();}
}
let slowAccountTimer;
function passwordField(id,caption,autocomplete,placeholder,action=""){
 return '<div class="account-label"><label for="'+id+'">'+caption+'</label>'+action+'</div>'+
  '<div class="account-secret"><input id="'+id+'" type="password" autocomplete="'+autocomplete+'" required minlength="6" placeholder="'+placeholder+'">'+
  '<button type="button" class="account-reveal" aria-controls="'+id+'" aria-label="'+caption+' 표시" aria-pressed="false" data-account-action="reveal">'+
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="account-slash" d="M4 4L20 20"/></svg></button></div>';
}
function accountForm(title){
 const reset=accountSignup?"":'<button type="button" data-account-action="reset" '+(!accountApi||accountBusy?'disabled':'')+'>비밀번호 찾기</button>';
 return '<form id="fifos-account-form" class="account-form">'+
  '<label for="account-email">이메일</label><input id="account-email" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" required placeholder="이메일 주소">'+
  passwordField("account-password","비밀번호",accountSignup?"new-password":"current-password",accountSignup?"6자 이상 입력":"비밀번호 입력",reset)+
  (accountSignup?passwordField("account-confirm","비밀번호 확인","new-password","비밀번호 다시 입력"):'')+
  '<p id="account-message" class="account-feedback" role="status"></p>'+
  '<button type="submit" class="account-primary" '+(!accountApi||accountBusy?'disabled':'')+'>'+title+'</button></form>';
}
function renderAccount(){
 clearTimeout(slowAccountTimer);
 const info=accountInfo(),local=info.signedIn||info.phase==="loading"||accountBusy?[]:legacySaves(),loading=info.phase==="loading",signed=info.signedIn;
 const title=accountSignup?"회원가입":"로그인";
 const localButton='<button type="button" class="account-secondary" data-account-action="local" '+(accountBusy?'disabled':'')+'>'+(local.length?'로컬 커리어 열기':'가입 없이 시작하기')+'</button>';
 if(loading&&signed)slowAccountTimer=setTimeout(()=>{
  if(state.page!=="account"||accountInfo().phase!=="loading"||!accountInfo().signedIn)return;
  const line=el.querySelector(".account-progress");
  if(!line)return;
  line.textContent="클라우드 응답이 늦어지고 있습니다. 계속 기다리거나 다시 연결하세요.";
  line.insertAdjacentHTML("afterend",'<button type="button" class="account-secondary" data-account-action="reconnect">저장소 다시 연결</button>');
 },20000);
 const controls=loading?'<p class="account-help account-progress" role="status">'+(signed?"클라우드 커리어를 불러오고 있습니다.":"로그인 상태를 확인하고 있습니다.")+'</p>':signed?'<p class="account-help" role="alert">'+esc(info.error||"계정 저장소 연결을 확인해 주세요.")+'</p><button type="button" class="account-primary" data-account-action="reconnect">저장소 다시 연결</button><button type="button" class="account-secondary" data-account-action="logout">다른 계정으로 로그인</button>':
 accountForm(title);
 const toggle=loading||signed?"":'<button type="button" data-account-action="toggle" '+(accountBusy?'disabled':'')+'>'+(accountSignup?'기존 계정 로그인':'회원가입')+'</button>';
 const help=loading||signed?"":accountSignup?
  '<aside class="coach-entry-note account-cloud" aria-label="수석 코치 안내">'+assistantPortrait()+'<p class="account-help">커리어 3개까지 클라우드에 저장하세요.<strong>시작 자금 1,000 EP</strong></p></aside>':
  '<p class="account-help account-cloud">커리어를 최대 3개까지 여러 기기에서 이어갈 수 있어요.</p>';
 el.innerHTML=welcomeScene('<header class="welcome-menu-heading"><span class="welcome-season">2026/27 시즌</span><img class="account-wordmark" src="'+esc(new URL("game/forza-eleven-wordmark.svg",base).href)+'" width="434" height="55" alt="FORZA ELEVEN"></header>'+
  '<div class="account-shell"><div class="account-links"><h1 id="welcome-title" tabindex="-1" aria-label="포르자 일레븐 '+title+'">'+title+'</h1>'+toggle+'</div>'+help+controls+
  (signed||loading?'<p class="account-feedback" role="status">'+esc(accountFeedback)+'</p>':'')+
  '<div class="account-local">'+localButton+'<p class="account-help">이 브라우저에만 자동 저장됩니다.'+(local.length?' 저장된 커리어 '+local.length+'개':'')+'</p></div></div>',"account");
 if(!loading&&!signed)el.querySelector("#account-message").textContent=accountFeedback||info.error||"";
}
function renderAccountImport(){
 const records=legacySaves(),existing=new Set(saves.map(s=>s.id)),full=saves.length>=3;
 const rows=records.slice().reverse().map(c=>{const t=rawClub(c.clubId);return '<button class="save-card" type="button" data-account-action="import-one" data-career-id="'+esc(c.id)+'" '+(full||existing.has(c.id)?'disabled':'')+'><div class="coach-save-icons">'+logo(t)+'</div><span class="welcome-save-identity"><strong>'+esc(t?.nameKo||c.clubId)+'</strong><small>'+esc(c.manager)+' · '+esc(c.season)+' · '+esc(c.round)+'라운드</small></span><span class="welcome-save-action">'+(existing.has(c.id)?'복사됨':full?'슬롯 없음':'복사')+'</span></button>';}).join("");
 el.innerHTML=welcomeScene('<header class="welcome-menu-heading"><span class="welcome-season">클라우드 '+saves.length+' / 3</span><h1 id="welcome-title">로컬 커리어 가져오기</h1></header><div class="account-shell"><p class="account-help">선택한 커리어를 계정에 복사합니다. 원래 로컬 저장은 삭제되지 않습니다.</p><div class="save-list welcome-save-list">'+(rows||'<p>이 브라우저에 저장된 커리어가 없습니다.</p>')+'</div><p class="account-feedback" role="status">'+esc(accountFeedback)+'</p><button class="account-secondary" type="button" data-account-action="launch">돌아가기</button></div>',"saves");
}
function openAccountGate(){
 accountMode=accountInfo().phase==="cloud"?"cloud":"gate";state.page=accountMode==="cloud"?"launch":"account";state.career=null;accountFeedback="";if(accountMode==="cloud")readSaves();return render();
}
async function accountAction(b){
 const action=b.dataset.accountAction;
 if(action==="reveal"){
  const input=b.parentElement.querySelector("input"),show=input.type==="password";
  input.type=show?"text":"password";b.setAttribute("aria-pressed",String(show));return;
 }
 if(accountBusy&&["toggle","reset","local"].includes(action))return;
 const field=el.querySelector("#account-email"),email=field?.value.trim()||"";
 accountFeedback="";
 try{
  if(action==="toggle"){
   accountSignup=!accountSignup;render();
   el.querySelector("#account-email").value=email;
   el.querySelector("#welcome-title").focus({preventScroll:true});return;
  }
  if(action==="local"){if(accountBusy)return;accountMode="local";state.page="launch";state.career=null;readSaves();return render();}
  if(action==="gate"){return openAccountGate();}
  if(action==="launch"){state.page="launch";readSaves();return render();}
  if(action==="import"){state.page="account-import";readSaves();return render();}
  if(action==="import-one"){
   if(accountMode!=="cloud"||saves.length>=3)throw Error("클라우드 슬롯이 모두 사용 중입니다.");
   const c=legacySaves().find(v=>v.id===b.dataset.careerId);if(!c)throw Error("로컬 커리어를 찾을 수 없습니다.");
   const claims=FIFOSPlayerPacks.prizeIds(c);
   if(claims.length)await accountApi.claimManagerPrizes(null,c,claims);
   else core.write(careerStorage(),c);
   readSaves();accountFeedback="복사 요청 완료. 클라우드 저장 상태를 확인해 주세요.";return render();
  }
  if(action==="delete"){
   const saved=saves.find(c=>c.id===b.dataset.careerId);if(!saved||!["cloud","local"].includes(accountMode))return;
   const isCloud=accountMode==="cloud",owner=accountInfo().uid,deleteMode=accountMode;
   const key=saved.qaScenario?null:titleKey(),ls=leagueTitles(saved),cs=cupTitles(saved),wins=[...ls,...cs],feats=careerFeats(saved,ls,cs);
   if(wins.length)wins[0].feats=feats;
   else if(feats.length)wins.push({feats,onlyFeats:true});
   let keep=false;
   const option=key&&wins.length?'<label class="retain-titles"><input type="checkbox" checked>이 브라우저에 우승 기록과 감독 업적 남기기</label><p>대회·시즌·구단·리그 승점과 달성 업적만 남습니다. 다른 기기에는 동기화되지 않습니다.</p>':"";
   const ok=await opsDialog(isCloud?"클라우드 저장 삭제":"로컬 저장 삭제",esc(saved.manager)+" 감독의 커리어를 삭제할까요? "+(isCloud?"다른 기기에서도 삭제되며 기존 로컬 저장은 유지됩니다.":"이 브라우저에서 삭제되며 복구할 수 없습니다.")+(FIFOSPlayerPacks.prizeIds(saved).length?"<p>이 커리어에서 받은 업적 티켓과 선수팩은 삭제되며 다른 구단에서 다시 받을 수 없습니다.</p>":"")+option,"삭제",false,d=>{keep=!!d.querySelector(".retain-titles input")?.checked},"삭제에 동의합니다.");
   if(!ok||accountMode!==deleteMode||(isCloud&&owner!==accountInfo().uid)||(key&&key!==titleKey())||!saves.some(c=>c.id===saved.id))return;
   if(isCloud)await accountApi.deleteCareer(saved.id,"삭제에 동의합니다.");
   else{const records=core.read(localStorage);if(!records.some(c=>c.id===saved.id&&JSON.stringify(c)===JSON.stringify(saved)))throw Error("커리어가 변경되었습니다. 다시 불러와 주세요.");localStorage.setItem(core.SAVE_KEY,core.encode(records.filter(c=>c.id!==saved.id)));}
   if(keep&&key)try{localStorage.setItem(key,JSON.stringify([...archivedTitles(key),...wins]))}catch{accountFeedback="커리어를 삭제했지만 이 브라우저에 우승 이력을 남기지 못했습니다.";opsNote(accountFeedback)}
   readSaves();return render();
  }
  if(action==="logout"){await accountApi.logout();return;}
  if(action==="reconnect"){if(b.disabled||accountInfo().phase==="cloud")return;b.disabled=true;await accountApi.reconnect();return;}
  if(action==="reset"){
   const message=el.querySelector("#account-message");
   if(!field.validity.valid){
    message.textContent=email?"이메일 주소를 확인해 주세요.":"이메일을 입력해 주세요.";
    field.setAttribute("aria-invalid","true");field.setAttribute("aria-describedby",message.id);field.focus();return;
   }
   b.disabled=true;message.textContent="재설정 안내를 요청하고 있습니다.";
   try{
    await accountApi.reset(email);
    message.textContent="등록된 이메일이라면 비밀번호 재설정 안내가 발송됩니다.";
   }catch(error){message.textContent=accountApi.accountError(error);}
   finally{b.disabled=false;}
   return;
  }
 }catch(error){accountFeedback=accountApi?.accountError(error)||error.message;}
 if(state.page==="account"||state.page==="account-import")render();
 else if(accountFeedback)FIFOSDialogs.notice({title:"계정 안내",kind:"error",copy:accountFeedback});
}
el.addEventListener("input",e=>{
 const form=e.target.form;
 if(form?.id!=="fifos-account-form")return;
 const invalid=form.querySelector('[aria-invalid="true"]');
 if(invalid&&invalid!==e.target&&!(invalid.id==="account-confirm"&&e.target.id==="account-password"))return;
 invalid?.removeAttribute("aria-invalid");invalid?.removeAttribute("aria-describedby");
 form.querySelector(".account-feedback").textContent="";
});
el.addEventListener("submit",async e=>{
 if(e.target.id!=="fifos-account-form")return;e.preventDefault();if(!accountApi||accountBusy)return;
 const email=el.querySelector("#account-email").value.trim(),password=el.querySelector("#account-password").value;
 const confirm=el.querySelector("#account-confirm"),message=el.querySelector("#account-message");
 if(accountSignup&&password!==confirm.value){
  message.textContent="비밀번호 확인이 일치하지 않습니다.";
  confirm.setAttribute("aria-invalid","true");confirm.setAttribute("aria-describedby",message.id);confirm.focus();return;
 }
 message.textContent="";
 el.querySelectorAll(".account-shell [data-account-action]").forEach(button=>button.disabled=true);
 accountBusy=true;const b=e.target.querySelector("button[type=submit]");b.disabled=true;b.textContent="확인 중…";
 try{await accountApi.login(email,password,accountSignup);}
 catch(error){
  accountBusy=false;accountFeedback=accountApi.accountError(error);
  if(state.page==="account"){
   render();el.querySelector("#account-email").value=email;
   el.querySelector(error.code==="auth/email-already-in-use"?"#account-email":"#account-password").focus();
  }
 }
});

function readSaves(readback){try{
 const storage=careerStorage();saves=(readback?readback(storage):core.read(storage)).filter(s=>Object.hasOwn(core.NAMES,s.leagueId));state.storageError="";
 // Gate mode is read-only. Apply the identical recall to every slot of the
 // selected local or authenticated cloud account, using normal conflict checks.
 if(!menuClubs&&(accountMode==="local"||accountMode==="cloud")){
  for(let i=0;i<saves.length;i++){
   const prev=saves[i],next=FIFOSPlayerPacks.recallLegends(prev,rawClub(prev.clubId));
   if(next===prev)continue;
   core.update(storage,prev,next);saves[i]=next;
   if(state.career?.id===prev.id)state.career=next;
  }
 }
 }catch(e){saves=[];state.storageError="저장소를 읽을 수 없습니다. 기존 데이터 보호를 위해 새로 저장하지 않습니다. "+e.message}}
function welcomePhoto(){
 const latest=saves[saves.length-1],saved=latest&&rawClub(latest.clubId),ready=leagues.find(l=>l.ready),fallback=menuClubs?.values().next().value||ready?.teams.find(t=>window.FORZAStadiums?.resolve(t))||ready?.teams[0];
 const t=saved&&window.FORZAStadiums?.resolve(saved)?saved:fallback;
 return (t?stadiumPhoto(t,"welcome-stadium",true):"").replace('loading="lazy"','loading="eager" fetchpriority="high"');
}
function welcomeScene(panel,mode="menu",overlay=""){
 const photo=welcomePhoto();
 return '<section class="career-welcome career-launch-scene" data-welcome-mode="'+mode+'" aria-labelledby="welcome-title"><div class="welcome-image'+(photo?'':' welcome-image-fallback')+'" aria-hidden="true">'+(photo||'<img src="'+esc(new URL("game/forza-eleven-wordmark.svg",base).href)+'" alt="">')+'</div><div class="welcome-layout"><div class="welcome-copy welcome-menu-panel">'+panel+'</div></div>'+overlay+'</section>';
}
window.ForzaStadium?.watch(()=>state.page==="live"?liveSession:null,()=>state.page);
function launch(overlay=""){
 const cloud=accountMode==="cloud",info=accountInfo(),full=saves.length>=3,blocked=!!state.storageError;
 const active=saves.filter(c=>!c.qaScenario).reverse();
 const label=cloud?info.email:"로컬 모드";
 const accountTop='<div class="account-mini">'+(window.ForzaStadium?.button()||"")+'<span class="career-account" title="'+esc(label)+'">'+esc(label)+'</span>'+(cloud?'<button type="button" data-account-action="import">로컬 가져오기</button><button type="button" data-account-action="logout">로그아웃</button>':'<button type="button" data-account-action="gate">로그인 / 회원가입</button>')+'</div>';
 const slots=active.length?'<div class="career-slots launch-saves" role="group" aria-label="저장된 커리어">'+active.map((c,i)=>careerSlot(c,false,i===0)).join("")+'</div>':"";
 const hint=blocked?"저장소 확인 필요":"감독 등록 및 구단 선택";
 const create=full?"":'<button type="button" class="button welcome-primary" data-action="new" '+(blocked?'disabled':'')+'><strong>새 커리어 시작</strong><small>'+hint+'</small></button>';
 const browse='<button type="button" class="button welcome-secondary" data-action="saves" '+(!saves.length?'disabled':'')+' aria-haspopup="dialog"><strong>저장 목록'+(saves.length?' 관리':'')+'</strong><small>'+(cloud?"클라우드":"로컬")+' · '+saves.length+' / 3</small></button>';
 const intro=!active.length&&!blocked&&!full?coachBrief("새 커리어 시작을 눌러 첫 구단에 부임하세요.","첫 커리어"):"";
 el.innerHTML=welcomeScene('<header class="welcome-menu-heading"><span class="welcome-season">2026/27 시즌</span><h1 id="welcome-title" tabindex="-1" data-motion-text="title">감독 커리어</h1></header><div class="welcome-actions">'+accountTop+intro+'</div>'+slots+'<div class="welcome-actions launch-tools">'+create+browse+'</div>'+(!overlay&&(state.storageError||state.error)?'<p role="alert" class="error">'+esc(state.storageError||state.error)+'</p>':''),'menu',overlay);
}
function careerCaption(c){
 return esc(c.manager)+' · <span>'+esc(c.season)+' · '+esc(c.round)+'라운드</span>';
}
// Keep the launch cards and management dialog on the same save IDs.
function careerSlot(c,manage,first=false){
 const t=rawClub(c.clubId),name=esc(t?.nameKo||c.clubId);
 if(c.qaScenario)return '<button class="career-slot-empty" type="button" data-account-action="delete" data-career-id="'+esc(c.id)+'">임시 테스트 저장 정리</button>';
 const remove=manage?'<button class="career-slot-delete" type="button" data-account-action="delete" data-career-id="'+esc(c.id)+'" aria-label="'+name+' '+esc(c.manager)+' 커리어 삭제">삭제</button>':"";
 const kind=manage?"career-slot-open save-card":first?"resume-club career-slot-open":"career-slot-open";
 return '<div class="career-slot"><button class="'+kind+'" type="button" data-save="'+esc(c.id)+'">'+logo(t,"career-slot-mark")+'<span><strong>'+name+'</strong><small>'+careerCaption(c)+'</small></span><span class="career-slot-play">'+(first?"바로 이어하기":"이어하기")+'</span></button>'+remove+'</div>';
}
function saveList(){
 const list=saves.slice().reverse().map(c=>careerSlot(c,true)).join("");
 const empty=!saves.length&&!state.storageError?'<p class="welcome-no-saves">저장된 커리어가 없습니다.</p>':"";
 const error=state.storageError||state.error;
 const sheet='<dialog class="career-save-sheet" aria-labelledby="save-title" data-welcome-mode="saves"><header><h2 id="save-title">저장된 커리어</h2><span>'+(accountMode==="cloud"?"클라우드":"로컬")+' · '+saves.length+' / 3</span></header><div class="career-slots">'+list+empty+'</div>'+(error?'<p class="error" role="alert">'+esc(error)+'</p>':'')+'<div class="welcome-save-footer"><button class="button secondary" type="button" autofocus data-action="launch">닫기</button></div></dialog>';
 launch(sheet);
 const dialog=el.querySelector(".career-save-sheet");
 if(!dialog)return;
 const dismiss=()=>dialog.querySelector('[data-action="launch"]').click();
 dialog.addEventListener("cancel",e=>{e.preventDefault();dismiss()});
 dialog.addEventListener("click",e=>{
  if(e.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();
 });
 dialog.showModal();
}

function colorLuminance(c){
 const n=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return n[0]*.2126+n[1]*.7152+n[2]*.0722;
}
function brandColor(v){return /^#[0-9a-f]{6}$/i.test(v||"")?v:null;}
function clubColor(t){
 // White/cream crests use the registered second club colour for UI contrast.
 const options=[t?.crest?.primaryColor,t?.primaryColor,t?.secondaryColor,t?.crest?.reverseColor];
 return options.find(c=>brandColor(c)&&colorLuminance(c)<.80)|| (t?"#363636":"#172A45");
}
function readableClubColor(raw){
 let ui=[1,3,5].map(i=>parseInt(raw.slice(i,i+2),16));
 const hex=()=>"#"+ui.map(n=>n.toString(16).padStart(2,"0")).join("");
 // White text on a button and dark accent text on a tinted near-white surface.
 while(colorLuminance(hex())>.145)ui=ui.map(n=>Math.floor(n*.92));
 return hex();
}
// Common game navigation and panels use one stable navy palette.
const GAME_UI_NAVY=Object.freeze({brand:"#254B74",ui:"#203B59",accent:"#90CBEE"});
function clubTint(t){
 return 'style="--team-kit:'+clubColor(t)+';--team-deep:'+readableClubColor(clubColor(t))+';--club-color:'+GAME_UI_NAVY.ui+';--club-ui:'+GAME_UI_NAVY.ui+';--club-accent:'+GAME_UI_NAVY.accent+'"';
}
function applyClubTheme(){
 const t=state.page==="wizard"&&state.step>=4?rawClub(state.club):["dashboard","live","prematch","match-loading","postmatch"].includes(state.page)?rawClub(state.career?.clubId):null;
 if(el.style.getPropertyValue?.("--theme-brand")!==GAME_UI_NAVY.brand)el.style.setProperty("--theme-brand",GAME_UI_NAVY.brand);
 if(el.style.getPropertyValue?.("--theme-ui")!==GAME_UI_NAVY.ui)el.style.setProperty("--theme-ui",GAME_UI_NAVY.ui);
 // Keep the existing layout and contrast rules; only the palette is fixed.
 const themed=t?"true":"false";if(el.dataset.clubTheme!==themed)el.dataset.clubTheme=themed;
}
function crestFamily(t){const s=String(t?.crest?.shape||"");return /ROUND|OVAL|CIRCULAR|SEAL|GEAR/.test(s)?"round":/ANGULAR|OCTAGON|HEXAGON|PENNANT|CUT_CORNER/.test(s)?"angular":"shield";}
function stadiumPhoto(t,cls="",decorative=false){
 const venue=cls==="pm-venue-photo",asset=window.FORZAStadiums?.resolve(t);
 if(!asset&&!venue)return "";
 const blue="public/assets/stadiums/STAD-04_royalblue-white_elite.webp";
 const path=asset?.image||blue;
 const fallback=path===blue?"public/assets/stadiums/STAD-08_red-white_elite.webp":blue;
 return '<img class="forza-stadium-photo '+esc(cls)+'" src="'+esc(new URL(path,base).href)+'" alt="'+(decorative?"":esc(t?.stadium?.nameKo||t?.stadium?.name||"홈 경기장"))+'" '+(venue?'loading="eager" fetchpriority="high" data-venue-fallback="'+esc(new URL(fallback,base).href)+'"':'loading="lazy"')+' decoding="async" width="1920" height="1280">';
}
document.addEventListener?.("error",e=>{
 const img=e.target,url=img?.dataset?.venueFallback;
 if(url){delete img.dataset.venueFallback;img.src=url}
},true);
function clubHero(t,l,s){
 const coach=coaches.byId(s.managerProfileId),stadium=t.stadium||{};
 return '<section class="club-hero" data-crest-family="'+crestFamily(t)+'" '+clubTint(t)+'>'+stadiumPhoto(t,"stadium-hero-photo",true)+logo(t,"club-hero-watermark")+'<div class="club-hero-content"><div class="club-hero-masthead">'+logo(t,"club-hero-crest")+'<div class="club-hero-meta"><span>'+esc(l.nameKo)+' · '+esc(s.season)+'</span><h2>'+esc(t.nameKo)+'</h2><p>'+esc(t.name||"")+'</p></div></div><div class="club-hero-location"><span>'+esc(t.city||"")+(t.foundedYear?' · EST. '+esc(t.foundedYear):'')+'</span><strong>'+esc(stadium.nameKo||stadium.name||"홈구장 미정")+'</strong></div><div class="club-hero-manager">'+(coach?coachAvatar(coach.id,"coach-avatar club-hero-avatar"):'')+'<div><span>감독</span><strong>'+esc(s.manager)+'</strong></div><button type="button" data-tab="club" class="hero-club-link">구단 정보 <span aria-hidden="true">↗</span></button></div></div></section>';
}

function playerPortrait(p){if(p.face&&(p.specialOrigin==="pack"||p.specialOrigin==="market"))return '<span class="identity-portrait recruit-portrait">'+window.FIFOSPlayerPacks.face(p,base)+'</span>';
 const f=window.FIFOSPlayerCards?.portraitFrame(p.portrait,p.id,base,careerPortraitAudit),initials=esc((p.name||p.nameKo||"?").split(/\s+/).map(x=>x[0]).slice(0,2).join(""));
 if(!f)return '<span class="identity-portrait portrait-placeholder" aria-hidden="true">'+initials+'</span>';
 return '<span class="identity-portrait atlas-guard" aria-hidden="true" style="'+window.FIFOSPlayerCards.portraitCss(p.portrait,p.id,base,careerPortraitAudit)+';aspect-ratio:'+f.width+'/'+f.height+'"><span class="portrait-fallback">'+initials+'</span></span>';
}
function starPlayers(t){const players=[...(t.players||[])].filter(p=>Number.isFinite(p.overall)).sort((a,b)=>b.overall-a.overall||a.id.localeCompare(b.id));return players.slice(0,3);}
let careerPortraitAudit={clips:{},offsetY:{}};
function framedPlayer(p,t,mini=false,options={}){p=window.FIFOSDevelopment?.withPortrait(p)||p;if(!window.FIFOSPlayerCards)return '<span class="card-art fe-card card-unavailable"><strong>'+esc(p.nameKo||p.name)+'</strong></span>';return window.FIFOSPlayerCards.art(p,t||byClub(state.career?.clubId),base,{mini,audit:careerPortraitAudit,...(!p.collectionName&&state.career?.season?{caption:state.career.season.slice(2)}:{}),...(p.face?{portraitHtml:window.FIFOSPlayerPacks.face(p,base)}:{}),...options});}
function starCards(t){const stars=starPlayers(t);return stars.length?'<div class="identity-stars">'+stars.map(p=>'<div class="identity-player framed-identity">'+framedPlayer(p,t)+'</div>').join("")+'</div>':'<p class="small-note">선수단 준비 중</p>';}
function clubRivals(t){const rivals=(t.rivalries||[]).map(r=>({club:byClub(r.opponentTeamId),primary:r.priority==="PRIMARY"})).filter(r=>r.club);return rivals.length?'<div class="identity-rivals">'+rivals.map(r=>'<div>'+logo(r.club,"identity-rival-crest")+'<strong>'+esc(r.club.nameKo)+'</strong>'+(r.primary?'<small>주요 라이벌</small>':'')+'</div>').join("")+'</div>':'<p class="small-note">등록된 라이벌 정보가 없습니다.</p>';}
function clubIdentity(t,l,selectable=false){
 const stadium=t.stadium||{},year=t.foundedYear||"미정",power=Number.isFinite(t.strength?.rating)?Math.round(t.strength.rating):null;
 return '<article class="identity-panel" '+clubTint(t)+'><div class="identity-banner"><div class="identity-crest-wrap">'+logo(t,"identity-big-crest")+'</div><div class="identity-title"><span>'+esc(l?.nameKo||"")+'</span><h3>'+esc(t.nameKo)+'</h3><p>'+esc(t.name||"")+'</p><small>'+esc(t.city||"도시 미정")+' · '+esc(year)+'년 창단</small></div></div><div class="identity-body"><div class="identity-facts"><div><span>팀 전력</span><strong>'+(power??"—")+'</strong></div><div><span>등록 선수</span><strong>'+(t.players||[]).length+'명</strong></div><div><span>기본 포메이션</span><strong>'+esc(t.formation||"—")+'</strong></div></div><section><h4>이 구단은</h4><p>'+esc(t.history?.summary||"구단 역사를 준비하고 있습니다.")+'</p></section><section><h4>대표 선수</h4>'+starCards(t)+'</section><section><h4>홈 경기장</h4>'+stadiumPhoto(t)+'<div class="identity-stadium"><strong>'+esc(stadium.nameKo||stadium.name||"미정")+'</strong><span>'+(Number.isFinite(stadium.capacity)?num(stadium.capacity)+'석':'수용 인원 미정')+'</span></div></section><section><h4>라이벌 구단</h4>'+clubRivals(t)+'</section>'+(selectable?button("이 구단으로 시작","next","button primary identity-select"):'')+'</div></article>';
}
function clubSelectPreview(t,l,selected,reveal=false){
 if(!t)return '<div class="select-club-empty">구단을 선택하세요.</div>';
 const stadium=t.stadium||{},power=Number.isFinite(t.strength?.rating)?Math.round(t.strength.rating):"—";
 const intro=reveal?'<div class="draft-club-reveal" aria-hidden="true"><div class="draft-reveal-beam"></div><div class="draft-reveal-emblem">'+logo(t,"draft-reveal-crest")+'</div></div>':"";
 return '<article class="select-club-detail draft-preview" data-club-reveal="'+reveal+'" '+clubTint(t)+'><div class="select-club-hero">'+stadiumPhoto(t,"select-club-stadium",true)+'<div class="select-club-hero-shade"></div><span class="draft-feature-flag">'+(selected?"선택 완료":"구단 미리보기")+'</span><div class="select-club-identity">'+logo(t,"select-club-bigcrest")+'<div><span>'+esc(l?.nameKo||"")+'</span><h3>'+esc(t.nameKo)+'</h3><p>'+esc(t.name||"")+'</p><small>'+esc(t.city||"")+(t.foundedYear?" · "+t.foundedYear+"년 창단":"")+'</small></div></div><div class="select-club-stadium-label">'+esc(stadium.nameKo||stadium.name||"홈 경기장")+'</div>'+intro+'</div><div class="draft-club-story"><h4>구단 소개</h4><p>'+esc(t.history?.summary||"구단 역사를 준비하고 있습니다.")+'</p></div><div class="select-club-facts"><div><span>팀 전력</span><b>'+power+'</b></div><div><span>등록 선수</span><b>'+(t.players||[]).length+'명</b></div><div><span>포메이션</span><b>'+esc(t.formation||"—")+'</b></div></div><div class="select-club-detail-body"><section><h4>대표 선수</h4>'+setupStarCards(t)+'</section><details class="select-club-more"><summary>경기장 · 라이벌 구단</summary><p>'+esc(stadium.nameKo||stadium.name||"미정")+' · '+(Number.isFinite(stadium.capacity)?num(stadium.capacity)+"석":"수용 인원 미정")+'</p>'+clubRivals(t)+'</details></div></article>';
}
function clubPicker(l,t,reveal=false){return draftOrbitScreen("club",state.club,reveal);}
const LEAGUE_COLORS=Object.freeze({"ENG1":"#6400b7","ENG2":"#930a2b","ENG3":"#0445b7","ENG4":"#041f4e","FRA1":"#061e47","FRA2":"#c10416","FRA3":"#254c85","FRA4":"#72512e","ITA1":"#0a48b5","ITA2":"#064426","ITA3":"#122944","ITA4":"#526177","GER1":"#0e0f0f","GER2":"#a90918","GER3":"#222E3A","GER4":"#2B302F","ESP1":"#bd1231","ESP2":"#a16709"});
function leagueLogo(id,cls="league-card-logo"){return Object.hasOwn(core.NAMES,id)?'<img class="'+esc(cls)+'" src="'+esc(new URL("public/assets/brand/leagues/"+id+".svg",base).href)+'" alt="" decoding="async" draggable="false">':""}
function cupLogo(id,cls="competition-mark"){
 const known=["ENG-CUP","GER-CUP","FRA-CUP","ITA-CUP","ESP-CUP","NED-CUP","CEC","CONF","LEGENDARY","STAR-CHALLENGER"];
 const compact=cls!=="sp-hub-brand"?({"LEGENDARY":"legendary-mark","STAR-CHALLENGER":"star-challenger-mark"})[id]:null;
 if(compact)return '<img style="filter:none!important" class="'+esc(cls)+'" src="'+esc(new URL("public/assets/brand/competitions/"+compact+".svg",base).href)+'" alt="" decoding="async" draggable="false">';
 return known.includes(id)?'<img class="'+esc(cls)+'" src="'+esc(new URL("public/assets/brand/cups/"+id+".svg",base).href)+'" alt="" decoding="async" draggable="false">':"";
}
function fixtureLogo(f,leagueId,cls="competition-mark"){return f?.competition==="PO"?leagueLogo(leagueId,cls):f?.cup?cupLogo(f.competition||(f.domestic||leagueId.slice(0,3))+"-CUP",cls):leagueLogo(leagueId,cls)}
function leagueAccent(id){return 'style="--league-accent:'+GAME_UI_NAVY.brand+'"'}
function countryFlag(code){if(code==="NED")return '<span class="setup-country-flag" style="background:linear-gradient(#ae1c28 0 33.33%,#fff 33.33% 66.66%,#21468b 66.66%)" aria-hidden="true"></span>';return '<span class="setup-country-flag flag-'+esc(code.toLowerCase())+'" aria-hidden="true"></span>';}
const draftOrbitViews={country:"grid",league:"grid",club:"grid"};
function setupStarCards(t){const stars=starPlayers(t);return stars.length?'<div class="setup-star-list">'+stars.map(p=>'<div class="setup-star">'+framedPlayer(p,t,true)+'<div><b>'+esc(p.overall)+'</b><small>'+esc(p.position)+'</small><strong>'+esc(p.nameKo||p.name)+'</strong></div></div>').join("")+'</div>':'<p class="small-note">선수단 준비 중</p>';}
function draftVenue(list){const teams=list.flatMap(l=>l.teams||[]);return teams.find(t=>window.FORZAStadiums?.resolve(t))||teams[0];}
function draftRegionHero(leagueList,code,title,selected,leagueId,reveal=false){
 const venue=draftVenue(leagueList),available=leagueList.filter(canStartLeague),clubCount=leagueList.reduce((sum,l)=>sum+l.teams.length,0),photo=venue?stadiumPhoto(venue,"draft-venue-photo",true):"";
 const marks=leagueId?(leagueList[0]?.teams||[]).map(t=>'<span class="draft-league-team" title="'+esc(t.nameKo)+'">'+logo(t,"draft-league-crest")+'</span>').join(""):leagueList.map(l=>'<div class="draft-region-league"><span>'+leagueLogo(l.id,"draft-region-logo")+'</span><strong>'+esc(l.nameKo)+'</strong><small>'+ (canStartLeague(l)?"선택 가능":l.ready?"신규 시작 제한":"준비 중")+'</small></div>').join("");
 return '<article class="draft-region-preview draft-preview" data-region-reveal="'+reveal+'" '+leagueAccent(leagueId||code+"1")+'><div class="draft-region-hero">'+photo+'<div class="draft-region-shade"></div><div class="draft-region-hero-content"><div class="draft-region-mark">'+(leagueId?leagueLogo(leagueId,"draft-region-brand"):countryFlag(code))+'</div><span class="draft-feature-flag">'+(selected?"선택 완료":"미리보기")+'</span><div class="draft-region-name"><span>'+esc(leagueId?core.COUNTRIES[code]:"2026/27 시즌")+'</span><h2>'+esc(title)+'</h2></div></div>'+(photo?'<span class="draft-venue-caption">'+esc(venue.stadium?.nameKo||venue.nameKo||"")+'</span>':'')+'</div><div class="draft-region-facts"><div><span>'+(leagueId?"참가 구단":"전체 리그")+'</span><strong>'+(leagueId?clubCount:leagueList.length)+'</strong></div><div><span>'+(leagueId?"커리어 상태":"선택 가능 리그")+'</span><strong>'+(leagueId?(available.length?"가능":leagueList[0]?.ready?"신규 시작 제한":"준비 중"):available.length)+'</strong></div>'+(!leagueId?'<div><span>전체 구단</span><strong>'+clubCount+'</strong></div>':'')+'</div><div class="draft-region-detail"><h3>'+(leagueId?"참가 구단":"리그 구성")+'</h3>'+(marks?'<div class="'+(leagueId?"draft-league-crests":"draft-region-leagues")+'">'+marks+'</div>':'<p class="small-note">구단 정보를 준비하고 있습니다.</p>')+'</div></article>';
}
// Shared carousel: keep identity cards mounted; refresh only the detail panel.
const ORBIT_LABELS={country:"국가",league:"리그",club:"구단"};
function draftOrbitItems(kind){
 if(kind==="country")return core.CAREER_COUNTRIES.map(id=>[id,core.COUNTRIES[id]]).map(([id,name])=>{const list=leagues.filter(l=>l.id.startsWith(id));return {id,name,ready:list.some(canStartLeague),meta:list.length+"개 리그 · "+list.reduce((n,l)=>n+l.teams.length,0)+"구단",color:GAME_UI_NAVY.brand,mark:countryFlag(id)};});
 if(kind==="league")return leagues.filter(l=>l.id.startsWith(state.country)&&core.CAREER_LEAGUE_IDS.includes(l.id)).map(l=>{
  const tier=l.id.slice(3)+"부",division=core.COUNTRIES[state.country]+" "+tier+" 리그",clubs=l.teams.length+"개 구단";
  const ready=canStartLeague(l),unavailable=ready?"":l.ready?"신규 시작 제한":"준비 중";
  const named=l.nameKo!==division;
  return {id:l.id,name:l.nameKo,ready,unavailable,meta:(named?tier+" · ":"")+clubs,
   ariaLabel:[l.nameKo,named&&division,clubs,unavailable].filter(Boolean).join(" · "),
   color:GAME_UI_NAVY.brand,mark:leagueLogo(l.id,"draft-orbit-mark")};
 });
 return (canStartLeague(currentLeague())?currentLeague().teams:[]).map(t=>({id:t.id,name:t.nameKo,ready:true,meta:t.city||"",rating:Number.isFinite(t.strength?.rating)?Math.round(t.strength.rating):"—",color:GAME_UI_NAVY.brand,mark:logo(t,"draft-orbit-mark").replace("<img ","<img draggable=\"false\" ")}));
}
function draftOrbitActive(items,selected){const i=items.findIndex(p=>p.id===selected);return i>=0?i:Math.max(0,items.findIndex(p=>p.ready));}
function draftOrbitPosition(index,active,n){
 const d=index-active,offset=n<=2?d:((d+Math.floor(n/2)+n)%n)-Math.floor(n/2),distance=Math.abs(offset);
 return {offset:n===2?offset+(active===0?-.5:.5):offset,distance:Math.min(distance,3),visible:distance<=2};
}
function draftOrbitPreview(kind,id,selected,reveal){
 if(kind==="club")return clubSelectPreview(byClub(id),currentLeague(),selected,reveal);
 if(kind==="country")return draftRegionHero(leagues.filter(l=>l.id.startsWith(id)),id,core.COUNTRIES[id],selected,null,reveal);
 const l=leagues.find(l=>l.id===id);return l?draftRegionHero([l],state.country,l.nameKo,selected,l.id,reveal):"";
}
function draftOrbitScreen(kind,selected,reveal=false){
 const items=draftOrbitItems(kind);if(!items.length)return '<p class="small-note">선택할 수 있는 '+ORBIT_LABELS[kind]+'이 없습니다.</p>';
 const n=items.length,active=draftOrbitActive(items,selected),featured=items[active],chosen=featured.id===selected,label=ORBIT_LABELS[kind],view=draftOrbitViews[kind],grid=view==="grid";
 const cards=items.map((p,i)=>{const pos=draftOrbitPosition(i,active,n);return '<button type="button" class="draft-orbit-card" '+(p.ariaLabel?'aria-label="'+esc(p.ariaLabel)+'" ':'')+'data-'+kind+'="'+esc(p.id)+'" data-orbit-id="'+esc(p.id)+'" data-distance="'+pos.distance+'" data-visible="'+pos.visible+'" style="--orbit-offset:'+pos.offset+';--orbit-color:'+p.color+'" aria-hidden="'+(!grid&&!pos.visible)+'" aria-pressed="'+(p.id===selected)+'" tabindex="'+(p.ready&&(grid||i===active)?0:-1)+'" '+(!p.ready?'disabled':'')+'><span class="draft-orbit-logo">'+p.mark+'<span class="draft-orbit-check" aria-hidden="true">✓</span></span><span class="draft-orbit-caption"><strong>'+esc(p.name)+'</strong><small>'+esc(p.meta)+'</small>'+(kind==="club"?'<b class="draft-club-rating">'+esc(p.rating)+'</b>':(!p.ready?'<small class="draft-orbit-availability">'+esc(p.unavailable||"준비 중")+'</small>':''))+'</span></button>';}).join("");
 return '<div class="draft-orbit-flow draft-orbit-'+kind+'" data-orbit-layout="'+view+'"><section class="draft-orbit" data-orbit-kind="'+kind+'" data-orbit-view="'+view+'" data-count="'+n+'" aria-label="'+label+' 선택"><div class="setup-picker-heading"><div><strong>'+label+' '+n+'개</strong><span class="draft-orbit-status">'+(chosen?'선택한 '+label:label+(kind==="club"?'을':'를')+' 선택하세요')+'</span></div><div class="setup-view-switch" aria-label="선택지 보기 방식"><button type="button" data-orbit-view="grid" aria-pressed="'+grid+'">전체</button><button type="button" data-orbit-view="rail" aria-pressed="'+!grid+'">카드</button></div></div><div class="draft-orbit-stage" role="group" aria-label="'+label+' 카드. '+(grid?'카드를 선택하세요':'드래그 또는 좌우 방향키로 탐색')+'"><div class="draft-orbit-track">'+cards+'</div><button type="button" class="draft-orbit-arrow draft-orbit-prev" data-orbit-move="-1" aria-label="이전 '+label+'" '+(items.filter(p=>p.ready).length<2?'disabled':'')+'><i aria-hidden="true"></i></button><button type="button" class="draft-orbit-arrow draft-orbit-next" data-orbit-move="1" aria-label="다음 '+label+'" '+(items.filter(p=>p.ready).length<2?'disabled':'')+'><i aria-hidden="true"></i></button></div><div class="draft-orbit-heading"><span class="draft-orbit-count"><b>'+String(active+1).padStart(2,"0")+'</b> / '+n+'</span></div><span class="coach-carousel-announcement" role="status" aria-live="polite">'+esc(chosen?featured.name+' 선택됨':label+(kind==="club"?'을':'를')+' 선택하세요.')+'</span></section><aside '+(kind==="club"?'id="club-preview"':'')+' class="draft-orbit-preview">'+draftOrbitPreview(kind,featured.id,chosen,reveal)+'</aside></div>';
}
function countryOptions(){return draftOrbitScreen("country",state.country,pendingRegionReveal===state.country&&!!state.country);}
function leagueOptions(){return draftOrbitScreen("league",state.league,pendingRegionReveal===state.league&&!!state.league);}
function draftOrbitKind(){return state.page==="wizard"?({2:"country",3:"league",4:"club"}[state.step]||""):"";}
// Only the latest selection owns the loader. A slow or missing stadium
// photo must never lock the other cards or the confirmation button.
let pendingClubPreview=null;
async function showClubPreview(card,preview,id){
 pendingClubPreview?.card.removeAttribute("aria-busy");
 const request=pendingClubPreview={card};
 card.setAttribute("aria-busy","true");
 const ownsPreview=()=>pendingClubPreview===request&&preview.isConnected&&state.club===id;
 let timer;
 try{
  await careerPaint();
  if(!ownsPreview())return;
  preview.innerHTML=draftOrbitPreview("club",id,true,true);
  const hero=preview.querySelector(".select-club-stadium");
  if(hero?.decode&&!hero.complete){
   hero.loading="eager";
   await Promise.race([hero.decode().catch(()=>{}),new Promise(resolve=>{timer=setTimeout(resolve,5000);})]);
  }
 }finally{
  clearTimeout(timer);
  if(pendingClubPreview===request){
   card.removeAttribute("aria-busy");
   pendingClubPreview=null;
  }
 }
}
function selectDraftOrbit(kind,id,focusCard=false){
 if(kind!==draftOrbitKind())return;
 const items=draftOrbitItems(kind),index=items.findIndex(p=>p.id===id&&p.ready);if(index<0)return;
 const p=items[index],previousIndex=draftOrbitActive(items,state[kind]),changed=state[kind]!==id;
 if(changed){state[kind]=id;if(kind==="country"){state.league=leagues.find(l=>l.id.startsWith(id)&&canStartLeague(l))?.id||"";state.club="";}else if(kind==="league")state.club="";}
 const orbit=el.querySelector?.(".draft-orbit");
 if(!orbit?.querySelectorAll){if(changed){if(kind==="club")pendingClubReveal=id;else pendingRegionReveal=id;}render();return;}
 if(!changed){if(focusCard)orbit.querySelector('[data-orbit-id="'+id+'"]')?.focus?.({preventScroll:true});return;}
 applyClubTheme();
 const n=items.length;
 const cards=orbit.querySelectorAll(".draft-orbit-card");
 if(draftOrbitViews[kind]==="grid"){
  cards.forEach((card,i)=>{card.dataset.distance=String(draftOrbitPosition(i,index,n).distance);});
  cards[previousIndex]?.setAttribute("aria-pressed","false");
  cards[index].setAttribute("aria-pressed","true");
 }else cards.forEach((card,i)=>{const pos=draftOrbitPosition(i,index,n),previous=draftOrbitPosition(i,previousIndex,n);card.dataset.orbitWrap=String(Math.abs(pos.offset-Number(card.dataset.railOffset??previous.offset))>2);card.dataset.distance=String(pos.distance);card.dataset.visible=String(pos.visible);card.style.setProperty("--orbit-offset",String(pos.offset));card.setAttribute("aria-hidden",String(draftOrbitViews[kind]!=="grid"&&!pos.visible));card.setAttribute("aria-pressed",String(i===index));card.tabIndex=items[i].ready&&(draftOrbitViews[kind]==="grid"||i===index)?0:-1;});
 orbit.querySelector(".draft-orbit-status").textContent="선택한 "+ORBIT_LABELS[kind];orbit.querySelector(".draft-orbit-count b").textContent=String(index+1).padStart(2,"0");
 orbit.querySelector('[role="status"]').textContent=p.name+" 선택됨";
 const preview=el.querySelector(".draft-orbit-preview");
 if(preview&&kind==="club"&&window.requestAnimationFrame)showClubPreview(cards[index],preview,id);
 else if(preview)preview.innerHTML=draftOrbitPreview(kind,id,true,true);
 const section=el.querySelector(".draft-onboarding");if(section)section.dataset.previewEnter="true";
 const selection=el.querySelector(".onboarding-selection");if(selection)selection.innerHTML=(kind==="club"?logo(byClub(id),"draft-footer-crest"):"")+'<span>선택</span><strong>'+esc(p.name)+'</strong>';
 const next=el.querySelector('[data-action="next"]');if(next)next.disabled=false;
 lastWizardPreviewKey=[state.step,state.coachSet,state.coachId,state.country,state.league,state.club].join(":");
 if(focusCard)orbit.querySelector('[data-orbit-id="'+id+'"]')?.focus?.({preventScroll:true});
}
function moveDraftOrbit(delta,focusCard=false){
 const kind=draftOrbitKind();if(!kind)return;
 const items=draftOrbitItems(kind),n=items.length;if(!n)return;
 const active=draftOrbitActive(items,state[kind]);
 if(delta==="Home"||delta==="End"){const p=(delta==="Home"?items:[...items].reverse()).find(p=>p.ready);if(p)selectDraftOrbit(kind,p.id,focusCard);return;}
 if(!Number.isInteger(delta)||!delta||Math.abs(delta)>2)return;
 const direction=Math.sign(delta);let remaining=Math.min(Math.abs(delta),Math.max(1,items.filter(p=>p.ready).length-1)),chosen=null;
 for(let i=1;i<=n*Math.abs(delta);i++){const p=items[((active+i*direction)%n+n)%n];if(p.ready){chosen=p;if(--remaining===0)break;}}
 if(chosen)selectDraftOrbit(kind,chosen.id,focusCard);
}
function draftAppointment(club,league){
 const coach=coaches.byId(state.coachId),stadium=club.stadium||{},photo=stadiumPhoto(club,"draft-venue-photo",true);
 return '<article class="draft-appointment" '+clubTint(club)+'><div class="draft-appointment-hero">'+photo+'<div class="draft-region-shade"></div><div class="appointment-sweep" aria-hidden="true"></div><div class="appointment-identity"><div class="appointment-crest-stage">'+logo(club,"draft-appointment-crest")+'</div><div class="draft-appointment-copy"><span>'+esc(league.nameKo)+' · 2026/27 시즌</span><h2>'+esc(club.nameKo)+'</h2><p>2026/27 시즌 신임 감독 발표</p></div></div><div class="draft-appointment-coach">'+coachAvatar(coach?.id,"coach-avatar draft-appointment-portrait")+'<div class="appointment-manager-copy"><span>신임 감독</span><h3>'+esc(state.manager)+'</h3><p>'+esc(coach?.country||"")+' · '+esc(coach?.age||"")+'세</p></div></div></div><dl class="draft-appointment-facts"><div><dt>홈 경기장</dt><dd>'+esc(stadium.nameKo||stadium.name||"미정")+'</dd></div><div><dt>팀 전력</dt><dd>'+esc(Number.isFinite(club.strength?.rating)?Math.round(club.strength.rating):"—")+'</dd></div><div><dt>등록 선수</dt><dd>'+club.players.length+'명</dd></div><div><dt>기본 포메이션</dt><dd>'+esc(club.formation||"—")+'</dd></div></dl></article>';
}
let pendingAppointmentEntry=null;
function showAppointmentEntry(entry){
 if(!entry||state.page!=="dashboard"||state.career?.id!==entry.careerId||state.tab!=="overview")return;
 if(document.documentElement?.dataset?.forzaReduceMotion==="true"||window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)return;
 const club=byClub(entry.clubId);if(!club||!el.insertAdjacentHTML)return;
 el.insertAdjacentHTML("beforeend",'<div class="appointment-handoff" '+clubTint(club)+' role="status"><div class="appointment-handoff-inner"><small>OFFICIAL APPOINTMENT</small>'+logo(club,"appointment-handoff-crest")+'<strong>'+esc(club.nameKo)+'</strong><span>'+esc(managerSalutation(state.career.manager))+', 부임을 축하합니다.</span></div></div>');
 const overlay=el.querySelector(".appointment-handoff");if(!overlay)return;
 const cleanup=()=>{clearTimeout(timer);overlay.remove()};
 const timer=setTimeout(cleanup,1700);overlay.addEventListener("animationend",e=>{if(e.target===overlay)cleanup()});
}
let lastWizardPreviewKey="",pendingClubReveal="",pendingRegionReveal="";
function managerSalutation(value){const name=String(value||"").trim();return !name?"감독님":name.endsWith("감독님")?name:name.endsWith("감독")?name+"님":name+" 감독님";}
function validManagerName(value){return !core.managerNameError(value);}
function managerNameBlocked(value){return !!String(value??"").trim()&&!!core.managerNameError(value);}
function updateManagerNameFeedback(input){const invalid=managerNameBlocked(state.manager),help=el.querySelector("#manager-name-help");input?.setAttribute?.("aria-invalid",String(invalid));if(help){help.textContent=invalid?core.managerNameError(state.manager):"1~24자 · 입력한 이름이 커리어와 경기 기록에 사용됩니다.";help.classList?.toggle("manager-name-error",invalid);}}
function managerNamePicker(){
 const ready=leagues.find(l=>l.ready),team=ready?.teams.find(t=>window.FORZAStadiums?.resolve(t)),photo=team?stadiumPhoto(team,"manager-name-stadium",true):"";
 return '<section class="manager-name-stage" aria-label="새 커리어 생성"><div class="manager-name-visual">'+photo+'<div class="manager-name-visual-copy"><span>2026/27 SEASON</span><h2>새 커리어</h2></div></div><div class="manager-name-entry"><div class="manager-name-label"><label for="manager">감독 이름</label><span class="manager-name-count" aria-hidden="true">'+state.manager.length+' / 24</span></div><input type="text" id="manager" name="manager" maxlength="24" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="예: 포르자일레븐" value="'+esc(state.manager)+'" aria-invalid="'+managerNameBlocked(state.manager)+'" aria-describedby="manager-name-help"><p id="manager-name-help" aria-live="polite"'+(managerNameBlocked(state.manager)?' class="manager-name-error"':'')+'>'+esc(managerNameBlocked(state.manager)?core.managerNameError(state.manager):"1~24자 · 입력한 이름이 커리어와 경기 기록에 사용됩니다.")+'</p>'+'</div></section>';
}
function wizard(){
 const step=state.step, league=currentLeague(), club=byClub(state.club), restricted=firstCareerRestricted(), names=["이름","프로필","국가","리그","구단","시작"], visibleSteps=restricted?[0,1,4,5]:[0,1,2,3,4,5];let content="";
 if(step===0)content=managerNamePicker();
 if(step===1)content=coachPicker();
 if(step===2)content=countryOptions();
 if(step===3)content=leagueOptions();
 if(step===4)content=clubPicker(league,club,!!club&&pendingClubReveal===club.id);
 pendingClubReveal="";pendingRegionReveal="";
 if(step===5&&club)content=draftAppointment(club,league);
 const blocked=step===0?!validManagerName(state.manager):step===1?!coaches.byId(state.coachId):step===2?!leagues.some(l=>l.id.startsWith(state.country)&&canStartLeague(l))||!state.country:step===3?!canStartLeague(league):step===4?!canStartLeague(league)||!club:!club||!canStartLeague(league);
 const selectedCoach=coaches.byId(state.coachId),titles=["감독 이름 입력","감독 프로필 선택","국가 선택","리그 선택","구단 선택","부임 준비"],descriptions=["사용할 감독 이름을 입력하세요.","감독 프로필을 선택하세요.","첫 시즌을 시작할 국가를 선택하세요.","소속 리그를 선택하세요.",restricted?"첫 커리어는 잉글랜드 3부입니다. 지휘할 구단을 선택하세요.":"지휘할 구단을 선택하세요.","부임 정보를 확인하고 커리어를 시작하세요."],selection=step===0?"":step===1?selectedCoach?.nameKo:step===2?core.COUNTRIES[state.country]:step===3?league?.nameKo:club?.nameKo;
 const action=["프로필 선택",restricted?"구단 선택":"국가 선택","리그 선택","구단 선택","이 구단 선택","커리어 시작"][step];
 const values=[state.manager,selectedCoach?.nameKo,core.COUNTRIES[state.country],league?.nameKo,club?.nameKo,""],previewKey=[step,state.coachSet,state.coachId,state.country,state.league,state.club].join(":");const previewEnter=lastWizardPreviewKey!==previewKey;lastWizardPreviewKey=previewKey;
 const steps=visibleSteps.map(i=>'<li class="'+(step===i?"current":step>i?"complete":"")+'" '+(step===i?'aria-current="step"':'')+'><span>'+names[i]+'</span>'+(i<step&&values[i]?'<small title="'+esc(values[i])+'">'+esc(values[i])+'</small>':'')+'</li>').join("");
 el.innerHTML='<section class="workspace wizard game-onboarding draft-onboarding career-setup onboarding-step-'+step+'" data-preview-enter="'+previewEnter+'"><div class="onboarding-body"><div class="onboarding-stage"><div class="onboarding-intro"><div class="onboarding-prompt"><h1 id="onboarding-title" tabindex="-1" data-motion-text="title">'+esc(titles[step])+'</h1><p data-motion-text="body">'+esc(descriptions[step])+'</p></div><ol class="onboarding-steps" aria-label="커리어 설정 진행 단계">'+steps+'</ol></div><div class="onboarding-scene"><div class="onboarding-content">'+content+'</div>'+(state.error?'<p role="alert" class="error">'+esc(state.error)+'</p>':'')+'<footer class="onboarding-actions"><div class="onboarding-action-inner"><div class="onboarding-back-group">'+button("이전",step===0?"launch":"back","button secondary")+(step>=2&&step<=4?window.FIFOSLeagueGuide?.button()||"":"")+'</div><div class="onboarding-selection">'+(selection?''+(step>=4&&club?logo(club,"draft-footer-crest"):"")+'<span>선택</span><strong>'+esc(selection)+'</strong>':"")+'</div>'+button(action,step===5?"start":"next","button primary"+(step===0?" manager-name-next":""),blocked)+'</div></footer></div></div></div></section>';

}
function clubLabel(id){const t=byClub(id);return '<span class="comp-club">'+logo(t,"tiny-crest")+'<span>'+esc(t?.nameKo||id)+'</span></span>';}
function worldMovementSummary(s,result){
 const moves=result.moves||[],tables=result.tables||{},pairs=new Map();
 for(const m of moves){
  const up=Number(m.to.slice(3))<Number(m.from.slice(3)),upper=up?m.to:m.from,lower=up?m.from:m.to,key=upper+"-"+lower;
  if(!pairs.has(key))pairs.set(key,{upper,lower,up:[],down:[]});
  pairs.get(key)[up?"up":"down"].push(m);
 }
 const rank=m=>tables[m.from]?.find(r=>r.id===m.id)?.rank;
 const list=(entries,up,from,to)=>'<div class="world-move-direction '+(up?"up":"down")+'"><div class="world-move-direction-head"><strong><span aria-hidden="true">'+(up?"↑":"↓")+'</span> '+(up?"승격":"강등")+'</strong><span>'+entries.length+'팀</span></div><p>'+esc(core.NAMES[from]||from)+' → '+esc(core.NAMES[to]||to)+'</p>'+entries.slice().sort((a,b)=>(rank(a)??999)-(rank(b)??999)).map(m=>'<div class="world-summary-club'+(m.id===s.clubId?' is-own':'')+'">'+bookLabel(m.id)+'<span class="world-summary-rank">'+(rank(m)!=null?rank(m)+'위':'')+'</span></div>').join("")+(!entries.length?'<p class="world-summary-empty">해당 없음</p>':'')+'</div>';
 const content=Array.from(pairs.values()).sort((a,b)=>Object.keys(core.COUNTRIES).indexOf(a.upper.slice(0,3))-Object.keys(core.COUNTRIES).indexOf(b.upper.slice(0,3))||Number(a.upper.slice(3))-Number(b.upper.slice(3))).map(({upper,lower,up,down})=>'<article class="world-move-pair"><header><span class="world-summary-country">'+countryFlag(upper.slice(0,3))+esc(core.COUNTRIES[upper.slice(0,3)]||upper.slice(0,3))+'</span><h3>'+leagueLogo(upper,"world-summary-league")+esc(core.NAMES[upper]||upper)+'<span class="world-pair-swap" aria-hidden="true">↕</span>'+leagueLogo(lower,"world-summary-league")+esc(core.NAMES[lower]||lower)+'</h3></header><div class="world-move-directions">'+list(up,true,lower,upper)+list(down,false,upper,lower)+'</div></article>').join("");
 return '<section class="dash-card world-moves"><h2>전체 리그 승격 · 강등</h2><div class="world-move-pairs">'+(content||'<p class="world-summary-empty">이번 시즌 승격·강등 구단이 없습니다.</p>')+'</div></section>';
}
function worldEuropeanSummary(s,result){
 const archived=new Map(Object.entries(result.tables||{}).flatMap(([league,rows])=>rows.map(r=>[r.id,{league,rank:r.rank}])));
 const content=Object.entries(result.europe||{}).map(([k,ids])=>{
  const groups=new Map();
  for(const id of ids){const entry=archived.get(id),country=(entry?.league||id).slice(0,3);if(!groups.has(country))groups.set(country,[]);groups.get(country).push({id,...entry});}
  const countries=Array.from(groups.entries()).sort((a,b)=>Object.keys(core.COUNTRIES).indexOf(a[0])-Object.keys(core.COUNTRIES).indexOf(b[0])).map(([country,teams])=>'<section class="world-eu-nation"><h4>'+countryFlag(country)+esc(core.COUNTRIES[country]||country)+'<span>'+teams.length+'팀</span></h4>'+teams.slice().sort((a,b)=>(a.rank??999)-(b.rank??999)).map(r=>'<div class="world-summary-club'+(r.id===s.clubId?' is-own':'')+'">'+bookLabel(r.id)+'<span class="world-summary-rank">'+(r.rank!=null?r.rank+'위':'')+'</span></div>').join("")+'</section>').join("");
  return '<article class="world-eu-competition"><header>'+cupLogo(k,"world-eu-mark")+'<h3>'+esc(comp.EU[k]?.nameKo||k)+'</h3><span>'+ids.length+'팀 출전</span></header><div class="world-eu-nations">'+countries+'</div></article>';
 }).join("");
 return '<section class="dash-card world-qualification"><h2>다음 시즌 유럽 대항전 출전권</h2><div class="world-eu-grid">'+content+'</div></section>';
}
function seasonEndActions(s){return '<div class="ops-actions season-end-actions"><button type="button" class="button secondary" data-tab="world">시즌 결산 보기</button><button type="button" class="button secondary" data-tab="contracts">계약 관리</button><button type="button" class="button primary season-start" data-action="next-season">'+FIFOSWorldSeason.yearAfter(s.season)+' 시즌 시작</button></div>';}
function homeSeasonSummary(s,l,t,own,fixtures,total,sharedRank=false){
 const number=(v,suffix="")=>v==null?"—":esc(v)+suffix;
 const photo=stadiumPhoto(t,"hub-season-stadium",true),v=s.completedSeason&&s.fixtures?.length?seasonVerdict(s):{title:"정규 리그 종료",target:"모든 리그 경기를 완료했습니다."};
 return '<div class="hub-season-complete"><div class="hub-season-finish-hero">'+photo+'<div class="hub-season-finish-copy">'+logo(t,"hub-season-finish-crest",true)+'<div><span>'+esc(s.season)+' · '+esc(l.nameKo)+'</span><h3>'+v.title+'</h3><p>'+v.target+(v.detail?" · "+v.detail:"")+'</p></div></div></div><div class="hub-season-finish-body"><dl class="hub-season-finish-stats"><div><dt>최종 순위</dt><dd>'+(sharedRank?'공동 ':'')+number(own?.rank,"위")+' <small>/ '+total+'팀</small></dd></div><div><dt>승점</dt><dd>'+number(own?.points,"점")+'</dd></div><div><dt>완료 경기</dt><dd>'+number(own?.p)+' <small>/ '+fixtures.length+'경기</small></dd></div></dl>'+seasonEndActions(s)+'</div></div>';
}
function campaignLabel(id){
 if(id==="LEGENDARY")return "레전더리 리그";
 if(id==="STAR-CHALLENGER")return "스타 챌린저 리그";
 return core.NAMES[id]||comp.EU[id]?.nameKo||comp.NATIONS[id.slice(0,3)]?.nameKo||id;
}
function campaignSummary(record,spotlight=false){
 if(!record)return "";
 const {row,league,next,cups,ticket,season}=record;
 const stats=[["최종 순위",row.rank+"위"],["승점",row.points+"점"],["승·무·패",[row.w,row.d,row.l].join(" · ")],["득점·실점",row.gf+" · "+row.ga]];
 return '<section class="campaign"><header>'+leagueLogo(league,"campaign-mark")+'<div><small>'+esc(season)+' · '+esc(campaignLabel(league))+'</small><h2>'+esc(record.title)+'</h2></div>'+(spotlight?'<div class="world-destination">'+leagueLogo(next,'campaign-mark')+'<div><small>다음 시즌</small><h2>'+esc(campaignLabel(next))+'</h2></div></div>':'')+'</header><dl>'+stats.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+esc(v)+'</dd></div>').join("")+'</dl>'+
 cups.map(x=>'<div class="campaign-line">'+cupLogo(x.key,"campaign-icon")+'<span>'+esc(campaignLabel(x.key))+'</span><b>'+esc(x.stage)+'</b>'+(x.final?(x.stage==="우승"&&ownCupVictory(x.final,row.id)?'<button type="button" data-final-season="'+esc(season)+'" data-final-cup="'+esc(x.key)+'">우승 연출</button>':'<small>'+esc(cupScore(x.final))+'</small>'):'')+'</div>').join("")+
 (spotlight&&!ticket?'':'<footer>'+(spotlight?'':'다음 시즌 · '+esc(campaignLabel(next)))+(ticket?'<strong>'+esc(campaignLabel(ticket))+' 진출</strong>':'')+'</footer>')+'</section>';
}
function clubHistory(s){
 const records=(s.seasonHistory||[]).slice().reverse().map(h=>FIFOSWorldSeason.seasonRecord(h,s.clubId)).filter(Boolean);
 const shelf=new Map(),totals={w:0,d:0,l:0,gf:0,ga:0};
 let wins=0;
 for(const r of records){
  for(const k of Object.keys(totals))totals[k]+=Number(r.row[k])||0;
  for(const id of r.trophies){
   if(!shelf.has(id))shelf.set(id,[]);
   shelf.get(id).push(r.season);wins++;
  }
 }
 const head='<details class="career-history"><summary>구단 역사<span>'+records.length+'시즌 · 우승 '+wins+'회 · 승격 '+records.filter(r=>r.up).length+'회</span></summary><button type="button" data-open-career="1">선수 통산 기록 · 역대 득점왕 보기</button>';
 if(!records.length)return head+'<p class="history-empty">다음 시즌을 시작하면 이곳에 리그 성적과 컵 대회 기록이 남습니다.</p></details>';
 const awards=[...shelf].map(([id,years])=>'<article><div>'+competitionTrophy(id,'honour-cup')+'<b>'+esc(campaignLabel(id))+'</b><strong>'+years.length+'회</strong></div><div class="honour-years">'+years.map(y=>'<button type="button" data-archive-season="'+esc(y)+'" aria-label="'+esc(y+' '+campaignLabel(id)+' 우승 시즌 결산')+'">'+esc(y)+'</button>').join("")+'</div></article>').join("");
 const {w,d,l,gf,ga}=totals;
 const filters=[["all","전체"],["won","우승"],["up","승격"],["down","강등"]].map(([key,name])=>'<option value="'+key+'">'+name+'</option>').join("");
 const rows=records.map(r=>'<button type="button" data-archive-season="'+esc(r.season)+'" data-results="all'+(r.up?' up':'')+(r.down?' down':'')+(r.trophies.length?' won':'')+'"><span>'+esc(r.season)+' · '+esc(campaignLabel(r.league))+'</span><b>'+r.row.rank+'위 · '+r.row.points+'점</b><span>'+r.row.w+'승 '+r.row.d+'무 '+r.row.l+'패</span><span>'+esc(r.title)+(r.trophies.length>1?' · '+r.trophies.length+'관왕':'')+'</span>'+(r.cups.length?'<small>'+esc(r.cups.map(x=>campaignLabel(x.key)+" "+x.stage).join(" · "))+'</small>':'')+'</button>').join("");
 return head+'<div class="history-ledger"><strong>리그 통산 '+(w+d+l)+'경기</strong><span>'+w+'승 '+d+'무 '+l+'패</span><span>'+gf+'득점 '+ga+'실점</span></div>'+
 '<div class="history-heading">트로피 보관함</div>'+(awards?'<div class="honour-grid">'+awards+'</div>':'<p class="history-empty">첫 우승을 거두면 대회명과 우승 시즌이 여기에 표시됩니다.</p>')+
 '<div class="history-heading">역대 시즌 기록<select aria-label="시즌 결과 필터" data-history-filter>'+filters+'</select></div>'+rows+'<p class="history-empty" role="status" hidden>해당하는 시즌이 없습니다.</p></details>';
}
function leagueTitles(c){
 const titles=[];
 function add(season,league,row,club=c.clubId){
  if(row?.rank!==1||row.id!==club||!Object.hasOwn(core.NAMES,league))return;
  titles.push({league,season,club,points:row.points,unbeaten:row.l===0&&row.p>0});
 }
 for(const h of c.seasonHistory||[]){const club=h.clubId||c.seasonChallenges?.records?.[h.season]?.clubId||c.clubId;add(h.season,h.ownLeague,h.tables?.[h.ownLeague]?.find(r=>r.id===club),club);}
 if(c.completedSeason&&c.fixtures?.length&&c.fixtures.every(f=>Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals))){
  const l=seasonLeagues(c).find(l=>l.id===c.leagueId);
  if(l&&c.fixtures.length===l.teams.length*(l.teams.length-1))add(c.season,l.id,FIFOSWorldSeason.table(c,l,true)[0]);
 }
 return titles;
}
function archivedTitles(key){
 if(!key)return [];
 try{
  const data=JSON.parse(localStorage.getItem(key)||"[]");
  return Array.isArray(data)?data.filter(x=>x&&(x.onlyFeats===true&&Array.isArray(x.feats)&&!x.league&&!x.cup||typeof x.club==="string"&&typeof x.season==="string"&&((!x.cup&&Object.hasOwn(core.NAMES,x.league)&&Number.isFinite(x.points))||(!x.league&&knownCup(x.cup))))):[];
 }catch{return []}
}
function titleKey(){
 const uid=accountMode==="cloud"&&accountInfo().uid;
 return uid?"fe.leagueTitles.v1."+uid:null;
}
function cupTitles(c){
 const wins=[];
 function collect(record,club=c.clubId){
  if(!record)return;
  for(const {key,stage} of record.cups){
   if(stage==="우승"&&knownCup(key))wins.push({cup:key,season:record.season,club});
  }
 }
 for(const h of c.seasonHistory||[]){const club=h.clubId||c.seasonChallenges?.records?.[h.season]?.clubId||c.clubId;collect(FIFOSWorldSeason.seasonRecord(h,club),club);}
 const domestic=c.crownCup?.season===c.season?c.crownCup:null;
 const continental={};
 for(const f of Object.values(c.extraMatches||{})){
  if(f&&["CEC","CONF"].includes(f.competition)&&/^결승(?:전)?(?: |$)/.test(f.cup)&&f.leg!==1)
   continental[f.competition]={rounds:[{label:f.cup,fixtures:[f]}]};
 }
 if(domestic||Object.keys(continental).length){
  const league=c.leagueId;
  collect(FIFOSWorldSeason.seasonRecord({season:c.season,ownLeague:league,tables:{[league]:[{id:c.clubId}]},domestic:domestic?.rounds,domesticChampion:domestic?.champion,continental},c.clubId));
 }
 for(const h of c.legendaryHistory||[])if(h?.champion===c.clubId&&h.clubId===c.clubId&&typeof h.season==="string")wins.push({cup:"LEGENDARY",season:h.season,club:c.clubId});
 for(const h of c.starChallengerHistory||[])if(h?.champion===c.clubId&&h.clubId===c.clubId&&typeof h.season==="string")wins.push({cup:"STAR-CHALLENGER",season:h.season,club:c.clubId});
 return wins;
}
function knownCup(key){
 return ["CEC","CONF","LEGENDARY","STAR-CHALLENGER"].includes(key)||Object.keys(core.COUNTRIES).some(code=>key===code+"-CUP");
}
function managerAwards(){
 return [
  ["first","챔피언","대회에서 처음 우승하기"],
  ["invincible","무패의 명장","정규 리그에서 한 번도 지지 않고 우승하기"],
  ["rise","승격의 달인","한 커리어에서 잉글랜드 3부부터 1부까지 승격하기"],
  ["treble","트레블 메이커","한 시즌에 정규 리그와 국내 컵, 유럽 대회 모두 우승하기"],
  ["europe","유럽의 지배자","유럽 대회 2종 모두 우승하기"],
  ["world","리그 정복자",core.CAREER_COUNTRIES.length+"개국 정규 리그 "+core.CAREER_LEAGUE_IDS.length+"개 모두 우승하기"]
 ];
}
function careerFeats(c,leagueWins,cupWins){
 const feats=new Set(),history=c.seasonHistory||[];
 let ladder=3;
 for(const h of history){
  if(h.ownLeague==="ENG"+ladder&&h.newLeague==="ENG"+(ladder-1)&&ladder>1)ladder--;
 }
 if(ladder===1)feats.add("rise");
 for(const win of leagueWins){
  if(win.unbeaten)feats.add("invincible");
  const same=cupWins.filter(r=>r.season===win.season);
  if(same.some(r=>r.cup===win.league.slice(0,3)+"-CUP")&&same.some(r=>["CEC","CONF"].includes(r.cup)))feats.add("treble");
 }
 return [...feats];
}
function awardProgress(c){
 const careers=[...saves.filter(x=>x.id!==c.id),c].filter(x=>!x.qaScenario),archive=archivedTitles(titleKey());
 const leagues=archive.filter(x=>x.league),cups=archive.filter(x=>x.cup);
 const feats=new Set(archive.flatMap(r=>Array.isArray(r.feats)?r.feats:[]));
 for(const save of careers){
  const ls=leagueTitles(save),cs=cupTitles(save);
  leagues.push(...ls);cups.push(...cs);
  for(const id of careerFeats(save,ls,cs))feats.add(id);
 }
 for(const id of (!c.qaScenario&&Array.isArray(c.earnedBadges)?c.earnedBadges:[]))feats.add(id);
 const world=new Set(leagues.map(r=>r.league).filter(id=>core.CAREER_LEAGUE_IDS.includes(id))).size,europe=new Set(cups.map(r=>r.cup).filter(k=>["CEC","CONF"].includes(k))).size;
 if(leagues.length+cups.length)feats.add("first");
 if(world===core.CAREER_LEAGUE_IDS.length)feats.add("world");
 if(europe===2)feats.add("europe");
 return {leagues,cups,archive,awards:managerAwards().map(([id,name,goal])=>({id,name,goal,done:feats.has(id),progress:id==="world"?world+" / "+core.CAREER_LEAGUE_IDS.length:id==="europe"?europe+" / 2":""}))};
}
function managerBadge(c){
 const title=managerAwards().find(([id])=>id===c.managerBadge);
 return title?title[1]:"";
}
function managerRewards(c,awards,records=saves){
 const P=FIFOSPlayerPacks;
 const paid=new Set([...records.flatMap(P.prizeIds),...P.prizeIds(c),...(accountMode==="cloud"?accountInfo().managerPrizes||[]:[])]);
 return awards.map(a=>{
  const reward=P.awardReward(a.id);
  return {...a,paid:paid.has(a.id),reward,prize:P.rewardLabel(reward)};
 });
}
function availableAwards(c){
 return [];
 return managerRewards(c,awardProgress(c).awards).filter(a=>a.done&&!a.paid);
}
async function redeemAwards(c,ids){
 const next={...c,managerPrizes:[...new Set([...FIFOSPlayerPacks.prizeIds(c),...ids])]};
 const valid=availableAwards(c).map(a=>a.id);
 if(!ids.length||ids.some(id=>!valid.includes(id))||state.career!==c)throw Error("보상 목록이 변경되었습니다. 다시 확인해 주세요.");
 if(accountMode==="cloud")await accountApi.claimManagerPrizes(c,next,ids);
 else{
  const commit=()=>{
   if(accountMode!=="local"||state.career!==c)throw Error("커리어가 변경되었습니다.");
   const storage=careerStorage(),records=core.read(storage);
   if(records.some(s=>FIFOSPlayerPacks.prizeIds(s).some(id=>ids.includes(id))))throw Error("다른 창에서 이미 받은 보상입니다. 커리어를 다시 열어 주세요.");
   core.update(storage,c,next);
  };
  if(navigator.locks)await navigator.locks.request("fe-manager-prizes",commit);else commit();
 }
 return next;
}
const announcedPrizes=new Set();
function showManagerRewards(manual=false){
 const c=state.career;
 if(!c||state.page!=="dashboard"||document.querySelector("dialog[open]"))return;
 const rows=availableAwards(c);
 const prefix=(titleKey()||"local")+"/";
 if(!rows.length||(!manual&&rows.every(a=>announcedPrizes.has(prefix+a.id))))return;
 const tickets=rows.reduce((sum,a)=>sum+a.reward.tickets,0),packs=rows.reduce((sum,a)=>sum+FIFOSPlayerPacks.packQuantity(a.reward),0);
 const d=document.createElement("dialog"),team=rawClub(c.clubId)?.nameKo||c.clubId;
 d.className="manager-prize";d.setAttribute("aria-labelledby","prize-heading");
 d.innerHTML='<header><svg aria-hidden="true" viewBox="0 0 64 64"><path d="M17 8h30l-3 21q-2 8-12 12-10-4-12-12zM18 13H6q0 17 15 18m25-18h12q0 17-15 18M32 41v9m-10 0h20l4 6H18zM25 15h14"/></svg><h2 id="prize-heading">감독 업적 달성</h2><p>'+esc(team)+' · '+esc(c.manager)+'</p><p><strong class="fe-ticket-label"><span class="fe-ticket-art fe-ticket-icon" aria-hidden="true"></span>티켓 '+num(tickets)+'장 · 선수팩 '+num(packs)+'개</strong></p></header><section>'+rows.map(a=>'<div><b>'+a.name+'</b><span>'+a.prize+'</span></div>').join("")+'</section><p role="status">'+(accountMode==="cloud"?"계정":"이 브라우저의 로컬 커리어")+' 전체에서 업적당 한 번만 받습니다. 다른 구단에서 받으려면 해당 커리어의 명예의 전당을 열어 주세요.</p><footer><button type="button" data-later>나중에</button><button type="button" data-redeem>모두 받기</button></footer>';
 const later=d.querySelector("[data-later]"),take=d.querySelector("[data-redeem]"),status=d.querySelector('[role="status"]');
 let busy=false;
 d.oncancel=e=>{if(busy)e.preventDefault()};
 d.onclose=()=>d.remove();later.onclick=()=>d.close();
 take.onclick=async()=>{
  if(busy)return;
  busy=true;later.disabled=take.disabled=true;take.textContent="저장 중…";
  try{
   const next=await redeemAwards(c,rows.map(a=>a.id));
   if(state.career!==c){d.close();return}
   state.career=next;readSaves();
   const panel=el.querySelector(".award-panel");
   if(panel){
    const open=panel.open;
    panel.outerHTML=awardPanel(next,awardProgress(next).awards);
    el.querySelector(".award-panel").open=open;
   }
   d.classList.add("prize-collected");
   d.querySelector("h2").textContent="보상 수령 완료";
   status.textContent=team+"에 지급했습니다. 선수팩 메뉴에서 확인하세요.";
   later.remove();take.textContent="확인";take.disabled=false;take.onclick=()=>d.close();take.focus();
  }catch(error){
   status.textContent=error.message;take.textContent="다시 시도";later.disabled=take.disabled=false;
  }finally{busy=false}
 };
 document.body.append(d);d.showModal();later.focus();
 rows.forEach(a=>announcedPrizes.add(prefix+a.id));
}
function queueManagerRewards(){
 const c=state.career;if(c?.qaScenario)return;
 const show=()=>{
  if(state.page!=="dashboard"||state.career!==c)return;
  const blocking=document.querySelector("dialog[open]");
  if(blocking){blocking.addEventListener("close",show,{once:true});return}
  showManagerRewards();
 };
 setTimeout(show,0);
}
function awardPanel(c,awards){
 const rewards=managerRewards(c,awards),count=c.qaScenario?0:rewards.filter(a=>a.done&&!a.paid).length;
 const claim=count?'<button type="button" class="collect-prizes" data-collect-prizes>업적 보상 '+count+'건 받기</button>':"";
 const rows=rewards.map(a=>{
  const on=a.id===c.managerBadge;
  return '<div class="award-row'+(a.done||on?' is-earned':'')+'"><div class="award-copy"><strong>'+a.name+'</strong><p>'+a.goal+'</p><small>'+a.prize+(a.paid?' · 수령 완료':'')+'</small></div>'+
   (a.done||on?'<button type="button" data-manager-award="'+a.id+'" aria-label="'+a.name+' 칭호" aria-pressed="'+on+'">'+(on?'장착 해제':'칭호 장착')+'</button>':'<span>'+(a.progress||'미달성')+'</span>')+'</div>';
 }).join("");
 return '<details class="league-cabinet award-panel"><summary>감독 업적 <b>'+awards.filter(a=>a.done).length+' / '+awards.length+' 달성'+(managerBadge(c)?' · '+managerBadge(c):'')+'</b></summary><p>달성한 칭호 중 하나를 이 커리어에 장착할 수 있습니다.</p>'+claim+'<div class="award-grid">'+rows+'</div></details>';
}
function equipAward(b){
 const c=state.career,id=b.dataset.managerAward;
 if(!c||!b.closest(".award-panel"))return;
 try{
  const {awards}=awardProgress(c);
  if(c.managerBadge!==id&&!awards.some(a=>a.done&&a.id===id))return;
  const next={...c,managerBadge:c.managerBadge===id?"":id,earnedBadges:awards.filter(a=>a.done).map(a=>a.id)};
  core.update(careerStorage(),c,next);
  state.career=next;readSaves();
  const hall=b.closest(".manager-hall");
  hall.querySelector(".hall-badge").textContent=managerBadge(next);
  hall.querySelector(".award-panel>summary b").textContent=awards.filter(a=>a.done).length+" / "+awards.length+" 달성"+(managerBadge(next)?" · "+managerBadge(next):"");
  for(const btn of hall.querySelectorAll("[data-manager-award]")){
   const on=btn.dataset.managerAward===next.managerBadge;
   btn.setAttribute("aria-pressed",String(on));btn.textContent=on?"장착 해제":"칭호 장착";
  }
  frameStatus();
 }catch(e){FIFOSDialogs.notice({title:"칭호를 저장하지 못했습니다",kind:"error",copy:e.message});}
}
function honourHall(c){
 const {leagues,cups,archive,awards}=awardProgress(c),kept=archive.filter(x=>x.cup);
 const domestic=Object.keys(core.COUNTRIES).map(code=>code+"-CUP"),europe=["CEC","CONF"];
 const total=leagues.length+cups.length;
 const groups=[["정규 리그",core.CAREER_LEAGUE_IDS,leagues],["국내 컵",domestic,cups.filter(x=>domestic.includes(x.cup))],["유럽 대회",europe,cups.filter(x=>europe.includes(x.cup))],["특별 대회",["LEGENDARY","STAR-CHALLENGER"],cups.filter(x=>["LEGENDARY","STAR-CHALLENGER"].includes(x.cup))]];
 const paths=[
  "M14 5h20l-3 16q-1 5-7 8-6-3-7-8z M15 9H6q1 13 12 14m15-14h9q-1 13-12 14M24 29v8m-8 0h16l3 5H13z M19 10h10",
  "M10 6h28l-2 5H12z M13 11q1 14 11 18 10-4 11-18M14 15H6q0 9 13 10m15-10h8q0 9-13 10M22 29l-2 8h8l-2-8M15 42h18M19 15l2 6",
  "M16 11h16q-5 13 0 17l-8 5-8-5q5-4 0-17zM16 12Q4-3 5 12q1 12 12 14m15-14Q44-3 43 12q-1 12-12 14M24 33v4m-6 0h12l3 5H15zM23 15v9"
 ];
 const podium=groups.map(([label,ids,rows],i)=>{
  const count=new Set(rows.map(r=>r.league||r.cup).filter(id=>ids.includes(id))).size;
  const latest=rows.reduce((prev,r)=>!prev||r.season>=prev.season?r:prev,null);
  const trophy=latest&&competitionTrophy(latest.cup||latest.league,"hall-cup");
  const empty='<svg viewBox="0 0 48 48" aria-hidden="true"><path d="'+(paths[i]||paths[2])+'"/></svg>';
  return '<div class="hall-category'+(rows.length?' earned':'')+'"><div class="hall-trophy">'+(trophy||empty)+'</div><b>'+label+'</b><strong>'+rows.length+'<small>회</small></strong><progress value="'+count+'" max="'+ids.length+'" aria-label="'+label+' 제패 진행률"></progress><small>'+(count===ids.length?'모두 제패':count+' / '+ids.length+'개 제패')+'</small></div>';
 }).join("");
 const tile=key=>{
  const rows=cups.filter(r=>r.cup===key).sort((a,b)=>a.season.localeCompare(b.season));
  const head=competitionTrophy(key,"cup-cabinet-art")+'<span>'+esc(campaignLabel(key))+'</span><b>'+(rows.length?rows.length+'회 우승':'미제패')+'</b>';
  if(!rows.length)return '<div class="title-empty">'+head+'</div>';
  return '<details class="title-won"><summary>'+head+'</summary><ol>'+rows.map((r,i)=>'<li><span>'+(i?'':'첫 우승 · ')+esc(r.season)+'</span><strong>'+esc(rawClub(r.club)?.nameKo||r.club)+'</strong></li>').join("")+'</ol></details>';
 };
 const shelf=groups.slice(1).map(([name,ids])=>'<section><h3>'+name+'</h3>'+ids.map(tile).join("")+'</section>').join("");
 return '<section class="manager-hall" aria-label="감독 명예의 전당"><div class="hall-overview"><div class="hall-top"><h2>감독 명예의 전당</h2><b>통산 '+total+'회 우승</b></div><div class="hall-coach">'+esc(c.manager||"감독")+' <span class="hall-badge" role="status">'+managerBadge(c)+'</span></div><div class="hall-podium">'+podium+'</div></div>'+
 awardPanel(c,awards)+leagueCabinet(c,leagues)+'<details class="league-cabinet cup-cabinet"><summary>컵 대회 제패 이력 <b>'+new Set(cups.map(r=>r.cup)).size+' / '+groups.slice(1).reduce((n,g)=>n+g[1].length,0)+'대회 · 통산 '+cups.length+'회 우승</b></summary><p>저장된 커리어에서 우승한 대회를 누르면 시즌과 구단이 표시됩니다.'+(kept.length?' 이 브라우저에 남긴 우승 '+kept.length+'회 포함.':'')+'</p><div class="title-grid">'+shelf+'</div></details></section>';
}
function leagueCabinet(c,records){
 const careers=[...saves.filter(x=>x.id!==c.id),c].filter(x=>!x.qaScenario);
 const retained=archivedTitles(titleKey()).filter(x=>x.league),all=records||[...careers.flatMap(leagueTitles),...retained];
 const ids=core.CAREER_LEAGUE_IDS,won=new Set(all.map(r=>r.league).filter(id=>ids.includes(id))).size;
 const tile=id=>{
  const rows=all.filter(x=>x.league===id).sort((a,b)=>a.season.localeCompare(b.season));
  const head=competitionTrophy(id,"league-cabinet-art")+'<span>'+esc(core.NAMES[id])+'</span><b>'+(rows.length?rows.length+"회 우승":"미제패")+'</b>';
  if(!rows.length)return '<div class="title-empty">'+head+'</div>';
  return '<details class="title-won"><summary>'+head+'</summary><ol>'+rows.map((r,i)=>'<li><span>'+(i===0?"첫 우승 · ":"")+esc(r.season)+'</span><strong>'+esc(rawClub(r.club)?.nameKo||r.club)+'</strong><span>승점 '+esc(r.points)+'</span></li>').join("")+'</ol></details>';
 };
 const groups=Object.entries(core.COUNTRIES).map(([code,name])=>{
  const selectable=core.isCareerCountry(code),list=selectable?ids.filter(id=>id.startsWith(code)):Object.keys(core.NAMES).filter(id=>id.startsWith(code)&&all.some(x=>x.league===id)),count=list.filter(id=>all.some(x=>x.league===id)).length;
  if(!list.length)return "";
  return '<section><h3>'+esc(name)+' <span>'+(selectable?(count===list.length?"제패 완료":count+" / "+list.length):"기존 우승 기록")+'</span></h3>'+list.map(tile).join("")+'</section>';
 }).join("");
 return '<details class="league-cabinet"><summary>리그 제패 이력 <b>'+(won===ids.length?"전 리그 제패":won+" / "+ids.length+"리그")+' · 통산 '+all.length+'회 우승</b></summary><progress max="'+ids.length+'" value="'+won+'" aria-label="제패 리그 수"></progress><p>저장된 커리어의 정규 리그 우승을 합산합니다. 우승한 리그를 누르면 시즌별 기록이 열립니다.'+(retained.length?' 이 브라우저에 남긴 우승 '+retained.length+'회 포함.':'')+'</p><div class="title-grid">'+groups+'</div></details>';
}
function worldSeasonPanel(s){
 const W=window.FIFOSWorldSeason,world=seasonLeagues(s),history=s.seasonHistory||[],selected=state.worldSeason&&state.worldSeason!==s.season?history.find(h=>h.season===state.worldSeason):null;
 let result=selected||null,err="";const pending=!selected&&s.completedSeason?extraDue(s):null;
 if(!selected&&s.completedSeason&&!pending){try{result=W.complete(s,leagues)}catch(e){err=e.message}}
 const tables=result?.tables||Object.fromEntries(world.map(l=>[l.id,W.table(s,l)])),id=world.some(l=>l.id===state.worldLeague)?state.worldLeague:s.leagueId,l=world.find(x=>x.id===id),rows=tables[id]||[],rules=comp.leagueRules(id),moves=result?.moves||[],final=!!result;
 const name=id=>esc(byClub(id)?.nameKo||id);
 const pick=(v,label,attr,active)=>'<button type="button" '+attr+'="'+esc(v)+'" class="'+(active?"active":"")+'" aria-pressed="'+active+'">'+label+'</button>';
 const seasonTabs=!history.length?"":'<nav class="world-season-tabs" aria-label="시즌 선택">'+pick(s.season,s.season+" · 현재","data-world-season",!selected)+history.slice().reverse().map(h=>pick(h.season,h.season,"data-world-season",selected===h)).join("")+'</nav>';
 const countries=[...new Set(world.map(q=>q.id.slice(0,3)))],country=state.worldCountry===id.slice(0,3)?state.worldCountry:"";
 const ownLeague=selected?.ownLeague||s.leagueId;
 const filters='<div class="world-countries" role="group" aria-label="국가 선택">'+pick("all","전체","data-world-country",!country)+countries.map(code=>pick(code,countryFlag(code)+esc(core.COUNTRIES[code]||code),"data-world-country",code===country)).join("")+'</div>';
 const cards='<section class="world-picker" aria-label="리그 탐색">'+filters+'<div class="world-leagues" role="group" aria-label="순위표 리그 선택">'+world.filter(q=>q.id.startsWith(country)).map(q=>{
  const r=tables[q.id]||[],top=r[0],played=top?.p||0,total=2*(q.teams.length-1),own=q.id===ownLeague;
  const leader=played&&top?'<span class="world-place">'+(final?"우승":"1위")+'</span>'+logo(byClub(top.id),"tiny-crest")+'<span>'+name(top.id)+'</span>':"개막 전";
  return pick(q.id,'<span class="world-mark">'+leagueLogo(q.id,"world-league-logo")+'</span><span class="world-copy"><b>'+esc(q.nameKo)+'</b><small>'+q.teams.length+'팀 · '+played+' / '+total+'경기</small></span><span class="world-leader">'+leader+(own?'<strong>내 리그</strong>':'')+'</span>',"data-world-league",q.id===id);
 }).join("")+'</div></section>';
 const status=(r,i)=>{
  const m=moves.find(m=>m.id===r.id),eu=id.endsWith("1")&&i<8?(i<4?"CEC":"컨퍼런스 컵"):"";
  if(final){
   if(m)return Number(m.to.slice(3))<Number(m.from.slice(3))?[i===0?"우승 · 승격":"승격","up"]:["강등","down"];
   const ticket=Object.keys(result.europe||{}).find(k=>result.europe[k].includes(r.id));
   return [([i===0?"우승":"",ticket==="CONF"?"컨퍼런스 컵":ticket].filter(Boolean).join(" · ")||"잔류"),i===0?"champ":ticket?"up":""];
  }
  return r.p?(eu?[eu+" 진출권","up"]:rules.automatic&&i<rules.automatic?["자동 승격권","up"]:rules.playoff.includes(i+1)?["플레이오프권","po"]:rules.relegation&&i>=rows.length-rules.relegation?["강등권","down"]:rules.relegation&&i>=rows.length-4?["잔류 PO","po"]:["—",""]):["—",""];
 };
 const standings='<section class="dash-card world-table"><div class="competition-head league-trophy-header"><div class="league-trophy-copy"><h2 class="competition-label">'+leagueLogo(id,"competition-mark")+'<span>'+esc(l.nameKo)+'</span></h2><span>'+ (final?"최종 순위":"진행 순위")+'</span></div>'+competitionTrophy(id,"league-display-trophy")+'</div><button type="button" class="stats-columns" data-stats-columns="1" aria-expanded="false">상세 기록 보기</button><div class="table-scroll"><table class="standing-table"><thead><tr><th>순위</th><th>구단</th><th>경기</th><th>승</th><th>무</th><th>패</th><th>득점</th><th>실점</th><th>득실</th><th>승점</th><th>구분</th></tr></thead><tbody>'+rows.map((r,i)=>{const [label,cls]=status(r,i);return '<tr class="'+(r.id===s.clubId?"my-club":"")+'"><td>'+(r.p?r.rank:"—")+'</td><td>'+bookLabel(r.id)+'</td><td>'+r.p+'</td><td>'+r.w+'</td><td>'+r.d+'</td><td>'+r.l+'</td><td>'+r.gf+'</td><td>'+r.ga+'</td><td>'+(r.gd>0?"+":"")+r.gd+'</td><td><strong>'+r.points+'</strong></td><td><span class="world-status '+cls+'">'+label+'</span></td></tr>'}).join("")+'</tbody></table></div><p class="comp-note">승점 → 골득실 → 득점 → 승리 → 상대 전적 → 동률 시 추첨</p></section>';
 const movement=final?worldMovementSummary(s,result):"";
 const poState=!selected&&s.completedSeason&&id===s.leagueId?W.promotion(s,leagues):null;const poRows=final?Object.values(result.playoffs).flat().filter(f=>f.upper===id||f.lower===id||(!f.upper&&result.playoffs[id]?.includes(f))):poState?.matches;const po=poRows?.length?'<section class="dash-card world-po"><h2>승강 플레이오프 결과</h2>'+poRows.map((f,i)=>'<div><span>'+(f.cup||(i===2?"결승":"준결승"))+'</span>'+bookLabel(f.home)+'<b>'+cupScore(f)+'</b>'+bookLabel(f.away)+'<small>'+(f.winner?name(f.winner)+' '+(f.penalties?"승부차기 승":"승"):"경기 예정")+'</small></div>').join("")+'</section>':"";
 const record=final?W.seasonRecord(result,s.clubId):null;
 const hero=final?'<div class="world-final"><div class="world-club">'+logo(byClub(s.clubId),"world-badge",true)+'<div><small>'+esc(result.season)+' 시즌 결산</small><h1>'+name(s.clubId)+'</h1></div></div>'+(!selected?'<button type="button" class="ops-next" data-action="next-season">'+W.yearAfter(s.season)+' 시즌 시작</button>':'<div class="archive-actions"><button type="button" data-history-back>구단 역사로</button><button type="button" data-tab="overview">현재 시즌 홈</button></div>')+'</div>'+campaignSummary(record,true)+seasonRewardReceipt(s,result.season)+'<dialog id="crown-show" aria-label="결승 결과"></dialog>':'<header class="world-head"><div><h1>전체 리그 · 승강제</h1><p>'+esc(s.season)+' 시즌 · '+world.length+'개 리그 · '+world.reduce((n,q)=>n+q.teams.length,0)+'개 구단</p></div><span>'+(pending?"대회 경기 진행 중":"시즌 진행 중")+'</span></header>';
 const eu=final?worldEuropeanSummary(s,result):"";
 const replay=selected||final?'<button type="button" class="stage-replay" data-ceremony="'+esc(selected?.season||s.season)+'">'+esc(campaignLabel(selected?.ownLeague||s.leagueId))+' · 시즌 시상식 보기</button>':"";
 const awards=selected&&selected.awards?.length?'<section class="dash-card"><h2>내 리그 시즌 시상식</h2>'+selected.awards.map(a=>'<p><strong>'+esc(a.label)+'</strong> · '+a.players.map(p=>esc(p.name)).join(", ")+'</p>').join("")+'</section>':"";
 return '<div class="world-season">'+hero+(pending?'<section class="dash-card competition-next"><h2>'+esc(cupLabel(pending))+'</h2><p>'+clubLabel(pending.home)+' VS '+clubLabel(pending.away)+'</p>'+button("경기 시작","simulate","button primary")+'</section>':"")+(err||state.error?'<p class="error" role="alert">'+esc(err||state.error)+'</p>':"")+seasonTabs+replay+cards+standings+po+movement+eu+awards+honourHall(s)+clubHistory(s)+'</div>';
}
function rankPanel(s,l){
 const rows=s.completedSeason?FIFOSWorldSeason.table(s,l,true):comp.standings(l.teams.map(t=>t.id),s.fixtures);
 const started=rows.some(r=>r.p>0),rules=comp.leagueRules(l.id),me=rows.find(r=>r.id===s.clubId);
 const zones=[];
 if(l.id.endsWith("1"))zones.push(["champion",1,4,"CEC"],["conference",5,8,"컨퍼런스 컵"]);
 if(rules.automatic)zones.push(["promote",1,rules.automatic,"자동 승격"]);
 if(rules.playoff.length)zones.push(["playoff",rules.playoff[0],rules.playoff.at(-1),"승격 PO"]);
 if(rules.relegation){
  const safe=rows.length-rules.relegation;
  zones.push(["survival",safe-1,safe,"잔류 PO"],["relegate",safe+1,rows.length,"강등"]);
 }
 // A provisional tie spanning a cut-off cannot be settled by the club ID.
 const zoneAt=n=>zones.find(([,a,b])=>n>=a&&n<=b)?.[0]||"";
 const ties=new Map();
 for(const r of rows)ties.set(r.rank,(ties.get(r.rank)||0)+1);
 const tied=r=>started&&ties.get(r.rank)>1;
 const zone=r=>{
  if(!started)return "";
  const first=zoneAt(r.rank);
  return tied(r)&&first!==zoneAt(r.rank+ties.get(r.rank)-1)?"rank-tied":first;
 };
 const signed=n=>(n>0?"+":"")+n;
 const label=me&&started?(tied(me)?"공동 ":"")+me.rank+"위":"개막 전";
 const lead=me&&me.rank===1&&!tied(me)&&rows.length>1;
 const gap=started&&me?'<div data-rank-gap><dt>'+(lead?'2위와 차':'선두와 차')+'</dt><dd>'+
  (lead?me.points-rows[1].points:rows[0].points-me.points)+'점</dd></div>':"";
 const team=me&&byClub(me.id);
 const focus=me?'<div class="league-focus"><div class="rank-own">'+logo(team,"rank-crest",true)+
  '<span>'+esc(team?.nameKo||me.id)+'</span><strong>'+label+'</strong></div>'+
  (started?'<dl><div><dt>승점</dt><dd>'+me.points+'</dd></div>'+gap+
   '<div><dt>전적</dt><dd>'+me.w+'승 '+me.d+'무 '+me.l+'패</dd></div><div><dt>득실</dt><dd>'+signed(me.gd)+'</dd></div></dl>':'')+'</div>':"";
 const help=window.FIFOSLeagueGuide?.button("리그·대회 안내","league")||"";
 const head='<header class="rank-banner"><div class="league-trophy-header"><div class="league-trophy-copy">'+
  '<div class="rank-season">'+leagueLogo(l.id,"competition-mark")+'<small>'+esc(s.season)+' 시즌</small></div>'+
  '<h1 data-motion-text="title">'+esc(l.nameKo)+' 순위표</h1></div>'+competitionTrophy(l.id,"league-display-trophy")+'</div>'+
  focus+(help?'<div class="league-guide-entry">'+help+'</div>':'')+'</header>';
 const key='<div class="comp-key" aria-label="순위별 구분">'+zones.map(([key,a,b,text])=>
  '<span class="rank-key '+key+'"><i></i>'+a+'~'+b+'위 '+text+'</span>').join("")+
  (!rules.relegation?'<span>강등 없음</span>':'')+'</div>';
 const fields=["순위","구단","승점","경기","승","무","패","득점","실점","득실","최근 5경기"];
 const formNames={win:"승",draw:"무",loss:"패"};
 const form=id=>prematchForm({previous:s,fixture:{round:Infinity}},id).reverse().map(x=>
  '<span class="prep-form-token '+x.result+'" title="'+x.round+'R · '+esc(byClub(x.opponent)?.nameKo||x.opponent)+' '+x.gf+'–'+x.ga+'">'+formNames[x.result]+'</span>').join("")||"—";
 const row=r=>{
  const id=esc(r.id),my=r.id===s.clubId;
  const rank=started?r.rank:"—";
  const stats=[r.points,r.p,r.w,r.d,r.l,r.gf,r.ga,signed(r.gd)];
  return '<tr data-book="'+id+'" class="'+zone(r)+(my?' my-club':'')+'">'+
   '<td><span class="rank-number"'+(tied(r)?' title="공동 '+rank+'위"':'')+'>'+rank+'</span></td>'+
   '<td><button type="button" class="cb-link" data-book="'+id+'">'+clubLabel(r.id)+(my?'<span class="rank-mine">내 구단</span>':'')+'</button></td>'+
   stats.map((v,i)=>'<td data-stat="'+fields[i+2]+'">'+(i===0?'<strong>'+v+'</strong>':v)+'</td>').join("")+
   '<td><div class="table-form">'+form(r.id)+'</div></td></tr>';
 };
 const note=started?'승점, 골득실, 득점, 승리 순으로 집계합니다. 최종 동률은 상대 전적 및 추첨으로 결정합니다.':'첫 경기가 끝나면 순위가 표시됩니다.';
 return '<section class="rank-page">'+head+'<div class="rank-board">'+key+
  '<button type="button" class="stats-columns" data-stats-columns="1" aria-controls="rank-table" aria-expanded="false">상세 기록 보기</button>'+
  '<div class="table-scroll"><table id="rank-table" class="standing-table" aria-label="'+esc(l.nameKo)+' 순위표"><thead><tr>'+
  fields.map(label=>'<th scope="col">'+label+'</th>').join("")+'</tr></thead><tbody>'+rows.map(row).join("")+'</tbody></table></div>'+
  '<p class="comp-note">'+(rows.some(r=>zone(r)==="rank-tied")?'공동 순위로 경계가 겹친 구단은 구분 색을 표시하지 않습니다. ':'')+note+'</p></div></section>';
}
// Crown Cup dates are shared across divisions. League rounds remain independent.
function diaryDates(s){
 const year=Number(s.season.slice(0,4)),n=Math.max(...s.fixtures.map(f=>f.round)),day=86400000;
 let start=Date.UTC(year,7,1);start+=(6-new Date(start).getUTCDay()+7)%7*day;
 const cups=[2,7,14,21,27,33,39].map(w=>start+(w*7+3)*day);
 let days=Array.from({length:42},(_,i)=>start+i*7*day);
 if(n<=42)days=Array.from({length:n},(_,i)=>days[Math.round(41*i/(n-1))]);
 else days=days.concat([4,11,17,24,30,36].slice(0,n-42).map(w=>start+(w*7+4)*day)).sort((a,b)=>a-b);
 return {days,cups};
}
function crown(s,played=null){
 const code=s.leagueId.slice(0,3);if(!comp.NATIONS[code])return null;
 const divisions=seasonLeagues(s).filter(l=>l.id.startsWith(code)),all=divisions.flatMap(l=>l.teams),seed=s.season+"-"+code+"-CUP";
 // A deployed cup draw must not change after its first round or mid-season.
 // Older FRA1/2 saves used 36 entrants. Retain that draw until rollover.
 const saved=s.crownCup?.season===s.season&&(!s.crownCup.code||s.crownCup.code===code)?s.crownCup:null;
 const first=saved?.rounds?.[0];
 const entrants=saved?.entrants||(first?[...(first.byes||[]),...first.fixtures.flatMap(f=>[f.home,f.away])]:null);
 const legacyFrance=code==="FRA"&&!s.franceCupExpanded&&s.round>1&&["FRA1","FRA2"].includes(s.leagueId);
 const legacyItaly=code==="ITA"&&s.round>1&&!s.italyCupTierCount&&["ITA1","ITA2","ITA3"].includes(s.leagueId);
 const legacyItalyMax=s.italyCupExpanded||s.leagueId==="ITA3"?3:2;
 const legacyGermanyMax=Math.max(2,Number(s.germanyCupTierCount)||Number(s.leagueId.slice(3))||2);
 const legacyGermany=code==="GER"&&(s.round>1||s.germanyCupTierCount)&&legacyGermanyMax<4;
 const clubIds=entrants?.length?new Set(entrants):null;
 const clubs=clubIds?all.filter(t=>clubIds.has(t.id)):(legacyFrance||legacyItaly||legacyGermany)?divisions.filter(l=>Number(l.id.slice(3))<=(legacyGermany?legacyGermanyMax:legacyFrance?2:legacyItalyMax)).flatMap(l=>l.teams):all;
 if(clubs.length<2)return null;
 const {days,cups}=diaryDates(s),log=saved?.rounds||[],rounds=[...log];
 let draw=comp.cupDraw(clubs.map(t=>t.id),seed);
 const pendingFinal=rounds.at(-1)?.label==="결승 1차전"?rounds.pop():null;
 const advance=(d,r)=>r.leg===1?{...d,leg:2,fixtures:r.fixtures.map(f=>({id:f.id+"-L2",home:f.away,away:f.home,firstHome:f.homeGoals,firstAway:f.awayGoals}))}:comp.advanceCup({...r,round:d.round},seed);
 for(const r of rounds)draw=advance(draw,r);
 const count=Math.ceil(Math.log2(clubs.length)),labels=[];
 const dates=cups.slice(-count).flatMap((d,i)=>{
  const size=2**(count-i);
  const name=size>clubs.length?"예선":size===2?"결승":size+"강";
  if(size===8||size===4){
   labels.push(name+" 1차전",name+" 2차전");
   return [d,d+7*86400000];
  }
  labels.push(name);
  return [d];
 });
 if(pendingFinal){
  const f=pendingFinal.fixtures[0];
  draw={...draw,fixtures:[{id:f.id+"-L2",home:f.away,away:f.home}]};
  dates[dates.length-1]+=7*86400000;
 }else if(rounds.length>dates.length)dates.push(rounds.at(-1).date);
 const result={dates,labels,total:dates.length,rounds,count:clubs.length,code,entrants:clubs.map(t=>t.id)};
 while(!draw.champion){
  const number=rounds.length+1,leg=draw.leg||(!draw.byes.length&&draw.fixtures.length>1&&draw.fixtures.length<=4?1:0);
  const date=dates[number-1],label=(draw.fixtures.length===1?"결승":draw.roundName)+(leg?" "+leg+"차전":"");
  const r={...draw,round:number,leg,label,date,fixtures:draw.fixtures.map(f=>({...f,leg,knockout:leg!==1,domestic:code,cup:label}))},own=r.fixtures.find(f=>[f.home,f.away].includes(s.clubId));
  const prior=days.filter(d=>d<date).length;
  const due=s.round===prior+1;
  if(s.round<=prior||due&&own&&!played){
   result.current=r;
   if(due&&own)result.due={...own,round:100+number,cup:label};
   break;
  }
  r.fixtures=r.fixtures.map(f=>{
   const rand=match.rng(seed+"-"+f.id+"-"+f.home+"-"+f.away);
   const rating=id=>rawClub(id)?.strength?.rating||({ENG1:80,ENG2:71,ENG3:65,ENG4:59}[id.slice(0,4)]||65);
   const goals=(a,b,bonus)=>Array.from({length:7},()=>rand()<Math.max(.055,Math.min(.48,.17+bonus+(rating(a)-rating(b))*.005))).filter(Boolean).length;
   let game=f===own&&due&&played&&match.played(played)?{...f,...played}:window.FIFOSWorldSeason.backgroundTime({...f,homeGoals:goals(f.home,f.away,.035),awayGoals:goals(f.away,f.home,0)},rand);
   if(leg||label==="결승"){
    const resolved=window.FIFOSWorldSeason.penalties(s,game);
    if(!leg)resolved.tieWinner=resolved.penaltyWinner||(resolved.homeGoals>resolved.awayGoals?resolved.home:resolved.away);
    return resolved;
   }
   if(game.homeGoals===game.awayGoals){
    playPens(game,rand);
   }
   return game;
  });
  if(own&&(!due||!played||!match.played(played)))r.auto=true;
  rounds.push(r);draw=advance(draw,r);if(due)played=null;
 }
 result.champion=draw.champion;
 return result;
}
function cupSave(s,c){return c?{...s,crownCup:{season:s.season,code:c.code,entrants:c.entrants,rounds:!c.champion&&s.crownCup?.season===s.season&&s.crownCup.rounds.at(-1)?.label==="결승 1차전"?s.crownCup.rounds:c.rounds,champion:c.champion}}:s}
function playableCup(f){return [f.home,f.away].every(id=>rawClub(id)?.startingXI?.length===11&&rawClub(id).players?.length>=11)}
function extraDue(s){return window.FIFOSWorldSeason.extraDue(s,leagues)}
function nextExtra(s){return crown(s)?.due||extraDue(s)}
function cupMatch(s,f){
 const teams=[rawClub(f.home),rawClub(f.away)];
 const tmp={...s,growthParticipationContext:window.FIFOSGrowth?.participation(s),round:f.round,fixtures:[window.FIFOSReferees?.attach(s,f)||f],completedSeason:false};
 const session=live.create(tmp,{id:s.leagueId,nameKo:f.competition==="STAR-CHALLENGER"?"스타 챌린저 리그":f.competition==="LEGENDARY"?"레전더리 리그":f.competition==="PO"?"승강 플레이오프":comp.EU[f.competition]?.nameKo||comp.NATIONS[f.domestic]?.nameKo||"크라운 컵",ready:true,teams},state.tactic,false,true,kickoffWeather(s,f,true),{instant:true,defer:true});
 session.cupBase=s;
 return session;
}
function payMatch(career,f,cup=false,before=state.career,starters){
 if(!f||!window.FIFOSPlayerPacks?.reward)return career;
 const key=career.season+"|"+(cup?"cup":"league")+"|"+(f.id??f.round)+"|"+f.home+"|"+f.away;
 if(window.FIFOSMindset&&before){
  const team=window.FIFOSRoster.withTeam(before,rawClub(before.clubId));
  if(cup)career={...career,discipline:discipline.cupRecovery(before.discipline,team,f)};
  if(discipline.restoreAfterMatch)career=discipline.restoreAfterMatch(team,before,career);
  career=window.FIFOSMindset.settle(before,career,f,team,key);
  if(window.FIFOSOffice)career=window.FIFOSOffice.settle(before,career,team,key,starters,f);
 }
 if(window.FIFOSRoster?.offerRound)career=window.FIFOSRoster.offerRound(career,seasonLeagues(career).find(l=>l.id===career.leagueId),key);
 if(window.ClubFinance)career=ClubFinance.post(career,f,key,byClub(career.clubId),seasonLeagues(career).find(x=>x.id===career.leagueId),cup);
 const paidBase=window.FIFOSPlayerPacks.reward(career,packPlayers||[],f,key,match.rng(career.id+"|bonus|"+key));
 const reportFixture=f.report?f:(!cup?paidBase.fixtures.find(x=>x.round===f.round&&x.home===f.home&&x.away===f.away):null)||f;
 const developed=window.FIFOSDevelopment?.settle(paidBase,reportFixture,key,window.FIFOSRoster.withTeam(before||career,rawClub(career.clubId)))||paidBase;
 const managed=window.FIFOSSquadDevelopment?.settle(before||career,developed,reportFixture,window.FIFOSRoster.withTeam(before||career,rawClub(career.clubId)),key,starters)||developed;
 const career9=window.FIFOSCareerDevelopment?.settle(managed,window.FIFOSRoster.withTeam(managed,rawClub(career.clubId)),seasonLeagues(managed).find(l=>l.id===managed.leagueId),key,reportFixture)||managed;
 const paid=details.settleRoles(details.settleProgress(career9,reportFixture,key),reportFixture,key);
 const reported=window.LeaguePress&&paid!==career?LeaguePress.settle(paid,seasonLeagues(career).find(x=>x.id===career.leagueId),f,key,cup):paid;
 const world=seasonLeagues(career),league=world.find(x=>x.id===career.leagueId);
 const journey=window.FIFOSJourney?.settle(reported,window.FIFOSRoster.withTeam(before||career,rawClub(career.clubId)),league,reportFixture,key)||reported;
 const settled=window.FIFOSLegacy?.settle(journey,rawClub(career.clubId),league,world,reportFixture,key)||journey;
 const planned=window.FORZAPlayerPlan?.settle(settled,reportFixture,cup,()=>window.FIFOSRoster.withTeam(settled,rawClub(settled.clubId)))||settled;
 const relationship=window.FORZAPlayerEvents?.settle(before,planned,reportFixture,key,()=>window.FIFOSRoster.withTeam(before,rawClub(before.clubId)))||planned;
 const chemistry=window.FORZASquadChemistry?.settle(before,relationship,reportFixture,key,window.FIFOSRoster.withTeam(before||career,rawClub(career.clubId)))||relationship;
 return window.FIFOSOperationsGuide?.afterMatch(before,chemistry)||chemistry;
}
function matchTicket(count){
 return '<span class="match-ticket" aria-label="선수팩 티켓 '+num(count)+'장 획득"><span class="fe-ticket-art match-ticket-art" aria-hidden="true"></span><span class="match-ticket-copy"><small>선수팩 티켓</small><b>+'+num(count)+'장</b></span></span>';
}
function resultSettlement(row,reward){
 const parts=[["경기 보상",reward.ep],["중계권",row.tv],["입장료",row.gate],["스폰서",row.sponsor],["선수 급여",-row.wages]];
 const entries=parts.map(([name,n])=>'<div><dt>'+name+'</dt><dd>'+(n>0?"+":"")+num(n)+' EP</dd></div>').join("");
 return '<details class="ft-ledger"><summary>경기 정산 내역</summary><dl>'+entries+(row.home?'<div><dt>관중</dt><dd>'+num(row.attendance)+'명</dd></div>':"")+'</dl></details>';
}
function resultBalance(s,row){
 const packs=window.FIFOSPlayerPacks;
 if(state.page!=="postmatch"||!packs?.earned||!window.FIFOSEnhancement?.ledger)return "";
 const ep=FIFOSEnhancement.ledger(s).balance,tickets=packs.earned(s).total-(s.specialPacks?.spent||0);
 return '<div class="ft-balance"><span>정산 후 보유</span><strong>'+num(ep)+' EP</strong><span>감독 XP +'+(1+(row?.xp||0))+'</span></div>';
}
function matchPrize(f,s){
 const key=s.season+"|"+(f.cup||/^R\d+-/.test(f.id)?"cup":"league")+"|"+(f.id??f.round)+"|"+f.home+"|"+f.away;
 const reward=s.matchRewards?.[key];
 const w=reward?.weekend, burn=reward?.burning;
 const weekend=w?'<div class="manager-level-reward" role="status"><div><span>주말 챌린지 · '+num(w.games)+'/3경기</span><strong>승점 '+num(w.points)+'점 · '+(w.paid?'달성':w.games===3?'도전 종료':'목표 6점')+'</strong></div>'+(w.paid?matchTicket(10):'')+'</div>':'';
 if(!reward)return "";
 const burning=burn?'<div class="manager-level-reward" role="status"><div><span>플레이 버닝!</span><strong>'+num(burn.games)+'/20경기'+(burn.tickets?' · 달성 보상':'')+'</strong></div>'+(burn.tickets?matchTicket(burn.tickets):'')+'</div>':"";
 const levelReward=reward.managerLevel?'<div class="manager-level-reward" role="status"><div><span>감독 레벨업</span><strong>LV. '+reward.managerLevel+'</strong></div></div>':"";
 const bonus=reward.specialBonus,row=s.finances?.[key],net=reward.ep+(bonus?.ep||0)+(row?row.tv+row.gate+row.sponsor-row.wages:0);
 const special=bonus?'<section class="ll-reward-receipt sp-match-receipt '+(bonus.competition==="STAR-CHALLENGER"?"sp-challenger":"sp-legend")+'" aria-label="특별 대회 추가 보상"><header>'+cupLogo(bonus.competition,"sp-receipt-mark")+'<div><h3>특별 대회 추가 보상</h3><small>기본 경기 보상 외 추가 지급 완료</small></div></header><div class="sp-receipt-items">'+bonus.items.map(x=>'<article><span>'+esc(x.label)+'</span><b>'+[x.ticket?"+"+num(x.ticket)+" 티켓":"",x.ep?"+"+num(x.ep)+" EP":"",x.packs?"전용팩 "+x.packs+"개":""].filter(Boolean).join(" · ")+'</b></article>').join("")+'</div></section>':"";
 return '<div class="match-prize result-receipt"><div class="receipt-net"><small>'+(row?'경기 순수입':'경기 보상')+'</small><strong>'+(net>0?'+':'')+num(net)+' <span>EP</span></strong></div>' +resultBalance(s,row)+'</div>'+special+levelReward+(row?resultSettlement(row,reward):"");
}
function cupCommit(base,fixture,starters){
 if(fixture.competition){
  const W=window.FIFOSWorldSeason,stored=W.storeExtra(base,leagues,fixture),game=stored.extraMatches[fixture.id];
  const fit=liveSession?.next?.fitness;
  const next=payMatch({...stored,fitness:fit?{...base.fitness,...fit}:base.fitness},game,true,base,starters);next.quickLeft=2;core.update(careerStorage(),base,next);
  showPostmatch(game,next);showOwnCupOutcome(game,base.clubId);return;
 }
 const c=crown(base,fixture),last=c.rounds.at(-1),game=last.fixtures.find(g=>[g.home,g.away].includes(base.clubId));
 if(!game)throw Error("컵 경기 결과를 찾을 수 없습니다.");
 const next=payMatch(cupSave(base,c),game,true,base,starters);next.quickLeft=2;core.update(careerStorage(),base,next);
 state.koPage=0;state.cupStage=last.round;state.cupCode=state.career.leagueId.slice(0,3);showPostmatch(game,next);
 showOwnCupOutcome(game,base.clubId);
}
function cupScore(f){return match.played(f)?f.homeGoals+" : "+f.awayGoals+(f.aggregate?" · 합계 "+f.aggregate.join("–"):"")+(f.shootout?" · PK "+f.shootout:""):"VS"}
function cupWinner(f){
 if(!f||!match.played(f))return "";
 return f.tieWinner||f.penaltyWinner||(f.homeGoals===f.awayGoals?"":f.homeGoals>f.awayGoals?f.home:f.away);
}
// Match results for other clubs remain in the schedule; only the managed club gets a victory ceremony.
function ownCupFixture(f,clubId){return !!clubId&&!!f&&(f.home===clubId||f.away===clubId);}
function ownCupVictory(f,clubId){return ownCupFixture(f,clubId)&&f.leg!==1&&cupWinner(f)===clubId;}
function showOwnCupOutcome(f,clubId){
 if(!ownCupFixture(f,clubId))return;
 if(f.kicks?.length)return crownShow(f);
 if(f.knockout&&f.cup?.startsWith("결승")&&ownCupVictory(f,clubId))crownShow(f,true);
}
function playPens(game,rand){
 let h=0,a=0;game.kicks=[];
 const kick=()=>{const goal=rand()<.76;game.kicks.push(goal);return +goal};
 for(let i=0;i<5;i++){
  h+=kick();
  if(h>a+5-i||a>h+4-i)break;
  a+=kick();
  if(Math.abs(h-a)>4-i)break;
 }
 while(h===a){h+=kick();a+=kick()}
 game.penaltyWinner=h>a?game.home:game.away;game.shootout=h+"–"+a;
}
function bracket(s,c,stage){
 const rounds=c.rounds.concat(c.current||[]),index=rounds.findIndex(r=>r.round===stage.round);
 const team=id=>esc(rawClub(id)?.nameKo||id);
 const mine=f=>f&&[f.home,f.away].includes(s.clubId);
 // Follow the actual draw. The qualifying round includes teams with byes.
 const top=rounds[index+1]||stage,prior=rounds[rounds.indexOf(top)-1];
 const returnLeg=top.leg===2&&prior?.leg===1;
 const quarters=top.label==="결승"?rounds[rounds.indexOf(top)-2]:null;
 function node(f,r){
  const won=f.leg===1?"":cupWinner(f);
  return '<div class="rise-game"><div class="rise-round">'+esc(r.label)+'</div><div class="knock-node '+(mine(f)?"knock-own":"")+'">'+["home","away"].map(side=>{
   const id=f[side],score=f[side+"Goals"];
   return '<div class="'+(won===id?"advanced":"")+'">'+logo(rawClub(id),"ko-mark")+'<span>'+team(id)+(id===s.clubId?'<em>내 팀</em>':'')+'</span><b>'+(score??"–")+'</b></div>';
  }).join("")+(f.aggregate?'<small>합계 '+f.aggregate.join(" – ")+'</small>':"")+(f.shootout?(mine(f)&&f.kicks?.length?'<button type="button" data-pens="'+r.round+':'+f.id+'">▶ 승부차기 '+esc(f.shootout)+'</button>':'<small>PK '+esc(f.shootout)+'</small>'):"")+'</div></div>';
 }
 function branch(f,r,prev,older){
  if(!prev)return {html:node(f,r),own:mine(f)};
  if(r.leg===2&&prev.leg===1){
   const first=prev.fixtures.find(g=>g.home===f.away&&g.away===f.home);
   return {own:mine(f),html:node(f,r)+(first?node(first,prev):"")};
  }
  const sources=[f.home,f.away].map(id=>{
   const g=prev.fixtures.find(game=>cupWinner(game)===id);
   if(g)return branch(g,prev,older);
   return {own:id===s.clubId,html:'<div class="rise-game"><div class="rise-round">'+esc(prev.label)+' · 부전승</div><div class="knock-node '+(id===s.clubId?'knock-own':'')+'"><div class="advanced">'+logo(rawClub(id),"ko-mark")+'<span>'+team(id)+(id===s.clubId?'<em>내 팀</em>':'')+'</span><b>✓</b></div></div></div>'};
  });
  return {own:mine(f)||sources.some(x=>x.own),html:'<div class="rise-fork">'+node(f,r)+'<div class="rise-sources">'+sources.map(x=>'<div>'+x.html+'</div>').join("")+'</div></div>'};
 }
 const groups=top.fixtures.filter(f=>returnLeg||top.round===stage.round||mine(f)||stage.fixtures.some(g=>[f.home,f.away].includes(cupWinner(g)))).map(f=>branch(f,top,prior,quarters));
 groups.sort((a,b)=>Number(b.own)-Number(a.own));
 const size=prior?4:8,pages=Math.ceil(groups.length/size),page=Math.max(0,Math.min(state.koPage||0,pages-1));
 const path=rounds.map(r=>{
  const f=r.fixtures.find(mine);
  if(!f&&!r.byes.includes(s.clubId))return "";
  const score=!f?"부전승":!match.played(f)?"예정":f.leg===1?cupScore(f):cupWinner(f)===s.clubId?(f.leg===2?"합계 승리":"승리"):(f.leg===2?"합계 패배":"패배");
  return '<button data-cup-stage="'+r.round+'" aria-pressed="'+(r===stage)+'">'+r.label+' · '+score+'</button>';
 }).join("");
 const heading=returnLeg?"1·2차전 합계로 승부를 결정합니다. 합계가 같으면 승부차기를 합니다.":prior?esc(prior.label)+" 승자가 위쪽 "+esc(top.label)+"에서 만납니다.":"예선이 끝나면 다음 대진이 정해집니다.";
 return '<section class="ko-tree"><div class="ko-toolbar"><b>내 구단 여정</b>'+path+'</div><div class="rise-guide">'+heading+'</div><div class="rise-board '+(quarters?"rise-final":prior?"":"rise-start")+'">'+groups.slice(page*size,(page+1)*size).map(g=>'<article>'+(top.label.startsWith("결승")&&top.leg!==1&&c.champion?'<div class="rise-cup">우승 · '+team(c.champion)+'</div>':"")+g.html+'</article>').join("")+'</div>'+(quarters?'<button class="rise-earlier" data-cup-stage="'+quarters.round+'">'+esc(quarters.label)+' 대진 보기</button>':"")+(pages>1?'<div class="five-tools">'+Array.from({length:pages},(_,i)=>'<button data-ko-page="'+i+'" aria-pressed="'+(i===page)+'">'+(i+1)+'</button>').join("")+'</div>':"")+'</section>';

}
// Every active league and cup has its own original physical trophy artwork.
function competitionTrophy(id,cls){
 const league=Object.hasOwn(core.NAMES,id);
 if(!league&&!["ENG-CUP","GER-CUP","FRA-CUP","ITA-CUP","ESP-CUP","NED-CUP","CEC","CONF","LEGENDARY","STAR-CHALLENGER"].includes(id))return "";
 // The Dutch competition artwork has only SVG marks in the active asset set.
 // Use the matching crest until its physical trophy art is produced.
 if(id==="NED1")return leagueLogo(id,cls);
 if(id==="NED-CUP")return cupLogo(id,cls);
 const version=league?"league3d1":["LEGENDARY","STAR-CHALLENGER"].includes(id)?"trophy2":"cup3d1";
 return '<img class="'+esc(cls)+'" src="'+esc(new URL("public/assets/brand/trophies/"+id+"-3D.webp?v="+version,base).href)+'" alt="" draggable="false">';
}
// A neutral editorial photograph sets the mood; tournament and club art
// remain independent, so the celebration never shows an invented kit/crest.
function honourPhoto(cls){
 return '<img class="'+esc(cls)+'" src="'+esc(new URL("public/assets/match-scenes/championship-night.webp?v=1",base).href)+'" alt="" decoding="async" loading="eager" fetchpriority="high" draggable="false">';
}
function honourTrophy(id,club,cls){
 return (id==="PO"?"":competitionTrophy(id,cls))||logo(club,cls,true);
}
function victoryStage(f,title,brand,victory,season,team,back){
 const club=rawClub(title),id=f.competition||((f.domestic||state.career.leagueId.slice(0,3))+"-CUP");
 const score=f.aggregate?f.aggregate.join(" : "):f.homeGoals+" : "+f.awayGoals;
 const side=clubId=>'<div class="victory-side">'+logo(rawClub(clubId),"victory-score-crest",true)+'<span>'+team(clubId)+'</span></div>';
 return `<section class="victory-cinema" aria-label="${esc(victory)}">
  ${honourPhoto("victory-photo")}
  <div class="victory-content">
   <div class="victory-header">
    <div class="victory-event">${brand}<div>${esc(season)} · ${esc(victory)}</div></div>
    ${honourTrophy(id,club,"victory-trophy")}
   </div>
   <h1 class="victory-title" lang="en">${id==="PO"?"PROMOTED":"CHAMPIONS"}</h1>
   <h2 class="victory-club">${logo(club,"victory-winning-crest",true)}<span>${team(title)}</span></h2>
   <div class="victory-result">
    <div class="victory-score">${side(f.home)}<b>${score}</b>${side(f.away)}</div>
    <div class="victory-note">${f.aggregate?'두 경기 합계 · 2차전 '+f.homeGoals+' : '+f.awayGoals:'단판 결승'}${f.shootout?' · 승부차기 '+esc(f.shootout):''}</div>
   </div>
   <button class="button victory-continue" data-end-show>${back}</button>
  </div>
 </section>`;
}
function crownShow(f,champion=false,replaySeason=""){
 const clubId=state.career?.clubId;
 if(!ownCupFixture(f,clubId)||(champion?!ownCupVictory(f,clubId):!f.kicks?.length))return;
 const dialog=el.querySelector?.("#crown-show");if(!dialog?.showModal)return;
 dialog.dataset.specialCup=["LEGENDARY","STAR-CHALLENGER"].includes(f.competition)?f.competition:"";
 const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches||document.documentElement.dataset?.forzaReduceMotion==="true";
 const team=id=>esc(rawClub(id)?.nameKo||id);
 const celebrateAfterPens=f.cup?.startsWith("결승")&&ownCupVictory(f,clubId);
 const title=cupWinner(f),kicks=f.kicks||[],brand=fixtureLogo(f,state.career.leagueId,"competition-mark night-mark"),name=f.competition==="STAR-CHALLENGER"?"스타 챌린저 리그":f.competition==="LEGENDARY"?"레전더리 리그":f.competition==="PO"?"승강 플레이오프":comp.EU[f.competition]?.nameKo||comp.NATIONS[f.domestic]?.nameKo||"크라운 컵",victory=f.competition==="PO"?"승격 확정":name+" 우승";
 let n=reduced?kicks.length:0,timer;
 const crest=id=>logo(rawClub(id),"cup-night-mark");
 function paint(){
  clearTimeout(timer);
  if(champion){
   dialog.innerHTML=victoryStage(f,title,brand,victory,replaySeason||state.career.season,team,
    replaySeason?"결산으로 돌아가기":state.page==="postmatch"?"경기 결과 보기":"대진표 보기");
   return;
  }
  const ended=n===kicks.length;
  // Replays keep the same illustrative placement without consuming match RNG.
  const aim=[24,81,64,17,46,73,28,49,83,21,62,35][(n+11)%12]+"%";
  const side=i=>{const id=i?f.away:f.home,list=kicks.filter((_,j)=>j%2===i);
   return '<div class="pen-club">'+crest(id)+'<b>'+team(id)+'</b><strong>'+list.filter((g,j)=>2*j+i<n&&g).length+'</strong><div>'+Array.from({length:Math.max(5,Math.ceil(n/2))},(_,j)=>{const played=2*j+i<n;return '<i class="'+(played?list[j]?"in":"out":"")+'">'+(played?list[j]?"✓":"×":"·")+'</i>'}).join("")+'</div></div>'};
  const turn=n?'<strong class="pen-result '+(kicks[n-1]?'in':'out')+'">'+(kicks[n-1]?"골!":"실축!")+'</strong> '+team(n%2?f.home:f.away):"첫 번째 키커 준비";
  dialog.innerHTML='<div class="pen-night"><div class="cup-ceremony-brand">'+brand+'</div><small>'+esc(name)+' · '+f.homeGoals+' : '+f.awayGoals+'</small><h2>승부차기</h2><div class="pen-line">'+side(0)+side(1)+'</div><div class="pen-net" aria-hidden="true"><i class="'+(n?kicks[n-1]?"hit":"miss":"")+'" style="--aim:'+aim+'"></i></div><p aria-live="polite">'+(ended?turn+" · "+team(title)+" 승리":(n>10?"서든데스 · ":"")+turn)+'</p><button class="button" data-end-show>'+(ended?celebrateAfterPens?"우승 연출":"결과 확인":"건너뛰기")+'</button></div>';
  if(!ended)timer=setTimeout(paintNext,1450);
 }
 function paintNext(){if(dialog.open){const focused=dialog.contains(document.activeElement);n++;paint();if(focused)dialog.querySelector("[data-end-show]")?.focus({preventScroll:true})}}
 dialog.onclick=e=>{if(!e.target.closest("[data-end-show]"))return;
  if(!champion&&n<kicks.length){n=kicks.length;paint()}
  else if(!champion&&celebrateAfterPens){champion=true;paint()}
  else {
   dialog.close();
   if(champion&&!replaySeason&&state.page!=="postmatch"){
    state.tab=f.competition==="LEGENDARY"?"legendary":"cups";state.cupCode=state.career.leagueId.slice(0,3);state.koPage=0;state.cupStage=0;
    render();el.querySelector?.(".ko-tree")?.scrollIntoView?.({block:"start"});
   }
  }
 };
 dialog.onclose=()=>clearTimeout(timer);
 paint();dialog.showModal();
}

function cupBoard(s,c){
 const all=c.rounds.concat(c.current||[]),stage=all.find(r=>r.round===state.cupStage)||all.at(-1);
 const ordered=stage.fixtures;
 const mine=ordered.find(f=>[f.home,f.away].includes(s.clubId));
 const status=!mine?stage.byes.includes(s.clubId)?"부전승":"관전":!match.played(mine)?"경기 예정":mine.leg===1?"1차전 완료":(mine.tieWinner||mine.penaltyWinner||(mine.homeGoals>mine.awayGoals?mine.home:mine.away))===s.clubId?(stage.label.startsWith("결승")?"우승":"다음 라운드 진출"):"탈락";
 const lastOwn=all.slice().reverse().find(r=>r.fixtures.some(f=>[f.home,f.away].includes(s.clubId)));
 const lastGame=lastOwn?.fixtures.find(f=>[f.home,f.away].includes(s.clubId));
 const eliminated=lastGame&&lastGame.leg!==1&&cupWinner(lastGame)&&cupWinner(lastGame)!==s.clubId;
 const progress=lastOwn?.label+" 탈락";
 const route=mine?'<div class="cup-duel"><div>'+bookLabel(mine.home)+'<strong>'+(match.played(mine)?mine.homeGoals+" : "+mine.awayGoals:"VS")+'</strong>'+bookLabel(mine.away)+'</div><small>'+esc(stage.label)+' · '+esc(status)+(mine.aggregate?" · 합계 "+mine.aggregate.join(" : "):"")+(mine.shootout?" · PK "+esc(mine.shootout):"")+'</small></div>':"";
 return '<section class="crown"><div class="five-banner cup-art-banner"><div class="cup-art-copy"><small>'+c.code+' · '+s.season+'</small><h2 class="competition-label">'+cupLogo(c.code+"-CUP","competition-mark night-mark cup-hero-mark")+'<span>'+comp.NATIONS[c.code].nameKo+'</span></h2>'+c.count+'팀 · 8강·4강 홈·원정 · 결승 단판 · 동점 시 승부차기</div><strong>'+(c.champion?"우승 · "+esc(byClub(c.champion).nameKo):!mine&&eliminated?progress:stage.label+" · "+status)+'</strong>'+competitionTrophy(c.code+"-CUP","cup-display-trophy")+'</div>'+route+'<div class="five-tools">'+all.map(r=>'<button data-cup-stage="'+r.round+'" aria-pressed="'+(stage===r)+'">'+r.label+'</button>').join("")+'<button data-ko-page="0">토너먼트 대진표</button><button data-tab="schedule">월간 일정</button></div>'+
 (c.champion===s.clubId?'<button class="button primary" data-trophy="1">우승 연출 다시 보기</button>':"")+
 (c.due?'<button class="button primary" data-tab="match">컵 경기 준비</button>':"")+
 (stage.auto?'<p>내 구단 경기는 전력 기반으로 자동 진행됐습니다.</p>':"")+
 bracket(s,c,stage)+(mine?.report?'<details class="cup-report"><summary>내 경기 결과 및 평점</summary>'+matchResultPanels(mine,s)+'</details>':mine?matchPrize(mine,s):"")+'<dialog id="crown-show" aria-label="크라운 컵 경기 연출"></dialog>'+
 (stage.byes.length?'<details class="bye-list"><summary>부전승 '+stage.byes.length+'팀</summary><div class="bye-grid">'+stage.byes.map(bookLabel).join("")+'</div></details>':"")+'</section>';
}
function seasonCalendar(s,fixtures){
 const {days}=diaryDates(s),c=crown(s),events=new Map(),months=[];
 const monthOf=d=>new Date(d).toISOString().slice(0,7);
 for(const f of fixtures)events.set(days[f.round-1],{f,label:f.round+"R"});
 if(c) c.dates.forEach((d,i)=>{
  const stage=c.rounds[i]||((c.current?.round===i+1)?c.current:null);
  const f=stage?.fixtures.find(f=>[f.home,f.away].includes(s.clubId));
  const out=c.rounds.some(r=>r.leg!==1&&r.round<i+1&&r.fixtures.some(g=>[g.home,g.away].includes(s.clubId)&&(g.tieWinner||g.penaltyWinner||(g.homeGoals>g.awayGoals?g.home:g.away))!==s.clubId));
  events.set(d,{cup:true,f,stage,label:stage?.label||c.labels[i],note:stage?.byes.includes(s.clubId)?"부전승":out?"탈락 · 대회 일정":"대진 미정"});
 });
 const W=window.FIFOSWorldSeason,extra=extraDue(s);let extraDate=null;
 for(const t of Object.values(W.europe(s,leagues)))for(const f of [...t.groups.flatMap(g=>g.fixtures),...t.rounds.flatMap(r=>r.fixtures)].filter(f=>[f.home,f.away].includes(s.clubId))){
  let d=days[f.leagueRound-1]-2*86400000;while(events.has(d))d-=86400000;
  events.set(d,{cup:true,extra:true,f,label:cupLabel(f)});if(f.id===extra?.id)extraDate=d;
 }
 for(const f of W.promotion(s,leagues)?.matches||[])if([f.home,f.away].includes(s.clubId)){const d=days.at(-1)+((f.cup.startsWith("결승")?15:5)+(f.leg===2?5:0))*86400000;events.set(d,{cup:true,extra:true,f,label:cupLabel(f)});if(f.id===extra?.id)extraDate=d;}
 const times=[...events.keys()].sort((a,b)=>a-b),next=c?.due?c.current.date:extraDate||days[s.round-1];
 for(let t=times[0];t<=times.at(-1);t+=86400000)if(!months.includes(monthOf(t)))months.push(monthOf(t));
 const m=months.includes(state.diaryMonth)?state.diaryMonth:monthOf(next||times.at(-1)),idx=months.indexOf(m),start=Date.parse(m+"-01T00:00:00Z");
 const view=state.diaryView||(window.matchMedia("(max-width:760px)").matches?"agenda":"calendar");
 const agenda=times.filter(d=>monthOf(d)===m).map(d=>{
  const e=events.get(d),f=e.f,home=f?.home===s.clubId,op=f?byClub(home?f.away:f.home):null,played=f&&match.played(f),win=played&&(f.tieWinner||f.penaltyWinner||(f.homeGoals===f.awayGoals?null:f.homeGoals>f.awayGoals?f.home:f.away)),date=new Date(d);
  const attrs=d===next?'data-tab="match"':e.cup&&e.stage?'data-cup-stage="'+e.stage.round+'"':e.extra?'data-tab="'+(f.competition==="PO"?"world":"europe")+'"':played?'data-report="'+f.round+'"':"";
  return '<article class="agenda-fixture '+(d===next?'is-next':'')+'"><time datetime="'+date.toISOString().slice(0,10)+'"><strong>'+date.getUTCDate()+'</strong><small>'+('일월화수목금토'[date.getUTCDay()])+'요일</small></time><div class="agenda-match"><small>'+esc((e.extra?"":e.cup?"컵 · ":"리그 · ")+e.label)+'</small>'+(op?bookLabel(op.id):'<b>'+esc(e.note||"대진 미정")+'</b>')+(op?'<small>'+(home?"홈":"원정")+'</small>':'')+'</div><div class="agenda-result">'+(played?'<strong>'+(home?f.homeGoals+" : "+f.awayGoals:f.awayGoals+" : "+f.homeGoals)+'</strong><small class="agenda-outcome '+(win===s.clubId?"won":win?"lost":"drawn")+'">'+(win===s.clubId?"승":win?"패":"무")+(f.shootout?" · PK":"")+'</small>':'<small>'+(d===next?"다음 경기":op?"경기 예정":"대회 일정")+'</small>')+'</div>'+(attrs?'<button type="button" class="agenda-action" '+attrs+'>'+(d===next?"경기 준비":e.cup?"대진 보기":played?"결과 보기":"대회 보기")+'</button>':'')+'</article>';
 }).join("")||'<p class="agenda-empty">이번 달에 예정된 경기가 없습니다.</p>';
 const cells=Array.from({length:(new Date(start).getUTCDay()+6)%7},()=>'<div class="empty"></div>');
 for(let d=start;monthOf(d)===m;d+=86400000){
  const e=events.get(d),f=e?.f,home=f?.home===s.clubId,op=f?byClub(home?f.away:f.home):null;
  const attrs=!e?"":e.cup&&e.stage&&d!==next?'data-cup-stage="'+e.stage.round+'"':d===next?'data-tab="match"':e.extra?'data-tab="'+(f.competition==="PO"?"world":"europe")+'"':f&&match.played(f)?'data-report="'+f.round+'"':"";
  const tag=attrs&&!op?"button":"div";
  const action=op&&attrs?'<button type="button" class="fixture-action" '+attrs+' aria-label="'+esc(e.label+" "+(d===next?"경기 준비":e.cup?"컵 대진":"경기 결과"))+'"></button>':"";
  cells.push('<'+tag+' '+(op?'':attrs)+' class="day '+(e?.cup?"cup":e?"league":"")+(d===next?" upcoming":"")+(op&&match.played(f)?" played":"")+'">'+action+'<time>'+new Date(d).getUTCDate()+'<em>'+('일월화수목금토'[new Date(d).getUTCDay()])+'</em></time>'+(e?'<b>'+(e.extra?"":e.cup?"컵 ":"리그 ")+e.label+'</b>'+(op?'<button type="button" class="fixture-club" data-book="'+esc(op.id)+'"><span>'+logo(op,"diary-crest",d===next)+esc(op.nameKo)+'</span></button><small>'+(home?"홈":"원정")+(match.played(f)?'<i class="ops-result">'+(f.homeGoals===f.awayGoals?'무':(f.homeGoals>f.awayGoals)===home?'승':'패')+'</i>':'')+(match.played(f)?" · "+(home?f.homeGoals+" : "+f.awayGoals:f.awayGoals+" : "+f.homeGoals)+(f.shootout?" (PK)":""):"")+'</small>':'<small>'+e.note+'</small>'):"")+'</'+tag+'>');
 }
 const upcoming=events.get(next),game=upcoming?.f;
 const opponent=game&&byClub(game.home===s.clubId?game.away:game.home);
 const when=new Date(next);
 const matchCard=opponent&&!match.played(game)?'<div class="diary-next"><div><small>다음 경기 · '+(when.getUTCMonth()+1)+'월 '+when.getUTCDate()+'일 · '+(upcoming.extra?"":upcoming.cup?"컵 ":"리그 ")+esc(upcoming.label)+' · '+(game.home===s.clubId?"홈":"원정")+'</small>'+bookLabel(opponent.id)+'</div><button data-tab="match" aria-label="다음 경기 준비">경기 준비</button></div>':"";
 return '<section class="diary" data-diary-layout="'+view+'">'+matchCard+'<div class="five-banner"><div><div class="competition-label">'+leagueLogo(s.leagueId,"competition-mark night-mark")+'<small>'+s.season+' · '+esc(byClub(s.clubId).nameKo)+'</small></div><h2>'+m.slice(0,4)+'년 '+Number(m.slice(-2))+'월</h2></div><div class="five-tools"><button data-month="'+(months[idx-1]||"")+'" '+(!idx?"disabled":"")+'>이전 달</button>'+(next?'<button data-month="next">다음 경기 월</button>':s.completedSeason?'<button class="ops-next" data-action="next-season">다음 시즌 시작</button>':'')+'<button data-month="'+(months[idx+1]||"")+'" '+(idx===months.length-1?"disabled":"")+'>다음 달</button></div></div><div class="five-tools">'+months.map(x=>'<button data-month="'+x+'" aria-pressed="'+(x===m)+'">'+Number(x.slice(-2))+'월</button>').join("")+(c?'<button data-cup-stage="0">크라운 컵 대진</button>':"")+'</div><div class="diary-view-controls"><strong>보기 방식</strong><div><button data-diary-view="calendar" aria-pressed="'+(view==="calendar")+'">달력</button><button data-diary-view="agenda" aria-pressed="'+(view==="agenda")+'">목록</button></div></div><div class="diary-agenda">'+agenda+'</div><div class="week">'+[..."월화수목금토일"].map(x=>'<b>'+x+'</b>').join("")+cells.join("")+'</div></section>';
}
function cupLabel(f){return f.cup?(f.competition==="STAR-CHALLENGER"?"스타 챌린저 리그":f.competition==="LEGENDARY"?"레전더리 리그":f.competition==="PO"?"승강 플레이오프":comp.EU[f.competition]?.nameKo||comp.NATIONS[f.domestic]?.nameKo||"크라운 컵")+" · "+f.cup:f.round+"라운드"}
function cupPreview(key,draw,s){
 const initial=draw.entrants,opening=draw.roundName==="예선";
 const sizes=[initial];
 for(let n=draw.nextSize;n>=2;n/=2)sizes.push(n);
 const selected=state.previewKey===key?state.previewIndex:0;
 const label=i=>i===0&&opening?"예선":sizes[i]===2?"결승":sizes[i]+"강";
 const real=selected===0&&draw.fixtures.length;
 const slot=(text,id)=>'<div class="'+(id===s.clubId?'advanced':'')+'">'+(id?logo(rawClub(id),"ko-mark"):'<span class="wait-mark">?</span>')+'<span>'+esc(text)+'</span><b>–</b></div>';
 const node=(i,rows)=>'<div class="rise-game"><div class="rise-round">'+label(i)+'</div><div class="knock-node">'+rows+'</div></div>';
 const pending=(i,n)=>node(i,slot(n+"번 경기 · 추첨 대기")+slot("추첨 대기"));
 const entries=real?draw.fixtures.map(f=>({own:[f.home,f.away].includes(s.clubId),html:node(0,[f.home,f.away].map(id=>slot(rawClub(id)?.nameKo||id,id)).join(""))})):Array.from({length:sizes[selected]/2},(_,i)=>({html:pending(selected,i+1)}));
 if(real)for(const id of draw.byes)entries.push({own:id===s.clubId,html:'<div class="rise-game"><div class="rise-round">부전승</div><div class="knock-node">'+slot(rawClub(id)?.nameKo||id,id)+'</div></div>'});
 entries.sort((a,b)=>Number(!!b.own)-Number(!!a.own));
 const groups=[];
 for(let i=0;i<entries.length;i+=2){
  const children=entries.slice(i,i+2);
  const parent=real?'<div class="rise-game"><div class="rise-round">'+label(1)+' 진출 · 재추첨</div></div>':pending(selected+1,i/2+1);
  groups.push('<article>'+(children.length===1?children[0].html:'<div class="rise-fork">'+parent+'<div class="rise-sources">'+children.map(x=>'<div>'+x.html+'</div>').join("")+'</div></div>')+'</article>');
 }
 const page=state.previewKey===key?state.previewPage:0;
 const button=(i,p,title,on)=>'<button data-preview="'+key+':'+i+':'+p+'" aria-pressed="'+on+'">'+title+'</button>';
 return '<section class="ko-tree" id="preview-'+key+'"><div class="ko-toolbar">'+sizes.map((n,i)=>button(i,0,label(i),i===selected)).join("")+'</div><div class="rise-guide">'+(real?"승자와 부전승 팀은 위 단계로 진출합니다. 다음 상대는 재추첨으로 결정됩니다.":"진출 구조 예시 · 대진 추첨 전입니다.")+'</div><div class="rise-board">'+groups.slice(page*4,page*4+4).join("")+'</div>'+(groups.length>4?'<div class="five-tools">'+Array.from({length:Math.ceil(groups.length/4)},(_,i)=>button(selected,i,i+1,i===page)).join("")+'</div>':"")+'</section>';
}
function cupsPanel(s){const cups=comp.domesticCups(seasonLeagues(s),s.season), c=cups.find(x=>x.code===state.cupCode)||cups.find(x=>x.code===s.leagueId.slice(0,3))||cups[0],d=c.draw;
 if(s.leagueId.startsWith(c.code))return '<div class="cup-selector">'+cups.map(x=>'<button type="button" data-cup="'+x.code+'" aria-pressed="'+(x.code===c.code)+'" class="'+(x.code===c.code?"active":"")+'">'+cupLogo(x.id,"cup-selector-mark")+'<strong>'+esc(x.nameKo)+'</strong><small>'+(x.code===s.leagueId.slice(0,3)?crown(s).count:x.draw.entrants)+'개 구단</small></button>').join("")+'</div>'+cupBoard(s,crown(s));
 return '<section class="dash-card"><h2>국가별 컵대회</h2><div class="cup-selector">'+cups.map(x=>'<button type="button" data-cup="'+x.code+'" aria-pressed="'+(x.code===c.code)+'" class="'+(x.code===c.code?"active":"")+'">'+cupLogo(x.id,"cup-selector-mark")+'<strong>'+esc(x.nameKo)+'</strong><small>'+(x.code===s.leagueId.slice(0,3)?crown(s).count:x.draw.entrants)+'개 구단</small></button>').join("")+'</div><div class="competition-head cup-art-banner"><div class="cup-art-copy"><h2 class="competition-label">'+cupLogo(c.id,"competition-mark")+'<span>'+esc(c.nameKo)+' · '+esc(d.roundName)+'</span></h2><p class="comp-note">단판 토너먼트 · 동점 시 승부차기 · 시즌별 고정 추첨</p></div><span class="competition-status">'+(c.ready?"대진 생성 완료":"대진 준비 · 선수단 미완성")+'</span>'+competitionTrophy(c.id,"cup-display-trophy")+'</div><div class="competition-stats"><div><strong>'+d.entrants+'</strong><span>참가팀</span></div><div><strong>'+d.fixtures.length+'</strong><span>첫 라운드 경기</span></div><div><strong>'+d.byes.length+'</strong><span>부전승</span></div><div><strong>'+d.nextSize+'</strong><span>다음 라운드 팀</span></div></div>'+cupPreview(c.code,d,s)+(d.byes.length?'<details class="bye-list"><summary>부전승으로 다음 라운드 직행 · '+d.byes.length+'팀</summary><div class="bye-grid">'+d.byes.map(id=>clubLabel(id)).join("")+'</div></details>':'')+'<p class="comp-note">실제 경기 결과 및 다음 라운드 진행은 경기 시뮬레이션 연결 후 적용됩니다.</p></section>';}
function europePanel(s=state.career){
 const W=window.FIFOSWorldSeason,active=W.europe(s,leagues),past=(s.seasonHistory||[]).slice().reverse(),picked=past.find(h=>h.season===state.europeSeason),draw=picked?picked.continental||{}:active;
 const opts=!past.length?"":'<div class="five-tools"><button data-europe-season="'+s.season+'" aria-pressed="'+!picked+'">'+s.season+' · 현재</button>'+past.map(h=>'<button data-europe-season="'+h.season+'" aria-pressed="'+(h===picked)+'">'+h.season+'</button>').join("")+'</div>';
 const row=f=>'<div class="extra-fixture '+([f.home,f.away].includes(s.clubId)?"my-club":"")+'"><small>'+esc(f.cup)+'</small>'+bookLabel(f.home)+'<strong>'+cupScore(f)+'</strong>'+bookLabel(f.away)+'</div>';
 const knockoutCard=f=>{
  const winner=cupWinner(f),played=match.played(f);
  return '<article class="euro-knock-card '+([f.home,f.away].includes(s.clubId)?"my-club":"")+'">'+["home","away"].map(side=>'<div class="euro-knock-team '+(winner===f[side]&&f.leg!==1?"advanced":"")+'">'+bookLabel(f[side])+'<strong>'+(played?f[side+"Goals"]:"–")+'</strong></div>').join("")+(f.aggregate||f.shootout?'<small>'+esc((f.aggregate?"합계 "+f.aggregate.join(" : "):"")+(f.shootout?" · PK "+f.shootout:""))+'</small>':'')+'</article>';
 };
 const due=nextExtra(s),metas=Object.values(comp.EU),selected=metas.find(x=>x.id===state.europeView)||metas[0];
 const switches='<div class="europe-selector" aria-label="유럽 대회 선택">'+metas.map(meta=>'<button data-europe-view="'+meta.id+'" aria-pressed="'+(selected===meta)+'">'+cupLogo(meta.id,"competition-mark")+'<strong>'+esc(meta.nameKo)+'</strong></button>').join("")+'</div>';
 return opts+switches+'<div class="europe-grid">'+[selected].map(meta=>{
  const t=draw[meta.id],start='<article class="dash-card europe-live"><header class="competition-head cup-art-banner"><h2 class="competition-label cup-art-copy">'+cupLogo(meta.id,"competition-mark")+'<span>'+esc(meta.nameKo)+'</span></h2><span class="competition-status">'+(t?.champion?"우승 확정":t?.qualified?"내 구단 출전":t?"대회 진행":"출전권 확정 대기")+'</span>'+competitionTrophy(meta.id,"cup-display-trophy")+'</header>';
  if(!t)return start+'<p>각 국가 1부 '+(meta.id==="CEC"?1:5)+'~'+(meta.id==="CEC"?4:8)+'위가 다음 시즌 출전합니다.</p><p class="comp-note">조별리그 팀당 '+(Object.keys(core.COUNTRIES).length-1)+'경기 · 16강~4강 홈·원정 · 결승 단판 · 동점 시 승부차기</p></article>';
  return start+(t.champion?'<div class="europe-winner"><small>CHAMPIONS</small>'+clubLabel(t.champion)+'</div>':"")+
   (!picked&&due?.competition===meta.id?'<div class="competition-next">'+row(due)+button("경기 시작","simulate","button primary")+'</div>':"")+
   '<div class="europe-groups">'+t.groups.map((g,i)=>'<details class="europe-group europe-group-card" '+(g.teamIds.includes(s.clubId)||(!t.qualified&&i===0)?"open":"")+'><summary><strong>'+esc(g.id)+'조</strong><span>'+g.teamIds.length+'팀'+(g.teamIds.includes(s.clubId)?" · 내 구단":"")+'</span></summary><div class="table-scroll"><table><thead><tr><th>구단</th><th>경기</th><th>득실</th><th>승점</th></tr></thead><tbody>'+comp.standings(g.teamIds,g.fixtures).map(r=>'<tr class="'+(r.id===s.clubId?"my-club":"")+'"><td>'+bookLabel(r.id)+'</td><td>'+r.p+'</td><td>'+r.gd+'</td><td><strong>'+r.points+'</strong></td></tr>').join("")+'</tbody></table></div><details '+(g.teamIds.includes(s.clubId)?"open":"")+'><summary>조별 경기 일정 · 결과</summary>'+g.fixtures.map(row).join("")+'</details></details>').join("")+'</div>'+
   '<h3>토너먼트 대진표</h3>'+(t.rounds.length?'<div class="europe-bracket">'+t.rounds.map((r,i)=>'<details class="europe-group europe-knockout-round" '+(i===t.rounds.length-1?"open":"")+'><summary><strong>'+esc(r.label)+'</strong><span>'+r.fixtures.length+'경기</span></summary><div class="euro-knock-grid">'+r.fixtures.map(knockoutCard).join("")+'</div></details>').join("")+'</div>':'<p class="comp-note">조별리그 종료 후 대진 확정</p>')+'</article>';
 }).join("")+'</div>';
}
function savedLineup(s,t){return discipline.plan(t,s.lineup,s.discipline,s.fitness);}
// A lineup edit changes only placement, not the player or receipt ledger.
function saveCareerEdit(previous,next){
 const records=core.updateGrowth(careerStorage(),previous,next);
 state.career=next;saves=records.filter(s=>Object.hasOwn(core.NAMES,s.leagueId));state.storageError="";
}
function persistTeam(changes){
 const prev=state.career,next={...prev,...changes},placementOnly=Object.keys(changes).length===1&&Object.hasOwn(changes,"lineup");
 if(placementOnly)saveCareerEdit(prev,next);else{core.update(careerStorage(),prev,next);state.career=next;readSaves();}
 state.lineupDraft=null;state.detailDraft=null;state.lineupDirty=false;state.error="";
}
function editorPlan(s,t){if(state.lineupDraft)return lineup.validate(discipline.eligible(t,s.discipline),state.lineupDraft);try{return savedLineup(s,t)}catch(e){const plan=discipline.plan(t,null,s.discipline,s.fitness);try{persistTeam({lineup:plan})}catch(err){state.error=err.message}return plan}}
const kickerLabels={penalty:"페널티킥",freekick:"프리킥",corner:"코너킥"};
function kickerPanel(s,t,plan){
 const outfield=plan.ids.slice(1).map(id=>t.players.find(p=>p.id===id)).filter(Boolean);
 const selected=Object.keys(kickerLabels).filter(key=>outfield.some(p=>p.id===s.setPieceTakers?.[key])).length;
 const expanded=el.querySelector?.(".lf-kickers")?.open;
 return '<details class="lf-drawer lf-kickers"'+(expanded?' open':'')+'><summary>전담 키커<span>'+(selected?selected+'개 지정':'자동')+'</span></summary><section class="fe-kickers" aria-label="전담 키커 설정"><div>'+Object.entries(kickerLabels).map(([key,label])=>{
 const chosen=s.setPieceTakers?.[key],active=outfield.find(p=>p.id===chosen);
 const option=(id,name)=>'<button type="button" data-kicker="'+key+'" data-kicker-id="'+esc(id)+'" aria-pressed="'+(active?active.id===id:!id)+'">'+esc(name)+'</button>';
 return '<details><summary>'+label+' <b>'+esc(active?.nameKo||active?.name||"자동")+'</b></summary><div>'+option("","자동")+outfield.map(p=>option(p.id,p.nameKo||p.name)).join("")+'</div></details>';
 }).join("")+'</div><small>선수가 출전하지 않으면 자동으로 배정됩니다.</small></section></details>';
}
function detailPlan(s){return state.detailDraft||details.normalize(s.detailTactics)}
function detailPanel(s){const d=detailPlan(s);return '<section class="dash-card detail-tactics"><div class="competition-head"><div><h2>세부 지시</h2></div>'+button("기본 설정","reset-details","button secondary")+'</div>'+counterTacticButton(state.tactic,d)+'<div class="detail-grid">'+Object.entries(details.GROUPS).map(([key,g])=>'<div class="detail-group"><h3>'+esc(g.label)+'</h3><div class="detail-options">'+Object.entries(g.options).map(([v,opt])=>'<button type="button" data-detail="'+key+'" data-value="'+v+'" aria-pressed="'+(d[key]===v)+'" class="'+(d[key]===v?"active":"")+'">'+esc(opt[0])+'</button>').join("")+'</div><p>'+esc(g.options[d[key]][1])+'</p></div>').join("")+'</div></section>'}
function rolePanel(plan,slot,sel,p,s){const opts=lineup.roleOptions(slot.position),active=lineup.roleAt(plan,sel),fits=Object.keys(opts).map(key=>({key,...details.roleFit(p,slot.position,key)})),current=fits.find(x=>x.key===active)||fits[0],style=details.styleFit(p,slot.position,detailPlan(s),state.tactic),best=fits.slice().sort((a,b)=>b.score-a.score)[0];return '<div class="individual-role"><h3>'+esc(slot.position)+' 역할</h3><div class="role-options role-fit-options">'+fits.map(f=>'<button type="button" data-role="'+f.key+'" class="'+(active===f.key?"active":"")+'" aria-pressed="'+(active===f.key)+'"><span>'+esc(opts[f.key][0])+'</span><b>'+f.score+'</b><small>'+esc(f.label)+'</small><small>숙련 '+details.roleLevel(s,p.id,slot.position,f.key)+'</small></button>').join("")+'</div><details class="lf-drawer lf-role"'+(el.querySelector?.(".lf-role")?.open?" open":"")+'><summary>역할 분석<span>추천 · '+esc(opts[best.key][0])+' '+best.score+'</span></summary><div class="role-fit-meter"><span>역할 적합도</span><strong>'+current.score+' / 100</strong><i><em style="width:'+current.score+'%"></em></i><span>선수 전술 적합도</span><strong>'+style.score+' / 100</strong><i><em style="width:'+style.score+'%"></em></i><span>실전 역할 숙련도</span><strong>'+details.roleLevel(s,p.id,slot.position,active)+' / 100</strong><i><em style="width:'+details.roleLevel(s,p.id,slot.position,active)+'%"></em></i></div><p class="comp-note">'+esc(opts[current.key][1])+' · 핵심 능력: '+esc(current.attributes.join(" · "))+'</p></details></div>'}
function teamTacticalFit(t,plan,s){const f=details.teamFit(t,detailPlan(s),state.tactic,plan);const badge=(label,n)=>'<div><span>'+label+'</span><strong>'+n+'<small> / 100</small></strong><i><em style="width:'+n+'%"></em></i></div>';return '<section class="team-tactical-fit" aria-label="전술 적합도">'+badge("선발 역할 적합도",f.role)+badge("팀 전술 적합도",f.style)+'</section>'}

function conditionTag(map,id){const n=fitness.value(map,id),kind=n>=90?"fresh":n>=68?"ready":"tired";return '<span class="fitness-tag '+kind+'" title="체력 '+Math.round(n)+' / 100">'+Math.round(n)+' · '+fitness.label(n)+'</span>'}

const LINEUP_FILTERS=[["all","전체"],["start","선발"],["bench","후보"],["reserve","예비"]];
function tacticFormation(f,active){
 const rows=lineup.F[f].slice().reverse().map(row=>'<span class="tac-formation-row">'+row.map(()=>'<i></i>').join("")+'</span>').join("");
 return '<button type="button" class="tac-formation '+(active?"active":"")+'" data-formation="'+f+'" data-drag-formation="'+f+'" draggable="true" aria-pressed="'+active+'" title="'+f+' 포메이션 선택 또는 경기장에 드래그"><span class="tac-formation-mini" aria-hidden="true">'+rows+'</span><strong>'+f+'</strong></button>';
}
function tacticalFitText(f){return f===1?"주 포지션":f>=.995?"측면 호환":f>=.98?"적합":f>0&&f>=.9?"전환 가능":f>0?"부적합":"배치 불가";}
function placementRoutes(s,t,p,plan){
 if(discipline.blocked(s.discipline,p.id))return [];
 return lineup.destinations(discipline.eligible(t,s.discipline),plan,p.id);
}
function preferredStart(routes,preferred){
 const starts=routes.filter(d=>d.kind==="start").sort((a,b)=>b.fit-a.fit||(a.player.overall*lineup.fit(a.player,a.position))-(b.player.overall*lineup.fit(b.player,b.position))||Number(a.value.slice(6))-Number(b.value.slice(6)));
 return starts.find(d=>d.value==="start:"+preferred)||starts[0];
}
function selectLineupPlayer(s,t,plan,id){
 const p=t.players.find(x=>x.id===id);if(!p){state.lineupCandidate="";return;}
 state.lineupCandidate=id;const i=plan.ids.indexOf(id),recommended=preferredStart(placementRoutes(s,t,p,plan));
 if(i>=0)state.slotIndex=i;else if(recommended)state.slotIndex=Number(recommended.value.slice(6));
}
const SQUAD_ROLES={start:"선발",bench:"후보",reserve:"예비"};
function squadRole(plan,id){return plan.ids.includes(id)?"start":plan.bench.includes(id)?"bench":"reserve";}
function placementOptions(s,t,p,plan,group){return discipline.blocked(s.discipline,p.id)?[]:lineup.groupOptions(discipline.eligible(t,s.discipline),plan,p.id,group);}
function placementActions(s,t,p,plan){
 const current=squadRole(plan,p.id);
 return '<div class="squad-role-actions" role="group" aria-label="명단 이동">'+Object.entries(SQUAD_ROLES).map(([kind,label])=>{const choices=placementOptions(s,t,p,plan,kind),active=current===kind;return '<button type="button" class="squad-role-action '+kind+(active?' current':'')+'" '+(active||!choices.length?'disabled':'data-squad-destination="'+kind+'" data-squad-source="'+esc(p.id)+'"')+'><strong>'+label+(active?'':'로 이동')+'</strong><small>'+(active?'현재 명단':choices.length===1&&!choices[0].player?'바로 이동':choices.length?'교체 선수 선택':'배치 불가')+'</small></button>';}).join("")+'</div>';
}
function openSquadPlacement(id,group,explicit=false){
 const s=state.career,t=byClub(s.clubId),plan=editorPlan(s,t),p=t.players.find(x=>x.id===id);
 if(!p||discipline.blocked(s.discipline,id))return;
 const current=squadRole(plan,id),groups=Object.keys(SQUAD_ROLES).filter(k=>k!==current&&placementOptions(s,t,p,plan,k).length);
 if(!groups.length)return;
 const target=groups.includes(group)?group:groups[0],options=placementOptions(s,t,p,plan,target);
 if(explicit&&options.length===1&&!options[0].player){lineupEdit("squad-move",{id,target:options[0].value});return;}
 const old=el.querySelector?.("#squad-placement-dialog");if(old){if(old.open)old.close();old.remove();}
 const name=p.nameKo||p.name;
 const groupLabel=Object.entries(SQUAD_ROLES).map(([k,label])=>'<button type="button" '+(k===target?'aria-pressed="true" class="active"':'aria-pressed="false"')+' '+(k===current||!groups.includes(k)?'disabled':'data-squad-destination="'+k+'" data-squad-source="'+esc(id)+'"')+'>'+label+(k===current?' · 현재':'')+'</button>').join("");
 const description=options.length===1&&!options[0].player?(target==="bench"?"비어 있는 후보 자리에 등록합니다.":"후보 명단에서 제외합니다."):target==="start"?"교체할 선발을 선택하세요. 기존 선발은 "+SQUAD_ROLES[current]+" 명단으로 이동합니다.":current==="start"?"현재 선발 자리를 채울 선수를 선택하세요. 선택한 선수가 선발로 이동합니다.":target==="bench"?"교체할 후보를 선택하면 기존 후보는 예비로 이동합니다.":"후보 명단에서 제외합니다.";
 const preferred=state.tab==="lineup"&&target==="start"?"start:"+state.slotIndex:null;
 const vacated=current==="start"?lineup.slots(plan.formation)[plan.ids.indexOf(id)].position:null;
 const rank=d=>!d.player?0:vacated?slotRating(d.player,vacated):target==="start"?slotRating(p,d.position)-slotRating(d.player,d.position):0;
 const choices=options.slice().sort((a,b)=>Number(b.value===preferred)-Number(a.value===preferred)||rank(b)-rank(a)).map(d=>{
  const q=d.player;if(!q)return '<button type="button" class="squad-swap-target direct" data-squad-move="'+esc(id)+'" data-target="'+esc(d.value)+'"><strong>'+(d.kind==="add"?"빈 후보 자리에 등록":"예비 명단으로 이동")+'</strong><span>바로 이동</span></button>';
  const targetRole=squadRole(plan,q.id);
  const position=target==="start"?d.position:vacated;
  const incoming=target==="start"?p:q,leaving=target==="start"?q:p;
  const delta=position?slotRating(incoming,position)-slotRating(leaving,position):0;
  const comparison=position?'<small class="slot-comparison"><span>'+esc(position)+' OVR '+slotRating(leaving,position)+' → '+slotRating(incoming,position)+'</span>'+
   (delta?'<b class="'+(delta>0?'gain':'loss')+'">'+(delta>0?'+':'')+delta+'</b>':'')+
   '<em>'+esc(lineup.fitLabel(lineup.fit(incoming,position)))+'</em></small>':"";
  return '<button type="button" class="squad-swap-target'+(position?' with-fit':'')+'" '+(preferred===d.value?'data-preferred="true" ':'')+'data-squad-move="'+esc(id)+'" data-target="'+esc(d.value)+'"><span class="squad-swap-portrait">'+squadPortrait(q)+'</span><span class="squad-swap-name"><strong>'+esc(q.nameKo||q.name)+'</strong><small>'+esc(q.position)+' · '+SQUAD_ROLES[targetRole]+' · 체력 '+Math.round(fitness.value(s.fitness,q.id))+'</small>'+comparison+'</span><span class="squad-swap-rating"><small>OVR</small><b>'+q.overall+'</b></span><span class="squad-swap-cta">'+(preferred===d.value?"선택 위치":d.kind==="replace"?"투입":"교체")+'</span></button>';
 }).join("");
 el.insertAdjacentHTML("beforeend",'<dialog id="squad-placement-dialog" class="squad-placement-dialog" aria-labelledby="squad-placement-title"><header><span class="s5-swap-source-portrait">'+squadPortrait(p)+'</span><div><small>'+esc(SQUAD_ROLES[current])+' → '+SQUAD_ROLES[target]+'</small><h2 id="squad-placement-title">'+esc(name)+'</h2><small class="swap-source">'+esc(p.position)+' · OVR '+p.overall+' · 체력 '+Math.round(fitness.value(s.fitness,p.id))+'</small></div><button type="button" class="squad-swap-close" data-squad-placement-close="1" aria-label="닫기">×</button></header><div class="squad-swap-groups" role="group" aria-label="이동할 명단">'+groupLabel+'</div><p class="squad-swap-guide">'+description+'<span class="swap-save-hint">'+(state.lineupDirty?"변경 후 명단 저장이 필요합니다.":"선택하면 바로 저장됩니다.")+'</span>'+'</p><div class="squad-swap-options">'+choices+'</div><footer><button type="button" class="button secondary" data-squad-placement-close="1">취소</button></footer></dialog>');
 const dialog=el.querySelector?.("#squad-placement-dialog");dialog?.showModal?.();dialog?.querySelector?.("[data-squad-move]")?.focus?.({preventScroll:true});
}
function closeSquadPlacement(){const d=el.querySelector?.("#squad-placement-dialog");if(d){if(d.open)d.close();d.remove();}}
function tacticalCard(s,p,plan,selected,benchDrop=false){
 const blocked=discipline.blocked(s.discipline,p.id),group=ratings.group(p.position),status=squadStatus(p,plan),f=Math.round(fitness.value(s.fitness,p.id));
 if(benchDrop)return '<button type="button" class="tac-roster-player tac-bench-card '+(selected?"selected":"")+(blocked?" unavailable":"")+'" data-lineup-player="'+esc(p.id)+'" '+(blocked?'draggable="false"':'draggable="false" data-drag-player="'+esc(p.id)+'"')+' data-drop-bench="'+esc(p.id)+'" aria-pressed="'+selected+'" title="'+esc((p.nameKo||p.name)+" · "+status+" · "+discipline.label(s.discipline,p.id))+'"><span class="tac-bench-art">'+framedPlayer(p,byClub(s.clubId))+'</span><span class="tac-card-condition">'+(blocked?"출전 불가":"체력 "+f)+'</span></button>';
 return '<button type="button" class="tac-roster-player '+(selected?"selected":"")+(blocked?" unavailable":"")+'" data-lineup-player="'+esc(p.id)+'" '+(blocked?'draggable="false"':'draggable="false" data-drag-player="'+esc(p.id)+'"')+(benchDrop?' data-drop-bench="'+esc(p.id)+'"':'')+' aria-pressed="'+selected+'" title="'+esc((p.nameKo||p.name)+" · "+status+" · "+discipline.label(s.discipline,p.id))+'"><span class="tac-roster-photo">'+framedPlayer(p,byClub(s.clubId),true)+'<span class="tac-roster-pos pos-'+group.toLowerCase()+'">'+esc(p.position)+'</span></span><span class="tac-roster-content"><strong>'+esc(p.nameKo||p.name)+'</strong><span class="tac-roster-metrics"><b><small>OVR</small> '+esc(p.overall)+'</b><small>'+(blocked?"출전 불가":"체력 "+f)+'</small></span><span class="tac-roster-role" data-role="'+squadRole(plan,p.id)+'">'+esc(status)+'</span></span></button>';
}
// Tie the stack to the exact saved career. A match, transfer or reload starts a new history.
const lineupHistory=new WeakMap();
function rememberLineup(previous,before,after,action,slot,candidate){
 const stack=lineupHistory.get(previous)||[];
 lineupHistory.set(state.career,[{before,after,action,slot,candidate},...stack.slice(0,4)]);
}
function lineupChanges(t,before,after){
 const map=plan=>{
  const slots=lineup.slots(plan.formation);
  return new Map(plan.ids.map((id,i)=>[id,slots[i].position]));
 };
 const from=map(before),to=map(after);
 const position=(p,plan,m)=>m.get(p.id)||SQUAD_ROLES[squadRole(plan,p.id)];
 return t.players.flatMap(p=>{
  const a=position(p,before,from),b=position(p,after,to);
  if(a===b&&before.ids.indexOf(p.id)===after.ids.indexOf(p.id)&&before.bench.indexOf(p.id)===after.bench.indexOf(p.id))return [];
  if(a===b&&before.formation!==after.formation)return [];
  const label=a===b?a+" 자리 이동":a+" → "+b;
  const poor=to.has(p.id)&&lineup.fit(p,b)<.9;
  return ['<li><span>'+esc(p.nameKo||p.name)+'</span><b>'+esc(label)+(poor?" · 부적합":"")+'</b></li>'];
 });
}
function formationResult(s,plan,metrics,t){
 const stack=lineupHistory.get(s),u=stack?.[0];
 if(!u||state.lineupDirty)return "";
 const prior=lineup.metrics(t,u.before),changes=lineupChanges(t,u.before,plan);
 const title=u.before.formation!==plan.formation?u.before.formation+" → "+plan.formation:({auto:"자동 최적 배치",role:"선수 역할 변경",bench:"후보 변경","bench-drop":"후보 변경"}[u.action]||"명단 변경");
 return '<div class="formation-result"><div role="status"><strong>'+esc(title)+' · 저장 완료</strong><span>배치 적용 OVR '+prior.effective.toFixed(1)+' → '+metrics.effective.toFixed(1)+' · 부적합 '+prior.poor+'명 → '+metrics.poor+'명</span></div><button type="button" data-restore-formation="1">이전 배치 복원 ('+stack.length+')</button>'+
 (changes.length?'<details class="formation-changes"><summary>배치 변경 '+changes.length+'명</summary><ul>'+changes.join("")+'</ul></details>':"")+'</div>';
}
function restoreFormation(){
 const prev=state.career,stack=lineupHistory.get(prev),u=stack?.[0];
 if(!["squad","lineup"].includes(state.tab)||!u||state.lineupDirty)return;
 try{
  const t=byClub(prev.clubId);
  const lineupBefore=lineup.validate(discipline.eligible(t,prev.discipline),u.before);
  persistTeam({lineup:lineupBefore});
  lineupHistory.set(state.career,stack.slice(1));
  state.slotIndex=u.slot;state.lineupCandidate=u.candidate;
  state.squadNotice="이전 배치를 복원했습니다.";
 }catch(e){state.error=e.message;}
 if(state.tab==="squad"){refreshSquadList();return}
 render();
 window.requestAnimationFrame?.(()=>(el.querySelector("[data-restore-formation]")||el.querySelector(".plan-picker summary")||el.querySelector(".tac-formation.active"))?.focus?.({preventScroll:true}));
}
function lineupPanel(s,t){
 let plan;try{plan=editorPlan(s,t)}catch(e){return contractReviewBanner(s,t,true)+'<p class="error" role="alert">출전 가능한 선발 11명을 구성할 수 없습니다. 계약 또는 선수단을 확인하세요.</p><button type="button" class="button secondary" data-tab="squad">선수단 확인</button>';}
 const ss=lineup.slots(plan.formation),by=new Map(t.players.map(p=>[p.id,p])),sel=Math.min(Math.max(0,state.slotIndex),ss.length-1),slot=ss[sel],occupant=by.get(plan.ids[sel]),candidate=by.get(state.lineupCandidate)||occupant,metrics=lineup.metrics(t,plan),groups=lineup.F[plan.formation].map((row,r)=>ss.map((v,i)=>({...v,i})).filter(v=>v.row===r)).reverse();
 const pending=by.get(state.lineupSwapSource),routes=pending?placementRoutes(s,t,pending,plan):[],validSlots=new Set(routes.filter(d=>d.kind==="start").map(d=>Number(d.value.slice(6))));
 if(!pending||!routes.length)state.lineupSwapSource="";
 const swapPrompt=state.lineupSwapSource?'<div class="tac-swap-prompt" role="status"><strong>'+esc(pending.nameKo||pending.name)+' 선택</strong><span>교체할 선발이나 후보를 선택하세요.</span><button type="button" data-tac-swap-cancel="1">취소</button></div>':"";
 const rows=groups.map(row=>'<div class="tac-pitch-row">'+row.map(v=>{
 const p=by.get(plan.ids[v.i]),f=lineup.fit(p,v.position),effective=Math.round(p.overall*f),fitClass=f<.9?"poor":f<.98?"adapted":"",role=lineup.roleOptions(v.position)[lineup.roleAt(plan,v.i)][0];
 return '<button type="button" class="tac-pitch-player '+(sel===v.i?"selected ":"")+(state.lineupSwapSource&&validSlots.has(v.i)?"tac-swap-eligible ":"")+fitClass+'" data-slot="'+v.i+'" data-drop-slot="'+v.i+'" draggable="false" data-drag-player="'+esc(p.id)+'" aria-pressed="'+(sel===v.i)+'" title="'+esc(p.nameKo||p.name)+' · '+esc(role)+' · '+esc(tacticalFitText(f))+'"><span class="tac-pitch-photo">'+framedPlayer(p,t,false,{overall:effective,position:v.position})+'</span><span class="tac-pitch-condition"><i style="width:'+Math.round(fitness.value(s.fitness,p.id))+'%"></i></span></button>';
 }).join("")+'</div>').join("");
 const fit=lineup.fit(candidate,slot.position),blocked=discipline.blocked(s.discipline,candidate.id),effective=fit?Math.round(candidate.overall*fit):"—",filter=LINEUP_FILTERS.some(([k])=>k===state.lineupFilter)?state.lineupFilter:"all";
 const list=squadGroups(t,plan).flatMap(([name,players])=>players.map(p=>({p,kind:name==="선발"?"start":name==="후보"?"bench":"reserve"}))),visible=list.filter(x=>filter==="all"||x.kind===filter);
 const roster=visible.map(({p})=>tacticalCard(s,p,plan,p.id===candidate.id)).join("");
 const bench=plan.bench.map(id=>tacticalCard(s,by.get(id),plan,id===candidate.id,true)).join("");
 const formation=Object.keys(lineup.F).sort((a,b)=>[4,3,5].indexOf(Number(a[0]))-[4,3,5].indexOf(Number(b[0]))).map(f=>tacticFormation(f,f===plan.formation)).join("");
 const fitClass=fit===0||fit<.9?"bad":fit<.98?"ok":"good";
 const swap=state.lineupSwapSource||blocked||state.lineupDirty?"":'<button type="button" class="lf-swap" data-lineup-player="'+esc(candidate.id)+'">교체</button>';
 const preview='<div class="tac-selected-player"><div class="tac-selected-photo framed-detail-photo">'+framedPlayer(candidate,t)+'</div><div class="tac-selected-info"><span>'+esc(candidate.position)+' · '+squadStatus(candidate,plan)+'</span><h3>'+esc(candidate.nameKo||candidate.name)+'</h3><div class="tac-selected-values"><div><small>OVR</small><b>'+candidate.overall+'</b></div><div><small>'+esc(slot.position)+' 적용</small><b>'+effective+'</b></div><div><small>체력</small><b>'+Math.round(fitness.value(s.fitness,candidate.id))+'</b><i class="tac-vital-bar" aria-hidden="true" style="--vital:'+Math.round(fitness.value(s.fitness,candidate.id))+'%"></i></div></div><span class="tac-fit '+fitClass+'">'+esc(tacticalFitText(fit))+'</span>'+(blocked?'<span class="squad-unavailable">'+esc(discipline.label(s.discipline,candidate.id))+'</span>':'')+'</div></div>'+placementActions(s,t,candidate,plan,candidate.id===occupant.id?undefined:sel)+'<div class="tac-selected-actions">'+swap+'<button type="button" class="button secondary tac-detail-button" data-player="'+esc(candidate.id)+'">선수 상세</button></div>';
 const filters=LINEUP_FILTERS.map(([k,label])=>'<button type="button" data-lineup-filter="'+k+'" class="'+(filter===k?"active":"")+'" aria-pressed="'+(filter===k)+'">'+label+' <small>'+list.filter(x=>k==="all"||x.kind===k).length+'</small></button>').join("");
 const showRoster=el.querySelector?.(".lf-drawer.tac-roster")?.open??!window.matchMedia?.("(max-width:850px)")?.matches;
 const mode=match.TACTICS[state.tactic]||match.TACTICS.balanced;
 const picker='<details class="plan-picker"><summary>포메이션 <b>'+esc(plan.formation)+'</b></summary><div class="tac-formations">'+formation+'</div></details>';
 const toggle='<button type="button" class="tac-advanced-toggle" data-action="toggle-tactics" aria-expanded="'+state.lineupAdvanced+'">팀 전술 <b>'+esc(mode.name)+'</b></button>';
 const save=state.lineupDirty?button("변경 취소","reset-lineup","button secondary")+button("저장","save-lineup","button primary"):'<span class="tac-save-status" role="status">'+(lineupHistory.get(s)?.length?"저장 완료":"자동 저장")+'</span>';
 const advanced=state.lineupAdvanced?'<section class="tac-advanced" aria-label="팀 전술 설정"><div class="lf-modes" role="group" aria-label="경기 성향">'+Object.entries(match.TACTICS).map(([id,m])=>'<button type="button" data-tactic="'+id+'" aria-pressed="'+(state.tactic===id)+'" '+(state.lineupDirty?"disabled":"")+'>'+esc(m.name)+'</button>').join("")+'</div><p class="lf-mode-note">'+esc(mode.description)+'</p>'+teamTacticalFit(t,plan,s)+detailPanel(s)+'</section>':"";
 const summary='<div class="tac-metrics"><span>선발 평균 <b>'+metrics.raw.toFixed(1)+'</b></span><span>배치 적용 <b>'+metrics.effective.toFixed(1)+(Math.abs(metrics.effective-metrics.raw)>.049?' <small class="fit-delta">'+(metrics.effective>metrics.raw?"+":"")+(metrics.effective-metrics.raw).toFixed(1)+'</small>':"")+'</b></span><span class="'+(metrics.poor?"tac-warning":"")+'">부적합 <b>'+metrics.poor+'명</b></span>'+save+'</div>';
 return '<div class="tactic-workspace lf-workspace" '+clubTint(t)+'><h1 class="lf-title">전술 · 선발 명단</h1>'+prematchResume(s)+
 '<section class="tac-formation-section">'+picker+toggle+button("자동 배치","auto-lineup","button secondary")+summary+formationResult(s,plan,metrics,t)+'</section>'+advanced+
 (state.error?'<p class="tac-error" role="alert">'+esc(state.error)+'</p>':'')+
 '<div class="tac-main-layout"><section class="tac-pitch-panel"><div class="tac-panel-head"><h3>선발 명단 <small>11 / 11</small></h3><span>카드를 선택해 교체·역할 설정</span></div>'+swapPrompt+'<div class="tac-pitch" data-rows="'+groups.length+'" data-formation-drop="true"><div class="tac-field-area top" aria-hidden="true"></div><div class="tac-field-area bottom" aria-hidden="true"></div><div class="tac-field-spot" aria-hidden="true"></div>'+rows+'</div><div class="plan-focus"><span>'+esc(candidate.position)+' · '+esc(candidate.nameKo||candidate.name)+'</span>'+swap+'<button type="button" data-player="'+esc(candidate.id)+'">상세</button><button type="button" data-plan-manage="1">선수 관리</button></div><section class="tac-bench"><div class="tac-panel-head"><h3>후보 명단 <small>'+plan.bench.length+' / '+lineup.BENCH+'</small></h3><span>후보 선택 → 교체할 선발 선택</span></div><div class="tac-bench-grid">'+(bench||'<p class="small-note">후보가 없습니다. 선수단에서 후보를 등록하세요.</p>')+'</div></section></section><aside class="tac-management"><section class="tac-selected-panel"><div class="tac-panel-head"><h3>선수 관리</h3><span>선택 위치 · '+esc(slot.position)+'</span></div>'+preview+(candidate.id===occupant.id?rolePanel(plan,slot,sel,occupant,s):'<p class="tac-selection-note">'+(blocked||!fit?"현재 위치에 배치할 수 없습니다.":esc(occupant.nameKo||occupant.name)+' 대신 배치 · '+esc(slot.position)+' OVR '+slotRating(occupant,slot.position)+' → '+effective)+'</p>')+'</section><details class="tac-roster lf-drawer"'+(showRoster?' open':'')+'><summary>전체 선수단<span>'+t.players.length+'명 · 예비 '+list.filter(x=>x.kind==="reserve").length+'명</span></summary><div class="tac-roster-filters" role="group" aria-label="선수단 필터">'+filters+'</div><div class="tac-roster-grid">'+(roster||'<p class="small-note">이 조건에 맞는 선수가 없습니다.</p>')+'</div></details></aside></div>'+kickerPanel(s,t,plan)+'<dialog id="squad-player-dialog" class="squad-dialog" aria-labelledby="squad-player-name"></dialog></div>';
}
function lineupEdit(action,value){
 state.lineupSwapSource="";
 const raw=byClub(state.career.clubId),t=discipline.eligible(raw,state.career.discipline),plan=editorPlan(state.career,raw);
 try{let next=plan;
 const previousSlot=state.slotIndex,previousCandidate=state.lineupCandidate;
 if(action==="formation"){if(value===plan.formation)return;next=lineup.auto(t,value,plan,true);state.slotIndex=Math.min(5,next.ids.length-1);state.lineupCandidate="";}
 else if(action==="role")next=lineup.setRole(t,plan,state.slotIndex,value);
 else if(action==="pick"){next=lineup.assign(t,plan,state.slotIndex,value);state.lineupCandidate="";}
 else if(action==="bench")next=lineup.toggleBench(t,plan,value);
 else if(action==="squad-move"){next=lineup.move(t,plan,value.id,value.target);const i=next.ids.indexOf(value.id),kind=i>=0?"start":next.bench.includes(value.id)?"bench":"reserve";state.squadSelected=value.id;selectLineupPlayer(state.career,raw,next,value.id);if(state.squadGroup&&state.squadGroup!=="all")state.squadGroup=kind;if(state.lineupFilter&&state.lineupFilter!=="all")state.lineupFilter=kind;state.squadNotice=(raw.players.find(p=>p.id===value.id)?.nameKo||raw.players.find(p=>p.id===value.id)?.name||"선수")+" · "+({start:"선발",bench:"후보",reserve:"예비"}[kind])+" 배치 완료 · 저장 필요";}
 else if(action==="bench-drop"){
 const id=value.id,target=value.target,bi=plan.bench.indexOf(target),si=plan.ids.indexOf(id),other=plan.bench.indexOf(id);
 if(bi<0||!t.players.some(p=>p.id===id))throw Error("후보 선수 배치가 불가능합니다.");
 if(id!==target){if(si>=0){next=lineup.assign(t,plan,si,target);state.slotIndex=si;state.lineupCandidate="";}else{const bench=[...plan.bench];bench[bi]=id;if(other>=0)bench[other]=target;next=lineup.validate(t,{...plan,bench});selectLineupPlayer(state.career,raw,next,id);}}
 }else if(action==="auto"){next=lineup.auto(t,plan.formation,plan,false,state.career.fitness);state.lineupCandidate="";}
 if(next!==plan){
  if(action==="squad-move"&&state.tab==="squad"&&!state.lineupDirty){const prev=state.career,saved={...prev,lineup:next};
   const moved=raw.players.filter(p=>squadRole(plan,p.id)!==squadRole(next,p.id)).sort((a,b)=>Number(b.id===value.id)-Number(a.id===value.id));
   saveCareerEdit(prev,saved);state.lineupDraft=null;rememberLineup(prev,plan,next,action,previousSlot,previousCandidate);state.squadNotice=moved.map(p=>(p.nameKo||p.name)+" "+SQUAD_ROLES[squadRole(plan,p.id)]+" → "+SQUAD_ROLES[squadRole(next,p.id)]).join(" · ")+" · 자동 저장 완료";}
  else if(state.lineupDirty){state.lineupDraft=next;}
  else{
   const prev=state.career;
   if(JSON.stringify(plan)===JSON.stringify(next)){state.error="";return render()}
   persistTeam({lineup:next});state.squadNotice="";
   rememberLineup(prev,plan,next,action,previousSlot,previousCandidate);
  }
  state.error="";
 }
 }catch(e){state.error=e.message;if(action==="squad-move")state.squadNotice="";}if(state.tab==="squad")refreshSquadList();else render();
 if(state.tab==="lineup"&&!state.error&&["formation","auto","squad-move"].includes(action))el.querySelector(".formation-result")?.scrollIntoView?.({block:"nearest",behavior:"instant"});
}
function clearTacticDrag(){tacticDropTarget?.classList?.remove("tac-drop-target");tacticDropTarget=null;tacticDrag=null;}
function tacticDragDestination(target){
 if(!tacticDrag||state.page!=="dashboard"||state.tab!=="lineup")return null;
 return target.closest("[data-formation-drop]");
}
el.addEventListener("dragstart",e=>{
 if(state.page!=="dashboard"||state.tab!=="lineup")return;
 if(e.target.closest("[data-drag-player]")){e.preventDefault();return;}
 const btn=e.target.closest("[data-drag-formation]");if(!btn||!e.dataTransfer)return;
 clearTacticDrag();tacticDrag={kind:"formation",id:btn.dataset.dragFormation};
 e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",tacticDrag.id);
});
el.addEventListener("dragover",e=>{const target=tacticDragDestination(e.target);if(!target)return;e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect="move";if(tacticDropTarget!==target){tacticDropTarget?.classList?.remove("tac-drop-target");tacticDropTarget=target;target.classList.add("tac-drop-target");}});
el.addEventListener("dragleave",e=>{if(tacticDropTarget&&!tacticDropTarget.contains(e.relatedTarget)){tacticDropTarget.classList.remove("tac-drop-target");tacticDropTarget=null;}});
el.addEventListener("drop",e=>{if(!tacticDragDestination(e.target))return;e.preventDefault();const drag=tacticDrag;clearTacticDrag();return lineupEdit("formation",drag.id);});
el.addEventListener("dragend",clearTacticDrag);

function tacticRoute(node){
 const dest=node?.closest?.("[data-drop-slot],[data-drop-bench]");
 if(!dest)return null;
 return {node:dest,value:dest.dataset.dropSlot!==undefined?"start:"+dest.dataset.dropSlot:"bench:"+dest.dataset.dropBench};
}
function tacticRosterScroll(){return el.querySelector?.(".tac-roster-grid")?.scrollTop||0;}
function restoreTacticRosterScroll(top){const list=el.querySelector?.(".tac-roster-grid");if(list)list.scrollTop=top;}
function tacticSwap(id,target){
 const c=state.career,t=byClub(c.clubId),plan=editorPlan(c,t),p=t.players.find(x=>x.id===id);
 if(!p||!placementRoutes(c,t,p,plan).some(d=>d.value===target))return false;
 const scroll=tacticRosterScroll();
 state.lineupSwapSource="";state.error="";
 if(target.startsWith("start:")){state.slotIndex=Number(target.slice(6));lineupEdit("pick",id);}
 else lineupEdit("bench-drop",{id,target:target.slice(6)});
 restoreTacticRosterScroll(scroll);
 return !state.error;
}
function selectTacticSwap(id){
 const c=state.career,t=byClub(c.clubId),plan=editorPlan(c,t),p=t.players.find(x=>x.id===id);
 if(!p)return;
 const scroll=tacticRosterScroll(),was=state.lineupSwapSource===id;
 state.error="";selectLineupPlayer(c,t,plan,id);
 state.lineupSwapSource=!was&&placementRoutes(c,t,p,plan).length?id:"";
 render();restoreTacticRosterScroll(scroll);
 if(state.lineupSwapSource&&window.matchMedia?.("(max-width: 850px)")?.matches)el.querySelector?.(".tac-pitch-panel")?.scrollIntoView?.({block:"start",behavior:"instant"});
}
let tacticPlayerDrag=null,tacticSkipClick=false;
function clearTacticPlayerDrag(){
 const d=tacticPlayerDrag;if(!d)return;
 tacticPlayerDrag=null;
 if(d.frame)window.cancelAnimationFrame?.(d.frame);
 d.source.classList.remove("tac-drag-source");d.hit?.classList.remove("tac-drop-target");d.ghost?.remove();
 for(const n of d.targets||[])n.classList.remove("tac-drag-eligible");
 if(d.source.hasPointerCapture?.(d.pointer))d.source.releasePointerCapture(d.pointer);
}
function updateTacticPlayerDrag(d){
 if(!d.ghost)return;
 d.ghost.style.transform="translate3d("+(d.x-39)+"px,"+(d.y-50)+"px,0)";
 const route=tacticRoute(document.elementFromPoint(d.x,d.y)),next=route&&d.valid.has(route.value)?route.node:null;
 if(d.hit!==next){d.hit?.classList.remove("tac-drop-target");d.hit=next;next?.classList.add("tac-drop-target");}
}
function tacticDragScroll(d){
 if(tacticPlayerDrag!==d||!d.ghost)return;
 const height=window.innerHeight||0,edge=64;
 const delta=d.y<edge?-Math.min(19,(edge-d.y)*.28):d.y>height-edge?Math.min(19,(d.y-height+edge)*.28):0;
 if(delta){window.scrollBy?.(0,delta);updateTacticPlayerDrag(d);}
 d.frame=window.requestAnimationFrame?.(()=>tacticDragScroll(d));
}
el.addEventListener("pointerdown",e=>{
 tacticSkipClick=false;
 if(state.page!=="dashboard"||state.tab!=="lineup"||e.button!==0||e.isPrimary===false)return;
 const source=e.target.closest?.("[data-drag-player]");if(!source||!source.closest(".tactic-workspace"))return;
 // The face is the touch drag handle; the rest of a roster row remains scrollable.
 if(e.pointerType==="touch"&&source.matches(".tac-roster-player:not(.tac-bench-card)")&&!e.target.closest(".tac-roster-photo"))return;
 const c=state.career,t=byClub(c.clubId),plan=editorPlan(c,t),p=t.players.find(x=>x.id===source.dataset.dragPlayer);
 if(!p)return;
 const valid=new Set(placementRoutes(c,t,p,plan).filter(x=>x.kind==="start"||x.kind==="bench").map(x=>x.value));if(!valid.size)return;
 clearTacticPlayerDrag();tacticPlayerDrag={id:p.id,p,team:t,source,pointer:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,valid};
});
el.addEventListener("pointermove",e=>{
 const d=tacticPlayerDrag;if(!d||d.pointer!==e.pointerId)return;
 d.x=e.clientX;d.y=e.clientY;
 if(!d.ghost){
  if(Math.hypot(d.x-d.startX,d.y-d.startY)<7)return;
  if(!d.source.isConnected){clearTacticPlayerDrag();return;}
  d.source.setPointerCapture?.(d.pointer);
  d.source.classList.add("tac-drag-source");
  d.ghost=document.createElement("div");d.ghost.className="tac-card-drag-ghost";d.ghost.setAttribute("aria-hidden","true");
  d.ghost.innerHTML=framedPlayer(d.p,d.team);el.append(d.ghost);
  d.targets=[...el.querySelectorAll("[data-drop-slot],[data-drop-bench]")].filter(n=>d.valid.has(tacticRoute(n)?.value));
  for(const n of d.targets)n.classList.add("tac-drag-eligible");
  d.frame=window.requestAnimationFrame?.(()=>tacticDragScroll(d));
 }
 if(e.cancelable)e.preventDefault();
 updateTacticPlayerDrag(d);
});
el.addEventListener("pointerup",e=>{
 const d=tacticPlayerDrag;if(!d||d.pointer!==e.pointerId)return;
 const moved=!!d.ghost,route=moved?tacticRoute(document.elementFromPoint(e.clientX,e.clientY)):null;
 clearTacticPlayerDrag();if(!moved)return;
 tacticSkipClick=true;if(e.cancelable)e.preventDefault();
 if(route&&d.valid.has(route.value))tacticSwap(d.id,route.value);
});
el.addEventListener("pointercancel",clearTacticPlayerDrag);
// Touch starts with implicit capture on an inner image. Reassigning that
// capture to the card emits a bubbling loss from the image, not the card.
el.addEventListener("lostpointercapture",e=>{const d=tacticPlayerDrag;if(d?.pointer===e.pointerId&&e.target===d.source&&!d.source.hasPointerCapture?.(e.pointerId))clearTacticPlayerDrag();});
window.addEventListener?.("blur",clearTacticPlayerDrag);
el.addEventListener("click",e=>{if(tacticSkipClick&&e.detail!==0&&state.tab==="lineup"){tacticSkipClick=false;e.preventDefault();e.stopImmediatePropagation();}},true);


function tacticalMap(id){
 const depth={ultraDefensive:[10,29,48],defensive:[14,34,61],balanced:[22,48,77],attacking:[34,64,88],ultraAttacking:[40,73,92]}[id]||[22,48,77];
 return '<span class="strategy-map" aria-hidden="true">'+depth.map((x,i)=>Array.from({length:i===0?4:3},(_,j)=>'<i style="left:'+x+'%;top:'+((j+1)*100/(i===0?5:4))+'%"></i>').join("")).join("")+'</span>';
}
function counterTacticButton(tactic,d,live=false,disabled=false){
 const active=details.isCounterPreset(tactic,d);
 return '<div class="fe-counter-choice"><button type="button" data-action="'+(live?"live-counter":"counter-tactic")+'" class="fe-counter-button'+(active?" active":"")+'" aria-pressed="'+active+'" '+(disabled?"disabled":"")+'>'+ (active?"역습 전술 적용 중":"역습 전술 적용")+'</button><span>낮은 수비 라인 · 직접 패스 · 빠른 전개</span></div>';
}
function tacticsPanel(s){return '<div class="match-tactics"><h2>팀 전술</h2><div class="tactic-choices">'+Object.entries(match.TACTICS).map(([id,t])=>'<button type="button" data-tactic="'+id+'" class="'+(state.tactic===id?"active":"")+'" aria-pressed="'+(state.tactic===id)+'">'+tacticalMap(id)+'<strong>'+esc(t.name)+'</strong><small>'+esc(t.description)+'</small></button>').join("")+'</div>'+counterTacticButton(state.tactic,s.detailTactics)+'<div class="saved-tactic-summary">'+Object.entries(details.GROUPS).map(([k,g])=>'<span>'+esc(g.label)+'<b>'+esc(g.options[details.normalize(s.detailTactics)[k]][0])+'</b></span>').join("")+'</div></div>';}
function statBar(label,home,away,decimals=0){const valid=Number.isFinite(home)&&Number.isFinite(away),total=valid?home+away:0,share=total?Math.max(0,Math.min(100,home/total*100)):50,fmt=n=>Number.isFinite(n)?(decimals?n.toFixed(decimals):String(n)):"—";return '<div class="match-stat" data-empty="'+(!total)+'"><div><strong>'+fmt(home)+'</strong><span>'+esc(label)+'</span><strong>'+fmt(away)+'</strong></div><div class="match-bar"><i style="width:'+share.toFixed(2)+'%"></i><i style="width:'+(100-share).toFixed(2)+'%"></i></div></div>';}
function reportRoles(r,h,a){if(r.version<4)return "";const list=(xi,team)=>(xi||[]).filter(p=>p.role&&p.role!=="normal").map(p=>{const player=team?.players?.find(x=>x.id===p.id);return '<span>'+esc(player?.nameKo||player?.name||p.position)+' · '+esc(lineup.roleOptions(p.position)[p.role]?.[0]||"기본 역할")+(Number.isFinite(p.roleFit)?' <b>'+p.roleFit+'</b>':"")+'</span>'}).join("")||'<span>기본 역할</span>';const summary=side=>r.tacticalFit?.[side]?'<small>역할 '+r.tacticalFit[side].role+' · 전술 '+r.tacticalFit[side].style+'</small>':"";return '<div class="report-roles"><div><strong>홈 선수 역할</strong>'+summary("home")+list(r.homeXI,h)+'</div><div><strong>원정 선수 역할</strong>'+summary("away")+list(r.awayXI,a)+'</div></div>'}

function changeList(changes){return (changes||[]).map(c=>'<div class="live-change-row"><b>'+eventMinute(c)+'</b><div><strong>'+(c.side?'<span class="ai-side">'+(c.side==='home'?'홈':'원정')+(c.ai?' AI':' 감독')+'</span> ':'')+(c.type==="sub"?esc(c.outName)+' → '+esc(c.inName):esc((!c.ai&&window.ForzaTouchline?.name(c.tactic,c.detail))||match.TACTICS[c.tactic]?.name||"팀 전술"))+'</strong><small>'+(c.type==="sub"?"선수 교체 · "+esc(c.position):esc(details.summary(c.detail)))+(c.reason?" · "+esc(c.reason):"")+'</small></div></div>').join("")}
function incidentList(events,f){return (events||[]).map(e=>'<div class="live-change-row"><b>'+eventMinute(e)+'</b><div><strong><span class="incident-marker '+e.type+'">'+({yellow:'경고',red:'퇴장',injury:'부상',foul:'파울'}[e.type]||'경기 상황')+'</span> '+esc(e.playerName)+'</strong><small>'+esc(byClub(e.side==='home'?f.home:f.away)?.nameKo||'')+(e.type==='injury'?' · '+esc(discipline.diagnosis(e)):'')+(e.games?' · '+e.games+'경기 결장':'')+'</small></div></div>').join('');}
 function fitnessReport(r,f,s){if(!r.fitness)return "";const list=f.home===s.clubId?r.fitness.home:f.away===s.clubId?r.fitness.away:[],t=byClub(s.clubId);if(!list.length)return "";return '<section class="match-changes"><h3>우리 팀 출전 및 체력</h3><div class="table-scroll"><table><thead><tr><th>선수</th><th>출전</th><th>시작</th><th>종료</th></tr></thead><tbody>'+list.map(p=>{const player=t?.players.find(x=>x.id===p.id);return '<tr><td>'+esc(player?.nameKo||player?.name||p.id)+'</td><td>'+p.minutes+'′</td><td>'+Math.round(p.start)+'</td><td>'+Math.round(p.end)+'</td></tr>'}).join("")+'</tbody></table></div></section>'}

function matchSideName(f,side,clubId=state.career?.clubId){return f[side]===clubId?"내 구단":"상대 구단";}
function matchSideBadge(f,side,clubId=state.career?.clubId){return '<span class="match-side-badge '+(f[side]===clubId?"is-own":"is-rival")+'">'+matchSideName(f,side,clubId)+'</span>';}
// Restart decisions belong to the team receiving the free kick; the
// person shown in a foul announcement must instead be the offender.
function foulDecision(e){return e.type==="penalty"||e.type==="freekick"||e.type==="var"&&e.subject==="penalty";}
function foulCause(e){return e.violentConduct?"폭력 행위":e.challengeKind==="handball"?"핸드볼":e.challengeKind==="keeper"?"골키퍼 반칙":e.challengeKind==="trip"?"발 걸기":e.challengeKind==="slide"?"태클 파울":"파울";}
function eventActor(f,e,teams){
 const decision=foulDecision(e),side=e.type==="save"||decision?(e.side==="home"?"away":"home"):e.side,
 t=teams?teams[side]:byClub(f[side]),id=e.type==="save"?e.keeperId:decision?e.offenderId:e.playerId,
 p=id?(t?.players?.find(p=>p.id===id)||(state.career&&f[side]===state.career.clubId?FIFOSRoster.archived(state.career).find(p=>p.id===id):null)):null;
 return {side,t,p,name:p?.nameKo||p?.name||(decision?e.offenderName||"반칙 판정":e.type==="save"?"골키퍼":e.playerName||"선수")};
}
function reportPlayer(team,id){
 return team?.players.find(p=>p.id===id)||(team?.id===state.career?.clubId&&id?window.FIFOSRoster?.archived(state.career).find(p=>p.id===id):null);
}
function resultMom(f){const r=f.report;if(!r?.ratings)return "";
 const h=byClub(f.home),a=byClub(f.away),mom=r.ratings.mom,team=mom?.side==="home"?h:a,player=reportPlayer(team,mom?.id),mr=mom&&ratings.rows(r,mom.side).find(p=>p.id===mom.id);
 const hero=mom&&mr?'<article class="result-mom" '+(team?clubTint(team):'')+'><header class="mom-header"><div><svg class="mom-award" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M6 3h12v6a6 6 0 0 1-12 0zM6 5H2c0 5 1 7 5 7m11-7h4c0 5-1 7-5 7m-5 3v6m-5 0h10"/></svg><strong>경기 최우수 선수</strong></div><div class="result-mom-score"><small>경기 평점</small><b>'+mom.rating.toFixed(1)+'<span> / 10</span></b></div></header><div class="result-mom-portrait framed-detail-photo">'+(player?framedPlayer(player,team):'')+'</div><div class="result-mom-info"><h3>'+esc(player?.nameKo||player?.name||mom.id)+'</h3><div class="result-mom-club">'+logo(team,"result-mom-crest")+'<span>'+esc(team?.nameKo||"")+'</span>'+matchSideBadge(f,mom.side)+'</div><p>'+esc(mr.position)+' · '+mr.minutes+'분 출전</p><div class="result-mom-stats"><span><b>'+mr.goals+'</b>득점</span><span><b>'+mr.assists+'</b>도움</span><span><b>'+(mr.position==="GK"?mr.saves:mr.shots)+'</b>'+(mr.position==="GK"?"선방":"슈팅")+'</span></div></div></article>':'';
 return hero;
}
// Reports before individual defensive tracking have no such events.
function defensiveLines(report){
 const rows={home:new Map(),away:new Map()};
 for(const minute of report.spatialMetrics||[])for(const [side,id,key] of minute.defensiveActions||[]){
  const team=rows[side];if(!team)continue;
  const line=team.get(id)||{presses:0,contains:0,tackles:0,missed:0};
  if(Object.hasOwn(line,key))line[key]++;
  team.set(id,line);
 }
 return rows;
}
function defensiveLine(row){
 if(!row)return "";
 const parts=[],attempts=row.tackles+row.missed;
 if(row.presses)parts.push("압박 "+row.presses);
 if(row.contains)parts.push("견제 "+row.contains);
 if(attempts)parts.push("태클 성공 "+row.tackles+"/"+attempts);
 return parts.length?'<small class="rating-defense">'+parts.map(text=>'<span>'+text+'</span>').join("")+'</small>':"";
}
function ratingPanel(f){
 const r=f.report;if(!r?.ratings)return '<section class="dash-card rating-panel"><h2>선수 평점</h2><p class="comp-note">이전 경기에는 선수별 평점 데이터가 없습니다.</p></section>';
 const mom=r.ratings.mom,defense=defensiveLines(r);
 const score=n=>'<span class="player-rating '+(n>=8?"rating-high":n>=7?"rating-good":n<6?"rating-low":"rating-mid")+'">'+n.toFixed(1)+'</span>';
 const table=(side,t)=>{
  const rows=ratings.rows(r,side).map((p,index)=>({...p,index})).sort((a,b)=>b.rating-a.rating||a.index-b.index),starters=new Set((r[side+"XI"]||[]).map(p=>p.id)),isMom=p=>mom?.side===side&&mom.id===p.id;
  return '<div class="result-rating-team" data-rating-side="'+side+'" '+(t?clubTint(t):'')+'><header>'+logo(t,"result-rating-crest")+'<div><h3>'+esc(t?.nameKo||side)+'</h3><span>'+(side==="home"?"홈":"원정")+' · '+rows.length+'명 출전</span></div><div class="result-team-average"><small>평균</small><b>'+(rows.length?(rows.reduce((sum,p)=>sum+p.rating,0)/rows.length).toFixed(1):"—")+'</b></div></header><div class="result-rating-labels"><span>선수</span><span>득점/도움</span><span>평점</span></div><div class="result-rating-list">'+rows.map(p=>{
    const person=reportPlayer(t,p.id),metrics=p.position==="GK"?'선방 '+p.saves+' · 실점 '+p.conceded:'슈팅 '+p.shots+' · 유효 '+p.onTarget;
    return '<article class="result-rating-row '+(isMom(p)?"is-mom":"")+'" data-score="'+p.rating+'" data-sequence="'+p.index+'"><div class="result-rating-player"><div class="result-rating-photo">'+(person?framedPlayer(person,t,true):'')+'</div><div><strong>'+esc(person?.nameKo||person?.name||p.id)+(isMom(p)?'<span class="result-mom-mini">MOM</span>':'')+'</strong><small>'+esc(p.position)+' · '+p.minutes+'′ · '+(starters.has(p.id)?"선발":"교체")+'</small><small>'+metrics+(p.red?" · 퇴장":p.yellow?" · 경고 "+p.yellow:"")+'</small>'+defensiveLine(defense[side].get(p.id))+'</div></div><div class="result-rating-ga"><b>'+p.goals+'</b><span>/</span><b>'+p.assists+'</b></div>'+score(p.rating)+'</article>';
  }).join("")+'</div></div>';
 };
 const own=f.away===state.career?.clubId?"away":"home",other=own==="home"?"away":"home";
 const tab=(key,label,active)=>'<button type="button" data-rating-view="'+key+'" aria-pressed="'+active+'">'+label+'</button>';
 const controls='<div class="rating-tools"><div role="group" aria-label="평점 구단 선택">'+tab(own,"내 구단",true)+tab(other,"상대 구단",false)+'</div><div role="group" aria-label="선수 정렬">'+tab("score","평점순",true)+tab("sequence","출전순",false)+'</div></div>';
 return '<section class="dash-card result-rating-panel" data-side="'+own+'"><div class="result-section-head"><h2>선수별 경기 평점</h2><span>10점 만점</span></div>'+controls+'<div class="result-rating-teams">'+table(own,byClub(f[own]))+table(other,byClub(f[other]))+'</div></section>';
}
function ratingView(button){
 const panel=button.closest(".result-rating-panel"),key=button.dataset.ratingView;
 if(!panel)return;
 for(const b of button.parentElement.children)b.setAttribute("aria-pressed",String(b===button));
 if(key==="home"||key==="away"){panel.dataset.side=key;return;}
 for(const list of panel.querySelectorAll(".result-rating-list")){
  const ordered=Array.from(list.children).sort((a,b)=>(key==="score"?b.dataset.score-a.dataset.score:0)||a.dataset.sequence-b.dataset.sequence);
  list.append(...ordered);
 }
}
const HIGHLIGHT_LABELS={goal:"골",save:"선방","on-target":"유효 슈팅",miss:"슈팅"};
let shownHighlights=[];
function highlightEvents(f,observed=null){
 const list=Array.isArray(f.report?.timeline)?f.report.timeline:[],events=observed??list;
 return events.map(e=>({e,index:list.indexOf(e)})).filter(({e,index})=>index>=0&&(e.type==="goal"||e.type==="save"||e.type==="on-target"||(e.type==="miss"&&(e.woodwork||e.xg>=.14))));
}
function shotContext(e){
 if(e.woodwork)return (e.curl?"감아차기 · ":"")+(e.woodwork==="bar"?"크로스바":"골포스트")+" 맞고 아웃";
 if(e.chip)return "1대1 칩슛";
 if(e.fromFreeKick)return e.header?"프리킥 헤더":e.volley?"프리킥 발리":"프리킥 연결";
 if(e.volley)return "발리 슈팅";
 if(e.curl&&!e.restart)return "감아차기";
 if(e.restart==="corner")return e.header?"코너킥 헤더":"코너킥";
 if(e.restart==="penalty"||e.chance==="penalty")return "페널티킥";
 if(e.restart==="freekick"||e.chance==="free-kick")return "직접 프리킥";
 if(e.chance==="one-on-one")return "1대1";
 if(e.header||e.chance==="header")return e.cross?"크로스 헤더":"헤더";
 if(e.blocked)return "수비 차단";
 return "";
}
function highlightPanel(f,observed=null,isLive=false){
 const teams={home:byClub(f.home),away:byClub(f.away)},clips=highlightEvents(f,observed),visible=isLive?clips.slice().reverse().slice(0,6):clips;
 return '<section class="'+(isLive?"broadcast-feed":"dash-card")+' result-highlights"><div class="result-section-head"><h2>경기 하이라이트</h2><span>'+clips.length+'개 장면</span></div><div class="result-highlight-list">'+(visible.length?visible.map(({e,index})=>{
  const actor=eventActor(f,e,teams),t=actor.t,player=actor.p,goal=e.type==="goal",score=f.report.timeline.slice(0,index+1).filter(x=>x.type==="goal"),moment=goal?goalMoment(score):null,scoreText=moment?.score;
  const displayName=player?.nameKo||player?.name||e.playerName||"선수",detail=goal&&e.assistId?"도움 "+(t?.players.find(x=>x.id===e.assistId)?.nameKo||t?.players.find(x=>x.id===e.assistId)?.name||"—"):t?.nameKo||"";
  const context=shotContext(e),caption=[moment?.label,context,goal&&e.assistId?detail:""].filter(Boolean).join(" · ");
  return '<div class="result-highlight-item '+(goal?"is-goal":"")+(f[actor.side]===state.career?.clubId?" is-own-event":" is-rival-event")+'" '+clubTint(t)+'><span class="result-highlight-minute"><b>'+eventMinute(e)+'</b><small>'+HIGHLIGHT_LABELS[e.type]+'</small></span><span class="result-highlight-photo" '+(t?clubTint(t):'')+'>'+(player?framedPlayer(player,t,true):logo(t,"result-highlight-crest"))+'</span><span class="result-highlight-info"><strong>'+esc(displayName)+'</strong><small>'+matchSideName(f,actor.side)+' · '+esc(t?.nameKo||"")+'</small>'+(caption?'<small class="shot-context">'+esc(caption)+'</small>':"")+'</span><span class="result-highlight-end">'+(goal?'<b>'+scoreText+'</b>':'')+'</span></div>';
 }).join(""):'<p class="comp-note">'+(isLive?"주요 장면이 발생하면 여기에 표시됩니다.":"기록된 주요 장면이 없습니다.")+'</p>'+(!isLive&&!Array.isArray(f.report?.timeline)?(f.report?.events||[]).map(e=>'<div class="result-legacy-event"><b>'+esc(eventMinute(e))+'</b> '+esc(e.playerName)+' · '+esc(HIGHLIGHT_LABELS[e.type]||"경기 장면")+'</div>').join(""):""))+'</div></section>';
}
function refereeStatRows(home,away){
 return Number.isInteger(home?.fouls)&&Number.isInteger(away?.fouls)?statBar("파울",home.fouls,away.fouls)+statBar("경고",home.yellow,away.yellow)+statBar("퇴장",home.red,away.red)+(Number.isInteger(home.penalties)?statBar("페널티킥",home.penalties,away.penalties)+(Number.isInteger(home.freeKicks)?statBar("프리킥",home.freeKicks,away.freeKicks):"")+(Number.isInteger(home.corners)?statBar("코너킥",home.corners,away.corners):"")+(Number.isInteger(home.offsides)?statBar("오프사이드",home.offsides,away.offsides):"")+statBar("VAR 판독",home.varReviews,away.varReviews):""):"";
}
function refereePanel(s,f,mode="full",storedOnly=false,compactAssistants=false){
 const officials=window.FIFOSReferees?.crew(s,f,storedOnly)||[];
 if(!officials.length)return "";
 const labels=["주심","제1부심","제2부심"],R=window.FIFOSReferees;
 const traitRows=[["strictness","판정 엄격도"],["warning","경고 성향"],["foul","파울 선언"]];
 const policy=storedOnly?f.report?.officiating:R.policy(s,f);
 const cards=officials.map((p,i)=>{
  const url=new URL("public/assets/referees/"+p.sheet+".webp",base).href;
  const face='<span class="referee-face" aria-hidden="true" style="background-image:url(&quot;'+esc(url)+'&quot;);background-position:'+((p.index%3)*50)+'% '+(Math.floor(p.index/3)*50)+'%"></span>';
  return '<div class="referee-official '+(i===0?"is-chief":"is-assistant")+'" data-referee-id="'+esc(p.id)+'">'+face+'<div class="referee-person"><span class="referee-role">'+labels[i]+'</span><strong>'+esc(p.nameKo)+'</strong>'+(mode==="full"?'<small>'+esc(p.country)+' · '+p.age+'세</small>'+(compactAssistants&&i?'<details><summary>판정 성향</summary>':'')+'<dl class="referee-traits">'+traitRows.map(([k,label])=>'<div style="--referee-value:'+p.traits[k]+'%"><dt>'+label+'</dt><dd><strong>'+p.traits[k]+'</strong><span>'+R.label(p.traits[k])+'</span></dd></div>').join("")+'</dl>'+(compactAssistants&&i?'</details>':''):'')+'</div></div>';
 }).join("");
 return '<section class="referee-panel referee-'+mode+'" aria-label="배정 심판"><h3>배정 심판</h3><div class="referee-crew">'+cards+'</div>'+(mode==="full"&&policy?'<div class="referee-policy"><strong>이번 경기 판정 성향</strong><span>'+traitRows.map(([k,label])=>label+' '+policy[k]+' · '+R.label(policy[k])).join(' / ')+'</span><small>주심의 판정을 중심으로 부심의 의견을 반영합니다. 수치는 100점 기준입니다.</small></div>':'')+'</section>';
}
function refereeDecisionText(e){
 const actor=e.playerName?" · "+e.playerName:"";
 if(e.type==="offside")return "오프사이드"+actor;
 if(e.type==="penalty"||e.type==="freekick"){
  const title=e.type==="penalty"?"페널티킥":e.direct?"직접 프리킥":e.delivery?"프리킥 세트피스":"프리킥";
  return title+(e.offenderName?" · "+e.offenderName+" "+foulCause(e):"");
 }
 if(e.type==="var"){
  const checking=e.stage==="checking",cancelled=e.result==="overturned";
  if(e.subject==="goal")return (checking?"득점 장면 판독 중":cancelled?"득점 취소 · 오프사이드":"득점 인정")+actor;
  return (checking?"페널티킥 여부 확인 중":cancelled?"판정 번복 · 박스 밖 프리킥":"페널티킥 판정 확정")+(e.offenderName?" · "+e.offenderName:"");
 }
 return (e.type==="corner"?"코너킥":e.type==="freekick"?(e.direct?"직접 프리킥":e.delivery?"프리킥 세트피스":"프리킥"):"페널티킥")+actor;
}
function decisionLog(f){const list=f.report?.decisions||[];if(!list.length)return "";return '<div class="match-changes"><h3>주요 판정 · 세트피스</h3>'+list.map(e=>'<div class="broadcast-event"><b>'+eventMinute(e)+'</b><span class="broadcast-event-kind">'+(e.type==="var"?"VAR":e.type==="offside"?"OFF":e.type==="freekick"?"FK":e.type==="corner"?"CK":"PK")+'</span><div><strong>'+esc(refereeDecisionText(e))+'</strong><small>'+esc(eventActor(f,e).t?.nameKo||"")+'</small></div></div>').join("")+'</div>';}
function resultComparisonColors(h,a){
 if(window.FIFOSPitch?.colors)return window.FIFOSPitch.colors(h,a);
 const home=clubColor(h),away=clubColor(a),rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),difference=(x,y)=>Math.hypot(...rgb(x).map((v,i)=>v-rgb(y)[i]));
 const alternate=["#254C80","#A13D49","#397F9B"].sort((x,y)=>difference(home,y)-difference(home,x))[0];
 return {home,away:difference(home,away)<95?alternate:away};
}
function matchReport(f,s,section="summary"){const h=byClub(f.home),a=byClub(f.away),r=f.report,comparison=resultComparisonColors(h,a);
 const finishers=side=>{
  const scorers=new Map();
  for(const e of r?.timeline||r?.events||[]){
   if(e.side!==side||e.type!=="goal")continue;
   const id=e.playerId||e.playerName||e;
   if(!scorers.has(id))scorers.set(id,{name:e.playerName||"득점",minutes:[]});
   scorers.get(id).minutes.push('<i class="ft-minute">'+esc(eventMinute(e))+'</i>');
  }
  return Array.from(scorers.values(),p=>'<span>'+esc(p.name)+' '+p.minutes.join(", ")+'</span>').join("");
 };
 const ownHome=f.home===s.clubId,diff=(f.homeGoals-f.awayGoals)*(ownHome?1:-1),result=f.shootout?(f.penaltyWinner===s.clubId?1:-1):diff;
 const agg=aggregateScore(f,f.homeGoals,f.awayGoals);
 const tieResult=agg?.leg===2?(f.tieWinner||f.penaltyWinner||(agg.home===agg.away?null:agg.home>agg.away?f.home:f.away)):null;
 const outcome=agg?.leg===2?(f.shootout?"PK "+f.shootout+" · ":"")+(tieResult?(tieResult===s.clubId?"합산 승리":"합산 패배"):"합산 동점"):(f.shootout?"PK "+f.shootout+" ":"")+(agg?.leg===1?"1차전 ":"")+(result>0?"승리":result<0?"패배":"무승부");
 const outcomeResult=agg?.leg===2?(tieResult?(tieResult===s.clubId?1:-1):0):result;
 const resultTeam=(side,t)=>'<div class="ft-team '+side+' '+(f[side]===s.clubId?"is-own":"is-rival")+'">'+logo(t,"ft-team-crest")+'<span class="ft-side">'+(side==="home"?"홈":"원정")+'</span><strong>'+esc(t?.nameKo||f[side])+'</strong><div class="ft-scorers">'+finishers(side)+'</div></div>';
 const heading='<div class="ft-stage" style="--broadcast-home:'+comparison.home+';--broadcast-away:'+comparison.away+'">'+stadiumPhoto(h,"ft-photo",true)+'<div class="scoreboard">'+resultTeam("home",h)+'<div class="score-center"><small>'+(state.page==="postmatch"?"FULL TIME":esc(cupLabel(f)))+'</small><b>'+f.homeGoals+' : '+f.awayGoals+'</b>'+aggregateScoreMarkup(f,f.homeGoals,f.awayGoals)+'<span class="ft-outcome '+(outcomeResult>0?"win":outcomeResult<0?"loss":"draw")+'">'+esc(outcome)+'</span><span>'+esc(h?.stadium?.nameKo||h?.stadium?.name||"홈 경기장")+'</span></div>'+resultTeam("away",a)+'</div></div>';
 if(!r)return '<section class="dash-card"><h2>경기 결과</h2>'+heading+matchPrize(f,s)+'<p class="comp-note">상세 기록이 없는 이전 결과입니다.</p></section>';
 const home=r.home||{},away=r.away||{},events=r.events||[];
 const comparisonTeam=(side,t)=>'<div class="result-stat-team '+side+'">'+logo(t,"result-stat-crest")+'<div><strong>'+esc(t?.nameKo||f[side])+'</strong><small>'+(side==="home"?"홈":"원정")+' · '+matchSideName(f,side,s.clubId)+'</small></div></div>';
 if(section==="summary")return '<section class="dash-card result-fulltime">'+(state.page==="postmatch"?"":"<h2>경기 결과</h2>")+heading+matchPrize(f,s)+resultMom(f)+refereePanel(s,f,"compact",true)+'<div class="match-summary-stats">'+[["점유율 (%)","possession",0],["슈팅","shots",0],["기대 득점 (xG)","xg",2]].filter(([,key])=>Number.isFinite(home[key])&&Number.isFinite(away[key])).map(([label,key,n])=>statBar(label,home[key],away[key],n)).join("")+'</div></section>';
 if(section==="analysis")return (window.ForzaHidden?.report?.(r,ownHome?"home":"away",ratings.rows(r,ownHome?"home":"away"),id=>{const p=reportPlayer(ownHome?h:a,id);return p?.nameKo||p?.name;})||"")+(r.changes?.some(c=>c.type==="tactics"&&!c.ai&&c.side===(ownHome?"home":"away"))?'<section class="dash-card opposition-analysis"><h3>전술 변경 효과</h3>'+tacticalImpactMarkup(r,ownHome?"home":"away",90)+'</section>':"")+matchAnalysisReport(r,ownHome?"home":"away",h,a);
 return '<section class="match-report result-match-details" style="--broadcast-home:'+comparison.home+';--broadcast-away:'+comparison.away+';--report-own:'+(ownHome?comparison.home:comparison.away)+';--report-rival:'+(ownHome?comparison.away:comparison.home)+'"><div class="dash-card"><h2>경기 통계</h2><div class="result-stat-teams">'+comparisonTeam("home",h)+comparisonTeam("away",a)+'</div><div class="report-tactics"><span>'+esc([r.homeFormation,match.TACTICS[r.homeTactic]?.name||"균형"].filter(Boolean).join(" · "))+' 전술</span><span>'+esc([r.awayFormation,match.TACTICS[r.awayTactic]?.name||"균형"].filter(Boolean).join(" · "))+' 전술</span></div>'+(r.homeDetails&&r.awayDetails?'<div class="report-detail"><span>'+esc(details.summary(r.homeDetails))+'</span><span>'+esc(details.summary(r.awayDetails))+'</span></div>':'')+'<div class="match-stats">'+statBar("점유율 (%)",home.possession,away.possession)+statBar("슈팅",home.shots,away.shots)+statBar("유효 슈팅",home.onTarget,away.onTarget)+statBar("기대 득점 (xG)",home.xg,away.xg,2)+spatialStatRows(statBar,home,away)+refereeStatRows(home,away)+'</div>'+reportRoles(r,h,a)+(r.incidents?.some(e=>e.type!=="foul")?'<div class="match-changes"><h3>카드 및 부상</h3>'+incidentList(r.incidents.filter(e=>e.type!=="foul"),f)+'</div>':'')+(r.incidents?.some(e=>e.type==="foul")?'<details class="match-changes referee-foul-log"><summary>일반 파울 기록</summary>'+incidentList(r.incidents.filter(e=>e.type==="foul"),f)+'</details>':'')+decisionLog(f)+fitnessReport(r,f,s)+(r.changes?.length?'<div class="match-changes"><h3>경기 중 양 팀 감독 지시</h3>'+changeList(r.changes)+'</div>':'')+'<p class="small-note">xG는 FORZA ELEVEN 자체 경기 모델의 기대 득점입니다.</p></div>'+highlightPanel(f)+'</section>';}
// A saved career already owns its report. Weakly key display references to it
// so switching careers or completing a match cannot retain old replay/report data.
const lazyMatchReports=new WeakMap();
function deferredReport(f,s,section,label){
 let refs=lazyMatchReports.get(s);
 if(!refs){refs=new Map();lazyMatchReports.set(s,refs);}
 const key=JSON.stringify([f.id||"",f.round,f.home,f.away]);
 refs.set(key,f);
 return '<details class="dash-card match-lazy" data-lazy-match="'+esc(key)+'" data-lazy-section="'+section+'"><summary>'+esc(label)+'</summary><div class="match-lazy-body"></div></details>';
}
function matchResultPanels(f,s){
 const overview=matchReport(f,s);
 if(!f.report)return overview+deferredReport(f,s,"ratings","선수별 경기 평점");
 return overview+(window.ForzaTouchline?.recap(f,s.clubId)||"")+deferredReport(f,s,"stats","상세 경기 통계 · 하이라이트")+deferredReport(f,s,"ratings","선수별 경기 평점")+deferredReport(f,s,"analysis","전술 · 상세 경기 분석");
}
el.addEventListener("toggle",e=>{
 const panel=e.target;
 if(!panel?.matches?.("details[data-lazy-match]")||!el.contains(panel))return;
 const target=panel.querySelector(".match-lazy-body");
 if(!target)return;
 // Release expanded media/DOM as soon as a panel closes. The saved report
 // remains the source of truth and may be opened again.
 if(!panel.open){if(panel.dataset.loaded){target.replaceChildren();delete panel.dataset.loaded;}return;}
 if(panel.dataset.loaded)return;
 const career=state.career,fixture=career&&lazyMatchReports.get(career)?.get(panel.dataset.lazyMatch);
 if(!fixture)return;
 // Mark this first: a replaced render cannot enqueue additional work.
 panel.dataset.loaded="true";
 try{
  const section=panel.dataset.lazySection;
  target.innerHTML=section==="ratings"?ratingPanel(fixture):matchReport(fixture,career,section);
  if(!target.innerHTML)target.innerHTML='<p class="comp-note">저장된 상세 기록이 없습니다.</p>';
 }catch(err){
  delete panel.dataset.loaded;
  target.textContent="상세 기록을 불러오지 못했습니다. 닫은 뒤 다시 열어 주세요.";
  console.warn("match detail",err);
 }
},true);
// Match preparation uses the same fixture and form sources as the pre-kickoff sequence.
function formTokens(form){
 return form.length?form.slice().reverse().map(m=>'<span class="prep-form-token '+m.result+'" title="'+m.round+'라운드 '+m.gf+' : '+m.ga+'">'+({win:"승",draw:"무",loss:"패"}[m.result])+'</span>').join(""):'<span class="prep-form-empty">—</span>';
}
function matchPrepTeam(s,f,side,standings){
 const id=f[side],t=byClub(id),isOwn=id===s.clubId,form=prematchForm({previous:s,fixture:f},id);
 const rank=standings.find(r=>r.id===id);
 const info=f.cup?divisionInfo(s,id):rank?.p?rank.rank+"위 · 승점 "+rank.points:rank?"시즌 개막 전":"타 리그";
 const chips=formTokens(form);
 return '<div class="prep-team '+side+'" '+clubTint(t)+'><span class="prep-team-side">'+(side==="home"?"홈":"원정")+(isOwn?' <b>내 구단</b>':' <b class="prep-rival">상대 구단</b>')+'</span>'+'<button type="button" class="prep-book" data-book="'+esc(id)+'">'+logo(t,"prep-crest")+'<strong>'+esc(t?.nameKo||id)+'</strong></button><span class="prep-standing">'+info+'</span><div class="prep-form" aria-label="최근 5경기 전적">'+chips+'</div></div>';
}
function tacticalProgressPanel(career,plan,tactic,d){
 const p=details.context(career,plan,tactic,d);
 return '<div class="tactical-progress"><div><span>전술 숙련도</span><b>'+p.familiarity+'<small>/100</small></b><i style="--level:'+p.familiarity+'%"></i></div><div><span>팀 조직력</span><b>'+p.cohesion+'<small>/100</small></b><i style="--level:'+p.cohesion+'%"></i></div><small>실전에서 전술을 반복하고 선발의 연속성을 유지하면 패스 연결과 수비 수행이 성장합니다.</small></div>';
}
function oppositionOrdersPanel(team,ids,d,liveMode=false,disabled=false){
 const orders=details.opposition(d?.opposition),by=new Map((team?.players||[]).map(p=>[p.id,p])),rows=(ids||[]).map(id=>by.get(id)).filter(p=>p&&p.position!=="GK");
 if(!rows.length)return "";
 const active=rows.reduce((n,p)=>n+Object.keys(orders[p.id]||{}).length,0);
 return '<details class="opposition-orders" '+((!liveMode&&active)||(liveMode&&liveSession?.oppOrdersOpen)?'open':'')+'><summary><span>상대 선수별 지시</span><b>'+active+'개 적용</b></summary><div class="opposition-order-list">'+rows.map(p=>'<div class="opposition-order-row"><div><small>'+esc(p.position)+' · '+esc(p.preferredFoot==="R"?"오른발":p.preferredFoot==="L"?"왼발":"주발 미상")+'</small><b>'+esc(p.nameKo||p.name)+'</b></div><div class="opposition-order-options">'+Object.entries(details.ORDER_LABELS).map(([k,label])=>'<button type="button" '+(liveMode?'data-live-opp':'data-opp-id')+'="'+esc(p.id)+'" data-opp-key="'+k+'" aria-pressed="'+(orders[p.id]?.[k]===true)+'" '+(disabled||k==="foot"&&!["R","L"].includes(p.preferredFoot)?'disabled':'')+'>'+label+'</button>').join("")+'</div></div>').join("")+'</div><small>선수별 지시는 이번 경기용입니다. 동시에 최대 두 명을 가까운 수비 선수가 마크하며 압박·약한 발 유도는 실제 접근 각도에 따라 적용됩니다.</small></details>';
}
function activeOpposition(s){
 const side=s.ownHome?"away":"home",r=s.fixture.report,ids=(r[side+"XI"]||[]).map(x=>x.id),m=Math.max(0,s.minute-(s.frames?.length&&s.spatialProgress<1?1:0));
 for(const c of r.changes||[])if(c.side===side&&c.type==="sub"&&c.minute<=m){const i=ids.indexOf(c.out);if(i>=0)ids[i]=c.in;}
 return ids.filter(id=>!(r.incidents||[]).some(e=>e.playerId===id&&(e.type==="red"||e.type==="injury")&&e.minute<=m));
}
function matchHeatmap(r,side,label,minute=90){
 const h=details.heatmap(r,side,minute);if(!h.count)return "";
 const max=Math.max(1,...h.cells),cells=h.cells.map((v,i)=>'<span title="'+(Math.floor(i/h.cols)+1)+'행 '+(i%h.cols+1)+'열 · '+Math.round(v/h.count*100)+'%" style="--heat:'+Math.round(v/max*100)+'%"></span>').join("");
 return '<div class="match-heat-team"><div><b>'+esc(label)+'</b><small>공격 방향 →</small></div><div class="match-heat-pitch" role="img" aria-label="'+esc(label)+' 필드 선수 위치 분포"><div class="match-heat-grid">'+cells+'</div><i class="heat-midline"></i><i class="heat-circle"></i><i class="heat-box left"></i><i class="heat-box right"></i></div></div>';
}
function passNetworkView(r,side,team,minute){
 const net=details.passNetwork(r,side,minute);if(!net.total)return "";
 const by=new Map((team?.players||[]).map(p=>[p.id,p])),nodes=new Map(net.nodes.map(p=>[p.id,p])),name=id=>by.get(id)?.nameKo||by.get(id)?.name||id,number=id=>by.get(id)?.shirtNumber||String(id).split("-").at(-1),top=net.edges.slice(0,12),max=top[0]?.count||1,display=p=>({x:5+p.x*.9,y:5+p.y*.9}),visible=new Set(top.flatMap(e=>[e.from,e.to]));
 // CSS grid line endpoints use real normalised x/y and preserve the pitch aspect ratio.
 const pitchLines=top.map(e=>{const a=display(nodes.get(e.from)),b=display(nodes.get(e.to)),dx=b.x-a.x,dy=(b.y-a.y)*.65,angle=Math.atan2(dy,dx)*180/Math.PI,len=Math.hypot(dx,dy);return '<i class="pass-link" style="left:'+a.x+'%;top:'+a.y+'%;width:'+len+'%;height:'+Math.max(1,Math.round(e.count/max*5))+'px;transform:rotate('+angle+'deg)"></i>';}).join("");
 return '<div class="network-team"><header><b>'+esc(team?.nameKo||side)+'</b><small>'+net.total+'회 연결 · 공격 방향 →</small></header><div class="network-pitch"><i class="heat-midline"></i><i class="heat-circle"></i>'+pitchLines+net.nodes.filter(x=>visible.has(x.id)).map(p=>{const pt=display(p);return '<span class="pass-node" title="'+esc(name(p.id))+' · '+p.touches+'회 관여" style="left:'+pt.x+'%;top:'+pt.y+'%">'+esc(number(p.id))+'</span>';}).join("")+'</div><div class="network-list">'+net.edges.slice(0,5).map(e=>'<div><span>'+esc(name(e.from))+' → '+esc(name(e.to))+'</span><b>'+e.count+'회</b></div>').join("")+'</div></div>';
}
function networkReport(r,h,a,minute){
 const home=passNetworkView(r,"home",h,minute),away=passNetworkView(r,"away",a,minute);return home||away?'<section class="network-report"><h3>패스 네트워크</h3><p>실제 성공 패스 상위 12개 연결 · 노드 위치는 패스 관여 지점 평균</p><div class="network-layout">'+home+away+'</div></section>':"";
}
function goalCauseReport(r,side,h,a,minute){
 const analysis=details.goalAnalysis(r,side,minute),own=analysis.own,against=analysis.against,opp=side==="home"?"away":"home";
 const totals=arr=>arr.reduce((n,x)=>n+x.goals,0),block=(rows,title,cls)=>'<div class="cause-team '+cls+'"><header><h4>'+title+'</h4><b>'+totals(rows)+'골</b></header><div class="cause-table-head"><span>공격 경로</span><span>골</span><span>슈팅</span><span>xG</span></div>'+(rows.length?rows.map(v=>'<div class="cause-table-row"><span>'+esc(v.label)+'</span><b>'+v.goals+'</b><span>'+v.shots+'</span><span>'+v.xg.toFixed(2)+'</span></div>').join(""):'<p>기록된 슈팅이 없습니다.</p>')+'</div>';
 const team=side==="home"?h:a,foe=side==="home"?a:h,by=new Map([...(team?.players||[]),...(foe?.players||[])].map(p=>[p.id,p]));
 const list=analysis.goals.map(g=>'<div class="cause-event"><span class="'+(g.own?'scored':'conceded')+'">'+(g.own?'득점':'실점')+'</span><b>'+g.minute+(g.added?'+'+g.added:'')+'′</b><div><strong>'+esc(by.get(g.playerId)?.nameKo||g.name||"선수")+'</strong><small>'+esc(g.label)+(g.context?' · 거리 '+g.context.distance+'m · '+(g.context.pressure<3?'근접 압박':g.context.openLane?'열린 슈팅 경로':'수비 경로 존재'):'')+'</small></div><span>xG '+g.xg.toFixed(2)+'</span></div>').join("");
 const changes=(r.changes||[]).filter(c=>c.ai&&c.side===opp&&c.type==="tactics"&&c.minute<=minute);
 return '<section class="goal-cause-report"><h3>득실점 원인 분석</h3><p>실제 슈팅 위치와 공격 경로를 기준으로 분류했습니다. 개별 수비수의 책임을 단정하지 않습니다.</p><div class="cause-layout">'+block(own,"우리 팀 득점 경로","own")+block(against,"상대 팀 공격 경로","against")+'</div><div class="cause-events"><h4>득실점 장면</h4>'+(list||'<p>득점 장면이 없습니다. 슈팅 경로와 xG를 확인하세요.</p>')+'</div>'+(r.coachProfiles?.[opp]?'<div class="cause-coach"><h4>상대 감독의 경기 대응</h4>'+coachProfileMarkup(r.coachProfiles[opp])+(changes.length?changes.map(c=>'<div class="coach-change"><b>'+c.minute+'′</b><span>'+esc(c.reason)+'</span></div>').join(""):'<p>전술 변경 없이 기존 성향을 유지했습니다.</p>')+'</div>':'')+'</section>';
}
function matchAnalysisReport(r,side,h,a,minute=90){
 if(window.ForzaMatchAnalysis)return window.ForzaMatchAnalysis.render(r,side,h,a,minute,(team,id)=>{const p=reportPlayer(team,id);return p?.nameKo||p?.name||id;},goalCauseReport(r,side,h,a,minute));
 const mapHome=matchHeatmap(r,"home",h?.nameKo||"홈",minute),mapAway=matchHeatmap(r,"away",a?.nameKo||"원정",minute);
 if(!mapHome&&!mapAway)return "";
 const signed=n=>(n>0?"+":"")+n,own=(r.timeline||[]).filter(e=>e.side===side&&e.minute<=minute),opp=(r.timeline||[]).filter(e=>e.side!==side&&e.minute<=minute),xg=arr=>arr.reduce((n,e)=>n+(e.xg||0),0),metrics=(r.spatialMetrics||[]).slice(0,minute),totals={mark:0,press:0,foot:0};
 for(const m of metrics)for(const k of Object.keys(totals))totals[k]+=m.orders?.[side]?.[k]||0;
 const pass=metrics.reduce((n,m)=>n+(m[side]?.passes||0),0),completed=metrics.reduce((n,m)=>n+(m[side]?.completedPasses||0),0);
 const shots=(arr)=>arr.filter(e=>e.type==="goal"||e.type==="save").length;
 const text=xg(own)>xg(opp)+.3?"상대보다 더 높은 기대 득점을 만들었습니다.":xg(opp)>xg(own)+.3?"상대에게 더 높은 기대 득점을 허용했습니다.":"양 팀의 득점 기회 수준이 비슷했습니다.";
 return '<section class="dash-card match-analysis-report"><header><h3>경기 분석 리포트</h3><span>'+minute+'분 기록</span></header><div class="match-analysis-kpis"><div><small>기대 득점 차이</small><b>'+signed(Math.round((xg(own)-xg(opp))*100)/100)+'</b></div><div><small>유효 슈팅</small><b>'+shots(own)+' <small> / '+own.length+'</small></b></div><div><small>패스 성공률</small><b>'+(pass?Math.round(completed/pass*100):0)+'%</b></div></div><p>'+esc(text)+'</p><div class="match-heat-layout">'+mapHome+mapAway+'</div><div class="heat-legend"><span>낮음</span><i></i><span>높음</span><small>실제 경기 중 필드 선수 위치 표본 · 양 팀 공격 방향 통일</small></div><div class="match-order-summary"><b>상대 지시 수행 기록</b>'+Object.entries(details.ORDER_LABELS).map(([k,label])=>'<span>'+label+' <strong>'+Math.round(totals[k]/10)+'초</strong></span>').join("")+'</div><small>압박·마크가 실행된 시뮬레이션 시간이며 실제 경기 시계의 분 단위와는 다릅니다.</small>'+networkReport(r,h,a,minute)+goalCauseReport(r,side,h,a,minute)+'</section>';
}
function halftimeReport(s,compact=false){
 const side=s.ownHome?"home":"away",fit=live.fitnessAt(s),condition=Math.round(s.plan.ids.reduce((n,id)=>n+fitness.value(fit,id),0)/11),a=details.halftimeAdvice(s.fixture.report,side,s.detail,condition);
 if(compact)return a.suggestions[0]?.title||"현재 전술 유지";
 return '<section class="halftime-adviser"><h3>하프타임 전술 조언</h3><div class="half-metrics"><span>슈팅 <b>'+a.own.shots+' : '+a.rival.shots+'</b></span><span>점유율 <b>'+a.possession+'%</b></span><span>평균 체력 <b>'+a.condition+'</b></span></div>'+(a.suggestions.length?a.suggestions.map(x=>'<div class="half-suggestion"><div><b>'+esc(x.title)+'</b><p>'+esc(x.reason)+'</p></div><button type="button" data-live-advice="'+x.key+'" data-live-value="'+x.value+'">적용</button></div>').join(""):'<p>현재 전술을 유지하고 후반 흐름을 관찰하세요.</p>')+'</section>';
}
function coachProfileMarkup(profile){if(!profile)return "";return '<div class="coach-tactical-profile"><div><b>'+esc(profile.name)+'</b><small>'+esc(profile.description)+'</small></div><div><span>공격 위험 감수</span><b>'+profile.risk+'</b><i style="--credit:'+profile.risk+'%"></i></div><div><span>전술 대응</span><b>'+profile.adapt+'</b><i style="--credit:'+profile.adapt+'%"></i></div><div><span>교체 적극성</span><b>'+profile.rotation+'</b><i style="--credit:'+profile.rotation+'%"></i></div></div>';}
function oppositionAnalysis(career,team,opponent,plan,tactic,d,apply=false){
 if(!team||!opponent||!plan)return "";
 try{
  const rival=ai.prepare(opponent,career),own=lineup.apply(team,plan),other=lineup.apply(opponent,rival.plan),report=details.scout(own,other,d,rival.detail,tactic,rival.tactic),rec=report.recommended;
  const row=report.rows.map(r=>'<div class="opposition-meter"><b>'+esc(r.own)+'</b><span><i style="width:'+Math.min(100,r.own)+'%"></i></span><small>'+esc(r.label)+'</small><span><i style="width:'+Math.min(100,r.opp)+'%"></i></span><b>'+esc(r.opp)+'</b></div>').join("");
  const risks=report.current.signals.length?report.current.signals.map(x=>'<li class="'+(x.value>0?"advantage":"risk")+'"><b>'+(x.value>0?"기회":"주의")+'</b>'+esc(x.label)+'</li>').join(""):'<li>현재 전술은 특별한 상성 우위나 위험이 없습니다.</li>';
  const why=rec.signals.filter(x=>x.value>0).map(x=>x.label).join(" · ")||"선수 구성과 균형을 고려한 선택";
  return '<section class="opposition-analysis" aria-label="상대 전력 분석"><header><div><h3>상대 전력 분석</h3><p>'+esc(opponent.nameKo||opponent.name)+' · 예상 '+esc(rival.plan.formation)+' · '+esc(rival.coach)+'</p></div><span>예상 선발 기준</span></header>'+coachProfileMarkup(rival.coachProfile)+'<div class="opposition-grid"><div><div class="opposition-legend"><b>우리 팀</b><b>상대 팀</b></div>'+row+'</div><div class="opposition-notes"><h4>현재 전술 상성</h4><ul>'+risks+'</ul><h4>추천 전술 · '+esc(rec.name)+'</h4><p>'+esc(why)+' · 적합도 '+rec.fit+'점</p>'+(apply?'<button class="button secondary" data-matchup-preset="'+esc(rec.id)+'" '+(state.lineupDirty?'disabled':'')+'>추천 전술 적용</button>':'')+'</div></div>'+tacticalProgressPanel(career,plan,tactic,d)+oppositionOrdersPanel(opponent,rival.plan.ids,d,false,!apply||state.lineupDirty)+'<small>예상 선발과 감독 성향에 기반한 분석이며 경기 중 상대 전술은 변경될 수 있습니다.</small></section>';
 }catch(err){return '<section class="opposition-analysis"><h3>상대 전력 분석</h3><p>출전 가능 선수 명단을 아직 확정할 수 없습니다.</p></section>';}
}
function tacticalImpactMarkup(report,side,minute,changes){
 const a=details.impact(report,side,minute,changes);if(!a)return '<p class="matchup-impact-empty">경기 중 전술을 변경하면 전후 경기력이 비교됩니다.</p>';
 if(!a.before)return '<p class="matchup-impact-empty">'+a.minute+'분 전술 변경 · 비교 데이터 수집 중 (최소 3분)</p>';
 const rows=[["득점","goals"],["실점","conceded"],["상대 기대 득점 (xG)","againstXg"],["점유율 (%)","possession"],["슈팅","shots"],["기대 득점 (xG)","xg"],["패스 성공","passes"],["태클","tackles"]];
 return '<div class="matchup-impact"><h4>'+a.minute+'분 전술 변경 전후 · 각 '+a.length+'분</h4><div class="matchup-impact-grid"><b>변경 전</b><span></span><b>변경 후</b>'+rows.map(([label,k])=>'<strong>'+a.before[k]+'</strong><span>'+label+'</span><strong class="'+(a.after[k]===a.before[k]?'':(a.after[k]>a.before[k])!==['conceded','againstXg'].includes(k)?'journey-positive':'journey-negative')+'">'+a.after[k]+(a.after[k]!==a.before[k]?' <small>'+(a.after[k]>a.before[k]?'+':'')+Number((a.after[k]-a.before[k]).toFixed(2))+'</small>':'')+'</strong>').join("")+'</div><small>변경 시점의 혼합 구간 제외 · 실제 기록 비교이며 승리를 보장하지 않습니다.</small></div>';
}
function liveMatchupMarkup(s){
 const side=s.ownHome?"home":"away",opp=side==="home"?"away":"home",r=s.fixture.report,m=Math.max(0,s.minute-(s.frames?.length&&s.spatialProgress<1?1:0));
 const last=(r.changes||[]).filter(c=>c.side===opp&&c.type==="tactics"&&c.minute<=m).at(-1);
 const d=last?.detail||r[opp+"Details"],t=last?.tactic||r[opp+"Tactic"];
 const describe=d?details.normalize(d):null;
 const signals=describe?details.matchup({}, {},s.detail,describe).signals:[];
 return '<h4>상대 전술 · '+esc(match.TACTICS[t]?.name||"균형")+(last?' · '+last.minute+'분 변경':'')+'</h4>'+(signals.length?'<ul class="live-matchup-signals">'+signals.map(x=>'<li class="'+(x.value>0?"advantage":"risk")+'">'+(x.value>0?"기회 · ":"주의 · ")+esc(x.label)+'</li>').join("")+'</ul>':'<p class="matchup-impact-empty">현재 상성은 균형입니다.</p>')+tacticalImpactMarkup(r,side,m,s.changes);
}
function matchPrepFixture(s,l,f,home=null){
 const h=byClub(f.home),stadium=h?.stadium||{},opponent=byClub(f.home===s.clubId?f.away:f.home),standings=f.cup?[]:home?.rows??comp.standings(l.teams.map(t=>t.id),s.fixtures);
 const venue='<figure class="prep-venue">'+stadiumPhoto(h,"prep-stadium",true)+'<figcaption><span>경기장</span><strong>'+esc(stadium.nameKo||stadium.name||"홈 경기장")+'</strong>'+(Number.isFinite(stadium.capacity)?'<small>'+num(stadium.capacity)+'석</small>':"")+'</figcaption></figure>';
 // Home and Match share the venue, crests, form and action order.
 const start=home?.start??firstMatchAction(button("경기 시작","simulate","button primary",state.lineupDirty),window.FIFOSOperationsGuide?.step(s)===7?"next":"start",(firstMatchGuideActive(s)||window.FIFOSOperationsGuide?.step(s)===7)&&!state.lineupDirty);
 const scouting=!home&&opponent?'<div class="prep-opponent"><span>우리 포메이션</span><strong>'+esc(s.lineup?.formation||byClub(s.clubId)?.formation||"—")+'</strong><span>상대 감독 성향</span><strong>'+esc(ai.style(opponent).name)+'</strong></div>':"";
 return '<div class="prep-fixture">'+venue+'<div class="prep-match-card"><div class="prep-match-meta"><span class="competition-label">'+fixtureLogo(f,l.id,"competition-mark")+'<span>'+(f.cup?cupLabel(f):esc(l.nameKo||l.name)+' · '+cupLabel(f))+'</span></span><span>경기 예정</span></div><div class="prep-matchup">'+matchPrepTeam(s,f,"home",standings)+'<div class="prep-versus"><b>VS</b><small>최근 5경기</small></div>'+matchPrepTeam(s,f,"away",standings)+'</div>'+aggregateScoreMarkup(f)+scouting+'<div class="menu-match-actions">'+quickButton(s,f)+start+'</div></div></div>';
}
function bookLabel(id){return '<button type="button" class="cb-link" data-book="'+esc(id)+'">'+clubLabel(id)+'</button>';}
function matchSeasonEnd(s,l){
 let own;try{own=FIFOSWorldSeason.table(s,l,true).find(row=>row.id===s.clubId)}catch{}
 return '<section class="dash-card match-prep match-season-end"><div class="season-end-layout"><div class="season-end-title"><small>'+esc(s.season)+' · '+esc(l.nameKo)+'</small><h2>정규 리그 종료</h2></div>'+(own?'<dl class="season-end-record"><div><dt>최종 순위</dt><dd>'+esc(own.rank)+'위</dd></div><div><dt>승점</dt><dd>'+esc(own.points)+'</dd></div><div><dt>경기</dt><dd>'+esc(own.p)+'</dd></div></dl>':'')+seasonEndActions(s)+'</div>';
}
function matchPanel(s,l,t,current){const own=s.fixtures.filter(f=>f.home===s.clubId||f.away===s.clubId),next=nextExtra(s)||own.find(f=>f.round===s.round),last=own.filter(match.played).at(-1),selected=own.find(f=>f.round===state.reportRound&&match.played(f))||last,latest=selected?s.fixtures.filter(f=>f.round===selected.round&&match.played(f)):[];let out=next?'<section class="dash-card match-prep"><div class="competition-head"><div><h2>'+cupLabel(next)+' 경기 준비</h2></div>'+button("포메이션·선발 명단","lineup-tab","button secondary")+'</div>':matchSeasonEnd(s,l);
 if(next)out+=next.cup&&!playableCup(next)?'<p>상대 선수 명단 준비 중</p>'+bookLabel(next.home)+' VS '+bookLabel(next.away):matchPrepFixture(s,l,next)+oppositionAnalysis(s,t,byClub(next.home===s.clubId?next.away:next.home),current,state.tactic||s.tactic,detailPlan(s),true)+selectionReport(s,t,current,"match")+'<div class="prep-bottom">'+tacticsPanel(s)+refereePanel(s,next,"full",false,true)+'</div>' +(state.lineupDirty?'<p class="error">변경한 명단을 저장한 뒤 경기를 진행하세요.</p>':"");
 out+=(state.error?'<p class="error" role="alert">'+esc(state.error)+'</p>':'')+'</section>';
 if(selected){const recap=matchResultPanels(selected,s);out=state.reportRound===selected.round?recap+out:out+recap;out+='<section class="dash-card round-results"><h2>'+selected.round+'라운드 전체 결과</h2><div class="table-scroll"><table><thead><tr><th>홈</th><th>결과</th><th>원정</th></tr></thead><tbody>'+latest.map(f=>'<tr class="'+(f.home===s.clubId||f.away===s.clubId?"my-club":"")+'"><td>'+bookLabel(f.home)+'</td><td><strong>'+f.homeGoals+' : '+f.awayGoals+'</strong></td><td>'+bookLabel(f.away)+'</td></tr>').join("")+'</tbody></table></div></section>';}
 return out;
}
function recordAttrs(p){return ' data-record-id="'+esc(p.id)+'" data-record-team="'+esc(p.teamId)+'"';}
// Reuse the actual selected players in a positional 4-3-3 layout. The
// selection and archived ratings are unchanged; only the visual slots change.
function awardXIFormation(groups,ownId,interactive=false,career=state.career){
 const rows=[
  {group:"ATT",label:"공격수",slots:[["LW","LM","LF","CF"],["ST","CF","SS"],["RW","RM","RF","CF"]]},
  {group:"MID",label:"미드필더",slots:[["LM","CM","CAM","CDM"],["CDM","DM","CM","CAM"],["RM","CM","CAM","CDM"]]},
  {group:"DEF",label:"수비수",slots:[["LB","LWB","CB"],["CB","LB","RB"],["CB","RB","LB"],["RB","RWB","CB"]]},
  {group:"GK",label:"골키퍼",slots:[["GK"]]}
 ];
 const clubs=new Map(),resolved=new Map();
 const club=id=>{if(!clubs.has(id))clubs.set(id,rawClub(id)||byClub(id));return clubs.get(id);};
 const portrait=p=>{
  if(!resolved.has(p.id)){
   // Historical award records only contain the player ID. Resolve the exact
   // player, never substitute another club member if a portrait is unavailable.
   const player=club(p.teamId)?.players?.find(x=>x.id===p.id)||byClub(p.teamId)?.players?.find(x=>x.id===p.id)||
    career?.cardArchive?.find(x=>x.id===p.id)||career?.recruits?.find(x=>x.id===p.id)||
    leagues.flatMap(l=>l.teams).flatMap(t=>t.players||[]).find(x=>x.id===p.id);
   const packPlayer=!player&&packPlayers?.find(x=>x.id===p.id);
   resolved.set(p.id,player||(packPlayer?{...packPlayer,specialOrigin:"pack"}:{id:p.id,nameKo:p.name,name:p.name}));
  }
  return squadPortrait(resolved.get(p.id));
 };
 const assign=(players,slots)=>{
  const candidates=Array.from({length:slots.length},(_,i)=>players[i]||null);
  let best=[],bestScore=-1;
  const walk=(remaining,ordered,score)=>{
   if(!remaining.length){if(score>bestScore){best=ordered;bestScore=score;}return;}
   remaining.forEach((p,i)=>{
    const match=p?slots[ordered.length].indexOf(p.position):-1;
    walk(remaining.filter((_,j)=>j!==i),[...ordered,p],score+(match<0?0:10-match));
   });
  };
  walk(candidates,[],0);return best;
 };
 const tile=(p,slot)=>{
  if(!p)return '<div class="award-xi-player vacant" aria-label="'+esc(slot[0])+' 선정 선수 없음"><b class="award-xi-position">'+esc(slot[0])+'</b><span class="award-xi-empty">—</span><small>선정 없음</small></div>';
  const team=club(p.teamId),teamName=team?.nameKo||p.teamId,rating=Number.isFinite(p.rating)?p.rating.toFixed(2):"—";
  const name=esc(p.name),tag=interactive?"button":"div";
  return '<'+tag+(interactive?' type="button"'+recordAttrs(p):'')+' class="award-xi-player'+(p.teamId===ownId?' award-xi-own':'')+'" title="'+name+' · '+esc(teamName)+' · 평점 '+rating+'">'+
   '<span class="award-xi-meta"><b class="award-xi-position">'+esc(p.position)+'</b><b class="award-xi-rating">'+rating+'</b></span>'+
   '<span class="award-xi-photo">'+portrait(p)+logo(team,"award-xi-crest",true)+'</span>'+
   '<strong>'+name+'</strong><small>'+esc(teamName)+'</small></'+tag+'>';
 };
 const pitch=rows.map(row=>'<div class="award-xi-row" data-xi-group="'+row.group+'" aria-label="'+row.label+'">'+
  assign(groups.find(g=>g.group===row.group)?.players||[],row.slots).map((p,i)=>tile(p,row.slots[i])).join("")+'</div>').join("");
 return '<div class="award-xi-wrap"><div class="award-xi-heading"><b>4-3-3</b><span>포지션별 평균 평점 기준</span></div>'+
  '<div class="award-xi-pitch" role="group" aria-label="베스트 11 4-3-3 포메이션"><span class="award-xi-lines" aria-hidden="true"></span>'+pitch+'</div></div>';
}
function xiPanel(groups,title){
 return '<section class="dash-card season-xi"><h2>'+esc(title)+'</h2>'+awardXIFormation(groups,state.career?.clubId,true)+'</section>';
}
function careerBookPanel(s,l,summary){
 const {players,boots,missing,unrated}=seasonStats.careerBook(s,l,summary);
 const metrics={appearances:"출전",goals:"득점",assists:"도움",mom:"MOM",cleanSheets:"무실점"};
 const key=Object.hasOwn(metrics,state.careerMetric)?state.careerMetric:"appearances";
 const leaders=["appearances","goals","assists"].map(k=>{
  const high=players.reduce((v,p)=>Math.max(v,p[k]),0);
  const names=players.filter(p=>high&&p[k]===high).map(p=>esc(p.name));
  const label=names.length>1?'<details class="joint-leaders"><summary>공동 '+names.length+'명</summary><div>'+names.join(" · ")+'</div></details>':'<b>'+(names[0]||"기록 없음")+'</b>';
  return '<article><span>최다 '+metrics[k]+'</span><strong>'+(high?num(high)+(k==="appearances"?"경기":k==="goals"?"골":"도움"):"—")+'</strong>'+label+'</article>';
 }).join("");
 const stats=p=>p.appearances+'경기 · '+p.goals+'골 · '+p.assists+'도움';
 const rows=players.sort((a,b)=>b[key]-a[key]||b.appearances-a.appearances||a.name.localeCompare(b.name,"ko")).map(p=>
  '<details><summary><span>'+esc(p.name)+' <small>'+esc(p.position)+'</small></span><b>'+metrics[key]+' '+num(p[key])+'</b><small>'+stats(p)+'</small></summary>'+
  '<div class="alltime-detail"><b>'+num(p.minutes)+'분 · 평점 '+p.rating.toFixed(2)+' · MOM '+p.mom+'회'+(p.position==="GK"?' · 무실점 '+p.cleanSheets+'경기':'')+'</b>'+
  p.seasons.map(x=>'<p>'+esc(x.season)+' · '+esc(campaignLabel(x.league))+'<br>'+stats(x)+' · MOM '+x.mom+'회</p>').join("")+'</div></details>').join("");
 const winners=boots.map(h=>'<div><b>'+esc(h.season)+' · '+esc(campaignLabel(h.league))+'</b>'+h.winners.map(p=>'<p><strong>'+esc(p.name)+'</strong> · '+esc(rawClub(p.teamId)?.nameKo||p.teamId)+(Number.isFinite(p.value)?' · '+p.value+'골':'')+'</p>').join("")+'</div>').join("");
 return '<section class="club-book"><h2>구단 레전드</h2><p>우리 구단에서 뛴 정규 리그 경기만 집계합니다.</p>'+
 (missing||unrated?'<p class="book-gap">'+[missing?'개인 기록이 저장되지 않은 '+missing+'개 시즌':'',unrated?'평점 기록이 없는 '+unrated+'경기':''].filter(Boolean).join(" 및 ")+' 제외</p>':'')+
 '<div class="legend-leaders">'+leaders+'</div><h2>역대 득점왕</h2><div class="boot-list">'+(winners||'<p>리그 경기 기록이 모두 확정되면 득점왕이 표시됩니다.</p>')+'</div>'+
 '<div class="book-title"><h2>선수별 통산 기록</h2><select aria-label="통산 기록 정렬" data-career-sort>'+Object.entries(metrics).map(([k,v])=>'<option value="'+k+'"'+(k===key?' selected':'')+'>'+v+'순</option>').join("")+'</select></div>'+
 (rows||'<p>첫 리그 경기를 마치면 선수별 기록이 표시됩니다.</p>')+'</section>';
}
function statsPanel(s,l){
 const summary=seasonStats.summarize(s,l),modes=[["rank","개인 기록"],["round","라운드 베스트 XI"],["awards","시즌 시상식"],["career","구단 통산"]],coverage=summary.rated+" / "+summary.played+" 종료 경기 기록 반영",mode=state.statMode;
 let html='<section class="dash-card season-header"><div class="competition-head"><div>'+(mode==="career"?'<h1 data-motion-text="title">'+esc(rawClub(s.clubId)?.nameKo)+' · 통산 기록</h1></div>':'<h1 data-motion-text="title">'+esc(l.nameKo)+' · '+esc(s.season)+' 선수 기록</h1><p class="comp-note">'+esc(coverage)+(summary.rated<summary.played?' · 이전 버전 기록 누락':'')+'</p></div><span class="competition-status">'+(summary.complete?"시즌 기록 확정":s.completedSeason?"기록 불완전":"시즌 진행 중")+'</span>')+'</div><div class="season-tabs" role="group" aria-label="선수 기록 메뉴">'+modes.map(([k,n])=>'<button type="button" data-stat-mode="'+k+'" class="'+(mode===k?"active":"")+'" aria-pressed="'+(mode===k)+'">'+n+'</button>').join("")+'</div></section>';
 if(mode==="career")return html+careerBookPanel(s,l,summary);
 if(!summary.rated)return html+'<section class="dash-card"><p>아직 집계된 선수 기록이 없습니다. 첫 경기를 마치면 선수별 기록이 반영됩니다.</p></section>';
 if(mode==="rank"){
  const key=Object.hasOwn(seasonStats.METRICS,state.statMetric)?state.statMetric:"goals",list=seasonStats.leaderboard(summary,key,state.statClub==="own"?s.clubId:null),view=state.statAll?list:list.slice(0,25),metric=p=>key==="rating"?p.rating.toFixed(2):num(p[key]);
  const top=list[0],player=top&&byClub(top.teamId)?.players.find(x=>x.id===top.id);
  const leader=top?'<button type="button" class="record-leader" '+recordAttrs(top)+'>'+(player?squadPortrait(player):"")+'<span><small>'+esc(seasonStats.METRICS[key])+' 1위'+(list[1]?.rank===top.rank?" · 공동":"")+'</small><b>'+esc(top.name)+'</b><small>'+esc(byClub(top.teamId)?.nameKo||top.teamId)+' · '+esc(top.position)+'</small></span><strong>'+metric(top)+'</strong></button>':"";
  return html+'<section class="dash-card season-ranking"><div class="competition-head"><h2>'+esc(seasonStats.METRICS[key])+' 순위</h2><div class="season-filter"><button type="button" data-stat-club="all" class="'+(state.statClub==="all"?"active":"")+'" aria-pressed="'+(state.statClub==="all")+'">전체 리그</button><button type="button" data-stat-club="own" class="'+(state.statClub==="own"?"active":"")+'" aria-pressed="'+(state.statClub==="own")+'">우리 구단</button></div></div><div class="season-tabs season-metrics">'+Object.entries(seasonStats.METRICS).map(([k,n])=>'<button type="button" data-stat-metric="'+k+'" class="'+(key===k?"active":"")+'" aria-pressed="'+(key===k)+'">'+esc(n)+'</button>').join("")+'</div>'+(key==="rating"?'<p class="comp-note">최소 '+summary.minApps+'경기 · '+summary.minMinutes+'분 출전 기준</p>':key==="cleanSheets"?'<p class="comp-note">골키퍼 60분 이상 출전 및 팀 전체 무실점 경기</p>':'')+''+leader+'<button type="button" class="stats-columns" data-stats-columns="1" aria-expanded="false">상세 기록 보기</button><div class="table-scroll"><table class="season-table"><thead><tr><th>순위</th><th>선수</th><th>구단</th><th>포지션</th><th>출전</th>'+(key!=="goals"?'<th>득점</th>':'')+(key!=="assists"?'<th>도움</th>':'')+(key!=="rating"?'<th>평점</th>':'')+'<th>'+esc(seasonStats.METRICS[key])+'</th></tr></thead><tbody>'+(view.length?view.map(p=>'<tr '+recordAttrs(p)+' class="'+(p.teamId===s.clubId?"my-club":"")+'"><td>'+p.rank+'</td><td><button class="cb-link" type="button"'+recordAttrs(p)+'><strong>'+esc(p.name)+'</strong></button></td><td>'+bookLabel(p.teamId)+'</td><td>'+esc(p.position)+'</td><td>'+p.appearances+'</td><td>'+(key!=="goals"?p.goals+'</td><td>':'')+(key!=="assists"?p.assists+'</td><td>':'')+(key!=="rating"?p.rating.toFixed(2)+'</td><td>':'')+'<strong>'+metric(p)+'</strong></td></tr>').join(""):'<tr><td colspan="'+(key==='goals'||key==='assists'||key==='rating'?8:9)+'">해당 기록이 없습니다.</td></tr>')+'</tbody></table></div>'+(list.length>25?'<div class="season-more"><span class="comp-note">'+view.length+' / '+list.length+'명</span><button type="button" class="button secondary" data-stat-all="1">'+(state.statAll?"상위 25명 보기":"전체 선수 보기")+'</button></div>':'')+'</section>';
 }
 if(mode==="round"){
  const n=summary.rounds.includes(state.statRound)?state.statRound:summary.rounds.at(-1),r=seasonStats.summarize(s,l,n);return html+'<section class="dash-card season-round"><label for="stats-round">라운드 선택</label><select id="stats-round" class="game-input">'+summary.rounds.map(x=>'<option value="'+x+'" '+(x===n?"selected":"")+'>'+x+'라운드</option>').join("")+'</select><p class="comp-note">'+r.rated+' / '+r.total+'경기 기록 · '+(r.complete?"선정 완료":"기록 일부만 반영 · 잠정 선정")+'</p></section>'+xiPanel(seasonStats.bestXI(r),n+'라운드 베스트 XI');
 }
 const award=seasonStats.awards(summary);return html+'<section class="dash-card"><div class="competition-head"><div><h2>'+(award.final?'시즌 시상식':'시즌 수상 후보')+'</h2><p class="comp-note">'+(award.final?'정규리그 전체 경기 기록으로 확정된 수상자입니다.':s.completedSeason?'이전 경기 기록이 부족하여 공식 수상자를 확정하지 않습니다.':'시즌 종료까지 잠정 기록이며 수상자는 확정되지 않았습니다.')+' 평균 평점 기준 최소 '+summary.minApps+'경기 · '+summary.minMinutes+'분. U21은 시즌 등록 나이 21세 이하 기준입니다.</p></div></div><div class="season-awards">'+award.categories.map(c=>'<div class="season-award"><h3>'+esc(c.label)+'</h3>'+(c.players.length?c.players.map(p=>'<button type="button" class="season-award-player"'+recordAttrs(p)+'>'+logo(byClub(p.teamId),"season-award-crest")+'<div><strong>'+esc(p.name)+'</strong><small>'+esc(byClub(p.teamId)?.nameKo||p.teamId)+'</small></div><b>'+(c.key==="rating"?p.rating.toFixed(2):num(p[c.key]))+'</b></button>').join(""):'<p class="comp-note">선정 기준 충족 선수 없음</p>')+'</div>').join("")+'</div></section>'+xiPanel(award.xi,award.final?"시즌 베스트 XI":"시즌 베스트 XI 후보");
}
function homeFormation(team,plan){
 const players=new Map(team.players.map(p=>[p.id,p])),slots=lineup.slots(plan.formation);
 const rows=lineup.F[plan.formation].map((_,row)=>slots.map((slot,i)=>{
  if(slot.row!==row)return "";
  const p=players.get(plan.ids[i]);if(!p)return "";
  const name=esc(p.nameKo||p.name),position=esc(slot.position);
  return '<button type="button" data-player="'+esc(p.id)+'" title="'+position+' · '+name+'" aria-label="'+position+' '+name+' 상세 보기"><span class="hub-starter"><span class="hub-starter-photo">'+squadPortrait(p)+'</span><b>'+position+'</b></span><span class="hub-starter-name">'+name+'</span></button>';
 }).join("")).reverse();
 return '<div class="home-pitch" role="group" aria-label="선발 명단 '+esc(plan.formation)+'">'+rows.map(row=>'<div>'+row+'</div>').join("")+'</div>';
}
function dealDeadline(left){
 return left===1?'<strong class="deal-due">이번 경기 후 마감</strong>':left+"경기 남음";
}
function transferBudget(c){
 const pending=Object.values(c.bids||{}).filter(o=>o.until>(c.market?.week||0));
 const total=pending.reduce((n,o)=>n+o.fee,0),balance=FIFOSEnhancement.ledger(c).balance;
 return {count:pending.length,total,balance,after:balance-total};
}
function bidTerms(c,t,p,years){
 const l=seasonLeagues(c).find(x=>x.id===c.leagueId);
 return FIFOSRoster.negotiation(c,l.teams.find(x=>x.id===c.clubId),t,p,l.teams,years,c.bids?.[p.id]?.opened);
}
function refreshOffer(box){
 const fee=box.querySelector("[data-offer-fee]");
 if(fee){
  const n=fee.valueAsNumber,left=Number(box.dataset.balance)-n;
  box.querySelector("[data-projection]").textContent=!Number.isSafeInteger(n)||n<1?"1 EP 이상 정수를 입력하세요":left<0?num(-left)+" EP 부족":"제안 후 잔액 "+num(left)+" EP · 수락 "+FIFOSRoster.bidChance(+fee.dataset.price,+fee.dataset.minimum,n)+"%";
  box.querySelector("[data-bid=offer]").disabled=!(Number.isSafeInteger(n)&&n>0&&left>=0);
  return;
 }
 const field=box.querySelector("[data-contract-wage]"),w=field.valueAsNumber,y=+box.querySelector("[data-contract-years]").value,min=+field.dataset.min;
 const ok=Number.isSafeInteger(w)&&w>=min&&w<=999999;
 box.querySelector("[data-demand]").textContent="요구 연봉 "+num(min)+" EP";
 box.querySelector("[data-projection]").textContent=ok?y+"시즌 총연봉 "+num(w*y)+" EP":Number.isSafeInteger(w)&&w>0&&w<min?"연봉 "+num(min-w)+" EP 부족":"1~999,999 EP 정수만 가능";
}
el.addEventListener("input",e=>{
 if(!e.target.matches("[data-contract-wage],[data-offer-fee]"))return;
 e.target.dataset.edited="1";refreshOffer(e.target.closest(".bid-box"));
});
el.addEventListener("change",e=>{
 if(!e.target.matches("[data-contract-years]"))return;
 const box=e.target.closest(".bid-box"),b=box.querySelector("[data-bid=sign]"),t=marketTeam(b.dataset.seller),p=t.players.find(x=>x.id===b.dataset.pid);
 const v=bidTerms(state.career,t,p,+e.target.value),field=box.querySelector("[data-contract-wage]");
 field.dataset.min=v.wage;if(!field.dataset.edited)field.value=v.wage;
 refreshOffer(box);
});
// A discounted bid can be accepted. Only a recorded counteroffer is a refusal.
function transferBidResponse(action,t,p,reply){
 if((action!=="offer"&&!FIFOSRoster.bidSteps.some(n=>String(n)===action))||!reply||!Number.isFinite(reply.fee)||!Number.isFinite(reply.amount)||reply.fee<=reply.amount)return null;
 return {variant:"transfer-response",kicker:"이적시장",title:"영입 제안이 거절되었습니다",status:"제안 거절 · 역제안 도착",kind:"warning",color:"#173854",copy:"상대 구단이 우리 구단의 이적료 제안을 거절하고 새로운 금액을 제시했습니다. 재협상하거나 제안을 철회할 수 있습니다. 아직 EP는 차감되지 않았습니다.",facts:[["선수",p.nameKo||p.name],["상대 구단",t.nameKo||t.name],["내 제안",num(reply.amount)+" EP"],["구단 역제안",num(reply.fee)+" EP"]],action:"협상 조건 확인"};
}
function bidView(c,t,p){
 const q=window.FIFOSRoster?.quote?.(c,t,p);
 if(!q)return "";
 const o=c.bids?.[p.id],balance=window.FIFOSEnhancement.ledger(c).balance;
 const btn=(k,text,fee=0)=>'<button type="button" data-bid="'+k+'" data-seller="'+esc(t.id)+'" data-pid="'+esc(p.id)+'" '+(k!=="cancel"&&balance<fee?"disabled":"")+'>'+text+'</button>';
 const status=o?(o.fee===o.amount?"구단 합의 완료":o.final?"구단 최종 제시액":"상대 구단 역제안"):"영입 제안";
 const v=bidTerms(c,t,p,3);
 q.minimum=v.minimum;
 const input=o?`<section class="offer-fields">
 <label>계약 기간<select data-contract-years>${[1,2,3,4,5].map(y=>'<option value="'+y+'" '+(y===3?'selected':'')+'>'+y+'시즌</option>').join("")}</select></label>
 <label>시즌 연봉 (EP)<input data-contract-wage data-min="${v.wage}" type="number" inputmode="numeric" min="1" max="999999" value="${v.wage}"></label>
 <span data-demand role="status">요구 연봉 ${num(v.wage)} EP</span>
 <span data-projection aria-live="polite">3시즌 총연봉 ${num(v.wage*3)} EP</span></section>`:
 `<section class="offer-fields fee-entry"><label>이적료 (EP)<input data-offer-fee data-price="${q.price}" data-minimum="${q.minimum}" type="number" inputmode="numeric" min="1" value="${Math.max(0,Math.min(balance,q.price))}"></label>${btn("offer","금액 제안",1)}
 <span data-projection aria-live="polite">제안 후 잔액 ${num(Math.max(0,balance-q.price))} EP · 수락 ${FIFOSRoster.bidChance(q.price,q.minimum,Math.min(balance,q.price))}%</span></section>`;
 const fee=o?.fee||q.price,mid=o?Math.min(o.fee,Math.max(o.amount,q.minimum||Math.ceil((o.amount+o.fee)/2))):0;
 const header='<div class="bid-head"><b>'+status+'</b><span>보유 '+num(balance)+' EP</span></div>';
 if(q.unavailable)return '<section class="bid-box">'+header+'상대 구단 최소 인원 유지로 영입할 수 없습니다.'+(o?btn("cancel","제안 철회"):"")+'</section>';
 const controls=o?(!o.final&&o.fee>o.amount&&mid<fee?btn("counter","재협상<br>"+num(mid)+" EP",mid):"")+btn("sign","계약 검토<br>"+num(fee)+" EP",fee)+btn("cancel","철회"):FIFOSRoster.bidSteps.map(n=>{
  const price=Math.round(q.price*n/100),chance=FIFOSRoster.bidChance(q.price,q.minimum,price);
  return btn(n,'<span>'+n+'% '+(chance===100?"합의":"협상")+'</span><strong>'+num(price)+' EP</strong><small>수락 '+chance+'%</small>',price);
 }).join("");
 const own=byClub(c.clubId);
 const peer=own.players.filter(x=>x.position===p.position).sort((a,b)=>b.overall-a.overall)[0];
 const delta=peer?p.overall-peer.overall:0;
 const comparison=peer?'<div class="tm-peer"><span>우리 팀 '+esc(p.position)+' 최고 OVR · '+esc(peer.nameKo||peer.name)+'</span><strong>'+peer.overall+' <small>차이 '+(delta>0?"+":"")+delta+'</small></strong></div>':"";
 const line=(label,value)=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>';
 return '<section class="bid-box negotiation" data-phase="'+(o?"contract":"offer")+'" data-balance="'+balance+'">'+header+
 (o?'<div class="bid-limit">내 제안 '+num(o.amount)+' EP · '+dealDeadline(o.until-(c.market?.week||0))+'</div>':'')+
 '<dl class="bid-costs">'+line(o?o.fee===o.amount?"합의 이적료":"구단 요구액":"희망 이적료",num(fee)+" EP")+
 line(balance<fee?"부족 금액":o?"계약 후 잔액":"희망가 지급 후",num(Math.abs(balance-fee))+" EP")+'</dl><h3 class="bid-section-title">계약·협상 조건</h3><dl class="bid-terms">'+
 line("이적 의사", (v.willing>=65?"적극적":v.willing>=40?"조건부":"신중")+" · "+v.preferred+"시즌 선호")+
 line("현 소속팀 대비 위상",v.gap>2?"우세":v.gap< -2?"열세":"비슷함")+
 (v.rival?line("경쟁 구단",esc(v.rival))+line("경쟁 이적료",num(v.rivalFee)+" EP")+line("경쟁 연봉",num(v.rivalWage)+" EP"):"")+
 (!o?line("시즌 연봉 (3시즌 계약)",num(v.wage)+" EP"):"")+'</dl><h3 class="bid-section-title">'+(o?"계약 조건 입력":"이적료 제안")+'</h3>'+input+
 '<small class="bid-guidance" role="status">'+(!o?(q.starter?"주전":"후보")+" · 즉시 합의 "+num(q.minimum||q.price)+" EP"+(balance<q.minimum?" · 확정가까지 "+num(q.minimum-balance)+" EP 부족":""):o.amount===fee?"이적료 합의 완료. 계약 확정 시 차감됩니다.":!o.final&&mid<fee?balance<mid?"재협상에 "+num(mid-balance)+" EP가 더 필요합니다.":"제안액이 낮습니다. "+num(mid)+" EP로 재협상하면 합의할 수 있습니다.":"구단이 요구한 금액으로 계약하거나 철회할 수 있습니다.")+'</small><div class="bid-options">'+controls+'</div>'+comparison+'</section>';
}
function squadDevelopmentCard(c,t,p){
 const S=window.FIFOSSquadDevelopment;if(!S||t.id!==c.clubId)return "";
 const d=S.read(c),plan=savedLineup(c,t),v=S.competition(c,t,p,plan),m=window.FIFOSMindset.info(c,p),a=c.office?.active;
 const role={regular:"주전 기대",rotation:"로테이션",prospect:"유망주"}[v.role],active=a?.id===p.id;
 const button=(k,label,val="",disabled=false)=>'<button type="button" class="button secondary" data-sd-action="'+k+'" data-sd-id="'+esc(p.id)+'" data-sd-value="'+esc(val)+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>';
 const recent=v.rows.map(r=>'<span title="'+r.minutes+'분">'+r.minutes+'<small>분</small></span>').join("");
 const rivals=v.rivals.map(r=>'<div class="sd-rival"><span>'+esc(r.name)+'</span><b>'+r.score+'</b><small>'+(r.starter?"선발":"경쟁")+'</small></div>').join("");
 const mentor=d.mentors[p.id],mentors=S.mentorOptions(c,t,p),loans=S.loanOptions(c,t,p,careerLeague(c));
 const talk=active&&a.status==="request"?[["promise","다음 선발 약속"],["explain","전술과 역할 설명"],["challenge","훈련 경쟁 요청"]].map(([k,label])=>button("talk",label,k)).join(""):active?'<p>다음 경기 선발 약속 진행 중</p>':button("meeting","선수 면담 시작","",!!a||discipline.blocked(c.discipline,p.id));
 const mentorBlock=p.age<=23?'<div class="sd-sub"><h4>베테랑 멘토링</h4>'+(mentor?'<p>'+esc(mentor.name)+' · 성장 효율 +'+Math.round(S.mentorBoost(c,p)*100)+'% · '+(mentor.sessions||0)+'회 집중 훈련</p>'+button("mentor","멘토 해제","off"):'<p>같은 포지션군 30세 이상, 멘토 적합도 65 이상 베테랑을 지정합니다. 리더십이 없는 선수는 경력과 성격으로 평가합니다.</p>')+(mentors.length?'<div class="sd-actions">'+mentors.map(q=>button("mentor",(q.nameKo||q.name)+" · "+S.mentorScore(c,q),q.id)).join("")+'</div>':'')+'</div>':"";
 const loanBlock=p.age<=23?'<div class="sd-sub"><h4>유망주 임대</h4><p>6개 리그 라운드 동안 다른 구단에서 성장합니다. 임대 중 본 구단 출전 및 개별 훈련은 중지됩니다. 임대료 없이 상대가 급여를 부담합니다.</p>'+(loans.length?'<div class="sd-loan-options">'+loans.map(q=>'<div><div><b>'+esc(q.name)+'</b><small>예상 '+q.minutes+'분 / 경기 · 포지션 '+q.rank+'순위</small></div>'+button("loan","임대 보내기",q.id)+'</div>').join("")+'</div>':'<p>현재 임대 불가 (등록 인원, 부상, 계약·면담 상태 또는 임대 한도)</p>')+'</div>':"";
 return '<section class="squad-dev-card development-card"><header><div><h3>출전 관리 · 주전 경쟁</h3><p>'+role+' · '+(v.starter?"현재 선발":"현재 비선발")+'</p></div><strong class="sd-rank">'+(v.rank?"#"+v.rank:"—")+'</strong></header><div class="sd-kpis"><div><small>최근 평균 출전</small><b>'+(v.avg===null?"—":v.avg+"분")+'</b></div><div><small>기대 출전</small><b>'+v.goal+'분</b></div><div><small>출전 만족도</small><b>'+m.satisfaction+'</b></div></div><div class="sd-minute-strip">'+(recent||'<small>경기 후 최근 5경기 출전시간이 표시됩니다.</small>')+'</div><p class="sd-status">'+(v.avg!==null&&v.shortfall>15?"출전 목표 미달 · 면담 및 교체 기회를 고려하세요.":m.reason)+'</p><div class="sd-sub"><h4>포지션 경쟁자</h4>'+ (rivals||'<p>해당 포지션에 추가 경쟁자가 없습니다.</p>')+'</div><div class="sd-sub"><h4>선수 면담</h4><div class="sd-actions">'+talk+'</div></div>'+mentorBlock+loanBlock+'<p class="sd-message" role="status" hidden></p></section>';
}
function squadLoanPanel(c){
 const S=window.FIFOSSquadDevelopment;if(!S)return "";const d=S.read(c),rows=Object.values(d.loans);
 return '<section class="sd-loan-panel development-card"><header><div><h3>임대 선수 관리</h3><p>임대 중 '+rows.length+' / 3명 · 리그 경기 기준</p></div></header>'+(rows.length?rows.map(r=>'<div class="sd-loan-row"><div><b>'+esc(r.player.nameKo||r.player.name)+'</b><small>'+esc(r.clubName)+' · '+r.remaining+'경기 남음</small></div><div><strong>'+r.minutes+'분</strong><small>성장 +'+r.points+' PT</small></div><button type="button" class="button secondary" data-sd-action="recall" data-sd-id="'+esc(r.id)+'">복귀</button></div>').join(""):'<p>임대 중인 선수가 없습니다.</p>')+(d.returns.length?'<details><summary>최근 복귀 기록</summary>'+d.returns.slice(0,4).map(r=>'<div class="sd-loan-row"><div><b>'+esc(r.player.nameKo||r.player.name)+'</b><small>'+esc(r.clubName)+' · '+esc(r.reason)+'</small></div><div><strong>'+r.minutes+'분</strong><small>+'+r.points+' PT</small></div></div>').join("")+'</details>':'')+'<p>상대 팀 경기 기록이 없는 경우 예상 출전시간을 바탕으로 간이 계산합니다. 실제 경기 기록이 있으면 실제 출전시간을 사용합니다.</p><p class="sd-message" role="status" hidden></p></section>';
}
function handleSquadDevelopment(b){
 const k=b.dataset.sdAction;if(!k)return false;if(state.page!=="dashboard"||!state.career)return true;
 const c=state.career,t=byClub(c.clubId),p=t.players.find(q=>q.id===b.dataset.sdId),id=b.dataset.sdId,v=b.dataset.sdValue,S=window.FIFOSSquadDevelopment;
 try{if(state.lineupDirty)throw Error("선발 명단을 먼저 저장해 주세요.");let next;
 if(k==="meeting"&&p)next=FIFOSOffice.start(c,p);
 else if(k==="talk"&&p){next=FIFOSOffice.answer(c,p,v);next=window.FORZAPlayerEvents?.recordMeeting(c,next,t,p)||next;}
 else if(k==="mentor"&&p){next=S.mentor(c,t,id,v);next=window.FORZASquadChemistry?.record(c,next,t,id,"mentor")||next;}
 else if(k==="loan"&&p)next=S.loan(c,t,id,careerLeague(c),v);
 else if(k==="recall")next=S.recall(c,id);else throw Error("현재 선수 상태를 확인해 주세요.");
 core.update(careerStorage(),c,next);state.career=next;readSaves();const dialog=b.closest("dialog.squad-dialog");if(dialog?.open)dialog.close();render();
 if(dialog&&k!=="loan"&&k!=="recall")openRecord(t.id,id,b.closest(".fe-player-events")?"events":null);
 else if(k==="loan"||k==="recall")el.querySelector(".sd-loan-panel")?.scrollIntoView({block:"nearest"});
 else el.querySelector(".squad-dev-card")?.scrollIntoView({block:"nearest"});
 }catch(e){const msg=b.closest(".fe-player-events,.development-card")?.querySelector(".sd-message");if(msg){msg.hidden=false;msg.textContent=e.message;}}
 return true;
}
function career9Button(action,id,label,disabled=false){return '<button type="button" class="button secondary" data-career9="'+action+'" data-career9-id="'+esc(id||"")+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>';}
function derbyBanner(c,f){if(!f)return "";const own=rawClub(c.clubId),opp=rawClub(f.home===c.clubId?f.away:f.home),ref=window.FIFOSJourney?.derby(own,opp);if(!ref)return "";const meta=derbyArchive.get(ref.rivalryId),r=FIFOSJourney.read(c).derbies[ref.rivalryId];return '<section class="journey-derby"><div><strong>'+esc(meta?.nameKo||meta?.name||"라이벌 더비")+'</strong><small>'+esc(opp?.nameKo||"")+' · 팬 지지율에 더 큰 영향을 주는 경기</small></div>'+(r?'<b>'+r.w+'승 '+r.d+'무 '+r.l+'패</b>':'')+'</section>';}
function journeyPanel(c,l,t){const J=window.FIFOSJourney;if(!J)return "";const d=J.read(c),status=d.fired?"경질 확정":d.warned?"성적 개선 요구":d.board>=78?"구단의 전폭적 지지":"안정적",offers=d.offers.filter(o=>o.season===c.season&&o.expires>=c.round);const rising=t.players.filter(p=>p.age<=23&&J.prospects(c,p).gain>0).sort((a,b)=>J.prospects(c,b).gain-J.prospects(c,a).gain).slice(0,3);
 return '<section class="journey-panel"><header><div><h2>감독 커리어</h2><p>'+esc(d.reaction||"경기 결과와 시즌 목표에 따라 구단과 팬의 평가가 달라집니다.")+'</p></div><b class="'+(d.warned?"journey-negative":"")+'">'+status+'</b></header><div class="journey-metrics">'+[["이사회 신뢰",d.board],["팬 지지율",c.fans??60],["감독 명성",d.reputation]].map(([name,v])=>'<div><span>'+name+'</span><strong>'+v+'<small> / 100</small></strong><i><em style="width:'+v+'%"></em></i></div>').join("")+'</div>'+(d.fired?'<p class="journey-negative" role="alert">경질되었습니다. 같은 리그의 새 구단 부임 제안을 수락해야 다음 경기를 진행할 수 있습니다.</p>':'')+(offers.length?'<div class="journey-offers"><h3>감독 부임 제안</h3>'+offers.map(o=>'<article>'+logo(rawClub(o.id))+'<div><b>'+esc(rawClub(o.id)?.nameKo||o.id)+'</b><small>'+esc(o.reason)+' · '+o.expires+'R까지</small></div><button class="button secondary" data-journey-offer="'+esc(o.id)+'" '+(c.completedSeason?"disabled":"")+'>부임 협의</button></article>').join("")+'</div>':'')+(rising.length?'<div class="journey-rising"><h3>성장 중인 유망주</h3>'+rising.map(p=>'<button data-tab="training" type="button"><span>'+esc(p.nameKo||p.name)+'</span><b>'+p.overall+' OVR · +'+J.prospects(c,p).gain+'</b></button>').join("")+'</div>':'')+(d.history.length?'<details><summary>이전 구단 이력 '+d.history.length+'건</summary>'+d.history.map(h=>'<p>'+esc(rawClub(h.clubId)?.nameKo||h.clubId)+' · '+esc(h.season)+' '+h.round+'R · '+esc(h.reason)+'</p>').join("")+'</details>':'')+'<p class="journey-error" role="status"></p></section>';}
function youthJourney(c,p){const J=window.FIFOSJourney;if(!J||p.age>23)return "";const x=J.prospects(c,p),v=window.FIFOSLegacy?.history(c,p);return '<section class="journey-youth"><strong>유망주 성장 · OVR '+x.start+' → '+p.overall+'</strong><span>실전 '+x.minutes+'분 · 집중 훈련 '+x.trained+'회 · 성장 +'+x.gain+'</span><i><em style="width:'+Math.min(100,x.credit/7*100)+'%"></em></i><small>다음 실전 성장 '+Math.min(100,Math.floor(x.credit/7*100))+'% · 출전과 집중 훈련으로 발전</small>'+(v?'<small>시장가치 '+num(v.current)+' EP · 최초 '+num(v.initial)+' EP · '+(v.current>=v.initial?"+":"")+num(v.current-v.initial)+' EP</small>':"")+'</section>';}
async function acceptJourney(b){const c=state.career,id=b.dataset.journeyOffer;try{if(state.lineupDirty)throw Error("선발 명단을 먼저 저장하세요.");const ok=await opsDialog("감독 부임 협의",esc(rawClub(id)?.nameKo||id)+"의 감독으로 부임하시겠습니까? 이전 구단 선수와 기록은 보관되며 새 구단으로 이전되지 않습니다.","부임하기");if(!ok||state.career!==c)return;const world=seasonLeagues(c),l=world.find(x=>x.id===c.leagueId),next=core.appoint(careerStorage(),c,l,id,world);state.career=next;state.tactic="balanced";state.lineupDraft=null;state.detailDraft=null;state.lineupDirty=false;state.tab="overview";readSaves();render();}catch(e){const msg=b.closest(".journey-panel")?.querySelector(".journey-error");if(msg)msg.textContent=e.message;}}
function legacyAcademy(c){const L=window.FIFOSLegacy;if(!L)return "";const v=L.club(c),balance=FIFOSEnhancement.ledger(c).balance;
 const cards=[["scout","유소년 스카우터",["지역 스카우터","전문 스카우터","국제 스카우터"][v.scout-1],"다음 시즌 후보 "+L.candidateCount(c)+"명 · 관찰 "+L.observation(c)+"경기"],["facility","유소년 훈련 시설",["기본 훈련장","전문 훈련 센터","엘리트 아카데미"][v.facility-1],"집중 훈련 성장 크레딧 +"+Math.round(L.trainingBonus(c)/.42*100)+"%"]];
 return '<section class="career9-panel legacy-panel" aria-label="유소년 투자"><header><div><h3>유소년 인프라</h3><p>구단별 투자 · 기존 선수 및 관찰 기록 유지</p></div><strong>'+num(balance)+' EP</strong></header><div class="legacy-grid">'+cards.map(([type,name,title,info])=>{const fee=L.cost(c,type);return '<article><small>'+name+'</small><b>'+esc(title)+' · LV '+v[type]+'</b><span>'+esc(info)+'</span><button class="button secondary" data-legacy-invest="'+type+'" '+(!fee||fee>balance||c.completedSeason?'disabled':'')+'>'+(fee?'다음 단계 · '+num(fee)+' EP':'최고 단계')+'</button></article>';}).join("")+'</div><p class="legacy-message" role="status"></p></section>';
}
function legacyRace(c,l,t){const L=window.FIFOSLegacy;if(!L)return "";const v=L.club(c),r=L.race(c,l,t);if(!r)return "";const labels={champion:"리그 우승",finished:"시즌 종료",out:"우승 경쟁 종료",race:"우승 경쟁",leading:"리그 선두",season:"시즌 진행"};
 return '<section class="career9-panel legacy-panel"><header><div><h3>'+labels[r.status]+'</h3><p>'+esc(c.season)+' · '+esc(l.nameKo)+'</p></div><strong>'+r.rank+'위</strong></header><div class="legacy-grid legacy-race"><article><small>승점</small><b>'+r.points+'점</b></article><article><small>'+(r.rank===1?'2위와 격차':'선두와 격차')+'</small><b>'+Math.max(0,r.rank===1?r.lead:r.gap)+'점</b></article><article><small>남은 경기</small><b>'+r.remaining+'경기</b></article></div>'+(v.stories.length?'<div class="legacy-stories">'+v.stories.slice(-3).reverse().map(s=>'<p><small>'+esc(s.season)+' · '+s.round+'R</small> '+esc(s.text)+'</p>').join("")+'</div>':'')+'</section>';
}
function legacyTactics(c){const L=window.FIFOSLegacy;if(!L)return "";const rows=Object.entries(L.club(c).tactics).sort((a,b)=>b[1].p-a[1].p);
 return '<section class="career9-panel legacy-panel" aria-label="전술별 승률"><header><div><h3>전술별 승률 분석</h3><p>경기 시작 시 선택한 전술 기준 · 표본과 득실점 비교</p></div></header>'+(rows.length?'<div class="legacy-tactics">'+rows.map(([key,r])=>'<article><div><b>'+esc(match.TACTICS[key]?.name||key)+'</b><small>'+r.p+'경기 · '+r.w+'승 '+r.d+'무 '+r.l+'패 · '+r.gf+'득 '+r.ga+'실</small></div><div><strong>'+Math.round(r.w/r.p*100)+'%</strong><i><em style="width:'+Math.round(r.w/r.p*100)+'%"></em></i></div></article>').join("")+'</div>':'<p>11차 적용 이후 완료한 경기의 전술 기록이 여기에 쌓입니다.</p>')+'</section>';
}
function legacyHall(c){const L=window.FIFOSLegacy;if(!L)return "";const v=L.club(c),rows=Object.values(v.players).sort((a,b)=>Number(!!b.inducted)-Number(!!a.inducted)||b.apps-a.apps||b.goals-a.goals);
 return '<section class="career9-panel legacy-panel" aria-label="구단 명예의전당"><header><div><h3>구단 레전드 · 명예의 전당</h3><p>120경기 출전 또는 50골, 또는 75경기 출전 및 리그 우승 1회</p></div><strong>'+rows.filter(p=>p.inducted).length+'명</strong></header><p>구단 통산 기록 · 리그 우승 '+v.honours.length+'회 · 11차부터 누적</p><div class="legacy-tactics">'+(rows.length?rows.slice(0,12).map(p=>'<article><div><b>'+esc(p.name)+'</b><small>'+p.apps+'경기 · '+p.goals+'골 · 리그 우승 '+p.titles+'회</small></div><strong>'+(p.inducted?esc(p.inducted)+' 헌액':Math.min(100,Math.round(p.apps/120*100))+'% 출전 기준')+'</strong></article>').join(""):'<p>아직 누적된 선수 기록이 없습니다.</p>')+'</div></section>';
}
async function legacyInvest(b){const c=state.career,type=b.dataset.legacyInvest,L=window.FIFOSLegacy,fee=L?.cost(c,type);try{if(state.lineupDirty)throw Error("선발 명단을 먼저 저장해 주세요.");if(!fee)return;const ok=await opsDialog("유소년 인프라 투자",num(fee)+" EP를 사용하여 "+(type==="scout"?"스카우터":"훈련 시설")+"를 업그레이드합니다.","투자하기");if(!ok||state.career!==c)return;const next=L.invest(c,type);core.update(careerStorage(),c,next);state.career=next;readSaves();render();el.querySelector('[aria-label="유소년 투자"]')?.scrollIntoView({block:"nearest"});}catch(e){const msg=b.closest(".legacy-panel")?.querySelector(".legacy-message");if(msg)msg.textContent=e.message;}}

function academyPanel(c,t){const A=window.FIFOSCareerDevelopment;if(!A)return "";const saved=A.read(c).intakes[c.season],rows=saved||A.intake(c,t),promoted=rows.filter(p=>p.status==="promoted").length,required=window.FIFOSLegacy?.observation(c)||2;
 return '<section class="career9-panel development-card" aria-label="유소년 아카데미"><header><div><h3>유소년 아카데미</h3><p>'+esc(c.season)+' 시즌 · 승격 '+promoted+' / 3명</p></div><strong>'+rows.length+'명</strong></header><p>시즌마다 신규 유망주를 발굴합니다. 리그 '+required+'경기 동안 관찰한 뒤 1군에 승격할 수 있습니다.</p>'+(!saved?career9Button("intake","","유망주 관찰 시작"):"")+'<div class="career9-academy">'+rows.map(p=>'<article><div class="career9-number"><strong>'+p.overall+'</strong><small>'+esc(p.position)+'</small></div><div><b>'+esc(p.nameKo)+'</b><small>'+p.age+'세 · '+(p.sessions>=required?'잠재력 '+Math.max(p.overall,p.potential-3)+'–'+Math.min(98,p.potential+3):'잠재력 관찰 중')+'</small><small>관찰 '+Math.min(p.sessions,required)+' / '+required+'회</small></div>'+career9Button("promote",p.id,p.status==="promoted"?"1군 승격 완료":"1군 승격",p.status==="promoted"||!saved||p.sessions<required||promoted>=3||t.players.length>=35||c.completedSeason)+'</article>').join("")+'</div><p class="career9-message" role="status" hidden></p></section>';
}
function leadershipPanel(c,t){const A=window.FIFOSCareerDevelopment;if(!A)return "";const d=A.read(c),plan=savedLineup(c,t),l=A.leadership(c,t,plan.ids),all=A.leadership(c,t);
 return '<section class="career9-panel development-card" aria-label="팀 리더십"><header><div><h3>팀 리더십</h3><p>주장 · 부주장 · 전술 조직력</p></div><strong>+'+l.bonus.toFixed(2)+'</strong></header><div class="career9-lead"><span>경기 주장<b>'+esc(l.captain?.nameKo||l.captain?.name||"미지정")+'</b></span><span>부주장<b>'+esc(l.vice?.nameKo||l.vice?.name||"미지정")+'</b></span></div><p>경기 선발 주장과 리더십에 따라 패스 및 수비 조직력 보정이 적용됩니다. 미출전 시 부주장 또는 차순위가 맡습니다.</p><div class="career9-leaders">'+all.ranked.slice(0,6).map(p=>'<article><div><b>'+esc(p.nameKo||p.name)+'</b><small>'+p.age+'세 · 리더십 '+all.score(p)+'</small></div>'+career9Button("captain",p.id,d.leaders.captain===p.id?"주장 지정":"주장",d.leaders.captain===p.id)+career9Button("vice",p.id,d.leaders.vice===p.id?"부주장 지정":"부주장",d.leaders.vice===p.id)+'</article>').join("")+'</div><p class="career9-message" role="status" hidden></p></section>';
}
function growthCurvePanel(c,p){const A=window.FIFOSCareerDevelopment;if(!A)return "";const x=A.curve(c,p),lo=Math.min(...x.series.map(r=>r.overall))-2,hi=Math.max(...x.series.map(r=>r.overall))+2;
 return youthJourney(c,p)+'<section class="career9-panel development-card"><header><div><h3>연령별 성장곡선</h3><p>'+esc(x.ageState)+' · 예상 전성기 '+x.first+'–'+x.last+'세</p></div><strong>'+p.age+'세</strong></header><div class="career9-curve">'+x.series.map(r=>'<div><b>'+r.overall+'</b><i style="height:'+Math.max(12,Math.round((r.overall-lo)/(hi-lo)*85))+'px"></i><small>'+r.age+'세</small></div>').join("")+'</div><p>'+(x.observed?'최근 '+x.sample+'경기 평균 '+x.minutes+'분':'출전 기록 부족 · 경기당 45분 가정')+' · 집중 훈련 참여 '+x.practice+'% · 시즌 '+x.seasonGames+'경기 기준. 추가 성장 PT와 연령 변화의 참고 추세이며 레벨업·강화는 제외됩니다. 실제 배분과 출전에 따라 달라집니다.</p></section>';
}
function agentPanel(c,t){const A=window.FIFOSCareerDevelopment;if(!A)return "";const d=A.read(c),rows=t.players.filter(p=>!ClubDesk.terms(c,p).renewed&&(!c.settledContracts||ClubDesk.terms(c,p).expired)).sort((a,b)=>ClubDesk.terms(c,a).years-ClubDesk.terms(c,b).years||a.id.localeCompare(b.id));
 const activeOffer=p=>{const o=d.agents[p.id];return o?.season===c.season&&["counter","accepted"].includes(o.status)};
 const pending=rows.filter(activeOffer).length;
 return '<details class="career9-panel development-card contract-negotiation" aria-label="에이전트 재계약"'+(pending?' open':'')+'><summary>에이전트 협상<span>'+(pending?'진행 중 '+pending+'명':rows.length+'명')+'</span></summary><p>희망 기간과 연봉을 확인하고 조건을 제안하세요. 계약 확정 시에만 계약금이 차감됩니다.</p><div class="career9-agents">'+(rows.length?rows.map(p=>{const a=A.agentTerms(c,p),o=d.agents[p.id],active=activeOffer(p);
 return '<details class="career9-agent" '+(active?'open':'')+'><summary><b>'+esc(p.nameKo||p.name)+'</b><small>'+a.term.years+'시즌 남음 · '+esc(a.style)+'</small></summary><article><div><small>희망 기간 '+a.preferred+'시즌 · 희망 연봉 '+num(a.demand)+' EP</small><label>기간 <select data-agent-years>'+[1,2,3,4,5].map(n=>'<option '+(n===(active?o.years:a.preferred)?'selected':'')+' value="'+n+'">'+n+'시즌</option>').join("")+'</select></label><label>연봉 (EP) <input data-agent-wage type="number" min="1" max="999999" value="'+(active?o.wage:a.demand)+'"></label></div>'+career9Button("offer",p.id,"조건 제안")+(active?'<div class="career9-counter"><b>'+(o.status==="counter"?"에이전트 역제안":"제안 수락")+'</b><span>'+o.years+'시즌 · '+num(o.wage)+' EP / 시즌 · 계약금 '+num(ClubDesk.fee(o.wage,o.years))+' EP</span>'+career9Button("accept",p.id,"계약 확정")+'</div>':"")+'</article></details>';
 }).join(""):'<p>현재 협상 가능한 선수가 없습니다.</p>')+'</div><p class="career9-message" role="status" hidden></p></details>';
}
function handleCareer9(b){const action=b.dataset.career9;if(!action)return false;const A=window.FIFOSCareerDevelopment;if(!A||state.page!=="dashboard")return true;const c=state.career,t=byClub(c.clubId),id=b.dataset.career9Id;
 try{if(state.lineupDirty)throw Error("선발 명단을 먼저 저장해 주세요.");let next;
 if(action==="intake")next=A.openIntake(c,t);
 else if(action==="promote")next=A.promote(c,t,id);
 else if(action==="captain"||action==="vice"){next=A.appoint(c,t,id,action);next=window.FORZASquadChemistry?.record(c,next,t,id,"leader",action)||next;}
 else if(action==="offer"){const row=b.closest(".career9-agent");next=A.offer(c,t,id,Number(row.querySelector("[data-agent-years]").value),Number(row.querySelector("[data-agent-wage]").value));}
 else if(action==="accept")next=A.accept(c,t,id);else return true;
 const label=b.closest(".career9-panel")?.getAttribute("aria-label");core.update(careerStorage(),c,next);state.career=next;readSaves();render();
 const panel=label&&el.querySelector('.career9-panel[aria-label="'+label+'"]');
 if(panel){
  const row=action==="offer"&&Array.from(panel.querySelectorAll("[data-career9=offer]")).find(button=>button.dataset.career9Id===id)?.closest(".career9-agent");
  (row||panel).scrollIntoView({block:"nearest"});
  if(row)row.querySelector("summary")?.focus({preventScroll:true});
 }
 }catch(e){const msg=b.closest(".career9-panel")?.querySelector(".career9-message");if(msg){msg.hidden=false;msg.textContent=e.message;}}
 return true;
}

function developmentCard(c,t,p){
 const D=window.FIFOSDevelopment,d=D.read(c),own=t.id===c.clubId,focus=d.focus.includes(p.id),tracked=d.shortlist.includes(p.id),a=D.assessment(c,p);
 const action=(kind,label,disabled=false,pressed=null)=>'<button type="button" class="button secondary" data-development-action="'+esc(kind)+'" data-development-team="'+esc(t.id)+'" data-development-player="'+esc(p.id)+'" '+(disabled?'disabled':'')+(pressed===null?'':' aria-pressed="'+pressed+'"')+'>'+esc(label)+'</button>';
 if(own){
  const target=D.potential(p),rating=D.trainingRating(c,p),g=D.growthReport(c,p),rate=g.rate,selected=g.plan,bonus=D.bonus(c,p.id),name=k=>PLAYER_STATS[k]||k;
  const progress=Math.min(100,Math.round(rating/Math.max(target,1)*100)),status=rating>=target?"집중 성장 목표 달성":"출전과 집중 훈련으로 성장";
  const plan=[["off","훈련 해제"],["manual","PT 수동 배분"],...D.planOptions(p).map(k=>[k,name(k)])];
  const history=g.rows.slice().reverse().map(r=>'<div class="growth-history-row"><div><b>'+esc(r.season)+' · '+r.round+'R'+(r.competition==="cup"?" · 컵":r.competition==="loan"?" · 임대":"")+'</b><small>'+r.minutes+'분 · 신뢰 '+r.trust+' · 성장 효율 '+Math.round(r.rate*100)+'%</small></div><div><b>+'+(r.matchPT+r.trainingPT)+' PT</b><small>'+(r.auto?esc(name(r.target))+' +'+r.auto:'훈련 '+r.trainingPT+' PT')+' · OVR '+r.ovr+'</small></div></div>').join("");
  return '<section class="development-card individual-development" aria-label="선수 훈련 계획"><header><div><h3>선수 잠재력 · 개인 훈련</h3><p>'+status+'</p></div><strong class="development-target" data-potential="'+target+'">'+target+'<small> 훈련 목표</small></strong></header><div class="development-meter"><i style="width:'+progress+'%"></i></div><div class="development-facts"><span>성장 OVR <b>'+rating+'</b></span><span>추가 성장 <b>+'+bonus+' PT</b></span></div><div class="dev-personality"><div><small>성격</small><b>'+esc(rate.name)+'</b></div><div><small>감독 신뢰도</small><b>'+rate.trust+'</b></div><div><small>성장 효율</small><b>'+Math.round(rate.rate*100)+'%</b></div></div><p>'+esc(rate.trait)+' · 고유특성 학습률 '+Math.round((rate.traitRate??1)*100)+'% · 신뢰·사기·출전 만족도에 따라 출전 및 훈련 성장 속도가 달라집니다.</p><div class="dev-plan-heading"><h4>훈련 계획</h4><small>'+d.focus.length+' / '+D.FOCUS_LIMIT+'명 · 현재 '+esc(selected==="off"?"미지정":selected==="manual"?"PT 수동 배분":name(selected))+'</small></div><div class="dev-plan-options">'+plan.map(([k,label])=>action("plan:"+k,label,rating>=target&&k!=="off",selected===k)).join("")+'</div><p>능력치 선택 시 해당 훈련으로 새로 획득한 PT만 자동 배분합니다. 기존 보유 PT와 출전 PT는 수동 배분을 유지합니다. 주간 세션은 리그 경기 완료 기준이며 부상·체력 부족 시 쉬어갑니다.</p><div class="dev-credit"><div><small>출전 성장 환산</small><b>'+g.remainder+' / '+g.threshold+'분</b><i style="--credit:'+Math.min(100,g.remainder/g.threshold*100)+'%"></i></div><div><small>훈련 PT 진행</small><b>'+g.practice+'%</b><i style="--credit:'+g.practice+'%"></i></div></div><details class="growth-history"><summary>성장 리포트 <b>'+g.rows.length+'경기</b></summary>'+(history||'<p>다음 경기부터 출전·훈련 성장 기록이 표시됩니다.</p>')+'</details><p class="development-message" role="status" hidden></p></section>'+squadDevelopmentCard(c,t,p)+growthCurvePanel(c,p);
 }
 const pending=a.status==="pending",done=a.status==="complete",known=Number.isFinite(a.low)&&Number.isFinite(a.high),precise=a.stage===2,range=known?a.low+'–'+a.high:"—";
 return '<section class="development-card scout-precision" aria-label="스카우트 보고서"><header><div><h3>스카우트 보고서</h3><p>'+(done?(precise?"정밀 관찰 완료":"1차 관찰 완료"):pending?(precise?"정밀 관찰":"1차 관찰")+' '+a.progress+'/'+a.goal+'경기':'잠재력 미확인 · 관찰 의뢰 필요')+'</p></div><strong class="development-target">'+range+'</strong></header>'+(known?'<div class="dev-personality"><div><small>예상 잠재력 범위</small><b>'+range+'</b></div><div><small>범위 폭</small><b>'+ (a.high-a.low)+'</b></div><div><small>관찰 정밀도</small><b>'+(Number.isFinite(a.confidence)?a.confidence+' / 100':'기존 기록')+'</b></div></div>':'')+'<p>1차 관찰 2경기 · 추가 정밀 관찰 3경기. 정밀도는 추정 범위의 신뢰 지표이며 실제 성장 성공 확률은 아닙니다.</p><div class="development-actions">'+action("shortlist",tracked?"관심 명단 해제":"관심 명단 추가")+action("scout",pending?"관찰 진행 중":done?(a.refine?"정밀 관찰 의뢰":"정밀 보고서 완료"):"스카우팅 의뢰",pending||done&&!a.refine)+'</div><p class="development-message" role="status" hidden></p></section>';
}
function developmentScouting(c){
 const D=window.FIFOSDevelopment,d=D.read(c),reports=Object.values(d.reports),pending=reports.filter(r=>r.status==="pending"),completed=reports.filter(r=>r.status==="complete");

 const discoveries=completed.length&&window.FORZAPlayerValue?.marketDesk(c,reports,marketTeam,(t,p)=>window.FIFOSRoster.quote(c,t,p),transferBudget(c).balance)||"";
 const rows=reports.slice().sort((a,b)=>Number(b.status==="pending")-Number(a.status==="pending")).slice(0,10).map(r=>{
  const t=marketTeam(r.clubId),p=t?.players.find(x=>x.id===r.id),status=r.status==="complete"?(r.stage===2?"정밀 보고서":"관찰 완료"):r.status==="pending"?(r.stage===2?"정밀 관찰 중":"관찰 중"):"확인 불가",value=r.status==="complete"?r.low+"–"+r.high:r.status==="pending"?r.progress+" / "+D.reportGoal(r)+"경기":"—";
  return '<button type="button" data-scout="'+esc(r.clubId)+'" data-pid="'+esc(r.id)+'" class="development-report tm-scout-report" '+(!p?'disabled':'')+'>'+(p?squadPortrait(p):'<span></span>')+'<span class="tm-report-name"><strong>'+esc(r.name)+'</strong><small>'+esc(t?.nameKo||"이전 구단")+' · '+esc(r.position)+(p?' · OVR '+p.overall:'')+'</small></span><span class="tm-report-status"><small>'+status+'</small><b>'+value+'</b>'+(r.status==="pending"?'<i aria-hidden="true" style="--report:'+Math.min(100,r.progress/D.reportGoal(r)*100)+'%"></i>':'')+'</span></button>';
 }).join("");
 return '<section class="development-desk tm-scout-desk" aria-label="스카우팅 센터"><header><div><h2 tabindex="-1">스카우팅 센터</h2><p>선수 상세에서 관찰을 의뢰하면 잠재력을 확인할 수 있습니다.</p></div><button type="button" data-market-scout-back="1">선수 검색으로</button></header><div class="development-kpis"><div><span>관찰 중</span><strong>'+pending.length+' / '+D.SCOUT_LIMIT+'</strong></div><div><span>완료 보고서</span><strong>'+completed.length+'</strong></div><div><span>관심 선수</span><strong data-watch-count>'+d.shortlist.length+'</strong><button type="button" data-market-interest="1">명단 보기</button></div></div>'+(rows?'<div class="development-reports">'+rows+'</div>':'<p class="tm-empty">아직 관찰 중인 선수가 없습니다.</p>')+discoveries+'</section>';
}
function handleDevelopment(b){
 const kind=b.dataset.developmentAction;if(!kind)return false;
 if(state.page!=="dashboard"||!state.career)return true;
 const c=state.career,id=b.dataset.developmentPlayer,D=window.FIFOSDevelopment;
 const inMarket=state.tab==="market"&&b.closest(".record-profile-dialog .scout-precision");
 const t=inMarket?marketTeam(b.dataset.developmentTeam):byClub(b.dataset.developmentTeam);
 try{
  if(!["focus","shortlist","scout"].includes(kind)&&!kind.startsWith("plan:"))return true;
  const next=kind.startsWith("plan:")?D.setPlan(c,t,id,kind.slice(5)):D[kind](c,t,id),dialog=b.closest("dialog.squad-dialog");
  if(inMarket&&(kind==="shortlist"||kind==="scout")){
   const player=t.players.find(p=>p.id===id);
   const card=developmentCard(next,t,player);
   refreshMarketScouting(c,next);
   // Keep the open profile, fee, contract, selected tab and scroll position.
   inMarket.outerHTML=card;
   dialog.querySelector('.scout-precision [data-development-action="'+kind+'"]:enabled')?.focus({preventScroll:true});
   return true;
  }
  core.update(careerStorage(),c,next);state.career=next;readSaves();
  if(dialog?.open)dialog.close();
  render();if(dialog)openRecord(t.id,id);
  if(!dialog&&kind.startsWith("plan:"))el.querySelector(".individual-development")?.scrollIntoView({block:"nearest"});
 }catch(e){
  const msg=b.closest(".development-card")?.querySelector(".development-message");if(msg){msg.hidden=false;msg.textContent=e.message;}
 }
 return true;
}
function scoutSearch(c){
 const opts=seasonLeagues(c).filter(l=>l.teams.some(t=>t.players?.length>=18)).map(l=>'<option value="'+esc(l.id)+'">'+esc(l.nameKo)+'</option>').join("");
 const pos=["GK","CB","LB","RB","LWB","RWB","CDM","CM","CAM","LM","RM","LW","RW","CF","ST"];
 const field=(label,control,extra="")=>'<label class="tm-filter-field '+extra+'"><span>'+label+'</span>'+control+'</label>';
 const range=(name,label)=>'<fieldset><legend>'+label+'</legend><input aria-label="'+label+' 최소" name="'+name+'Min" type="number" min="0" placeholder="최소"> – <input aria-label="'+label+' 최대" name="'+name+'Max" type="number" min="0" placeholder="최대"></fieldset>';
 return '<details class="scout" open><summary>선수 검색 및 필터</summary><form class="scout-query" role="search" aria-label="영입 선수 검색"><div class="tm-workspaces" role="group" aria-label="이적시장 보기"><button type="button" data-market-all="1" aria-pressed="true">전체 선수</button><button type="button" data-market-interest="1" aria-pressed="false">관심 선수</button><button type="button" data-market-scouting="1">스카우팅 센터</button></div>'+
  '<div class="tm-filter-field tm-search-field"><label for="tm-player-query">선수·구단 검색</label><div class="tm-search-control"><input id="tm-player-query" aria-label="선수·구단명" name="query" type="search" placeholder="선수명 또는 구단명" autocomplete="off"><button type="submit" class="button tm-search-submit">검색하기</button></div></div>'+
  field("구단 검색",'<input aria-label="구단명" name="teamQuery" type="search" placeholder="구단명 입력" autocomplete="off">', "tm-team-field")+
  field("포지션",'<select aria-label="포지션" name="pos"><option value="">전체</option>'+pos.map(k=>'<option>'+k+'</option>').join("")+'</select>')+
  field("리그",'<select aria-label="리그" name="league"><option value="">전체</option>'+opts+'</select>')+
  field("검색 대상",'<select aria-label="검색 대상" name="scope"><option value="">전체</option><option value="youth">23세 이하</option><option value="available">영입 가능</option><option value="shortlist">관심 명단</option><option value="scouted">관찰 완료</option></select>')+
  field("정렬",'<select aria-label="정렬" name="order"><option value="ovr" selected>OVR 높은 순</option><option value="fee">이적료 낮은 순</option><option value="age">어린 순</option><option value="potential">잠재력순</option><option value="value">육성지수순</option></select>')+
  '<div class="tm-actions"><button type="button" class="button" data-scout-budget="1" aria-pressed="false">예산 이내</button>'+
  '<button type="button" class="button" data-scout-more="1" aria-controls="tm-limits" aria-expanded="false">상세 검색</button><button type="reset" class="button">초기화</button></div>'+
  '<div id="tm-limits" class="tm-limits" hidden>'+range("age","나이")+range("ovr","OVR")+range("fee","이적료 (EP)")+'</div>'+
  '</form><section class="scout-list"></section></details>'+developmentScouting(c);
}
// Prices and availability belong to the open screen, never to a save or the shared player catalog.
// A new career object (transfer, loan, new round...) or a remounted panel discards this index.
const scoutIndexes=new WeakMap();
function saveMarketEdit(previous,next){
 saveCareerEdit(previous,next);
 const panel=el.querySelector(".menu-market .scout"),index=scoutIndexes.get(panel);
 // Bids, reports and watch buttons do not change club rosters or quotes.
 // Signing a player still remounts the market with a fresh index.
 if(index?.career===previous)index.career=next;
 return panel;
}
function refreshMarketScouting(c,next){
 const panel=saveMarketEdit(c,next);
 if(!panel)return;
 searchPlayers(panel,Number(panel.dataset.page||0));
 const desk=panel.nextElementSibling;
 if(desk?.matches(".development-desk"))desk.outerHTML=developmentScouting(next);
}
function marketTeam(id){
 const index=scoutIndexes.get(el.querySelector(".menu-market .scout"));
 if(index&&index.career===state.career&&index.teams.has(id))return index.teams.get(id);
 return byClub(id);
}
function scoutIndex(panel,c){
 const last=scoutIndexes.get(panel);
 if(last?.career===c&&last.week===c.market?.week&&last.round===c.round&&last.clubId===c.clubId)return last;
 const rows=[],teams=new Map();
 for(const l of seasonLeagues(c)){
  for(const raw of l.teams){
   if(raw.id===c.clubId||!raw.players||raw.players.length<18)continue;
   const t=window.FIFOSRoster.withTeam(c,raw);teams.set(t.id,t);
   for(const p of t.players){
    const q=window.FIFOSRoster.quote(c,t,p);
    if(q)rows.push({p,t,l,fee:q.price,unavailable:q.unavailable});
   }
  }
 }
 rows.sort((a,b)=>b.p.overall-a.p.overall||a.p.id.localeCompare(b.p.id));
 const byLeague=new Map();
 for(const row of rows){
  const id=row.l.id;
  if(!byLeague.has(id))byLeague.set(id,[]);
  byLeague.get(id).push(row);
 }
 const index={career:c,week:c.market?.week,round:c.round,clubId:c.clubId,rows,byLeague,teams};
 scoutIndexes.set(panel,index);
 return index;
}
function searchPlayers(panel,page=0){
 window.ForzaMarketSelect?.sync(panel);
 const c=state.career,v=Object.fromEntries(new FormData(panel.querySelector("form"))),matches=[],D=window.FIFOSDevelopment,dev=D.read(c);
 const limits={};
 for(const k of ["age","ovr","fee"])limits[k]=[Number(v[k+"Min"]||0),Number(v[k+"Max"]||Infinity)];
 const within=(k,n)=>n>=limits[k][0]&&n<=limits[k][1];
 const needle=v.query.trim().toLowerCase(),teamNeedle=(v.teamQuery||"").trim().toLowerCase();
 const legend=window.FIFOSRoster.marketLegend(c,packPlayers||[],rawClub(c.clubId));
 if(legend&&!v.scope&&(!v.league||v.league==="legend-market")&&(!teamNeedle||["레전드 특별 영입","legend"].some(x=>x.includes(teamNeedle)))){
  const p={...legend.player,specialOrigin:"market"};
  if((!v.pos||p.position===v.pos)&&within("ovr",p.overall)&&within("age",p.age)&&within("fee",legend.fee)&&(!needle||[p.nameKo,p.name,"레전드","레전드 특별 영입","legend"].some(x=>x?.toLowerCase().includes(needle))))matches.push({p,t:{id:window.FIFOSRoster.LEGEND_MARKET,nameKo:"레전드 특별 영입"},l:{nameKo:"한정 영입"},fee:legend.fee,legend:true});
 }
 const index=scoutIndex(panel,c);
 const candidates=v.league?(index.byLeague.get(v.league)||[]):index.rows;
 for(const item of candidates){
  const {p,t,fee,unavailable}=item;
  if(teamNeedle&&![t.nameKo,t.name].some(x=>x?.toLowerCase().includes(teamNeedle)))continue;
  if(v.scope==="youth"&&p.age>23||v.scope==="shortlist"&&!dev.shortlist.includes(p.id)||v.scope==="scouted"&&dev.reports[p.id]?.status!=="complete"||v.scope==="available"&&unavailable)continue;
  if(v.pos&&p.position!==v.pos||!within("ovr",p.overall)||!within("age",p.age)||!within("fee",fee))continue;
  if(needle&&![p.nameKo,p.name,t.nameKo,t.name].some(x=>x?.toLowerCase().includes(needle)))continue;
  matches.push(item);
 }
 if(v.order==="value")for(const x of matches)x.valueRank=window.FORZAPlayerValue?.marketRank(x.p,dev.reports[x.p.id])??null;
 if(v.order!=="ovr"||legend)matches.sort((a,b)=>(v.order==="value"?Number(a.valueRank===null)-Number(b.valueRank===null)||Number(!!a.unavailable)-Number(!!b.unavailable)||(b.valueRank??-1)-(a.valueRank??-1)||a.fee-b.fee:v.order==="potential"?(dev.reports[b.p.id]?.high||0)-(dev.reports[a.p.id]?.high||0)||a.p.age-b.p.age:v.order==="fee"?a.fee-b.fee:v.order==="age"?a.p.age-b.p.age:0)||b.p.overall-a.p.overall||a.p.id.localeCompare(b.p.id));
 const pages=Math.max(1,Math.ceil(matches.length/12));
 page=Math.max(0,Math.min(page,pages-1));
 const balance=transferBudget(c).balance;
 const budgetOnly=!v.feeMin&&v.feeMax===String(Math.max(0,balance));
 panel.querySelector("[data-scout-budget]").setAttribute("aria-pressed",String(budgetOnly));
 const active=["age","ovr","fee"].filter(k=>(k!=="fee"||!budgetOnly)&&(v[k+"Min"]||v[k+"Max"])).length;
 panel.querySelector("[data-scout-more]").textContent="상세 검색"+(active?" "+active:"");
 panel.dataset.page=String(page);
 const watchFilter=panel.querySelector("[data-market-interest]");watchFilter.setAttribute("aria-pressed",String(v.scope==="shortlist"));watchFilter.textContent="관심 선수 ("+dev.shortlist.length+")";panel.querySelector("[data-market-all]")?.setAttribute("aria-pressed",String(v.scope!=="shortlist"));
 const count='<div class="tm-result-summary"><div><strong role="status" aria-atomic="true" tabindex="-1">'+(v.scope==="shortlist"?"관심 선수 ":"검색 결과 ")+num(matches.length)+'명</strong><span class="tm-result-range">'+(matches.length?(page*12+1)+'–'+Math.min(matches.length,(page+1)*12)+'명 표시':"")+'</span></div><span>선수 선택 · 상세정보 및 영입</span></div>';
 const controls='<nav aria-label="검색 결과 페이지"><button type="button" data-scout-page="'+(page-1)+'" '+(!page?'disabled':'')+'>이전</button><span class="tm-page-number">'+(page+1)+' / '+pages+'</span><button type="button" data-scout-page="'+(page+1)+'" '+(page+1>=pages?'disabled':'')+'>다음</button></nav>';
 const visible=matches.slice(page*12,page*12+12);
 const key=JSON.stringify([page,v.scope,matches.length,balance,visible.map(x=>[x.p.id,x.fee,dev.shortlist.includes(x.p.id),dev.reports[x.p.id]])]);
 if(index.visible===key)return;
 const results=visible.map(({p,t,l,fee,legend,unavailable})=>
  '<div class="tm-result-row"><button type="button" class="scout-result'+(legend?' scout-legend':'')+'" '+(legend?'data-market-legend="'+esc(p.id)+'"':'data-scout="'+esc(t.id)+'" data-pid="'+esc(p.id)+'"')+'>'+squadPortrait(p,true)+
  '<span class="tm-name"><strong>'+esc(p.nameKo||p.name)+'</strong><small>'+esc(t.nameKo)+' · '+esc(l.nameKo)+'</small><span class="tm-open-label">상세·영입</span></span>'+
  '<span class="tm-pos">'+esc(p.position)+' · '+(legend?"레전드":p.age+"세")+(dev.reports[p.id]?'<small class="development-result-potential">'+(dev.reports[p.id].status==="complete"?"잠재 "+dev.reports[p.id].low+"–"+dev.reports[p.id].high:dev.reports[p.id].status==="pending"?"관찰 중":"확인 불가")+'</small>':"")+'</span><b class="tm-ovr"><small>OVR</small> '+p.overall+'</b>'+
  '<b class="tm-fee" data-budget="'+(unavailable?'blocked':fee>balance?'over':'inside')+'">'+num(fee)+' EP<small>'+(unavailable?'영입 제한':fee>balance?'예산 초과':'예산 이내')+'</small></b></button>'+(legend?'':marketWatchButton(t,p,dev.shortlist.includes(p.id)))+'</div>').join("");
 const list=panel.querySelector(".scout-list");
 const columns='<div class="tm-result-head" aria-hidden="true"><span>선수 · 구단</span><span>포지션 · 나이</span><span>OVR</span><span>이적료</span><span>관심</span></div>';
 list.innerHTML=count+'<div class="tm-grid">'+(results?columns+columns+results:'<p class="tm-empty">'+(v.scope==="shortlist"&&!dev.shortlist.length?"관심 선수가 없습니다. 전체 선수에서 관심 등록을 눌러 추가하세요.":"조건에 맞는 선수가 없습니다. 검색 범위를 넓혀 보세요.")+'</p>')+'</div>'+controls;
 // Text is live. Skip fetching large portrait sheets for transient search results.
 const delay=index.visible===undefined?0:140;
 clearTimeout(index.photoTimer);
 index.visible=key;
 index.photoTimer=setTimeout(()=>{
  if(!list.isConnected||scoutIndexes.get(panel)!==index)return;
  for(const img of list.querySelectorAll("img[data-scout-src]")){
   img.src=img.dataset.scoutSrc;
   img.removeAttribute("data-scout-src");
  }
 },delay);
}
el.addEventListener("toggle",e=>{if(e.target.matches?.("details.scout[open]"))searchPlayers(e.target)},true);
el.addEventListener("input",e=>{if(e.target.closest?.(".scout-query"))searchPlayers(e.target.closest(".scout"))});
el.addEventListener("reset",e=>{
 if(!e.target.matches?.(".scout-query"))return;
 // Native reset restores the inputs after the reset event has finished.
 requestAnimationFrame(()=>{if(e.target.isConnected)searchPlayers(e.target.closest(".scout"));});
});
el.addEventListener("submit",e=>{
 if(!e.target.matches?.(".scout-query"))return;
 e.preventDefault();
 const panel=e.target.closest(".scout");
 if(!panel)return;
 searchPlayers(panel,0);
 const result=panel.querySelector(".tm-result-summary strong");
 result?.focus({preventScroll:true});
 result?.scrollIntoView({block:"nearest",behavior:"instant"});
});
function openMarketLegend(id){
 const c=state.career,api=window.FIFOSRoster,team=rawClub(c.clubId),offer=api.marketLegend(c,packPlayers||[],team);
 if(!offer||offer.player.id!==id){FIFOSDialogs.notice({title:"영입 기회 종료",copy:"다음 이적시장 갱신을 기다려 주세요."});return;}
 const p=offer.player,balance=FIFOSEnhancement.ledger(c).balance,affordable=balance>=offer.fee;
 showPlayerTransaction({player:p,team,destination:byClub(c.clubId),kicker:"LEGEND SIGNING",title:"레전드 특별 영입",successTitle:"레전드 영입 완료",moneyLabel:"이적료 지급",amount:-offer.fee,balance:balance-offer.fee,facts:[["영입 조건","고정 이적료"],["계약 기간","3시즌"],["시즌 연봉",num(ClubDesk.terms(c,p).wage)+" EP"]],copy:affordable?"선수 영입을 확정하면 이적료가 차감되고 예비 명단에 등록됩니다.":"보유 EP가 "+num(offer.fee-balance)+" EP 부족합니다.",successCopy:"레전드 선수가 예비 명단에 등록되었습니다.",action:affordable?"영입 확정":"EP 부족",disabled:!affordable,receipt:()=>({team:byClub(c.clubId),player:byClub(c.clubId).players.find(x=>x.id===id)||p})},()=>{
  if(state.lineupDirty)throw Error("선발 명단의 변경 사항을 먼저 저장하세요.");
  const next=api.signMarketLegend(c,packPlayers||[],team,id,offer.key,offer.fee);
  saveCareerEdit(c,next);transferToSquad(next,id,p.nameKo||p.name,true);return next;
 });
}
function pendingBidRows(c,budget=transferBudget(c)){
 const bids=Object.entries(c.bids||{}).sort((a,b)=>a[1].until-b[1].until).map(([id,o])=>{
  const t=marketTeam(o.seller),p=t?.players.find(q=>q.id===id);
  if(!p)return "";
  return '<div class="deal-line"><strong>'+esc(p.nameKo)+'</strong><span>'+(o.fee===o.amount?"합의 완료":o.final?"최종 제시액":"역제안")+' · '+esc(t.nameKo)+' · '+dealDeadline(o.until-(c.market?.week||0))+'</span><b>'+num(o.fee)+' EP</b><button class="button" data-scout="'+esc(t.id)+'" data-pid="'+esc(id)+'">협상 계속</button></div>';
 }).join("");
 return (bids?'<h3>영입 협상 '+budget.count+'건</h3><p>모두 확정 시 '+num(budget.total)+' EP 지급 · '+(budget.after<0?"부족 ":"잔액 ")+num(Math.abs(budget.after))+' EP</p>'+bids:"");
}
function scouting(c){
 const l=seasonLeagues(c).find(x=>x.id===c.leagueId);
 if(!l)return "";
 const history=(c.signings||[]).slice(-4).reverse().map(x=>'<div class="deal-line"><strong>'+esc(x.player.nameKo)+'</strong><span>'+esc(x.seller===window.FIFOSRoster.LEGEND_MARKET?"레전드 특별":byClub(x.seller)?.nameKo||x.seller)+' 영입 완료</span><b>−'+num(x.fee)+' EP</b></div>').join("");
 const budget=transferBudget(c);
 return '<div class="market-budget"><span>보유 <b>'+num(budget.balance)+' EP</b></span><button type="button" data-tab="finance">구단 재정</button></div>'+scoutSearch(c)+
 '<div class="tm-pending-bids">'+pendingBidRows(c,budget)+'</div>' +(history?'<h3>최근 영입</h3>'+history:"");
}
function marketPanel(c,t,full=false){
 const m=c.market||{},sales=c.sales||[],action=(id,k,label)=>'<button type="button" class="button secondary" data-deal="'+k+'" data-target="'+esc(id)+'">'+label+'</button>';
 const rows=t.players.map(p=>{
  const id=p.id,o=m.offers?.[id],listed=m.list?.[id];
  if(!o&&!full)return "";
  const name='<strong>'+esc(p.nameKo||p.name)+'</strong>';
  if(!o)return '<div class="deal-line">'+name+'<span>'+esc(p.position)+' · OVR '+p.overall+'</span>'+action(id,listed?"unlist":"list",listed?"등록 취소":"이적 명단 등록")+'</div>';
  const club=byClub(o.buyer);
  return '<div class="deal-line bid-live">'+squadPortrait(p)+'<div class="bid-person">'+name+'<small>'+esc(p.position)+' · OVR '+p.overall+'</small></div><span>'+esc(club.nameKo)+' · '+(o.kind==="youth-interest"?"유망주 영입 관심 · ":"") +(o.counter?"인상 요청 거절 · 역제안":o.final?"인상 요청 승인":"영입 제안")+' · '+dealDeadline(o.until-m.week+1)+'</span><b>'+num(o.fee)+' EP</b><div>'+(o.final?"":action(id,"5","+5% 요청")+action(id,"15","+15% 요청"))+action(id,"reject","거절")+action(id,"accept","선수 판매")+'</div></div>';
 });
 const count=Object.keys(m.offers||{}).length;
 if(!full&&!count&&(!sales.length||sales.at(-1)?.week!==m.week))return "";
 const history=sales.slice(-5).reverse().map(x=>'<div class="deal-line"><strong>'+esc(x.player.nameKo||x.player.name)+'</strong><span>'+esc(byClub(x.buyer).nameKo)+' 이적 완료</span><b>+'+num(x.fee)+' EP</b>'+action(x.player.id,"buyer","영입 구단 보기")+'</div>');
 const incoming=t.players.map((p,i)=>({o:m.offers?.[p.id],html:rows[i]})).filter(x=>x.o).sort((a,b)=>a.o.until-b.o.until).map(x=>x.html).join("");
 return '<section class="office-panel market">'+(full?'<h2>이적시장</h2>'+scouting(c):'')+(count||!full?'<h2>받은 이적 제안 '+count+'건</h2>'+incoming:"")+(full?'<details><summary>이적 명단 관리 · '+Object.keys(m.list||{}).length+'명</summary><p>이적 요청, 명단 등록 또는 유망주의 실전 활약에 따라 경기 종료 후 제안이 도착합니다. 금액 협상은 한 번 가능합니다.</p>'+rows.filter((_,i)=>!m.offers?.[t.players[i].id]).join("")+'</details>':"")+(full?history:history.slice(0,1)).join("")+'</section>';
}
function finalScene(f){
 const a=byClub(f.home),b=byClub(f.away);
 return '<button type="button" class="final-scene" aria-label="경기 종료 연출 건너뛰기">'+stadiumPhoto(a,"final-bg",true)+'<span><i>FULL TIME</i><span class="final-teams"><span>'+logo(a,"ft-crest")+esc(a.nameKo)+'</span><b>'+f.homeGoals+' : '+f.awayGoals+'</b><span>'+logo(b,"ft-crest")+esc(b.nameKo)+'</span></span><small>'+esc(cupLabel(f))+' · 경기 종료</small></span></button>';
}
function unrestPanel(s,t){
 const list=t.players.filter(p=>s.unrest?.[p.id]).sort((a,b)=>s.unrest[b.id].level-s.unrest[a.id].level);
 if(!list.length)return "";
 const rows=list.map(p=>{
  const u=s.unrest[p.id],m=window.FIFOSMindset.info(s,p),[title,training,cap]=window.FIFOSOffice.stages[u.level];
  const message=u.level===4?"다른 구단에서 뛰고 싶습니다.":u.reason;
  return '<div class="office-row med-row">'+squadPortrait(p)+'<strong>'+esc(p.nameKo)+'</strong><b class="'+(u.level>=3?"med-out":"")+'">'+title+'</b><span>'+esc(message)+' · '+training+' · 회복 상한 '+cap+' · 경기력 '+(m.effect>0?"+":"")+m.effect+'</span></div>';
 }).join("");
 return '<section class="office-panel med-panel unrest-panel"><div class="office-row"><h2>선수단 불만 '+list.length+'명</h2><button type="button" class="button secondary" data-tab="lineup">출전 명단 조정</button></div>'+rows+'<p>선발 또는 30분 이상 교체 출전으로 관계를 개선할 수 있습니다. 부상과 징계 기간에는 불만이 커지지 않습니다.</p></section>';
}
// Read the current squad only. Never infer a suspension from a future match report.
function squadAlerts(s,t){
 const limit=discipline.YELLOW_LIMIT;
 return t.players.flatMap(p=>{
  const d=s.discipline?.[p.id]||{},fit=Math.round(fitness.value(s.fitness,p.id));
  const out=discipline.blocked(s.discipline,p.id),risk=d.yellows===limit-1&&!d.ban;
  const notes=[];
  if(d.injury)notes.push(discipline.medical(d));
  else if(d.returned)notes.push((d.diagnosis||"부상")+" 회복");
  if(d.ban)notes.push("출전 정지 "+d.ban+"경기 남음");
  if(d.contractExpired)notes.push("재계약 후 출전 가능합니다.");
  if(risk)notes.push("경고 "+d.yellows+"/"+limit+" · 리그 경고 1장 추가 시 1경기 정지");
  if(!out&&fit<65)notes.push("체력 "+fit+" · 휴식 권장");
  if(!notes.length)return [];
  const label=d.contractExpired?"계약 만료":d.ban?"출전 정지":d.injury?"부상 결장":risk?"경고 주의":d.returned?"복귀 가능":"피로 누적";
  return [{p,d,out,risk,fit,label,notes,priority:out?0:risk?1:d.returned?2:3}];
 }).sort((a,b)=>a.priority-b.priority||a.fit-b.fit);
}
function selectionReport(s,t,plan,mode){
 const alerts=squadAlerts(s,t).filter(a=>mode==="news"||a.out||a.d.returned||plan?.ids.includes(a.p.id));
 if(!alerts.length)return "";
 const absent=alerts.filter(a=>a.out).length;
 const title=absent?"결장 "+absent+"명":"확인 "+alerts.length+"명";
 if(mode==="home"){
  const names=alerts.slice(0,2).map(a=>(a.p.nameKo||a.p.name)+" · "+a.label);
  return '<button type="button" class="availability-link" data-tab="news"><span>'+esc(names.join(" / "))+(alerts.length>2?" 외 "+(alerts.length-2)+"명":"")+'</span><b>구단 소식</b></button>';
 }
 const slots=plan?lineup.slots(plan.formation):[];
 const rows=alerts.map(({p,d,out,label,notes})=>{
  const i=plan?.ids.indexOf(p.id)??-1;
  let selection="";
  if(out&&plan){
   const spot=s.injuryReturns?.[p.id];
   const index=spot?.formation===plan.formation&&slots[spot.index]?.position===spot.position?spot.index:
    s.lineup?.formation===plan.formation?s.lineup.ids.indexOf(p.id):-1;
   const starters=plan.ids.map((id,j)=>({player:t.players.find(x=>x.id===id),pos:slots[j]?.position,j}))
    .filter(x=>x.player&&!discipline.blocked(s.discipline,x.player.id)&&(index>=0?x.j===index:x.pos===p.position));
   if(starters.length)selection=starters[0].pos+" 선발 · "+starters.map(x=>x.player.nameKo||x.player.name).join(", ");
  }else if(!out&&plan)selection=i>=0?"선발 · "+slots[i].position:plan.bench?.includes(p.id)?"교체 명단":"예비 명단";
  return '<li class="availability-item'+(out?' is-out':'')+'"><div><b>'+esc(p.nameKo||p.name)+'</b><small>'+esc(p.position)+'</small></div><strong>'+label+'</strong><p>'+notes.map(esc).join(" · ")+'</p>'+(selection?'<p class="availability-xi">'+esc(selection)+'</p>':"")+'</li>';
 }).join("");
 const action=mode==="prematch"?'data-action="prematch-edit"':'data-tab="lineup"';
 return '<section class="availability-report" aria-label="선수 출전 정보"><div class="availability-head"><h2>출전 정보 <span>'+title+'</span></h2><button type="button" '+action+'>선발 명단 수정</button></div><ul>'+rows+'</ul>'+(alerts.some(a=>a.d.ban)?'<p class="availability-rule">컵 경기에서도 출전 정지가 적용됩니다. 남은 징계는 리그 경기 후에만 줄어듭니다.</p>':'')+'</section>';
}
function medicalPanel(s,t){
 const alerts=squadAlerts(s,t);
 if(!alerts.length)return {count:0,html:""};
 let plan;
 try{plan=savedLineup(s,t);}catch{/* Show the reasons even if no valid XI is available. */}
 const health=alerts.filter(a=>a.d.injury||(!a.out&&(a.d.returned||a.fit<65))).length;
 return {health,bans:alerts.filter(a=>a.d.ban).length,risk:alerts.filter(a=>a.risk).length,html:selectionReport(s,t,plan,"news")};
}
function officePanel(s,t){
 const o=s.office||{},a=o.active,p=t.players.find(x=>x.id===a?.id),last=o.history?.[0];
 const player=p||t.players.find(x=>x.id===last?.id);
 const note=a?.status==="promise"?"선발 약속":p?"면담 요청":last?.title||"새 요청 없음";
 const stat=v=>(v>0?"+":"")+v;
 const changes=h=>["사기","감독 신뢰도","출전 만족도"].map((label,i)=>label+" "+stat(h.changes[i])).join(" · ");
 const history=(o.history||[]).map(h=>'<li><b>'+esc(t.players.find(q=>q.id===h.id)?.nameKo||h.id)+' · '+esc(h.title)+'</b><p>'+esc(h.text)+'</p><small>'+changes(h)+'</small></li>').join("");
 const paused=p&&discipline.blocked(s.discipline,p.id);
 const text=!p?(last?.text||"선수들이 면담을 요청하면 이곳에 표시됩니다."):a.status==="promise"?(paused?"부상 또는 징계로 약속이 다음 출전 가능 경기까지 연기됩니다.":"다음 경기 선발 약속 · "+(editorPlan(s,t).ids.includes(p.id)?"현재 선발 명단에 포함":"현재 미선발 · 교체 출전은 인정되지 않습니다.")):(Number.isFinite(a.count)?"최근 "+a.count+"경기 연속 선발에서 빠졌습니다. ":"")+"다음 경기에는 처음부터 뛰고 싶습니다.";
 const actions=p&&a.status==="request"?'<details class="office-talk"><summary>면담하기</summary><p>다음 출전 가능 경기의 킥오프 명단으로 약속을 확인합니다. 리그와 컵 모두 포함됩니다.</p>'+[["promise","다음 경기 선발 약속"],["explain","현재 전술과 역할 설명"],["challenge","훈련에서 경쟁 요청"]].map(([k,v])=>'<button type="button" data-office-choice="'+k+'" data-person="'+esc(p.id)+'">'+v+'</button>').join("")+'</details>':p?'<button type="button" data-tab="lineup">선발 명단 확인</button>':"";
 return '<section class="office-panel"><div class="office-row"><h2>감독실</h2><b>'+esc(note)+'</b>'+(player?squadPortrait(player)+'<strong>'+esc(player.nameKo)+' · '+window.FIFOSMindset.info(s,player).name+'</strong>':"")+'<span>'+esc(text)+'</span>'+actions+'</div>'+(history?'<details class="office-log"><summary>면담 기록 · '+o.history.length+'건</summary><ol>'+history+'</ol></details>':"")+'</section>';
}
// Summarise urgent decisions without moving the match below a long player list.
function deskIssues(c,t){
 const events=[];
 if(c.press?.length)events.push("press"+c.press[0].key);
 const meeting=c.office?.active;
 if(meeting)events.push("talk"+meeting.id+meeting.status+(c.office.history?.[0]?.at||0));
 const entry=c.office?.history?.[0];if(entry)events.push("log"+entry.id+entry.at+entry.title);
 for(const [id,o] of Object.entries(c.market?.offers||{}))events.push("bid"+id+o.until+o.fee+(o.until===c.market.week?"last":""));
 for(const p of t.players){
  const d=c.discipline?.[p.id],u=c.unrest?.[p.id];
  if(d?.ban)events.push(p.id+"ban"+d.ban);
  if(!d?.ban&&d?.yellows===discipline.YELLOW_LIMIT-1)events.push(p.id+"risk"+d.yellows);
  if(d?.injury||d?.returned)events.push(p.id+"med"+d.injury+d.diagnosis);
  else if(Math.round(fitness.value(c.fitness,p.id))<65&&!d?.ban)events.push(p.id+"tired");
  if(u)events.push(p.id+"mood"+u.level);
 }
 if(c.sales?.length)events.push("sold"+c.sales.length);
 if(c.signings?.length)events.push("signed"+c.signings.length);
 if(window.ClubDesk){const review=ClubDesk.contractReview(c,t);if(review.show)events.push("contracts"+c.season+"-"+review.due.length+"-"+review.expired.length);}
 return events;
}
function newsDot(c,t,reading){
 if(!t)return "";
 const ids=deskIssues(c,t),k="fe.news."+c.id;
 let seen=[];
 try{seen=JSON.parse(localStorage.getItem(k)||"[]");if(reading||seen.some(id=>!ids.includes(id)))localStorage.setItem(k,JSON.stringify(reading?ids:seen.filter(id=>ids.includes(id))));}catch{}
 return !reading&&ids.some(x=>!seen.includes(x))?'<i class="desk-dot" aria-label="새 소식"></i>':"";
}
const officeMissionCache=new WeakMap();
const officeMissionLabels={debut:"신규 감독",daily:"7일 미션",season:"시즌 도전"};
function officeMissionData(c){
 const cached=officeMissionCache.get(c);if(cached)return cached;
 const M=window.FIFOSOnboardingMissions,debut=M.status(c),daily=M.dailyStatus(c);
 const seasons=Object.keys(c.seasonChallenges?.records||{}).sort().reverse(),bySeason=new Map(seasons.map(key=>[key,M.seasonRows(c,key)]));
 const available=rows=>rows.filter(m=>m.done&&!m.claimed);
 const groups=[available(debut.rows),available(daily.rows),available([...bySeason].flatMap(([season,rows])=>rows.map(m=>({...m,season}))))];
 if(debut.finalReady&&!debut.finalClaimed)groups[0].push({...M.FINAL,title:"모든 신규 감독 미션 완료"});
 const amount=rows=>rows.reduce((sum,m)=>sum+M.reward(c,m.id).ep,0);
 const data={M,debut,daily,bySeason,groups,ready:groups.map(rows=>rows.length),amounts:groups.map(amount)};
 officeMissionCache.set(c,data);return data;
}
function questClaimAttr(group,m,season){
 return group==="season"?'data-onboard-season="'+esc(m.id)+'" data-mission-season="'+esc(season||m.season)+'"':group==="daily"?'data-onboard-daily="'+esc(m.id)+'"':'data-onboard-claim="'+esc(m.id)+'"';
}
function questCard(c,M,m,group,season){
 const ready=m.done&&!m.claimed,locked=(group==="daily"&&!m.open)||(group==="season"&&m.archived&&!m.done);
 const target=m.target||1,progress=m.done?target:Math.min(target,m.progress||0);
 const status=m.claimed?"수령 완료":ready?"수령 가능":locked?(group==="daily"?"접속 대기":"시즌 종료"):"진행 중";
 const action=m.claimed||locked?'<span class="quest-state-end">'+status+'</span>':ready?'<button type="button" class="om-claim" '+questClaimAttr(group,m,season)+'>보상 받기</button>':'<button type="button" class="om-go" data-tab="'+esc(m.tab)+'">'+esc(m.action||"미션 보기")+'</button>';
 const detail=m.id==="youth"&&!m.done&&m.best?m.detail+" · "+m.best.name+" "+Math.min(5,m.best.played)+"/5경기, "+Math.min(2,m.best.pt)+"/2 PT":m.detail;
 return '<li class="quest-card '+(group==="daily"?"daily-task":"om-row")+(ready?' quest-ready is-done':m.claimed?' quest-paid is-done':locked?' quest-locked':'')+'"><div class="quest-top"><span class="quest-symbol" aria-hidden="true">'+(m.done?'✓':group==="daily"?String(m.day).padStart(2,"0"):'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/></svg>')+'</span><div class="quest-copy"><strong>'+esc(m.title)+'</strong><small>'+esc(detail)+'</small></div><span class="quest-status">'+status+'</span></div><div class="quest-progress"><progress max="'+target+'" value="'+progress+'" aria-label="'+esc(m.title)+' 진행률"></progress><b>'+progress+' / '+target+'</b></div><div class="quest-bottom"><span class="quest-pay"><small>보상</small><b>'+M.label(m)+'</b></span>'+action+'</div></li>';
}
function officeMissionPanel(c,selected,data){
 const {M,debut,daily,bySeason}=data;
 const seasons=[...bySeason.keys()],pending=seasons.find(s=>s!==c.season&&bySeason.get(s).some(m=>m.done&&!m.claimed));
 const season=seasons.includes(state.officeSeason)?state.officeSeason:pending||c.season;
 const rows=selected==="daily"?daily.rows:selected==="season"?bySeason.get(season)||[]:debut.rows;
 const title=officeMissionLabels[selected],done=rows.filter(m=>m.done).length,claimed=rows.filter(m=>m.claimed).length;
 const nav=selected==="season"&&seasons.length>1?'<div class="quest-season-nav" aria-label="시즌 선택">'+seasons.map(s=>'<button type="button" data-onboard-season-select="'+esc(s)+'" aria-pressed="'+(s===season)+'">'+esc(s)+(bySeason.get(s).some(m=>m.done&&!m.claimed)?' · 보상':'')+'</button>').join("")+'</div>':"";
 const summary=selected==="daily"?"누적 접속 "+daily.day+"일":selected==="season"?season+" 시즌":"첫 시즌 도전";
 const final=selected==="debut"?'<footer class="quest-final"><div><small>최종 보상</small><strong>모든 신규 감독 미션 완료</strong></div><b>'+M.label(M.FINAL)+'</b>'+(debut.finalClaimed?'<span>수령 완료</span>':'<button class="om-claim" data-onboard-claim="complete" '+(debut.finalReady?'':'disabled')+'>'+(debut.finalReady?'특별 보상 받기':'전체 수령 후 해제')+'</button>')+'</footer>':"";
 return '<section class="onboarding-missions quest-board" aria-label="'+title+'"><header class="quest-overview"><div><h2>'+title+'</h2><p>'+summary+' · '+claimed+'개 보상 수령</p></div><div class="quest-count"><b>'+done+'</b><span> / '+rows.length+' 달성</span></div><progress value="'+done+'" max="'+Math.max(1,rows.length)+'" aria-label="전체 미션 진행률"></progress></header><div id="office-om-body-'+selected+'">'+nav+'<ul class="quest-grid">'+rows.map(m=>questCard(c,M,m,selected,season)).join("")+'</ul>'+final+'</div></section>';
}
function officeMission(c){
 const data=officeMissionData(c),{ready,amounts}=data,ids=["debut","daily","season"];
 const selected=ids.includes(state.officeMission)?state.officeMission:"debut";
 const tabs=ids.map((id,i)=>'<button type="button" data-office-mission="'+id+'" aria-pressed="'+(selected===id)+'">'+officeMissionLabels[id]+(ready[i]?'<span>'+ready[i]+'</span>':'')+'</button>').join("");
 return '<section class="office-missions experience-office"><header class="quest-hero"><div><small>'+esc(c.season)+' 시즌</small><h1>미션</h1></div><div class="quest-hero-stat"><span>수령 가능한 보상 '+ready.reduce((n,v)=>n+v,0)+'건</span><strong>'+num(amounts.reduce((n,v)=>n+v,0))+' <small>EP</small></strong></div></header><nav class="office-tabs" aria-label="미션 분류">'+tabs+'</nav>'+officeMissionPanel(c,selected,data)+'</section>';
}
// Category navigation and reward claims keep the career shell and sticky navigation mounted.
function refreshMissionBoard(category){
 const popup=officePopup(),board=(popup||el).querySelector(".office-missions"),c=state.career;
 if(!board)return;
 if(!popup&&(!syncedDashboards.has(c)||window.FIFOSOnboardingMissions.visit(c)!==c))return render();
 const panel=board.querySelector(".onboarding-missions");
 if(!category||!panel){board.outerHTML=officeMission(c);return;}
 const markup=officeMissionPanel(c,state.officeMission,officeMissionData(c));
 for(const tab of board.querySelectorAll("[data-office-mission]"))tab.setAttribute("aria-pressed",String(tab===category));
 panel.outerHTML=markup;
}
function officeRewards(c){
 const {M,ready,amounts,groups}=officeMissionData(c),received=Object.entries(c.fmMissionRewards||{}).reverse(),defs=[...M.MISSIONS,...M.DAYS,...M.SEASON,{id:"complete",title:"모든 신규 감독 미션 완료"}],ledger=FIFOSEnhancement.ledger(c);
 const total=M.totals(c).ep,ids=["debut","daily","season"];
 const rows=received.map(([key,value])=>{const parts=key.split("/"),def=defs.find(m=>m.id===parts.at(-1));return '<article class="office-receipt"><div><small>'+esc(officeMissionLabels[parts[0]]||"미션")+(parts[0]==="season"?" · "+esc(parts[1]):"")+'</small><strong>'+esc(def?.title||"미션 보상")+'</strong></div><b>+'+num(value)+' EP</b><span>수령 완료</span></article>';}).join("");
 const claimable=groups.flatMap((rows,i)=>rows.map(m=>'<article class="reward-prize"><span class="reward-token" aria-hidden="true">EP</span><div><small>'+officeMissionLabels[ids[i]]+(m.season?" · "+esc(m.season):"")+'</small><strong>'+esc(m.title||"모든 신규 감독 미션 완료")+'</strong><b>+'+M.label(m)+'</b></div><button type="button" class="om-claim" '+questClaimAttr(ids[i],m)+'>받기</button></article>')).join("");
 return '<section class="office-rewards experience-office"><header class="quest-hero"><div><small>커리어 보상</small><h1>보상 센터</h1></div><div class="quest-hero-stat"><span>보유 EP</span><strong>'+num(ledger.balance)+' <small>EP</small></strong></div></header><section class="reward-vault"><div class="reward-vault-head"><div><h2>수령 대기</h2><p>'+ready.reduce((a,b)=>a+b,0)+'건의 미션 보상</p></div><strong>+'+num(amounts.reduce((a,b)=>a+b,0))+' EP</strong></div><div class="reward-prize-grid">'+(claimable||'<p class="office-empty">받을 수 있는 보상이 없습니다. 미션을 진행해 보세요.</p>')+'</div></section><div class="reward-shortcuts">'+ids.map((key,i)=>'<button type="button" data-office-mission="'+key+'"><span>'+officeMissionLabels[key]+'</span><b>'+ready[i]+'건</b><span aria-hidden="true">›</span></button>').join("")+'</div><details class="reward-history" open><summary><div><strong>수령 내역</strong><small>'+received.length+'건 · 누적 '+num(total)+' EP</small></div></summary><div class="reward-history-list">'+(rows||'<p class="office-empty">아직 수령한 미션 보상이 없습니다.</p>')+'</div></details><button type="button" class="button secondary" data-tab="finance">구단 재정 · 전체 EP 내역</button></section>';
}
// Mission and reward screens are transient tools, not career routes.
function officePopup(){return el.querySelector("dialog.office-popup[open]");}
function syncOfficeBadge(c){
 const count=officeMissionData(c).ready.reduce((a,b)=>a+b,0);
 for(const button of el.querySelectorAll(".career-subnav [data-tab=rewards],.office-popup [data-tab=rewards]")){
  button.querySelector(".office-pending-count")?.remove();
  if(count)button.insertAdjacentHTML("beforeend",'<span class="office-pending-count" aria-label="'+count+'건 수령 가능">'+count+'</span>');
 }
}
async function showOfficePopup(tab,trigger){
 if(state.page!=="dashboard"||!state.career)return;
 let d=officePopup();
 if(!d){
  if(document.querySelector("dialog[open]"))return;
  const c=state.career,route=state.tab,M=window.FIFOSOnboardingMissions;
  let synced=false;
  if(!syncedDashboards.has(c)||M.visit(c)!==c){
   const status=document.createElement("div");status.className="office-sync-status";status.setAttribute("role","status");
   status.textContent=tab==="missions"?"미션을 불러오는 중…":"보상을 불러오는 중…";
   careerLoading=true;
   try{
    el.append(status);await careerPaint();
    if(state.career!==c||state.page!=="dashboard"||state.tab!==route)return;
    const visited=M.visit(c),players=byClub(c.clubId)?.players||[];
    const current=window.FIFOSRoster?.reconcileOffice?.(visited,players)??visited;
    const next=M.syncSeason(current,players);
    if(next!==c){saveCareerEdit(c,next);frameStatus();synced=true;}
    if(players.length)syncedDashboards.add(next);
   }catch(err){opsNote(err.message||"미션 정보를 불러오지 못했습니다.");return;}
   finally{status.remove();careerLoading=false;}
  }
  d=document.createElement("dialog");d.className="office-popup";d._dirty=synced;
  d._scroll={y:window.scrollY,x:window.scrollX};
  d._opener=trigger?.closest(".career-map")?el.querySelector("[data-open-menu]"):trigger;
  d._careerId=state.career.id;d._route=state.tab;
  d.innerHTML='<header class="office-popup-bar"><nav aria-label="미션 및 보상"><button type="button" data-tab="missions">미션</button><button type="button" data-tab="rewards">보상</button></nav><button type="button" data-office-popup-close autofocus aria-label="미션 및 보상 닫기">×</button></header><div class="office-popup-body" tabindex="-1"></div>';
  d.addEventListener("cancel",e=>{e.preventDefault();if(!missionSaving)closeOfficePopup(d);});
  d.addEventListener("click",e=>{if(e.target===d&&!missionSaving){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeOfficePopup(d);}});
  el.querySelector(".career-shell")?.append(d);
  if(!d.isConnected)return;
  paintOfficePopup(d,tab);
  d.showModal();
 }else if(d.dataset.officeTab!==tab)paintOfficePopup(d,tab);
}
function paintOfficePopup(d,tab,keepScroll=false){
 const body=d.querySelector(".office-popup-body"),scroll=keepScroll?body.scrollTop:0,restoreFocus=body.contains(document.activeElement);
 d.dataset.officeTab=tab;d.setAttribute("aria-label",tab==="missions"?"미션":"보상 센터");
 body.className="office-popup-body menu-"+tab;
 body.innerHTML=tab==="missions"?officeMission(state.career):officeRewards(state.career);
 for(const button of d.querySelectorAll(".office-popup-bar [data-tab]"))button.setAttribute("aria-pressed",String(button.dataset.tab===tab));
 syncOfficeBadge(state.career);body.scrollTop=scroll;
 if(restoreFocus)body.focus({preventScroll:true});
}
function closeOfficePopup(d=officePopup(),navigate=false){
 if(!d)return;
 const opener=d._opener,dirty=d._dirty,route=d._route,id=d._careerId;
 const {y,x}=d._scroll;
 d.close();d.remove();
 if(!navigate&&state.page==="dashboard"&&state.career?.id===id&&state.tab===route){
  if(dirty)render();
  const focus=opener?.isConnected?opener:el.querySelector('.career-subnav [data-tab="'+d.dataset.officeTab+'"]')||el.querySelector("[data-open-menu]");
  focus?.focus({preventScroll:true});
  const restore=()=>window.scrollTo({top:y,left:x,behavior:"instant"});
  restore();
  // Native dialog focus restoration can settle on the next frame.
  requestAnimationFrame(()=>{if(state.page==="dashboard"&&state.tab===route&&state.career?.id===id&&!officePopup())restore();});
 }
}
function managerOffice(c,t,l){
 const progress=FIFOSPlayerPacks.managerProgress(c),badge=managerBadge(c),profile=coachAvatar(c.managerProfileId,"coach-avatar office-manager-face");
 return '<section class="office-manager"><header class="office-manager-hero">'+profile+'<div class="office-manager-name"><small>감독 정보</small><h1>'+esc(c.manager)+'</h1><p>'+logo(t,"office-manager-crest",true)+esc(t.nameKo)+' · '+esc(l.nameKo)+'</p>'+(badge?'<span class="office-manager-title">'+esc(badge)+'</span>':'')+'</div><div class="office-manager-level"><small>감독 레벨</small><strong>LV. '+progress.level+'</strong><progress value="'+progress.progress+'" max="'+Math.max(1,progress.required)+'" aria-label="감독 경험치"></progress><span>'+progress.progress+' / '+progress.required+' XP</span></div></header></section>'+FIFOSManagerBook.view(c,t.players,{leagueLogo:id=>leagueLogo(id,"mb-league-mark")});
}
function financePage(c,t,l){
 const F=ClubFinance,p=F.current(c),pay=F.payroll(c,t),deals=F.transfers(c),items=Object.values(c.finances||{}).filter(x=>x.season===c.season).reverse();
 const total=k=>items.reduce((a,r)=>a+r[k],0),signed=p?.upfront||0;
 const stat=(label,v)=>'<div><span>'+label+'</span><b>'+num(v||0)+' EP</b></div>';
 const card=q=>'<article><img src="'+new URL("public/assets/brand/sponsors/"+q.id+".svg",base)+'" alt="'+esc(q.name)+'"><h3>'+esc(q.name)+'<small>'+q.type+' 중심</small></h3>'+
 stat("계약금",q.upfront)+stat("경기당 지원",q.pay)+stat("승리 추가",q.win)+'<p>'+(q.xp?q.xp+'경기마다 감독 경험치 +1':q.gate?'홈 관중 1천 명당 '+q.gate+' EP':'')+'</p>'+
 (p?'<strong>이번 시즌 계약 중</strong>':'<button class="button primary" data-partner="'+q.id+'">계약하기</button>')+'</article>';
 const ix=state.partnerType||0;
 const scale=F.offerScale(c),pool=F.offers(c).filter(q=>q.type===F.types[ix]);
 const ledger=FIFOSEnhancement.ledger(c),balance=ledger.balance,budget=transferBudget(c);
 const expenses=[["선수 영입",c.signings,"fee"],["재계약 및 FA 계약금",c.contractPayments,"cost"],["선수 급여",Object.values(c.finances||{}),"wages"],...(ledger.history.length?[["이전 강화 비용",ledger.history,"cost"]]:[])]
  .map(([name,rows,key])=>stat(name,-(rows||[]).reduce((n,row)=>n+row[key],0))).join("");
 const exposure=budget.count?'<section class="pending-bids"><h2>영입 협상 '+budget.count+'건</h2>'+stat("협상 중인 이적료",budget.total)+stat(budget.after<0?"모두 확정 시 부족액":"모두 확정 후 잔액",Math.abs(budget.after))+'<p>계약을 확정할 때만 이적료가 차감됩니다. 연봉은 별도입니다.</p><button class="button secondary" data-tab="market">이적시장</button></section>':"";
 return '<div class="fin"><header class="office-section-title"><h1>구단 재정</h1><small>'+esc(c.season)+' 시즌</small></header><div class="fin-summary">'+stat("보유 EP",balance)+stat("시즌 연봉",pay.annual)+stat("다음 리그 경기 급여",pay.due)+stat("리그 경기당 중계료",F.distribution(seasonLeagues(c).find(q=>q.id===l.id),c.clubId))+'</div>'+
 exposure+'<details class="office-book"><summary>시즌 수지 및 급여<b>상세 내역</b></summary><div class="fin-grid"><section><h2>시즌 경기 수지</h2>'+stat("경기 보상",total("base"))+stat("중계권 수입",total("tv"))+stat("홈 입장료",total("gate"))+stat("스폰서 계약금 및 지원",signed+total("sponsor"))+stat("지급한 급여",-total("wages"))+stat("경기·스폰서 순수입",signed+total("base")+total("gate")+total("tv")+total("sponsor")-total("wages"))+
 '</section><section><h2>시즌 이적 및 계약</h2>'+stat("선수 매각",deals.sold)+stat("선수 영입",-deals.bought)+stat("재계약 및 FA 계약금",-deals.contracts)+stat("이적·계약 순수입",deals.net)+(deals.partial?'<p>시즌 정보가 없는 이전 계약금은 이 표에서 제외했습니다. 보유 EP에는 이미 반영되어 있습니다.</p>':'')+
 '</section><section><h2>남은 리그 급여</h2>'+stat("현재 선수단 기준 · "+pay.remaining+"경기",pay.projected)+'<p>선수팩 출신을 포함한 등록 선수의 연봉을 리그 경기마다 나누어 지급합니다. 컵 경기에는 급여가 차감되지 않습니다.</p><button class="button secondary" data-tab="contracts">선수 계약 확인</button></section></div></details>'+
 (p?'<div class="office-signed"><h2>메인 스폰서</h2>'+card(p)+'</div>':c.completedSeason?'<p>새 시즌부터 스폰서와 계약할 수 있습니다.</p>':'<h2>메인 스폰서 선택</h2><p>시즌 종료까지 한 곳과 계약합니다. 계약금은 즉시 지급되고 지원은 다음 경기부터 적용됩니다.</p><div class="sponsor-terms"><strong>'+esc(l.nameKo)+' · 감독 LV. '+scale.level+'</strong><span>기본 계약 조건 대비 <b>'+scale.multiplier.toFixed(2)+'배</b></span></div>')+
 (p||c.completedSeason?'':'<div class="fin-filter">'+F.types.map((k,i)=>'<button class="button '+(i===ix?'primary':'secondary')+'" aria-pressed="'+(i===ix)+'" data-partner-type="'+i+'">'+k+'</button>').join("")+'</div><div class="fin-options">'+pool.map(card).join("")+'</div>')+
 '<details class="fin-history"><summary>커리어 누적 EP 내역</summary><section>'+stat("시작 EP 포함 총수입",ledger.total)+stat("총지출",-ledger.spent)+stat("보유 EP",balance)+'<h3>누적 지출 상세</h3>'+expenses+stat("히든 스킬 재추첨",-FIFOSEnhancement.hiddenRerollSpent(c))+stat("EP 상점",-(window.FIFOSPlayerPacks?.purchaseSpent(c)||0))+'</section></details>'+
 '<h2>경기별 정산</h2>'+(items.length?items.map(r=>'<details><summary>'+esc(byClub(r.opponent)?.nameKo||r.opponent)+' · '+(r.cup?'컵':r.round+'R')+' · '+(r.home?'홈':'원정')+'<b>'+num(r.base+r.tv+r.sponsor+r.gate-r.wages)+' EP</b></summary>'+financeLine(r)+'</details>').join(""):'<p>다음 경기 종료 후 정산 내역이 표시됩니다.</p>')+'</div>';
}
function financeLine(r){
 return r?'<div class="fin-line">경기 +'+r.base+' · 중계 +'+r.tv+(r.home?' · 관중 '+num(r.attendance)+'명 · 입장료 +'+r.gate:'')+' · 스폰서 +'+r.sponsor+' · 급여 −'+r.wages+' EP'+(r.xp?' · 감독 경험치 +1':'')+'</div>':'';
}
function contractQuote(rows,years,balance,bulk=false){
 const q=ClubDesk.estimate(rows,years,balance);
 if(!rows.length)return "선수를 선택하면 희망 연봉 기준으로 계약금을 계산합니다.";
 if(q.invalid)return q.reason;
 return (bulk?rows.length+"명 · "+years+"시즌 · 희망 연봉 기준 · ":"")+"계약금 "+num(q.total)+" EP · "+(q.after<0?"부족 ":"계약 후 잔액 ")+num(Math.abs(q.after))+" EP · 시즌 연봉 "+(q.delta>0?"+":"")+num(q.delta)+" EP 변동"+(q.reason&&q.after>=0?" · "+q.reason:"");
}
function refreshContracts(panel,row){
 const balance=Number(panel.dataset.balance);
 if(row){
  const button=row.querySelector("[data-renew]");if(!button)return;
  const years=Number(row.querySelector("select").value),offer=Number(row.querySelector("input").value);
  const rows=[{offer,wage:Number(row.dataset.wage),demand:Number(row.dataset.demand)}];
  const q=ClubDesk.estimate(rows,years,balance);
  row.querySelector("output").textContent=contractQuote(rows,years,balance);
  row.querySelector("output").classList.toggle("over",!!q.reason);
  button.disabled=!!q.reason;
  return;
 }
 const rows=Array.from(panel.querySelectorAll("[data-renew-id]:checked"),x=>({offer:Number(x.dataset.demand),demand:Number(x.dataset.demand),wage:Number(x.dataset.wage)}));
 const years=Number(panel.querySelector(".ops-years").value),q=ClubDesk.estimate(rows,years,balance);
 const out=panel.querySelector(".bulk-quote");
 out.textContent=contractQuote(rows,years,balance,true);
 out.classList.toggle("over",rows.length>0&&!!q.reason);
 panel.querySelector('[data-bulk="renew"]').disabled=!!q.reason;
}
function filterContracts(panel){
 const query=panel.querySelector("[data-contract-search]").value.trim().toLowerCase();
 const due=panel.querySelector("[data-only-due]").checked;
 let count=0;
 for(const row of panel.querySelectorAll(".ops-contract")){
  const input=row.querySelector("[data-renew-id]");
  row.hidden=(due&&input?.dataset.due!=="true")||!row.dataset.lookup.includes(query);
  if(row.hidden&&input)input.checked=false;
  if(!row.hidden)count++;
 }
 panel.querySelector(".contract-count").textContent=count?count+"명":"검색 결과 없음";
 for(const b of panel.querySelectorAll('[data-bulk="all"],[data-bulk="due"]')){
  b.disabled=!panel.querySelector('.ops-contract:not([hidden]) [data-renew-id]'+(b.dataset.bulk==="due"?'[data-due="true"]':''));
 }
 panel.querySelector('[data-bulk="all"]').textContent=query||due?"검색 결과 선택":"전체 선택";
 refreshContracts(panel);
}
el.addEventListener("input",e=>{
 const panel=e.target.closest?.(".desk-contract");
 if(panel&&e.target.matches("[data-contract-search],[data-only-due]"))return filterContracts(panel);
 if(panel)refreshContracts(panel,e.target.closest(".desk-row"));
});
function contractReviewBanner(c,t,force=false){
 if(!window.ClubDesk)return "";
 const r=ClubDesk.contractReview(c,t);
 if(!force&&!r.show)return "";
 const summary=[r.due.length?"만료 예정 "+r.due.length+"명":"",r.expired.length?"계약 만료 "+r.expired.length+"명 · 출전 불가":""].filter(Boolean).join(" · ")||"이번 시즌 선수 계약을 점검하세요.";
 return '<section class="contract-review-banner" role="status"><div><strong>'+(r.expired.length?"계약 만료 선수 확인":"선수 계약 점검")+'</strong><p>'+esc(summary)+'</p></div><button type="button" class="button secondary" data-tab="contracts">계약 관리</button></section>';
}
function contractPanel(c,t){
 if(!window.ClubDesk)return "";
 const rows=t.players.map(p=>[p,ClubDesk.terms(c,p)]).filter(x=>x[1]).sort((a,b)=>a[1].years-b[1].years);
 const total=rows.reduce((v,[,x])=>v+(x.expired?0:x.wage),0);
 const expired=rows.filter(([,x])=>x.expired),expiring=c.settledContracts?[]:rows.filter(([,x])=>x.years===1&&!x.renewed);
 const free=c.freeAgents||[],balance=FIFOSEnhancement.ledger(c).balance;
 return '<section class="desk-contract" data-balance="'+balance+'"><header class="office-section-title"><h2>선수 계약</h2><small>'+esc(c.season)+' 시즌</small></header><div class="contract-stats"><span>보유 EP<b>'+num(balance)+'</b></span><span>시즌 연봉 합계<b>'+num(total)+' EP</b></span><span>만료 예정<b>'+expiring.length+'명</b></span><span>만료 · 출전 불가<b>'+expired.length+'명</b></span></div><p>계약금은 계약 시 연봉의 60~140%가 차감됩니다. 연봉은 리그 경기마다 나눠 지급합니다.</p>'+agentPanel(c,t)+
  (c.completedSeason&&!c.settledContracts?'<button class="button primary" data-settle-contracts="1">시즌 계약 정산</button>':'')+
  (free.length?'<h3>자유계약 선수</h3>'+free.map(p=>'<div class="desk-row"><strong>'+esc(p.nameKo)+'</strong><span>'+esc(p.position)+' · OVR '+p.overall+' · 연봉 '+num(ClubDesk.terms(c,p).demand)+' EP</span><button class="button secondary" data-free-agent="'+esc(p.id)+'" '+(balance<ClubDesk.fee(ClubDesk.terms(c,p).demand,2)?"disabled":"")+'>'+(balance<ClubDesk.fee(ClubDesk.terms(c,p).demand,2)?num(ClubDesk.fee(ClubDesk.terms(c,p).demand,2)-balance)+" EP 부족":"2시즌 계약 · 계약금 "+num(ClubDesk.fee(ClubDesk.terms(c,p).demand,2))+" EP")+'</button></div>').join(""):"")+
  (c.settledContracts&&!expired.length?'<p>이번 시즌 계약 정산이 끝났습니다. 새 시즌부터 재계약할 수 있습니다.</p>':' <div class="contract-tools"><input type="search" data-contract-search aria-label="계약 선수 검색" placeholder="선수명 또는 포지션"><label class="office-toggle"><input type="checkbox" data-only-due><span>만료 · 예정만</span></label><span class="contract-count" role="status">'+rows.length+'명</span></div><div class="ops-bulk"><button type="button" data-bulk="all">전체 선택</button><button type="button" data-bulk="due">만료자 선택</button><button type="button" data-bulk="none">해제</button><select class="ops-years" aria-label="일괄 계약 기간">'+[1,2,3,4,5].map(n=>'<option value="'+n+'" '+(n===3?'selected':'')+'>'+n+'시즌</option>').join("")+'</select><button class="button primary" data-bulk="renew" disabled>선택 재계약</button><output class="bulk-quote" aria-live="polite">'+contractQuote([],3,balance)+'</output></div>')+
  rows.map(([p,x])=>'<div class="ops-contract" data-contract-state="'+(x.expired?"expired":x.renewed?"renewed":x.years===1?"due":"active")+'" data-lookup="'+esc([p.nameKo,p.name,p.position].filter(Boolean).join(" ").toLowerCase())+'">'+((c.settledContracts&&!x.expired)||x.renewed?'<span></span>':'<input type="checkbox" aria-label="'+esc(p.nameKo)+' 선택" data-due="'+(x.years<=1)+'" data-wage="'+x.wage+'" data-demand="'+x.demand+'" data-renew-id="'+esc(p.id)+'">')+'<details><summary'+((c.settledContracts&&!x.expired)||x.renewed?' tabindex="-1" aria-disabled="true"':'')+'><strong>'+squadPortrait(p)+esc(p.nameKo)+'</strong><span>'+esc(p.position)+' · '+(x.expired?'계약 만료':x.years+'시즌')+'</span><b>연봉 '+num(x.wage)+' EP</b><span>'+(x.expired?"출전 불가":c.settledContracts?"정산 완료":x.renewed?"계약 완료":x.years===1?"만료 예정":"재계약")+'</span></summary>'+((c.settledContracts&&!x.expired)||x.renewed?"":'<div class="desk-row renew-row" data-wage="'+x.wage+'" data-demand="'+x.demand+'"><span>희망 연봉 '+num(x.demand)+' EP</span><label>계약 기간 <select>'+[1,2,3,4,5].map(n=>'<option value="'+n+'" '+(n===3?"selected":"")+'>'+n+'시즌</option>').join("")+'</select></label><label>연봉 (EP) <input type="number" min="1" value="'+x.demand+'"></label><output aria-live="polite" class="'+(balance<x.demand?"over":"")+'">'+contractQuote([{...x,offer:x.demand}],3,balance)+'</output><button class="button primary" data-renew="'+esc(p.id)+'" '+(balance<x.demand?"disabled":"")+'>재계약 제안</button></div>')+'</details></div>').join("")+'</section>';
}
function pressPanel(c,t){
 const [h]=c.press||[];
 if(!h)return '<section class="news-empty"><h2>첫 경기 소식을 기다리고 있습니다.</h2><p>경기를 마치면 이곳에서 경기 보도와 감독 기자회견을 확인할 수 있습니다.</p><button type="button" class="button secondary" data-tab="match">경기 준비</button></section>';
 const opponent=byClub(h.opponent),name=opponent?.nameKo||h.opponent;
 const outcome=h.r>0?"승리":h.r<0?"패배":"무승부",tone=h.r>0?"win":h.r<0?"loss":"draw";
 const quote=h.r>0?'승리를 이끈 선수들에게 어떤 말을 전하고 싶으신가요?':h.r<0?'패배에 실망한 팬들에게 한마디 부탁드립니다.':'승부를 가르지 못한 오늘 경기, 어떻게 평가하시나요?';
 const qa=h.qa||{label:"경기 총평",context:name+"전",question:quote,options:LeaguePress.answers};
 const options=Array.isArray(qa.options)&&qa.options.length?qa.options:LeaguePress.answers;
 const signed=n=>n>0?"+"+n:String(n),toneFor=n=>n<0?"pr-down":n>0?"pr-up":"pr-neutral";
 const effect=(m,f)=>'<span class="pr-effects"><span>선수단 사기 <b class="'+toneFor(m)+'">'+signed(m)+'</b></span><span>팬 지지율 <b class="'+toneFor(f)+'">'+signed(f)+'%p</b></span></span>';
 const replies=options.map(([a,m,f],i)=>'<button type="button" aria-pressed="false" data-answer-choice="'+i+'" data-support="'+f+'" data-report="'+esc(h.key)+'"><span class="news-reply-index">'+String.fromCharCode(65+i)+'</span><strong>'+esc(a)+'</strong>'+effect(m,f)+'</button>').join("");
 const replied=h.reply!=null,selected=options[h.reply];
 const left=h.home?t:opponent,right=h.home?opponent:t,leftName=h.home?t?.nameKo:name,rightName=h.home?name:t?.nameKo;
 const leftScore=h.home?h.goals:h.against,rightScore=h.home?h.against:h.goals;
 const team=(club,label)=>'<div class="news-score-team">'+(club?logo(club,"news-score-crest"):"")+'<strong>'+esc(label||"구단")+'</strong></div>';
 return '<section class="press-board news-match-card"><div class="news-match-head"><div class="news-match-meta"><span>'+esc(h.cup?"컵 경기":h.round+"라운드")+' · '+(h.home?"홈":"원정")+'</span><span class="news-outcome '+tone+'">'+outcome+(h.pens?' · 승부차기':'')+'</span></div><div class="news-scoreboard">'+team(left,leftName)+'<div class="news-score"><strong>'+esc(leftScore)+' <i>:</i> '+esc(rightScore)+'</strong><span>경기 종료</span></div>'+team(right,rightName)+'</div><p>'+esc(h.story||name+"전 "+outcome)+'</p></div>'+
 '<article class="pr-interview"><header><strong>감독 기자회견</strong><span>'+esc(qa.label)+'</span>'+(qa.context&&qa.context!==h.goals+"–"+h.against?'<b>'+esc(qa.context)+'</b>':'')+'<em class="news-interview-state '+(replied?'done':'pending')+'">'+(replied?'답변 완료':'답변 필요')+'</em></header><h3>'+esc(qa.question)+'</h3>'+
 (!replied?'<div class="press-choices">'+replies+'</div><div class="press-submit"><span role="status">답변을 선택한 뒤 확정해 주세요.</span><button type="button" data-press="" disabled data-report="'+esc(h.key)+'">답변 확정</button></div>':'<div class="press-response"><div><strong>선택한 답변</strong><p>“'+esc(selected?.[0]||"이전 답변")+'”</p></div>'+(selected?effect(selected[1],h.fanDelta??selected[2]):'')+'</div>')+'</article></section>';
}
function newsSupport(c){
 const h=c.press?.[0],fans=Math.max(0,Math.min(100,Number(c.fans??60)||0)),delta=h?.fanDelta;
 const sentiment=fans>=75?"팬들의 지지를 받고 있습니다.":fans<45?"팬들의 신뢰 회복이 필요합니다.":"팬들은 다음 경기 결과를 기대하고 있습니다.";
 return '<section class="news-side-card"><div class="news-card-heading"><h2>팬 지지율</h2>'+(Number.isFinite(delta)?'<span class="'+(delta<0?'pr-down':delta>0?'pr-up':'pr-neutral')+'">'+(delta>0?'+':'')+delta+'%p</span>':'')+'</div><div class="news-support-value">'+fans+'<span>%</span></div><div class="news-support-track" role="meter" aria-label="팬 지지율" aria-valuenow="'+fans+'" aria-valuemin="0" aria-valuemax="100"><span style="width:'+fans+'%"></span></div><p>'+sentiment+'</p><small>팬 지지율은 홈 관중 수에 영향을 줍니다.</small></section>';
}
function newsArchive(c){
 const old=(c.press||[]).slice(1);
 const report=x=>{
  const club=byClub(x.opponent),name=club?.nameKo||x.opponent,tone=x.r>0?"win":x.r<0?"loss":"draw",result=x.r>0?"승":x.r<0?"패":"무";
  const response=(x.qa?.options||LeaguePress.answers)[x.reply]?.[0];
  return '<details class="news-archive-row"><summary><span class="news-result-dot '+tone+'">'+result+'</span>'+(club?logo(club,"news-archive-crest"):"")+'<span class="news-archive-name"><b>'+esc(name)+'</b><small>'+esc(x.cup?"컵 경기":x.round+"R")+' · '+(x.home?"홈":"원정")+'</small></span><strong>'+esc(x.goals)+' : '+esc(x.against)+'</strong></summary><div class="news-archive-body">'+(x.story?'<p>'+esc(x.story)+'</p>':'')+(x.qa?.question?'<p><b>Q.</b> '+esc(x.qa.question)+'</p>':'')+(response?'<p><b>A.</b> '+esc(response)+'</p>':'')+'<small>당시 팬 지지율 '+esc(x.fans??"—")+'%</small></div></details>';
 };
 return '<section class="news-side-card news-archive"><div class="news-card-heading"><h2>지난 경기 보도</h2><span>'+old.length+'건</span></div>'+(old.length?old.slice(0,5).map(report).join("")+(old.length>5?'<details class="news-archive-more"><summary>이전 경기 '+(old.length-5)+'건 더 보기</summary>'+old.slice(5).map(report).join("")+'</details>':''):'<p>아직 이전 경기 보도가 없습니다.</p>')+'</section>';
}
function newsTransfers(c){
 const deals=(c.leagueDeals||[]).slice().reverse();
 const card=d=>'<article class="news-transfer-row"><div class="news-transfer-player">'+playerPortrait(d.player)+'<div><strong>'+esc(d.player.nameKo||d.player.name)+'</strong><small>'+esc(d.player.position)+' · OVR '+esc(d.player.overall)+'</small></div></div><div class="news-transfer-route">'+bookLabel(d.seller)+'<span aria-hidden="true">→</span>'+bookLabel(d.buyer)+'</div><div class="news-transfer-fee"><strong>'+num(d.fee)+' EP</strong><small>'+esc(d.round)+'R'+(d.strategy?' · '+esc(d.strategy):'')+(Number.isFinite(d.gain)?' · 선발 OVR +'+d.gain:'')+'</small></div></article>';
 return '<section class="news-side-card news-transfers"><div class="news-card-heading"><h2>리그 이적 소식</h2><span>'+deals.length+'건</span></div>'+(deals.length?'<div class="news-transfer-list">'+deals.slice(0,6).map(card).join("")+'</div>'+(deals.length>6?'<details class="news-archive-more"><summary>이전 이적 '+(deals.length-6)+'건 더 보기</summary>'+deals.slice(6).map(card).join("")+'</details>':''):'<p>아직 기록된 리그 이적 소식이 없습니다.</p>')+'</section>';
}
function newsPage(c,t){
 const due=deskIssues(c,t).some(id=>id.startsWith("contracts"))?t.players.filter(p=>{const x=ClubDesk.terms(c,p);return x.expired||x.years===1&&!x.renewed}):[];
 const feed=homeInbox(c,t)||"";
 const archive=[...(c.signings||[]).slice(-3).reverse().map(s=>[s,"영입"]),...(c.sales||[]).slice(-3).reverse().map(s=>[s,"매각"])];
 const contracts=due.length?'<section class="news-side-card news-contract-alert"><div class="news-card-heading"><h2>계약 점검 대상</h2><span>'+due.length+'명</span></div><p>'+due.map(p=>esc(p.nameKo)).join(" · ")+'</p><button type="button" class="button secondary" data-tab="contracts">계약 관리</button></section>':"";
 return '<div class="desk-news career-hub news-editorial"><header class="news-top"><div><h1>구단 소식</h1><small>'+esc(t.nameKo||t.name)+' · '+esc(c.season)+' 시즌</small></div></header><div class="news-layout"><div class="news-main">'+pressPanel(c,t)+(feed?'<div class="news-issues">'+feed+'</div>':'')+'</div><aside class="news-rail">'+newsSupport(c)+contracts+newsArchive(c)+'</aside></div>'+newsTransfers(c)+
 (archive.length?'<section class="news-side-card"><div class="news-card-heading"><h2>우리 구단 최근 이적</h2></div><div class="news-transfer-list">'+archive.map(([x,k])=>'<article class="news-own-transfer"><div class="news-transfer-player">'+playerPortrait(x.player)+'<div><strong>'+esc(x.player.nameKo||x.player.name)+'</strong><small>'+esc(x.player.position||"")+'</small></div></div><span class="news-outcome '+(k==="영입"?"win":"draw")+'">'+k+'</span><strong>'+num(x.fee)+' EP</strong></article>').join("")+'</div></section>':'')+'</div>';
}
function homeInbox(s,t){
 const offers=Object.values(s.market?.offers||{}),sale=s.sales?.at(-1);
 const meeting=s.office?.active,person=meeting&&t.players.find(p=>p.id===meeting.id);
 const medical=medicalPanel(s,t),unrest=unrestPanel(s,t),market=marketPanel(s,t);
 const notes=[];
 if(person)notes.push((person.nameKo||person.name)+" · "+(meeting.status==="promise"?"선발 약속":"면담 요청"));
 if(offers.length){
  const left=Math.min(...offers.map(o=>o.until-s.market.week+1));
  notes.push("이적 제안 "+offers.length+"건"+(left===1?" · 이번 경기 후 마감":""));
 }else if(market&&sale)notes.push("이적 완료");
 if(medical.health)notes.push("의무실 "+medical.health+"명");
 if(medical.bans)notes.push("출전 정지 "+medical.bans+"명");
 if(medical.risk)notes.push("경고 주의 "+medical.risk+"명");
 if(unrest)notes.push("불만 "+t.players.filter(p=>s.unrest?.[p.id]).length+"명");
 if(!notes.length&&s.office?.history?.length)notes.push(s.office.history[0].title||"면담 기록");
 if(!notes.length)return "";
 const open=" open";
 return '<details class="hub-inbox"'+open+'><summary><strong>주요 이슈</strong><span>'+notes.map(n=>'<span>'+esc(n)+'</span>').join("")+'</span></summary>'+
  market+((person||s.office?.history?.length)?officePanel(s,t):"")+'<div class="news-health">'+medical.html+unrest+'</div></details>';
}
function setQuickHelp(box,mode){
 if(!box)return;
 box.dataset.help=mode;
 box.querySelector(".fe-quick-info").setAttribute("aria-expanded",String(mode!=="closed"));
}
el.addEventListener("pointerover",e=>{
 const box=e.target.closest(".fe-quick");
 if(box&&e.pointerType==="mouse"&&!box.contains(e.relatedTarget)&&box.dataset.help!=="pinned")setQuickHelp(box,"hover");
});
el.addEventListener("pointerout",e=>{
 const box=e.target.closest(".fe-quick");
 if(box?.dataset.help==="hover"&&!box.contains(e.relatedTarget))setQuickHelp(box,"closed");
});
el.addEventListener("click",e=>{
 const box=e.target.closest(".fe-quick-info")?.closest(".fe-quick");
 if(box)setQuickHelp(box,box.dataset.help==="pinned"?"closed":"pinned");
});
el.addEventListener("focusin",e=>{
 if(e.target.matches(".fe-quick button:focus-visible"))setQuickHelp(e.target.closest(".fe-quick"),"keyboard");
});
el.addEventListener("focusout",e=>{
 const box=e.target.closest(".fe-quick");
 if(box&&!box.contains(e.relatedTarget))setQuickHelp(box,"closed");
});
document.addEventListener?.("pointerdown",e=>{
 const box=document.querySelector(".fe-quick");
 if(box&&!box.contains(e.target))setQuickHelp(box,"closed");
});
document.addEventListener?.("keydown",e=>{
 if(e.key==="Escape")setQuickHelp(document.querySelector(".fe-quick"),"closed");
});
function quickLeft(s){return [1,2].includes(s.quickLeft)?s.quickLeft:0}
function quickButton(s,f){
 const restricted=Boolean(f.cup||f.competition),n=quickLeft(s);
 const label=restricted?"사용 불가":n+"/2";
 const title=restricted?"퀵매치 사용 불가":"빠른 결과 확인 · 남은 횟수 "+n+"회";
 const description=restricted?"컵·플레이오프 등 대회 경기는 직접 진행해야 합니다. 퀵매치 횟수는 차감되지 않습니다.":"정규 리그에서만 사용할 수 있습니다. 한 경기를 직접 마치면 남은 횟수가 2회로 채워집니다.";
 return '<div class="fe-quick"'+(restricted?' data-restricted="true"':'')+'><button type="button" class="button secondary" data-action="quick-sim" aria-describedby="quick-rule" '+(restricted?'aria-label="퀵매치 사용 불가 · 직접 경기 전용" ':'')+(restricted||state.lineupDirty||!n?'disabled':'')+'>퀵매치<b>'+label+'</b></button><button type="button" class="fe-quick-info" aria-expanded="false" aria-label="퀵매치 이용 안내" aria-describedby="quick-rule"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="10" cy="10" r="8"/><path d="M10 14V9M10 7V5.5"/></svg></button><span role="tooltip" id="quick-rule"><strong>'+title+'</strong>'+description+'</span></div>';
}
function divisionInfo(s,id){
 if(id?.startsWith("LEG-"))return "레전더리 구단";
 const l=seasonLeagues(s).find(x=>x.teams.some(t=>t.id===id));
 if(!l)return "순위 미집계";
 const row=window.FIFOSWorldSeason.table(s,l,s.completedSeason).find(r=>r.id===id);
 return l.id.slice(3)+"부 · "+(row?.p?row.rank+"위":"개막 전");
}
function seasonVerdict(s){
 const W=window.FIFOSWorldSeason,l=seasonLeagues(s).find(x=>x.id===s.leagueId),rows=W.table(s,l,true),r=rows.find(x=>x.id===s.clubId);
 const f=W.promotion(s,leagues)?.matches.find(m=>[m.home,m.away].includes(s.clubId)),rules=comp.leagueRules(l.id),tier=Number(l.id.slice(3));
 let title="리그 잔류",next=tier,detail="";
 if(f){
  const up=f.away===s.clubId,won=f.winner===s.clubId;
  title=!f.winner?(up?"승격":"잔류")+" 플레이오프 진출":up?(won?"승격 확정":"승격 실패"):(won?"잔류 확정":"강등 확정");
  if(f.winner===f.away)next+=up?-1:1;
  detail=esc(rawClub(f.home)?.nameKo)+"　"+cupScore(f)+"　"+esc(rawClub(f.away)?.nameKo);
 }else if(r.rank<=rules.automatic){title=r.rank===1?"리그 우승 · 자동 승격":"자동 승격 확정";next--}
 else if(r.rank>rows.length-rules.relegation){title="자동 강등 확정";next++}
 else if(r.rank===1)title="리그 우승";
 else if(rules.automatic)title="승격 실패 · 리그 잔류";
 const ticket=tier===1&&r.rank<=8?(r.rank<=4?"CEC":"CONF"):null;
 return {champion:r.rank===1,promoted:next<tier,nextLeague:l.id.slice(0,3)+next,record:r,ticket,title,detail,rank:tier+"부 "+r.rank+"위 · 승점 "+r.points,target:f&&!f.winner?"단판 승부 · 무승부 시 승부차기":"다음 시즌 "+next+"부 리그"+(ticket?" · "+comp.EU[ticket].nameKo+" 진출":"")};
}
function seasonPanel(s,v=seasonVerdict(s)){
 const r=v.record;
 const label=v.champion?"CHAMPIONS":v.promoted?"PROMOTED":"";
 return (label?'<strong class="league-winner">'+label+'</strong>':'')+'<div class="fe-verdict"><small>'+esc(s.season)+' · '+v.rank+'</small><h2>'+v.title+'</h2><div class="season-record"><span>'+r.w+'승 '+r.d+'무 '+r.l+'패</span><span>'+r.gf+'득점 '+r.ga+'실점</span></div>'+(v.detail?'<div>'+v.detail+'</div>':'')+'<b>'+v.target+'</b></div>';
}
function seasonRewardReceipt(){return "";}
function promotionRoute(from,to){
 if(!from||!to||from===to||from.slice(0,3)!==to.slice(0,3)||Number(to.slice(3))>=Number(from.slice(3))||!core.NAMES[from]||!core.NAMES[to])return "";
 const side=(id,dest)=>'<div class="promotion-league'+(dest?' is-destination':'')+'"><small class="promotion-tier">'+(dest?'승격 · ':'이전 · ')+esc(id.slice(3))+'부</small>'+leagueLogo(id,"promotion-mark")+'<span>'+esc(campaignLabel(id))+'</span></div>';
 return '<div class="promotion-route" role="group" aria-label="'+esc(campaignLabel(from)+"에서 "+campaignLabel(to)+" 승격 확정")+'" data-from="'+esc(from)+'" data-to="'+esc(to)+'">'+side(from,false)+'<span class="promotion-direction" aria-hidden="true">→</span>'+side(to,true)+'</div>';
}
function seasonPodium(league,own,verdict,record){
 if(!own)return '<p class="stage-empty">이 시즌의 구단 순위 기록이 없습니다.</p>';
 const club=rawClub(own.id),won=own.rank===1;
 const picture=won?honourPhoto("champion-ground"):stadiumPhoto(club,"champion-ground",true).replace('loading="lazy"','loading="eager"');
 const stats=[["승점",own.points],["승",own.w],["무",own.d],["패",own.l]].filter(([,v])=>Number.isFinite(v));
 const goals=[own.gf,own.ga].every(Number.isFinite)?own.gf+"득점　"+own.ga+"실점":"";
 const archived=record.ownLeague?FIFOSWorldSeason.seasonRecord(record,own.id):null;
 const promoted=verdict?.promoted||archived?.up;
 const destination=promoted?(archived?.next||verdict?.nextLeague||league.slice(0,3)+(Number(league.slice(3))-1)):null;
 const title=verdict?.title||archived?.title||(won?"리그 우승":"시즌 종료");
 const playoff=archived?.playoff;
 const detail=verdict?.detail||(playoff?esc(rawClub(playoff.home)?.nameKo||playoff.home)+"　"+cupScore(playoff)+"　"+esc(rawClub(playoff.away)?.nameKo||playoff.away):"");
 const target=verdict?.target||(record.newLeague?"다음 시즌 "+campaignLabel(record.newLeague):"");
 return `<div class="season-podium" data-won="${won}" data-promoted="${!!promoted}">
  <div class="champion-scene${won?" champion-cinema":""}" style="--silk:${esc(clubColor(club))}">
   ${picture}
   <div class="champion-plinth" aria-hidden="true">
    ${won?honourTrophy(league,club,"champion-trophy"):logo(club,"season-emblem",true)}
   </div>
   <div class="champion-copy">
    ${won?'<div class="champion-label" lang="en">CHAMPIONS</div>'+logo(club,"champion-emblem",true):'<div class="season-rank">'+(promoted?'<span class="promotion-title" lang="en">PROMOTED</span>':'리그 '+esc(own.rank)+'위')+'</div>'}
    <h3>${esc(club?.nameKo||own.id)}</h3>
    ${promoted?promotionRoute(league,destination):""}
    <dl>${stats.map(([key,n])=>'<div><dt>'+key+'</dt><dd>'+n+'</dd></div>').join("")}</dl>
    ${goals?'<p>'+goals+'</p>':""}
   </div>
  </div>
  <div class="podium-outcome"><div><strong>${promoted?"리그 "+esc(own.rank)+"위 · ":""}${esc(title)}</strong>
   ${detail?'<span>'+detail+'</span>':""}${target?'<span>'+esc(target)+'</span>':""}</div>
   ${goalVerdict(record,own)}
  </div>
 </div>`;
}
function seasonCeremony(s,past=null,afterMatch=false){
 if(document.querySelector(".season-stage[open]"))return;
 const league=past?.ownLeague||s.leagueId,season=past?.season||s.season;
 const table=past?past.tables?.[league]:FIFOSWorldSeason.table(s,careerLeague(s),true);
 const own=table?.find(r=>r.id===s.clubId),champion=own?.rank===1?own:null;
 const snapshot=past||seasonStats.podium(seasonStats.summarize(s,careerLeague(s)));
 const name=id=>esc(rawClub(id)?.nameKo||id);

 const verdict=!past&&own?seasonVerdict(s):null;
 const final=seasonPodium(league,own,verdict,past||s)+seasonRewardReceipt(s,season,true);
 const seasonReward=FIFOSPlayerPacks.seasonRewards(s).find(r=>r.season===season);
 const rewardTotal=false?'<span class="stage-prize-total"><span class="fe-ticket-art fe-ticket-icon" aria-hidden="true"></span><b>티켓 '+num(seasonReward.tickets)+'장 · 팩 '+num(FIFOSPlayerPacks.packQuantity(seasonReward))+'개</b></span>':"";
 const units={"득점왕":"골","도움왕":"도움","골든 글러브":"경기 무실점","최다 MOM":"회"};
 const prizes=(snapshot.awards||[]).map(a=>{
  const mvp=a.label==="올해의 선수";
  const winners=a.players.map(p=>{
   const score=Number.isFinite(p.value)?(units[a.label]?p.value+units[a.label]:"평점 "+p.value.toFixed(2)):"";
   return '<div'+(p.teamId===s.clubId?' class="stage-own"':'')+'>'+logo(rawClub(p.teamId),"stage-mark")+'<span><strong>'+esc(p.name)+'</strong><small>'+name(p.teamId)+'</small></span><b>'+esc(score)+'</b></div>';
  }).join("");
  return '<article><h3>'+(mvp?"시즌 MVP":esc(a.label))+(a.players.length>1?' · 공동 '+a.players.length+'명':'')+'</h3>'+(winners||'<p>선정 기준을 충족한 선수가 없습니다.</p>')+'</article>';
 }).join("");
 const xi=snapshot.bestXI?.length?awardXIFormation(snapshot.bestXI,s.clubId,false,s):"";
 const pages=[[champion?"우승 구단":"시즌 결과",final],["개인상",prizes?'<div class="stage-list">'+prizes+'</div>':'<p class="stage-empty">정규 리그 평점 기록이 부족해 수상자를 확정할 수 없습니다.</p>']];
 if(xi)pages.push(["베스트 11",xi]);
 else if(prizes)pages[1][1]+='<p class="stage-note">이 시즌에는 베스트 11 기록이 저장되지 않았습니다.</p>';
 const d=document.createElement("dialog");
 d.className="season-stage";d.setAttribute("aria-labelledby","season-stage-title");
 d.innerHTML='<header>'+leagueLogo(league,"podium-league")+'<div><h2 id="season-stage-title">시즌 시상식</h2><small>'+esc(season)+' · '+esc(campaignLabel(league))+'</small></div>'+rewardTotal+'<button type="button" aria-label="시상식 닫기" data-exit>×</button></header><nav aria-label="시상 순서">'+pages.map(([label],i)=>'<button type="button" data-step="'+i+'">'+label+'</button>').join("")+'</nav><div class="stage-body" tabindex="0"></div><footer><button type="button" data-back>이전</button><button type="button" data-forward></button></footer>';
 const body=d.querySelector(".stage-body"),back=d.querySelector("[data-back]"),forward=d.querySelector("[data-forward]");
 let page=0;
 function show(i){
  page=i;d.classList.toggle("stage-xi-view",pages[i][0]==="베스트 11");body.innerHTML=pages[i][1];body.scrollTop=0;
  d.querySelectorAll("[data-step]").forEach((btn,n)=>btn.setAttribute("aria-pressed",String(n===i)));
  back.hidden=i===0;back.disabled=i===0;
  forward.textContent=pages[i+1]?pages[i+1][0]+" 보기":afterMatch?"시즌 결산 보기":"닫기";
 }
 d.querySelectorAll("[data-step]").forEach((btn,i)=>btn.onclick=()=>show(i));
 d.querySelector("[data-exit]").onclick=()=>d.close();
 back.onclick=()=>show(page-1);
 forward.onclick=()=>{
  if(page<pages.length-1)return show(page+1);
  d.close();
  if(afterMatch&&state.career===s){state.tab="world";state.worldSeason=null;render()}
 };
 // This modal is outside #game-app; keep the usual portrait fallback here too.
 d.addEventListener("error",e=>{
  const img=e.target;
  if(img.classList?.contains("squad-sprite")||img.closest?.(".pack-face")){
   img.hidden=true;img.closest(".squad-portrait")?.classList.add("portrait-missing");
  }else if(img.classList?.contains("award-xi-crest"))img.hidden=true;
 },true);
 d.onclose=()=>d.remove();show(0);document.body.append(d);d.showModal();
}
function careerNotice(s,finished){
 const f=nextExtra(s),end=s.completedSeason&&(!finished?.cup||finished.competition==="PO"||!f);
 if(!f)return end?seasonCeremony(s,null,true):undefined;
 const d=document.createElement("dialog");
 d.className="fe-notice";d.setAttribute("aria-label","경기 및 시즌 안내");
 const side=team=>'<div>'+logo(rawClub(team),"fe-emblem",true)+'<small>'+(team===s.clubId?"내 구단":"상대 구단")+'</small><b>'+esc(rawClub(team)?.nameKo||team)+'</b><span>'+divisionInfo(s,team)+'</span></div>';
 d.innerHTML='<div class="fe-show">'+(end?seasonPanel(s):"")+'<small>'+esc(cupLabel(f))+'</small><div class="fe-duel">'+side(f.home)+'<em>VS</em>'+side(f.away)+'</div><button class="button">경기 준비로</button></div>';
 el.append(d);d.onclose=()=>d.remove();d.querySelector("button").onclick=()=>{d.close();state.tab="match";render()};d.showModal();
}
function seasonGoalLabel(n){return n===1?"리그 우승":n+"위 이내"}
function goalVerdict(record,own){
 const goal=record.seasonGoal;
 if(!goal||goal.season!==record.season||!Number.isInteger(goal.target)||!Number.isInteger(goal.prediction)||!own)return "";
 return '<p class="launch-verdict">목표 '+(own.rank<=goal.target?"달성":"미달성")+' · '+seasonGoalLabel(goal.target)+'<br><span>예상 '+goal.prediction+'위 · 최종 '+esc(own.rank)+'위</span></p>';
}
function openingMove(s){
 const last=s.seasonHistory?.at(-1),from=last?.ownLeague,to=s.leagueId;
 if(!from||last.newLeague!==to)return {place:"첫 시즌",from:null,ticket:""};
 const place=from===to?"잔류":Number(from.slice(3))>Number(to.slice(3))?"승격":"강등";
 const ticket=["CEC","CONF"].find(k=>last.europe?.[k]?.includes(s.clubId));
 return {place,from,ticket:ticket?comp.EU[ticket].nameKo+" 진출":""};
}
function openingNight(s){
 if(state.career!==s||state.page!=="dashboard"||document.querySelector("dialog[open]"))return;
 const l=careerLeague(s),W=FIFOSWorldSeason,{prediction,goals,recommended,opener,editable}=W.seasonOutlook(s,l);
 if(!editable)return;
 const {place,from,ticket}=openingMove(s),club=rawClub(s.clubId);
 const team=id=>'<div>'+logo(rawClub(id),"launch-crest",true)+'<strong>'+esc(rawClub(id)?.nameKo||id)+'</strong><small>'+(id===s.clubId?"내 구단 · ":"")+(id===opener.home?"홈":"원정")+'</small></div>';
 const d=document.createElement("dialog");
 d.className="league-launch";d.setAttribute("aria-labelledby","launch-heading");
 const selected=s.seasonGoal?.target||recommended;
 d.innerHTML='<section><header><small>'+esc(s.season)+' 시즌 개막'+(from&&from!==l.id?"":" · "+place)+'</small><h2 id="launch-heading">'+esc(l.nameKo)+'</h2>'+
 (from&&from!==l.id?(place==="승격"?promotionRoute(from,l.id):'<p>'+esc(campaignLabel(from))+'에서 '+place+'</p>'):'')+(ticket?'<p>'+esc(ticket)+'</p>':'')+
 '<div class="launch-pair">'+team(opener.home)+'<span>VS</span>'+team(opener.away)+'</div><p>1라운드 · '+esc(rawClub(opener.home)?.stadium?.nameKo||"리그 개막전")+'</p></header>'+
 '<div class="launch-plan"><div><strong>'+esc(club?.nameKo||s.clubId)+'</strong><b>예상 '+prediction+'위</b></div><p>선발 11명 평균 능력치 기준 · '+l.teams.length+'개 구단</p>'+
 '<fieldset><legend>이번 시즌 목표</legend>'+goals.map(n=>'<label><input type="radio" name="league-target" value="'+n+'" '+(n===selected?'checked':'')+'><span>'+seasonGoalLabel(n)+(n===recommended?' <small>추천</small>':'')+'</span></label>').join("")+'</fieldset>'+
 '<p role="status">리그 첫 경기 전까지 홈에서 변경할 수 있습니다.</p></div></section><footer><button type="button" data-dismiss>닫기</button><button type="button" data-save-goal>목표 저장</button></footer>';
 d.querySelector("[data-dismiss]").onclick=()=>d.close();
 d.onclose=()=>d.remove();
 d.querySelector("[data-save-goal]").onclick=()=>{
  try{
   if(state.career!==s||state.page!=="dashboard")throw Error("현재 커리어를 다시 확인해 주세요.");
   const next=W.setSeasonGoal(s,l,Number(d.querySelector("input:checked").value));
   core.update(careerStorage(),s,next);state.career=next;readSaves();d.close();render();
  }catch(error){d.querySelector('[role="status"]').textContent=error.message}
 };
 document.body.append(d);d.showModal();
}
function seasonOpening(s,l,t,own){
 const goal=s.seasonGoal?.season===s.season?s.seasonGoal:null;
 const first=s.round===1&&!s.completedSeason&&!own?.p;
 if(!first&&!goal)return "";
 const {place,ticket}=openingMove(s);
 const title=goal?"목표 · "+seasonGoalLabel(goal.target):s.season+" 시즌 개막";
 const detail=first?[place,goal?"예상 "+goal.prediction+"위":"개막전과 예상 순위 확인",ticket].filter(Boolean).join(" · "):s.completedSeason?(own.rank<=goal.target?"달성":"미달성")+" · 최종 "+own.rank+"위":"현재 "+own.rank+"위 · 예상 "+goal.prediction+"위";
 return '<section class="season-opening launch-strip"><strong>'+esc(title)+'</strong><span>'+esc(detail)+'</span>'+(first?'<div class="launch-actions"><button type="button" data-tab="squad">등록 선수 '+t.players.length+'명</button><button type="button" data-opening-night>'+(goal?"목표 변경":"시즌 목표 설정")+'</button></div>':'<button type="button" data-tab="world">리그 순위</button>')+'</section>';
}
function careerHome(s,l,t,fixtures,next,current,guide=""){
 const rows=s.completedSeason?window.FIFOSWorldSeason.table(s,l,true):comp.standings(l.teams.map(x=>x.id),s.fixtures),own=rows.find(x=>x.id===t.id);
 const played=fixtures.filter(match.played),last=played.at(-1),fit=current.ids.length?Math.round(current.ids.reduce((sum,id)=>sum+fitness.value(s.fitness,id),0)/current.ids.length):0;
 const unavailable=t.players.filter(p=>discipline.blocked(s.discipline,p.id)).length,style=match.TACTICS[state.tactic]?.name||"균형";
 const sharedRank=own?.p&&rows.some(r=>r!==own&&r.rank===own.rank),place=own?.p?(sharedRank?"공동 ":"")+own.rank+"위":"—";
 const title=!next?"시즌 결산":!played.length?(s.seasonHistory?.length?"개막전":"첫 경기"):"다음 경기";
 const link=(tab,label)=>'<button type="button" class="focus-link" data-tab="'+tab+'">'+label+'<span aria-hidden="true">›</span></button>';
 // The previous score belongs to the previous fixture, never the upcoming opponent.
 const lastResult=last?(()=>{
  const home=last.home===t.id,op=byClub(home?last.away:last.home),ours=home?last.homeGoals:last.awayGoals,theirs=home?last.awayGoals:last.homeGoals;
  const result=ours>theirs?"win":ours===theirs?"draw":"loss";
  return '<button type="button" class="focus-last-result" data-report="'+last.round+'" aria-label="직전 경기 '+esc(op?.nameKo||"상대 구단")+' '+(home?"홈":"원정")+' '+ours+' 대 '+theirs+' 결과 보기"><span><small>직전 경기 · '+last.round+'R · '+(home?"홈":"원정")+'</small><strong>'+esc(op?.nameKo||"상대 구단")+'</strong></span>'+logo(op,"focus-result-crest")+'<b>'+ours+' : '+theirs+'</b><span class="focus-result '+result+'">'+({win:"승",draw:"무",loss:"패"})[result]+'</span></button>';
 })():'<p class="focus-empty">시즌 첫 경기 전</p>';
 const start=state.lineupDirty?firstMatchAction(button("전술 저장하기","lineup-tab","button primary"),"save",firstMatchGuideActive(s)&&!guide):
  next?.cup&&!playableCup(next)?'<span class="focus-match-pending">상대 선수 명단 준비 중</span>':
  firstMatchAction(button("경기 시작","simulate","button primary"),"start",firstMatchGuideActive(s)&&!guide);
 const matchHero=next?'<section class="focus-match dash-card match-prep" aria-labelledby="focus-match-title"><div class="competition-head"><h1 id="focus-match-title">'+title+'</h1>'+link("match","경기 준비")+'</div>'+
  matchPrepFixture(s,l,next,{rows,start})+(state.error?'<p class="error" role="alert">'+esc(state.error)+'</p>':"")+'</section>':
  '<section class="focus-season-end hub-panel"><h1 id="focus-match-title">'+title+'</h1>'+homeSeasonSummary(s,l,t,own,fixtures,rows.length,sharedRank)+(state.error?'<p class="error" role="alert">'+esc(state.error)+'</p>':"")+'</section>';
 const coachAdvice=guide?"":window.FIFOSCoachAdvice?.view(s,t,current,rows,next,assistantPortrait(s))||"";
 const expired=window.ClubDesk?.contractReview(s,t)?.expired?.length||0;
 const urgent=!coachAdvice&&(expired?{title:"계약 만료 "+expired+"명",copy:"출전할 수 없는 선수의 계약을 확인하세요.",tab:"contracts",label:"계약 관리"}:
  next&&state.lineupDirty?{title:"선발 명단 변경 중",copy:"변경한 명단을 저장해야 경기할 수 있습니다.",tab:"lineup",label:"선발 명단"}:
  next&&unavailable?{title:"출전 불가 "+unavailable+"명",copy:"부상·출전 정지 선수의 선발 배치를 확인하세요.",tab:"lineup",label:"선발 점검"}:
  next&&fit<80?{title:"선발 평균 체력 "+fit,copy:"체력이 낮은 선수를 교체하거나 회복 훈련을 해 주세요.",tab:"training",label:"훈련 관리"}:null);
 const issue=urgent?'<aside class="focus-alert" aria-label="수석 코치 조언"><div><small>수석 코치</small><strong>'+urgent.title+'</strong><p>'+urgent.copy+'</p></div>'+link(urgent.tab,urgent.label)+'</aside>':"";
 const currentRank='<section class="focus-summary" aria-label="시즌 진행 및 최근 결과"><header><h2>시즌 진행</h2>'+link("standings","리그 순위")+'</header><div class="focus-season-progress"><div class="focus-number"><small>리그 순위</small><strong>'+place+'</strong></div><div><small>승점</small><b>'+(own?.points??0)+'</b></div><div><small>경기</small><b>'+played.length+' / '+fixtures.length+'</b></div><div><small>승 · 무 · 패</small><b>'+(own?.w??0)+' · '+(own?.d??0)+' · '+(own?.l??0)+'</b></div></div><progress class="focus-progress" max="'+Math.max(1,fixtures.length)+'" value="'+played.length+'" aria-label="정규 리그 진행도"></progress>'+lastResult+'</section>';
 const readiness='<section class="focus-summary" aria-label="출전 준비"><header><h2>출전 준비</h2>'+link("lineup","전술 · 선발")+'</header><div class="focus-readiness"><div class="focus-number"><small>선발 평균 체력</small><strong class="'+(fit<80?"focus-warning":"")+'">'+fit+'<small> / 100</small></strong></div><div><small>출전 불가</small><b class="'+(unavailable?"focus-warning":"")+'">'+unavailable+'명</b></div><div><small>포메이션</small><b>'+esc(current.formation)+'</b></div><div><small>팀 전술</small><b>'+esc(style)+'</b></div></div><div class="focus-readiness-links">'+link("squad","선수단 "+t.players.length+"명")+link("training","훈련 관리")+'</div></section>';
 // Keep every existing mission, reward and career feature reachable without mounting
 // several expanded task cards above the next match. The existing mission modal
 // still owns each claim and the true save data/receipts are untouched.
 const M=window.FIFOSOnboardingMissions,missionStatus=M?.status?.(s),daily=M?.dailyStatus?.(s),seasonKeys=Object.keys(s.seasonChallenges?.records||{}),pending=(missionStatus?.rows||[]).filter(x=>x.done&&!x.claimed).length+(missionStatus?.finalReady&&!missionStatus?.finalClaimed?1:0)+(daily?.rows||[]).filter(x=>x.done&&!x.claimed).length+seasonKeys.reduce((n,k)=>n+(M?.seasonRows?.(s,k)||[]).filter(x=>x.done&&!x.claimed).length,0);
 const seasonPlan=window.FIFOSSeasonPlan?.view(s,l,t,seasonLeagues(s),rows)||"";
 const missions=(M?.view?.(s,true)||"")+(M?.dailyView?.(s,true)||"")+(M?.seasonView?.(s,true)||"");
 const detailsOpen=el.querySelector(".focus-objectives")?.open?" open":"";
 const objectives='<details class="focus-details focus-objectives"'+detailsOpen+'><summary><span>시즌 목표 · 미션 및 보상</span>'+(pending?'<b class="focus-pending">보상 '+pending+'개</b>':"")+'</summary><div class="focus-details-body">'+seasonPlan+seasonOpening(s,l,t,own)+missions+(seasonPlan?"":window.FIFOSManagerBook?.mini(s)||"")+'</div></details>';
 const budget=transferBudget(s),pay=window.ClubFinance?.payroll(s,t),terms=t.players.map(p=>window.ClubDesk?.terms(s,p)).filter(Boolean);
 const expiring=s.settledContracts?0:terms.filter(x=>x.years===1&&!x.renewed&&!x.expired).length;
 const ownIndex=rows.indexOf(own),snapshot=rows.filter((r,i)=>i<3||r.id===t.id||(ownIndex>=0&&Math.abs(i-ownIndex)===1));
 const leagueCard='<section class="focus-summary s8-table" aria-label="리그 순위"><header><h2>리그 순위</h2>'+link("standings","전체 순위")+'</header><div class="s8-table-head"><span>순위</span><span>구단</span><span>경기</span><span>승점</span></div>'+snapshot.map((r,i)=>{const club=l.teams.find(x=>x.id===r.id);return '<div class="s8-table-row'+(r.id===t.id?' is-own':'')+'"><b>'+esc(r.rank??rows.indexOf(r)+1)+'</b><span>'+logo(club,"s8-crest")+'<strong>'+esc(club?.nameKo||club?.name||r.id)+'</strong></span><span>'+num(r.p||0)+'</span><b>'+num(r.points||0)+'</b></div>';}).join("")+'</section>';
 const office='<section class="focus-summary s8-office" aria-label="구단 운영"><header><h2>구단 운영</h2>'+link("club","구단 정보")+'</header><div class="s8-office-grid"><div class="s8-office-block"><div class="s8-office-head"><h3>재정</h3>'+link("finance","재정 관리")+'</div><small>사용 가능 이적 예산</small><strong>'+num(budget.after)+' <small>EP</small></strong><dl><div><dt>보유 EP</dt><dd>'+num(budget.balance)+'</dd></div><div><dt>다음 리그 경기 급여</dt><dd>'+num(pay?.due||0)+' EP</dd></div></dl></div><div class="s8-office-block"><div class="s8-office-head"><h3>선수 계약</h3>'+link("contracts","계약 관리")+'</div><small>시즌 연봉 총액</small><strong>'+num(pay?.annual||0)+' <small>EP</small></strong><dl><div><dt>만료 예정</dt><dd class="'+(expiring?'focus-warning':'')+'">'+expiring+'명</dd></div><div><dt>만료 · 출전 불가</dt><dd class="'+(expired?'focus-warning':'')+'">'+expired+'명</dd></div></dl></div></div></section>';
 const journey=journeyPanel(s,l,t),race=legacyRace(s,l,t),contract=contractReviewBanner(s,t),journeyState=window.FIFOSJourney?.read(s);
 const offerCount=journeyState?.offers?.filter(o=>o.season===s.season&&o.expires>=s.round).length||0;
 const extrasOpen=journeyState?.fired||el.querySelector(".focus-career-extra")?.open?" open":"";
 const extras=journey||race||contract?'<details class="focus-details focus-career-extra"'+extrasOpen+'><summary><span>감독 커리어 · 구단 운영</span>'+(journeyState?.fired?'<b class="focus-warning">경질 · 새 구단 부임 필요</b>':journeyState?.warned?'<b class="focus-warning">성적 개선 요구</b>':offerCount?'<b>부임 제안 '+offerCount+'건</b>':"")+'</summary><div class="focus-details-body">'+journey+contract+race+'</div></details>':"";
 return '<div class="career-hub focus-home">'+matchHero+(guide?'<div class="focus-guide">'+guide+'</div>':coachAdvice||"")+issue+derbyBanner(s,next)+'<div class="focus-home-summary">'+leagueCard+office+currentRank+readiness+'</div>'+specialCompetitionHub(s)+objectives+extras+'<dialog id="squad-player-dialog" class="squad-dialog" aria-labelledby="squad-player-name"></dialog></div>';
}
const CAREER_NAV=[
 {id:"home",label:"홈",target:"overview",tabs:["overview"]},
 {id:"matches",label:"경기",target:"match",tabs:["match","schedule","standings","world","records","cups","europe","legendary","challenger"],sub:[["match","경기 준비"],["schedule","일정"],["standings","리그 순위"]],all:[["match","경기 준비"],["schedule","일정"],["standings","리그 순위"],["world","전체 리그 · 승강제"],["records","선수 기록"],["cups","국내 컵"],["europe","유럽 대항전"],["legendary","레전더리 리그"],["challenger","스타 챌린저 리그"]]},
 {id:"players",label:"선수단",target:"squad",tabs:["squad","lineup","training","hidden-skills"],sub:[["squad","선수 명단"],["lineup","전술·선발"],["training","훈련"],["hidden-skills","히든 스킬"]],all:[["squad","선수 명단"],["lineup","전술 · 선발 명단"],["training","훈련"],["hidden-skills","히든 스킬"]]},
 {id:"market",label:"영입",target:"market",tabs:["market","cards","legend-catalog"],sub:[["market","이적시장"]],all:[["market","이적시장"]]},
 {id:"menu",label:"더보기",target:"news",tabs:["news","club","finance","contracts","achievements","missions","rewards"],sub:[["news","소식"],["club","구단 정보"],["finance","재정"],["contracts","계약"],["achievements","감독 · 업적"],["missions","미션"],["rewards","보상"]],all:[["news","구단 소식"],["club","구단 정보"],["finance","구단 재정 · 스폰서"],["contracts","선수 계약 · FA"],["achievements","감독 정보 · 업적"],["missions","미션"],["rewards","보상"]]}
];
const menuPaths={
 home:"M2.5 10 12 2.7 21.5 10V21H15v-7H9v7H2.5Z",
 news:"M2 4.5h20v15H2z M2 5l10 8 10-8 M2.5 19l6.6-8 M21.5 19l-6.6-8",
 matches:"M2 4h20v16H2z M12 4v16 M2 9h3v6H2 M22 9h-3v6h3 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
 trophy:"M6 3h12v5c0 4-2 7-6 7S6 12 6 8z M6 5H2q0 7 6 7 M18 5h4q0 7-6 7 M12 15v3 M9 18h6l2 3H7z",
 club:"M12 2 21 5v6q0 7-9 11-9-4-9-11V5z M7.8 11.6l2.7 2.8 5.9-6",
 players:"M12 7.5a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M1 20q0-6 7-6t7 6 M16 4a3.6 3.6 0 0 1 0 7 M17 14q5 1 5 6",
 packs:"M5 2.5h14v19H5z M5 6h14 M5 18h14 M12 8.4l3.5 3.6-3.5 3.6L8.5 12z",
 market:"M2.5 7.5h18l-5-5 M21.5 16.5h-18l5 5",
 cards:"M7 6h14v16H7z M3 18V2h14 M11 11h6 M11 15h4",
 training:"M2 9v6 M5 6v12 M8 8v8 M8 12h8 M16 8v8 M19 6v12 M22 9v6",
 lineup:"M4 3h16v18H4z M4 12h16 M9 3v4h6V3 M9 21v-4h6v4",
 menu:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
 archive:"M4 3h16v18H4z M4 8h16 M9 12h6",
 ticket:"M2 5h20v4a3 3 0 0 0 0 6v4H2v-4a3 3 0 0 0 0-6z M15 5v2m0 4v2m0 4v2"
};
function careerIcon(id){
 if(id==="ticket")return '<span class="fe-ticket-art fe-ticket-icon" aria-hidden="true"></span>';
 return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="'+menuPaths[id]+'"/></svg>';
}
function ticketBalance(s){
 return (window.FIFOSPlayerPacks?.earned?.(s)?.total??0)-(s.specialPacks?.spent||0);
}
// Feedback is emitted only after the game state has been persisted. It never blocks play.
let experienceProgress=null,experienceTimer=0,experienceQueue=[];
function experienceSignal(kind,title,detail,value=""){
 const event={kind,title,detail,value};
 if(kind==="growth"&&document.querySelector(".experience-signal[data-kind=growth]")){
  clearTimeout(experienceTimer);document.querySelector(".experience-signal")?.remove();
 }else if(document.querySelector(".experience-signal")){if(kind==="growth"||kind==="training")experienceQueue=experienceQueue.filter(e=>e.kind!==kind);experienceQueue.push(event);return;}
 showExperienceSignal(event);
}
function showExperienceSignal({kind,title,detail,value}){
 const el=document.createElement("aside");el.className="experience-signal";el.dataset.kind=kind;el.setAttribute("role","status");el.setAttribute("aria-live","polite");
 const symbol=kind==="level"?"LV":kind==="achievement"?"✓":kind==="growth"?"+":"✓";
 el.innerHTML='<span class="experience-symbol" aria-hidden="true">'+symbol+'</span><div><strong>'+esc(title)+'</strong><small>'+esc(detail)+'</small></div>'+(value?'<b>'+esc(value)+'</b>':'');
 document.body.append(el);
 experienceTimer=setTimeout(()=>{el.remove();const next=experienceQueue.shift();if(next)showExperienceSignal(next);},kind==="achievement"||kind==="level"?3600:2400);
}
function trackExperience(c,progress){
 if(!c||!progress)return;
 const previous=experienceProgress,same=previous?.id===c.id;if(previous?.career===c)return;
 const matchChange=!same||previous.played!==progress.played;
 const awardKey=[c.seasonHistory?.length,c.completedSeason,c.crownCup?.champion,c.legendaryHistory?.length,c.starChallengerHistory?.length,(c.earnedBadges||[]).join(","),...Object.values(c.extraMatches||{}).filter(f=>/^결승(?:전)?(?: |$)/.test(f?.cup||"")&&f.leg!==1).map(f=>[f.homeGoals,f.awayGoals,f.penaltyWinner].join(":"))].join("|");
 const awardChange=!same||previous.awardKey!==awardKey;
 let awards=same?previous.awards:new Set(),growth=same?previous.growth:new Map();
 if(awardChange){const achieved=awardProgress(c).awards.filter(a=>a.done);if(same)for(const a of achieved)if(!awards.has(a.id))experienceSignal("achievement","감독 업적 달성",a.name+" · "+a.goal);awards=new Set(achieved.map(a=>a.id));}
 if(matchChange&&window.FIFOSGrowth){
  const team=rawClub(c.clubId),players=team?window.FIFOSRoster.withTeam(c,team).players:[],current=new Map(),up=[],log=FIFOSGrowth.ledger(c);
  for(const p of players){const g=FIFOSGrowth.info(c,p.id,log);current.set(p.id,{level:g.level,points:g.points});const old=growth.get(p.id);if(same&&old&&g.level>old.level)up.push({name:p.nameKo||p.name,g,old});}
  if(up.length)experienceSignal("growth","선수 성장 · 레벨업",up[0].name+(up.length>1?" 외 "+(up.length-1)+"명":""),"+"+up.reduce((n,x)=>n+Math.max(0,x.g.points-x.old.points),0)+" PT");
  growth=current;
 }
 if(same&&progress.level>previous.level)experienceSignal("level","감독 레벨업","LV. "+previous.level+" → "+progress.level,"LV. "+progress.level);
 experienceProgress={career:c,id:c.id,level:progress.level,played:progress.played,awardKey,awards,growth};
}
function growthFeedback(before,after,stat,spent=1){
 if(!before||!after)return;
 experienceSignal("growth","선수 성장",before.nameKo||before.name,stat?(PLAYER_STATS[stat]||stat)+" "+before.stats[stat]+" → "+after.stats[stat]:"+"+spent+" 능력치 · OVR "+before.overall+" → "+after.overall);
}

function frameStatus(){
 const exit=document.getElementById("game-logout");
 if(exit){exit.hidden=state.page==="account";const label=state.page==="launch"?(accountMode==="cloud"?"로그아웃":"로그인"):"커리어 목록";exit.setAttribute("aria-label",label);exit.title=label;}
 const bar=document.getElementById("career-status");
 if(!bar||bar===el)return;
 const s=["dashboard","postmatch"].includes(state.page)?state.career:null,t=s&&rawClub(s.clubId);
 bar.hidden=!t;
 if(!t){bar.innerHTML="";if(["account","launch","wizard","saves"].includes(state.page)){experienceProgress=null;experienceQueue=[];clearTimeout(experienceTimer);document.querySelector(".experience-signal")?.remove();}return;}
 const ep=window.FIFOSEnhancement?.ledger(s)?.balance;
 const progress=window.FIFOSPlayerPacks?.managerProgress(s);
 try{trackExperience(s,progress);}catch(err){console.warn("경험치 알림을 표시하지 못했습니다.",err);}
 const level=progress?'<div class="frame-manager-level" title="다음 감독 레벨까지 '+(progress.required-progress.progress)+' XP"><b>LV. '+progress.level+'</b><span>'+progress.progress+' / '+progress.required+' XP</span><i style="--manager-progress:'+progress.progress/progress.required*100+'%"></i></div>':"";
 const markup='<div class="frame-team">'+logo(t,"frame-mark")+'<strong>'+esc(t.nameKo)+'</strong><span>'+(managerBadge(s)?managerBadge(s)+" · ":"")+esc(managerSalutation(s.manager))+'</span></div>'+level+'<div class="frame-season">'+esc(s.season)+' 시즌</div>'+(Number.isFinite(ep)?'<div class="frame-ep" title="보유 EP"><b>'+num(ep)+'</b> EP</div>':'');
 if(bar._frameMarkup!==markup||!bar.firstChild){bar.innerHTML=markup;bar._frameMarkup=markup;}
}
function careerNav(tab,t){
 const route=tab==="packs"?"cards":tab,active=CAREER_NAV.find(n=>n.tabs.includes(route))||CAREER_NAV[0];
 const item=(key,name,current,icon="",badge="")=>{
  const popup=["missions","rewards"].includes(key);
  const count=key==="rewards"?officeMissionData(state.career).ready.reduce((a,b)=>a+b,0):0;
  return '<button type="button" data-tab="'+key+'" class="'+(current?"active":"")+(popup?" office-popup-trigger":"")+'" '+(current?'aria-current="page"':'')+(popup?' aria-haspopup="dialog"':'')+'>'+icon+'<span>'+name+'</span>'+badge+(count?'<span class="office-pending-count" aria-label="'+count+'건 수령 가능">'+count+'</span>':'')+'</button>';
 };
 const tabs=CAREER_NAV.map(n=>n.id==="menu"?'<button type="button" class="focus-more '+(active===n?"active":"")+'" data-open-menu="1" aria-haspopup="dialog" aria-expanded="false" aria-label="더보기 · 전체 메뉴" title="전체 메뉴">'+careerIcon("menu")+'<span>더보기</span>'+newsDot(state.career,t,tab==="news")+'</button>':item(n.target,n.label,active===n,careerIcon(n.id))).join("");
 // Squad, recruitment and club tabs keep fixed positions. Show deeper competition routes on demand.
 const visible=active.sub?[...active.sub]:[];
 const current=active.all?.find(([key])=>key===route);
 if(current&&!visible.some(([key])=>key===route))visible.push(current);
 const sub=(visible.length>1||(visible.length===1&&visible[0][0]!==route))?'<nav class="career-subnav hub-subnav focus-subnav" data-area="'+active.id+'" aria-label="'+active.label+' 메뉴">'+visible.map(([key,name])=>item(key,name,route===key)).join("")+'</nav>':"";
 return '<div class="career-bar focus-career-bar"><nav class="career-nav hub-nav" aria-label="커리어 메뉴">'+tabs+'</nav></div>'+sub;
}
function openCareerMenu(){
 const s=state.career;
 if(!s||state.page!=="dashboard"||document.querySelector("dialog[open]"))return;
 const trigger=el.querySelector(".career-nav [data-open-menu]"),d=document.createElement("dialog");
 d.className="career-map focus-career-map";d.setAttribute("aria-labelledby","career-map-title");
 const route=state.tab==="packs"?"cards":state.tab,team=rawClub(s.clubId);
 const unread=trigger?.querySelector(".desk-dot")?.outerHTML||"";
 const item=(key,label,icon="")=>key==="settings"?'<button type="button" data-office-settings>'+label+'</button>':'<button type="button" data-tab="'+key+'"'+(route===key?' aria-current="page"':'')+(["missions","rewards"].includes(key)?' aria-haspopup="dialog"':'')+'>'+icon+label+(key==="news"?unread:"")+'</button>';
 const quick=CAREER_NAV.filter(n=>!n.all).map(n=>item(n.target,n.label,careerIcon(n.id))).join("")+(window.FIFOSLeagueGuide?.button()||"");
 const group=(icon,title,links)=>{
  return '<section class="map-'+icon+'"><h3>'+careerIcon(icon)+title+'</h3><nav aria-label="'+title+'">'+links.map(([key,label])=>item(key,label)).join("")+'</nav></section>';
 };
 // Keep one route list for the bar and dialog. Separate the competitions
 // from fixtures and statistics without changing the underlying tabs.
 const rows=id=>CAREER_NAV.find(n=>n.id===id).all;
 const competitions=new Set(["cups","europe","legendary","challenger"]);
 const regular=rows("matches").filter(([key])=>!competitions.has(key));
 const cups=rows("matches").filter(([key])=>competitions.has(key));
 d.innerHTML='<header>'+stadiumPhoto(team,"map-stadium",true)+logo(team,"map-crest",true)+
  '<div class="map-title"><h2 id="career-map-title">전체 메뉴</h2><p>'+esc(team?.nameKo||"")+'<small> · '+esc(s.season)+' 시즌</small></p></div>'+
  '<div class="map-quick">'+quick+'</div><button type="button" autofocus data-menu-close aria-label="전체 메뉴 닫기"><svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 5l14 14M5 19 19 5"/></svg></button></header>'+
  '<div class="map-body">'+group("club","구단 운영",rows("menu").filter(([key])=>["news","club","finance","contracts"].includes(key)))+
  group("archive","감독 · 보상",[...rows("menu").filter(([key])=>["achievements","missions","rewards"].includes(key)),["settings","환경설정"]])+group("matches","경기 · 기록",regular)+
  group("players","선수단",rows("players"))+group("trophy","대회",cups)+group("market","영입",rows("market"))+'</div>';
 d.addEventListener("click",event=>{
  if(event.target.closest("button"))d.close();
  else if(event.target===d){
   const box=d.getBoundingClientRect();
   if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)d.close();
  }
 });
 d.onclose=()=>{trigger?.setAttribute("aria-expanded","false");d.remove();};
 el.appendChild(d);d.showModal();trigger?.setAttribute("aria-expanded","true");
}
let navAlignFrame=null;
function alignCareerNav(){
 for(const selector of [".career-nav",".career-subnav",".world-season-tabs"]){
  const nav=el.querySelector(selector);
  if(!nav||nav.scrollWidth<=nav.clientWidth)continue;
  const active=nav.querySelector('[aria-current="page"],[aria-pressed="true"]');
  if(!active)continue;
  const item=active.getBoundingClientRect(),offset=nav.scrollLeft+item.left-nav.getBoundingClientRect().left;
  // Whole slots keep both outside icons intact on the swipeable toolbar.
  if(selector===".career-nav"&&item.width){
   const visible=Math.round(nav.clientWidth/item.width);
   nav.scrollLeft=offset-Math.floor((visible-1)/2)*item.width;
  }else nav.scrollLeft=offset+(item.width-nav.clientWidth)/2;
 }
}
// Re-align after rotation or desktop resizing, not during ordinary vertical scrolling.
if(typeof ResizeObserver==="function"){
 let lastWidth;
 new ResizeObserver(([entry])=>{
  const width=entry.contentRect.width;
  if(lastWidth===width)return;
  lastWidth=width;
  if(state.page==="dashboard")alignCareerNav();
 }).observe(el);
}
function menuIntro(tab,s,l,fixtures){
 // Sections with a title in the panel itself don't need a second heading.
 const title={match:"경기",schedule:"경기 일정",cups:"국내 컵대회",europe:"유럽 대항전",squad:"선수 명단"}[tab];
 if(!title)return "";
 if(tab==="squad")return '<header class="menu-intro squad-menu-intro"><h1>선수 명단</h1></header>';
 const note=tab==="schedule"?fixtures.filter(match.played).length+" / "+fixtures.length+"경기 완료":"";
 return '<header class="menu-intro'+(tab==="match"?" match-menu-intro":"")+'"><h1 data-motion-text="title">'+title+'</h1>'+
  (note?'<p data-motion-text="body">'+note+'</p>':"")+
  '<div class="hub-season">'+leagueLogo(l.id,"competition-mark season-mark")+'<span>'+esc(s.season)+' 시즌 · '+esc(l.nameKo)+'</span></div></header>';
}
function growthFocus(selector){
 if(window.matchMedia?.("(max-width: 800px)")?.matches){
  const node=el.querySelector(selector);
  node?.scrollIntoView?.({block:"start",behavior:"instant"});
 }
}
function growthPriorities(position){
 switch(position){
  case "GK":return ["reflexes","diving"];
  case "CB":return ["defending","physical"];
  case "LB": case "RB": case "LWB": case "RWB":return ["pace","defending"];
  case "CDM":return ["defending","passing"];
  case "CM": case "CAM":return ["passing","dribbling"];
  case "LM": case "RM": case "LW": case "RW":return ["pace","dribbling"];
  case "ST": case "CF":return ["shooting","physical"];
  default:return [];
 }
}
function growthRows(s,t){
 const G=window.FIFOSGrowth,log=G.ledger(s),direction=state.growthSort==="asc"?1:-1;
 return t.players.map(p=>({p,g:G.info(s,p.id,log)})).sort((a,b)=>direction*(a.p.overall-b.p.overall)||a.p.id.localeCompare(b.p.id));
}
function growthOvrState(p,g){
 const G=window.FIFOSGrowth,v=G.overallProgress(p,g.allocations);
 const room=G.KEYS.reduce((sum,k)=>sum+(Number.isFinite(p.stats?.[k])?Math.max(0,G.CAP-p.stats[k]):0),0);
 const next=v.next!==null&&p.overall<G.CAP+(p.starLevel||0)&&room>=v.next?v.next:null;
 return {gain:v.gain,next,percent:next===null?100:(v.count?v.remainder/v.count*100:0),label:next===null?"추가 성장 한계":"다음 OVR +1까지 "+next+" PT"};
}
function growthPanel(s,t){
 const G=window.FIFOSGrowth,rows=growthRows(s,t);
 const available=rows.filter(x=>x.g.points>0),total=rows.reduce((n,x)=>n+x.g.points,0);
 if(!rows.length)return '<section class="dash-card"><h2>등록 선수가 없습니다.</h2></section>';
 const filter=state.growthFilter==="ready"?"ready":"all",visible=filter==="ready"?available:rows;
 const completed=filter==="ready"&&state.growthKeepSelection?rows.find(x=>x.p.id===state.growthPlayer&&!x.g.points):null;
 const selected=completed||visible.find(x=>x.p.id===state.growthPlayer)||visible[0];
 const header='<header class="growth-header" data-has-points="'+!!total+'"><div><h2>선수 성장</h2></div><span class="growth-how">선발·후보 명단에서 레벨이 오르면 PT를 받습니다.</span><div class="growth-total"><div><span>배분 가능</span><strong><span data-growth-available>'+available.length+'</span><small>명</small></strong></div><div><span>잔여</span><strong><span data-growth-total>'+total+'</span><small> PT</small></strong></div></div></header>';
 const filters=[["all","전체 선수",rows.length],["ready","포인트 보유",available.length]].map(([key,label,count])=>'<button type="button" data-growth-filter="'+key+'" aria-pressed="'+(filter===key)+'" class="'+(filter===key?"active":"")+'">'+label+' <b>'+count+'</b></button>').join("");
 const roster=visible.map(({p:q,g:r})=>'<button type="button" data-growth-player="'+esc(q.id)+'" class="growth-player '+(q.id===selected?.p.id?"active":"")+'" aria-pressed="'+(q.id===selected?.p.id)+'"><span class="growth-face">'+squadPortrait(q)+'</span><span class="growth-player-name"><strong>'+esc(q.nameKo||q.name)+'</strong><small>'+esc(q.position)+'</small></span><span class="growth-player-level growth-player-ovr"><small>OVR</small><b>'+q.overall+'</b></span><b class="growth-player-points '+(r.points?"available":"")+'"><span data-growth-row-points>'+r.points+'</span><small> PT</small></b></button>').join("");
 const sort=state.growthSort==="asc"?"asc":"desc";
 const left='<section class="dash-card growth-roster" aria-label="성장할 선수 선택"><div class="growth-panel-title"><h3>선수 선택</h3><span data-growth-visible>'+visible.length+'명</span></div><div class="growth-filters" role="group" aria-label="선수 필터">'+filters+'</div><div class="growth-table-heading"><span>선수</span><button type="button" class="growth-sort" data-growth-sort="'+(sort==="desc"?"asc":"desc")+'" aria-label="OVR '+(sort==="desc"?"오름차순":"내림차순")+'으로 정렬">OVR '+(sort==="desc"?"↓":"↑")+'</button><span>잔여 PT</span></div><div class="growth-roster-list">'+(roster||'<p class="growth-empty">배분 가능한 포인트가 없습니다. 선발이나 후보 명단에 들면 성장 기록이 쌓입니다.</p>')+'</div></section>';
 if(!selected)return '<section class="growth-page">'+header+'<div class="growth-layout">'+left+'<section class="dash-card growth-detail growth-empty">전체 선수에서 성장 진행 상황을 확인하세요.<button type="button" data-growth-filter="all" class="button secondary">전체 선수 보기</button></section></div></section>';
 return '<section class="growth-page">'+header+'<div class="growth-layout">'+left+growthDetail(s,t,selected)+'</div></section>';
}
function growthDetail(s,t,selected){
 const G=window.FIFOSGrowth;
 const {p,g}=selected;state.growthPlayer=p.id;
 const rating=growthOvrState(p,g);
 const priority=growthPriorities(p.position);
 const ordered=[...new Set([...priority,...G.KEYS])];
 const stats=ordered.filter(k=>Number.isFinite(p.stats?.[k])).map(k=>{
  const v=p.stats[k],can=g.points>0&&v<G.CAP,label=PLAYER_STATS[k]||k;
  return '<div class="growth-stat"><div class="growth-stat-label"><span>'+esc(label)+'</span>'+(priority.includes(k)?'<small class="growth-priority">'+esc(p.position)+' 추천</small>':'')+'<i class="growth-stat-meter" aria-hidden="true"><i style="width:'+Math.min(100,v/G.CAP*100)+'%"></i></i></div><strong class="growth-stat-value '+(v>=100?"elite":v>=90?"high":"")+'">'+v+'</strong><button type="button" data-growth-stat="'+esc(k)+'" data-growth-id="'+esc(p.id)+'" aria-label="'+esc(label)+' +1" '+(can?"":"disabled")+'>'+(v>=G.CAP?"최대":"+1")+'</button></div>';
 }).join("");
 const message='<p class="growth-message is-error" role="alert"'+(state.growthError?'':' hidden')+'>'+esc(state.growthError?state.growthMessage:"")+'</p>';
 return '<section class="dash-card growth-detail" aria-label="선택 선수 성장"><div class="growth-player-hero" data-points="'+g.points+'"><div class="growth-card">'+framedPlayer(p,t)+'</div><div class="growth-identity"><strong>'+esc(p.nameKo||p.name)+'</strong><span>'+esc(p.position)+' · OVR <b data-growth-ovr>'+p.overall+'</b> · 명단 '+g.growthMatches+'회 · '+(g.appearancesComplete?'통산 출전 '+g.appearances:'시즌 출전 '+g.seasonAppearances)+'회</span>'+(g.label?'<div class="talent-progress">다음 레벨 +'+g.nextPoints+' PT · 보너스 '+(12-g.bonus)+'회 남음</div>':'')+'<div class="growth-level"><b>LV '+g.level+'</b><span>다음 LV '+(g.level+1)+'</span></div><div class="growth-meter" role="progressbar" aria-label="다음 레벨까지 명단 포함 횟수" aria-valuemin="0" aria-valuemax="'+g.need+'" aria-valuenow="'+g.played+'">'+Array.from({length:g.need},(_,i)=>'<i class="'+(i<g.played?'earned':'')+'"></i>').join("")+' </div><div class="growth-progress-label"><small>'+g.played+' / '+g.need+'경기</small><b>'+ (g.need-g.played)+'경기 후 레벨업</b></div><div class="growth-balance"><div><span>배분 가능 포인트</span><small>누적 사용 <span data-growth-spent>'+g.spent+'</span> PT</small></div><b><span data-growth-balance>'+g.points+'</span> <small>PT</small></b></div></div></div><div class="growth-panel-title growth-allocate-title"><div><h3>능력치 배분</h3><p>1 PT당 능력치 +1 · 자동 저장</p></div><span data-growth-state>'+(g.points?"배분 가능":"포인트 없음")+'</span></div><div class="growth-ovr-progress"><div><strong>성장 OVR <b data-growth-ovr-gain>+'+rating.gain+'</b></strong><span data-growth-ovr-next>'+rating.label+'</span></div><div class="growth-ovr-track" role="progressbar" aria-label="다음 OVR 성장률" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.floor(rating.percent)+'"><i style="width:'+rating.percent+'%"></i></div></div><button type="button" class="pt-open" data-growth-plan="'+esc(p.id)+'" '+(g.points?"":"disabled")+'>추천 및 일괄 배분 · '+g.points+' PT</button>'+message+'<div class="growth-stat-grid" data-points="'+g.points+'">'+stats+'</div><details class="pt-guide"><summary>훈련 효과와 배분 규칙</summary><p class="growth-note">지구력이 높으면 경기 중 체력이 덜 소모됩니다. 리더십은 압박을 받을 때 패스를 주고받는 두 선수의 패스 오차를 줄입니다.</p><p class="growth-note">능력치가 평균 1점 오르면 OVR이 1 오릅니다. 배분한 포인트는 즉시 차감됩니다. 남은 PT는 해당 선수에게 누적됩니다.</p></details>'+developmentCard(s,t,p)+'</section>';
}
// Keep the current DOM, card, nav and condition table mounted during allocation.
function paintGrowth(next,t,id){
 const page=el.querySelector(".growth-page");if(!page)return false;
 const G=window.FIFOSGrowth,rows=growthRows(next,t),selected=rows.find(x=>x.p.id===id);
 if(!selected)return false;
 const {p,g}=selected,available=rows.filter(x=>x.g.points>0),ready=state.growthFilter==="ready";
 const development=page.querySelector(".individual-development");if(development){page.querySelector(".squad-dev-card")?.remove();page.querySelector(".career9-curve")?.closest(".career9-panel")?.remove();development.outerHTML=developmentCard(next,t,p);}
 const set=(selector,value)=>{const node=page.querySelector(selector);if(node)node.textContent=String(value);};
 page.querySelector(".growth-header").dataset.hasPoints=String(available.length>0);
 set("[data-growth-available]",available.length);set("[data-growth-total]",rows.reduce((n,x)=>n+x.g.points,0));
 set('[data-growth-filter="ready"] b',available.length);set("[data-growth-visible]",(ready?available.length:rows.length)+"명");
 set("[data-growth-balance]",g.points);set("[data-growth-spent]",g.spent);set("[data-growth-state]",g.points?"배분 가능":"포인트 없음");
 const rating=growthOvrState(p,g);
 set("[data-growth-ovr]",p.overall);set("[data-growth-ovr-gain]","+"+rating.gain);set("[data-growth-ovr-next]",rating.label);
 const progress=page.querySelector(".growth-ovr-track");
 if(progress){progress.setAttribute("aria-valuenow",String(Math.floor(rating.percent)));progress.querySelector("i").style.width=rating.percent+"%";}
 const cardRating=page.querySelector(".growth-card .card-rating-value");
 if(cardRating){cardRating.querySelector("strong").textContent=String(p.overall);cardRating.dataset.wide=String(String(p.overall).length>=3);}
 const hero=page.querySelector(".growth-player-hero"),grid=page.querySelector(".growth-stat-grid"),plan=page.querySelector("[data-growth-plan]");
 if(hero)hero.dataset.points=String(g.points);
 if(grid)grid.dataset.points=String(g.points);
 if(plan){plan.disabled=!g.points;plan.textContent="추천 및 일괄 배분 · "+g.points+" PT";}
 for(const button of page.querySelectorAll("[data-growth-stat]")){
  const v=p.stats[button.dataset.growthStat],card=button.closest(".growth-stat"),value=card.querySelector(".growth-stat-value"),meter=card.querySelector(".growth-stat-meter>i");
  const increased=Number(value.textContent)<v;value.textContent=String(v);if(increased){card.classList.remove("s6-increase");void card.offsetWidth;card.classList.add("s6-increase");}value.classList.toggle("high",v>=90&&v<100);value.classList.toggle("elite",v>=100);
  meter.style.width=Math.min(100,v/G.CAP*100)+"%";
  button.disabled=!g.points||v>=G.CAP;button.textContent=v>=G.CAP?"최대":"+1";
 }
 const row=[...page.querySelectorAll("[data-growth-player]")].find(x=>x.dataset.growthPlayer===id);
 if(row){
  if(ready&&!g.points){
   const list=row.parentElement;row.remove();
   if(!available.length){const empty=document.createElement("p");empty.className="growth-empty";empty.textContent="배분 가능한 포인트가 없습니다. 선발이나 후보 명단에 들면 성장 기록이 쌓입니다.";list.append(empty);}
  }else{
   row.querySelector("[data-growth-row-points]").textContent=String(g.points);
   row.querySelector(".growth-player-points").classList.toggle("available",!!g.points);
   const rowRating=row.querySelector(".growth-player-ovr b");
   if(rowRating&&Number(rowRating.textContent)!==p.overall){
    rowRating.textContent=String(p.overall);
    // Reposition only the changed row; leave the detail panel and controls mounted.
    const list=row.parentElement,ordered=ready?available:rows,after=ordered[ordered.findIndex(x=>x.p.id===id)+1];
    const anchor=after?[...list.querySelectorAll("[data-growth-player]")].find(x=>x.dataset.growthPlayer===after.p.id):null;
    list.insertBefore(row,anchor||null);
   }
  }
 }
 const message=page.querySelector(".growth-message");if(message){message.hidden=true;message.textContent="";}
 return true;
}
function commitGrowth(previous,next,id){
 const t=window.FIFOSRoster.withTeam(next,rawClub(next.clubId));
 next=window.FIFOSOnboardingMissions?.syncSeason(next,t.players)||next;
 const records=core.updateGrowth(careerStorage(),previous,next);
 state.career=next;saves=records.filter(s=>Object.hasOwn(core.NAMES,s.leagueId));state.storageError="";
 state.growthKeepSelection=true;state.growthError=false;state.growthMessage="";
 return t;
}
function openGrowthPlan(c,p){
 const G=window.FIFOSGrowth,growth=G.info(c,p.id),points=growth.points;
 if(!points||el.querySelector("#pt-plan"))return;
 const recommended=growthPriorities(p.position).filter(k=>Number.isFinite(p.stats[k]));
 const keys=[...new Set([...recommended,...G.KEYS])].filter(k=>Number.isFinite(p.stats[k]));
 const draft=Object.fromEntries(keys.map(k=>[k,0]));
 const dialog=document.createElement("dialog");
 dialog.id="pt-plan";dialog.setAttribute("aria-labelledby","pt-title");
 dialog.innerHTML='<header><div><small>'+esc(p.position)+' · '+esc(p.nameKo||p.name)+'</small><h2 id="pt-title">성장 포인트 배분</h2></div><b aria-live="polite"></b></header>'+
 '<div class="pt-tools"><button data-plan="suggest">포지션 추천</button><button data-plan="reset">초기화</button></div>'+
 '<div class="pt-rows">'+keys.map(k=>'<div data-ability="'+k+'"><div><strong>'+esc(PLAYER_STATS[k])+'</strong>'+(recommended.includes(k)?'<small>추천</small>':'')+'<span></span></div><button data-plan="minus" aria-label="'+esc(PLAYER_STATS[k])+' 1 PT 줄이기">−</button><output></output><button data-plan="plus" aria-label="'+esc(PLAYER_STATS[k])+' 1 PT 늘리기">+</button></div>').join("")+'</div>'+
 '<div class="pt-note" role="status"></div><footer><button data-plan="cancel">취소</button><button data-plan="save"></button></footer>';
 const left=()=>points-keys.reduce((n,k)=>n+draft[k],0);
 const room=k=>p.stats[k]+draft[k]<G.CAP;
 function paint(){
  const remaining=left();
  dialog.querySelector("header b").textContent="잔여 "+remaining+" PT";
  for(const row of dialog.querySelectorAll("[data-ability]")){
   const k=row.dataset.ability,v=p.stats[k];
   row.classList.toggle("allocated",draft[k]>0);
   row.querySelector("span").textContent=v+" → "+(v+draft[k])+(!room(k)?" · 최대":"");
   row.querySelector("output").textContent="+"+draft[k];
   row.querySelector("[data-plan=minus]").disabled=!draft[k];
   row.querySelector("[data-plan=plus]").disabled=!remaining||!room(k);
  }
  const save=dialog.querySelector("[data-plan=save]");
  save.disabled=points===remaining;save.textContent=(points-remaining)+" PT 적용";
  dialog.querySelector("[data-plan=reset]").disabled=save.disabled;
  dialog.querySelector("[data-plan=suggest]").disabled=!remaining||!recommended.some(room);
  const allocations={...growth.allocations};
  for(const k of keys)if(draft[k])allocations[k]=(allocations[k]||0)+draft[k];
  const trained=G.overallProgress(p,allocations).overall,projected=Math.min(G.CAP,trained+(p.enhancementLevel||0))+(p.starLevel||0);
  dialog.querySelector(".pt-note").textContent="예상 OVR "+p.overall+" → "+projected+" · 추천은 남은 PT를 "+(recommended.map(k=>PLAYER_STATS[k]).join("·")||"추천 능력치")+"에 나눕니다. 적용 전까지 저장되지 않습니다.";
 }
 function close(){dialog.close();dialog.remove()}
 dialog.addEventListener("cancel",e=>{e.preventDefault();close()});
 dialog.addEventListener("click",e=>{
  e.stopPropagation();
  const b=e.target.closest("[data-plan]");if(!b||b.disabled)return;
  const action=b.dataset.plan,k=b.closest("[data-ability]")?.dataset.ability;
  if(action==="cancel")return close();
  if(action==="reset")keys.forEach(k=>draft[k]=0);
  if(action==="plus"&&room(k)&&left()>0)draft[k]++;
  if(action==="minus"&&draft[k])draft[k]--;
  if(action==="suggest"){
   while(left()>0&&recommended.some(room)){
    for(const key of recommended)if(left()>0&&room(key))draft[key]++;
   }
  }
  if(action!=="save")return paint();
  try{
   if(state.career!==c||state.growthPlayer!==p.id||state.tab!=="training")throw Error("선수 정보를 다시 확인하세요.");
   const updates=Object.fromEntries(Object.entries(draft).filter(([,n])=>n>0));
    const next=G.spendMany(c,rawClub(c.clubId),p.id,updates),t=commitGrowth(c,next,p.id);
    close();
    if(!paintGrowth(state.career,t,p.id))render();
    growthFeedback(p,t.players.find(x=>x.id===p.id),null,Object.values(updates).reduce((n,v)=>n+v,0));
  }catch(error){dialog.querySelector(".pt-note").textContent=error.message}
 });
 el.appendChild(dialog);paint();dialog.showModal();
}
el.addEventListener("input",e=>{
 if(e.target.matches?.("[data-hs-search]"))window.ForzaHidden.filter(e.target);
});
function openHiddenSkills(button){
 const c=state.career;
 if(!c||state.page!=="dashboard"||!["squad","hidden-skills"].includes(state.tab))return;
 const p=window.FIFOSRoster.withTeam(c,rawClub(c.clubId)).players.find(x=>x.id===button.dataset.hiddenPlayer);
 if(!p)return;
 window.ForzaHidden.open(p,()=>state.career,(previous,next)=>{
  const records=core.updateGrowth(careerStorage(),previous,next);
  state.career=next;saves=records.filter(s=>Object.hasOwn(core.NAMES,s.leagueId));
  const template=document.createElement("template");template.innerHTML=window.ForzaHidden.trigger(next,p,undefined,state.tab==="hidden-skills");button.replaceChildren(...template.content.firstElementChild.childNodes);
   const wallet=el.querySelector("[data-hs-wallet]");if(wallet)wallet.innerHTML=window.ForzaHidden.walletHtml(next);
   frameStatus();
 });
}
function handleGrowthAction(b){
 const d=b.dataset;
 if(!d.growthPlayer&&!d.growthStat&&!d.growthGo&&!d.growthFilter&&!d.growthSort&&!d.growthPlan)return false;
 if(state.page!=="dashboard"||!state.career)return true;
 const c=state.career;
 if(d.growthStat){
  if(state.tab!=="training"||state.growthPlayer!==d.growthId||b.disabled)return true;
  let next,t;const before=byClub(c.clubId)?.players.find(p=>p.id===d.growthId);
  try{
   next=window.FIFOSGrowth.spend(c,rawClub(c.clubId),d.growthId,d.growthStat);
   t=commitGrowth(c,next,d.growthId);
  }catch(e){
   state.growthError=true;state.growthMessage=e.message||"포인트 배분 실패";
   const message=el.querySelector(".growth-message");if(message){message.textContent=state.growthMessage;message.hidden=false;}else render();
   return true;
  }
  if(!paintGrowth(state.career,t,d.growthId))render();
  growthFeedback(before,t.players.find(p=>p.id===d.growthId),d.growthStat);
  el.querySelector('[data-growth-stat="'+d.growthStat+'"]')?.closest(".growth-stat")?.animate?.([{backgroundColor:"#d8e9f4"},{backgroundColor:"transparent"}],{duration:matchMedia("(prefers-reduced-motion: reduce)").matches?1:380});
  return true;
 }
 if(d.growthSort||d.growthFilter){
  if(state.tab!=="training")return true;
  if(d.growthSort)state.growthSort=d.growthSort==="asc"?"asc":"desc";
  if(d.growthFilter){state.growthFilter=d.growthFilter==="ready"?"ready":"all";state.growthKeepSelection=false;}
  state.growthMessage="";state.growthError=false;render();
  (d.growthSort?el.querySelector("[data-growth-sort]"):el.querySelector('[data-growth-filter="'+state.growthFilter+'"]'))?.focus?.({preventScroll:true});
  return true;
 }
 const t=byClub(c.clubId),id=d.growthGo||d.growthPlayer||d.growthPlan,p=t?.players.find(p=>p.id===id);
 if(!p)return true;
 if(d.growthPlan){if(state.tab==="training"&&state.growthPlayer===id)openGrowthPlan(c,p);return true;}
 const scroll=el.querySelector(".growth-roster-list")?.scrollTop||0;
 state.growthPlayer=id;state.growthMessage="";state.growthError=false;state.growthKeepSelection=false;
 if(d.growthGo){document.querySelector("dialog.squad-dialog[open]")?.close?.();state.growthFilter="all";state.squadReady=false;state.tab="training";state.trainingSection="stats";render();growthFocus(".growth-detail");return true;}
 if(state.tab!=="training")return true;
 const current=el.querySelector(".growth-detail");
 if(current&&el.querySelector('[data-growth-player="'+CSS.escape(id)+'"]')){const template=document.createElement("template");template.innerHTML=growthDetail(c,t,{p,g:window.FIFOSGrowth.info(c,p.id)});const fresh=template.content.querySelector(".growth-detail");if(fresh){current.replaceWith(fresh);for(const row of el.querySelectorAll("[data-growth-player]")){const active=row.dataset.growthPlayer===id;row.classList.toggle("active",active);row.setAttribute("aria-pressed",String(active));}}else render();}else render();
 const list=el.querySelector(".growth-roster-list"),row=el.querySelector(".growth-player.active");
 if(list)list.scrollTop=scroll;
 row?.focus?.({preventScroll:true});
 return true;
}
function weeklyTrainingPanel(s,t,plan){
 const status=details.trainingStatus(s),p=details.context(s,plan,state.tactic,detailPlan(s)),mean=Math.round(plan.ids.reduce((n,id,i)=>n+details.roleLevel(s,id,lineup.slots(plan.formation)[i].position,lineup.roleAt(plan,i)),0)/11),last=status.last&&details.TRAINING[status.last.focus];
 const locked=status.done||s.completedSeason;
 const note=s.completedSeason?'시즌이 종료되었습니다.':status.done?'다음 리그 라운드에 다시 훈련할 수 있습니다.':'라운드당 1회 · 선택 즉시 적용';
 const options='<div class="week-options">'+Object.entries(details.TRAINING).map(([k,v])=>'<button type="button" data-week-train="'+k+'" '+(locked?'disabled':'')+' class="'+(status.done&&status.last.focus===k?'trained':'')+'"><b>'+esc(v.label)+'</b><span>'+esc(v.desc)+'</span><small>'+(v.cost>0?'체력 −'+v.cost:'체력 회복')+'</small>'+(status.done&&status.last.focus===k?'<em>완료</em>':'')+'</button>').join("")+'</div>';
 return '<section class="dash-card weekly-training"><header><div><h2>'+(status.done?esc(last?.label||'팀 훈련'):'주간 팀 훈련')+'</h2><p class="week-note">'+note+'</p></div><strong class="week-status">'+(status.done?'훈련 완료':s.completedSeason?'시즌 종료':'훈련 가능')+'</strong></header><div class="week-summary"><div><small>전술 숙련도</small><b>'+p.familiarity+'</b></div><div><small>팀 조직력</small><b>'+p.cohesion+'</b></div><div><small>선발 역할 숙련도</small><b>'+mean+'</b></div></div>'+(locked?'<details class="week-history"><summary>훈련 항목 보기</summary>'+options+'</details>':options)+(state.error?'<p role="alert">'+esc(state.error)+'</p>':'')+'</section>';
}
function individualTrainingSummary(s,t){
 const D=window.FIFOSDevelopment,d=D.read(s),active=t.players.filter(p=>d.focus.includes(p.id));
 const rows=active.map(p=>{const g=D.growthReport(s,p),last=g.rows.at(-1);return '<div class="training-summary-row"><div><b>'+esc(p.nameKo||p.name)+'</b><small>'+esc(p.position)+' · '+esc(g.plan==="manual"?"수동 배분":PLAYER_STATS[g.plan]||g.plan)+'</small></div><div><b>'+Math.round(g.rate.rate*100)+'%</b><small>성장 효율</small></div><div><b>'+(last?'+'+(last.matchPT+last.trainingPT):"—")+'</b><small>최근 경기 PT</small></div></div>';}).join("");
 return '<section class="dash-card training-summary"><header><h2>개인 훈련 현황</h2><small>'+active.length+' / '+D.FOCUS_LIMIT+'명</small></header>'+(rows||'<p>선수 성장 탭에서 개별 훈련 계획을 설정하세요.</p>')+'</section>';
}
const TRAINING_SECTIONS=[["stats","선수 성장"],["team","팀 훈련"],["condition","컨디션"],["youth","유소년"],["leadership","리더십"]];
function plannedCareerPanel(tab,s,t,plan){
 const section=TRAINING_SECTIONS.some(([id])=>id===state.trainingSection)?state.trainingSection:"stats";
 const nav='<nav class="training-tabs" aria-label="훈련 메뉴">'+TRAINING_SECTIONS.map(([id,label])=>'<button type="button" data-training-section="'+id+'" class="'+(section===id?'active':'')+'" '+(section===id?'aria-current="page"':'')+'>'+label+'</button>').join("")+'</nav>';
 let body;
 if(section==="stats")body=growthPanel(s,t);
 else if(section==="team")body=weeklyTrainingPanel(s,t,plan)+individualTrainingSummary(s,t)+(window.FORZAPlayerValue?.trainingDesk(s,t)||"")+(window.FORZAPlayerPlan?.desk(s,t)||"")+(window.FORZAPlayerEvents?.desk(s,t)||"");
 else if(section==="youth")body=academyPanel(s,t)+legacyAcademy(s)+squadLoanPanel(s);
 else if(section==="leadership")body=leadershipPanel(s,t)+(window.FORZASquadChemistry?.desk(s,t,plan,state.tactic,detailPlan(s))||"");
 else body=trainingConditionPanel(s,t,plan);
 const fit=t.players.length?Math.round(t.players.reduce((n,p)=>n+fitness.value(s.fitness,p.id),0)/t.players.length):0;
 const pending=!s.completedSeason&&!details.trainingStatus(s).done;
 const quick=section!=="team"&&pending?'<button type="button" data-training-jump="team">팀 훈련하기</button>':'';
 const heading='<header class="training-heading"><h1>훈련</h1><span>'+s.round+'라운드</span>'+(section!=="condition"?'<span>평균 체력 <b>'+fit+'</b></span>':'')+quick+'</header>';
 return '<section class="training-screen">'+heading+nav+'<div class="training-section" data-training-active="'+section+'">'+body+'</div></section>';
}
function trainingConditionPanel(s,t,plan){
 const players=t.players,fit=players.length?Math.round(players.reduce((sum,p)=>sum+fitness.value(s.fitness,p.id),0)/players.length):0,low=players.filter(p=>fitness.value(s.fitness,p.id)<80).length,blocked=players.filter(p=>discipline.blocked(s.discipline,p.id)).length;
 const metric=(label,value)=>'<div><span>'+label+'</span><strong>'+value+'</strong></div>';
 const status=metric("평균 체력",fit+" / 100")+metric("체력 80 미만",low+"명")+metric("출전 불가",blocked+"명");
 const cards='<section class="dash-card"><div class="competition-head"><h2>선수 컨디션</h2><button type="button" class="button secondary" data-tab="lineup">전술 관리</button></div><div class="table-scroll training-condition-scroll"><table class="menu-fitness training-condition-table"><thead><tr><th>선수</th><th>포지션</th><th>명단</th><th>체력</th><th>출전 상태</th></tr></thead><tbody>'+players.slice().sort((a,b)=>fitness.value(s.fitness,a.id)-fitness.value(s.fitness,b.id)).map(p=>'<tr><td><button type="button" class="menu-player-link training-condition-player" data-player="'+esc(p.id)+'">'+squadPortrait(p)+'<strong>'+esc(p.nameKo||p.name)+'<small class="training-position">'+esc(p.position)+' · '+squadStatus(p,plan)+'</small></strong></button></td><td>'+esc(p.position)+'</td><td>'+squadStatus(p,plan)+'</td><td>'+conditionTag(s.fitness,p.id)+'</td><td>'+esc(discipline.blocked(s.discipline,p.id)?discipline.label(s.discipline,p.id):"출전 가능")+'</td></tr>').join("")+'</tbody></table></div><dialog id="squad-player-dialog" class="squad-dialog" aria-labelledby="squad-player-name"></dialog></section>';
 return '<section class="training-condition" aria-label="선수단 컨디션"><section class="menu-metrics" aria-label="현재 상태">'+status+'</section>'+unrestPanel(s,t)+cards+'</section>';
}
function clubPanel(s,t,l,plan,preview=false){
 const book=clubChronicle(t,s),own=t.id===s.clubId;
 const history=t.history||{},stadium=t.stadium||{},coach=own&&coaches.byId(s.managerProfileId),photo=stadiumPhoto(t,"menu-club-photo",true),stars=starPlayers(t).map(p=>'<button type="button" class="hub-player" data-player="'+esc(p.id)+'" aria-label="'+esc((p.nameKo||p.name)+" 선수 상세 보기")+'">'+framedPlayer(p,t)+'</button>').join("");
 return (preview?"":'<header class="club-heading"><h1>구단 정보</h1><small>'+esc(l.nameKo)+' · '+s.season+'</small></header>')+'<div class="menu-club-grid'+(preview?"":" office-club")+'"><section class="dash-card menu-club-profile"><div class="menu-club-name">'+logo(t,"menu-club-crest")+'<div><h2>'+esc(t.nameKo)+'</h2><p>'+esc(t.name||"")+'</p><span>'+esc(t.city||"도시 미정")+' · '+esc(t.foundedYear||"미정")+'년 창단</span></div>'+(coach?coachAvatar(coach.id,"coach-avatar menu-coach"):"")+'</div><dl class="hub-facts"><div><dt>'+(own?'감독':'연고지')+'</dt><dd>'+esc(own?s.manager:t.city)+'</dd></div><div><dt>등록 선수</dt><dd>'+t.players.length+'명</dd></div><div><dt>포메이션</dt><dd>'+esc(plan.formation)+'</dd></div><div><dt>홈 경기장</dt><dd>'+esc(stadium.nameKo||stadium.name||"미정")+'</dd></div></dl>'+book.season+(preview?"":'<button class="button secondary" type="button" data-tab="squad">선수단 보기</button>')+'</section><section class="dash-card menu-club-venue"><h2>홈 경기장</h2>'+(photo?'<div class="menu-venue-photo">'+photo+'</div>':"")+'<div class="menu-venue-caption"><strong>'+esc(stadium.nameKo||stadium.name||"미정")+'</strong><span>'+(Number.isFinite(stadium.capacity)?num(stadium.capacity)+"석":"수용 인원 미정")+'</span></div></section><section class="dash-card menu-club-history"><h2>구단 역사</h2>'+book.history+'</section><section class="dash-card"><h2>대표 선수</h2><div class="hub-star-grid">'+stars+'</div><h2>라이벌 구단</h2>'+clubRivals(t)+'</section></div>'+(own&&!preview?honourHall(s)+clubHistory(s):"")+(preview?'<details><summary>등록 선수 '+t.players.length+'명</summary><div class="cb-roster">'+t.players.map(p=>'<button type="button" data-player="'+esc(p.id)+'">'+esc(p.position)+' · '+esc(p.nameKo||p.name)+' · '+esc(p.overall)+'</button>').join("")+'</div></details>':'<dialog id="squad-player-dialog" class="squad-dialog" aria-labelledby="squad-player-name"></dialog>');
}
const SQUAD_FILTERS=[["all","전체"],["GK","골키퍼"],["DEF","수비수"],["MID","미드필더"],["ATT","공격수"]];
const PLAYER_STATS={pace:"스피드",shooting:"슈팅",passing:"패스",dribbling:"드리블",defending:"수비",physical:"피지컬",diving:"다이빙",handling:"볼 처리",kicking:"킥",reflexes:"반사 신경",positioning:"위치 선정",stamina:"지구력",leadership:"리더십"};
function squadPortrait(p,deferPhoto=false){
 p=window.FIFOSDevelopment?.withPortrait(p)||p;
 if(p.face&&(p.specialOrigin==="pack"||p.specialOrigin==="market"))return '<span class="squad-portrait recruit-portrait">'+window.FIFOSPlayerPacks.face(p,base)+'</span>';
 const f=window.FIFOSPlayerCards?.portraitFrame(p.portrait,p.id,base,careerPortraitAudit),initials=esc((p.name||p.nameKo||"?").split(/\s+/).map(x=>x[0]).slice(0,2).join(""));
 return '<span class="squad-portrait '+(f?"atlas-guard":"portrait-missing")+'" '+(f?'style="aspect-ratio:'+f.width+'/'+f.height+';'+f.guard+'"':'')+' aria-hidden="true"><span class="squad-initials">'+initials+'</span>'+(f?'<img class="squad-sprite" draggable="false" '+(deferPhoto===true?'data-scout-src':'src')+'="'+esc(f.url)+'" alt="" loading="lazy" decoding="async" style="width:'+100*f.sheetW/f.width+'%;height:'+100*f.sheetH/f.height+'%;left:'+(-100*f.cropX/f.width)+'%;top:'+(-100*f.cropY/f.height)+'%">':'')+'</span>';
}
function squadStatus(p,plan){return plan.ids.includes(p.id)?"선발":plan.bench.includes(p.id)?"후보":"예비";}
function squadGroups(t,plan){
 const by=new Map(t.players.map(p=>[p.id,p])),used=new Set(),take=ids=>ids.map(id=>by.get(id)).filter(p=>p&&!used.has(p.id)&&(used.add(p.id),true));
 return [["선발",take(plan.ids)],["후보",take(plan.bench)],["예비",t.players.filter(p=>!used.has(p.id)).sort((a,b)=>(a.shirtNumber??999)-(b.shirtNumber??999)||a.id.localeCompare(b.id))]];
}
function squadLevel(value){return value>=90?"fresh":value>=68?"ready":"tired";}
function squadListRow(s,p,t,plan,growthLog,selected){
 const f=Math.round(fitness.value(s.fitness,p.id)),blocked=discipline.blocked(s.discipline,p.id),g=window.FIFOSGrowth.info(s,p.id,growthLog);
 return '<button type="button" class="squad-roster-row'+(selected?' selected':'')+(blocked?' unavailable':'')+'" data-squad-select="'+esc(p.id)+'" aria-pressed="'+selected+'"><span class="squad-list-photo">'+framedPlayer(p,t,true)+'</span><span class="squad-list-identity"><strong>'+esc(p.nameKo||p.name)+'</strong><small><span class="squad-list-position pos-'+ratings.group(p.position).toLowerCase()+'">'+esc(p.position)+'</span> No. '+esc(p.shirtNumber??"—")+'</small></span><b class="squad-list-ovr">'+p.overall+'</b><span class="squad-list-level">LV '+g.level+'</span><span class="squad-list-condition '+squadLevel(f)+'"><b>'+f+'</b><i style="--condition:'+f+'%"></i></span><span class="squad-list-status'+(blocked?' blocked':'')+'">'+(blocked?esc(discipline.label(s.discipline,p.id)):squadStatus(p,plan))+'</span></button>';
}
function mindsetView(s,p){
 if(!window.FIFOSMindset)return "";
 const m=window.FIFOSMindset.info(s,p);
 const meters=[["사기",m.morale],["감독 신뢰도",m.trust],["출전 만족도",m.satisfaction]];
 return '<section class="player-mind"><header><b>'+m.name+'</b><strong>경기력 '+(m.effect>0?"+":"")+m.effect+'</strong></header><p>'+m.trait+(m.issue?' · '+window.FIFOSOffice.stages[m.issue].slice(0,2).join(' · '):'')+'</p><div>'+meters.map(([label,v])=>'<span>'+label+'<b>'+v+'</b><i style="--level:'+v+'%;--ink:'+(v<40?"#ae3428":v>=75?"#14735a":"#27547b")+'"></i></span>').join("")+'</div><small>'+m.reason+' · 경기 중 기술 능력치에만 반영</small></section>';
}
function squadGlyph(key){
 const paths={
  search:"M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6",
  pitch:"M2 5h20v14H2z M12 5v14 M2 9h3v6H2 M22 9h-3v6h3 M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0",
  swap:"M3 8h17l-4-4 M21 16H4l4 4",
  detail:"M4 3h16v18H4z M9 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0 M7 17a5 4 0 1 1 10 0",
  train:"M2 9v6m4-9v12m12-12v12m4-9v6M2 12h20",
  archive:"M3 4h18v5H3z M5 9v11h14V9m-10 4h6",
  undo:"M8 4 3 9l5 5M4 9h10a6 6 0 1 1 0 12h-3"
 };
 return '<svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
}
function squadSelection(s,t,p,plan,growthLog){
 if(!p)return "";
 const f=Math.round(fitness.value(s.fitness,p.id)),g=window.FIFOSGrowth.info(s,p.id,growthLog),status=squadStatus(p,plan),blocked=discipline.blocked(s.discipline,p.id);
 const id=esc(p.id),name=esc(p.nameKo||p.name),slot=plan.ids.indexOf(p.id);
 const position=slot<0?p.position:lineup.slots(plan.formation)[slot].position;
 const fit=position===p.position?"":' · '+esc(position)+' 배치 '+slotRating(p,position);
 const best=Object.entries(p.stats||{}).filter(([k,v])=>PLAYER_STATS[k]&&Number.isFinite(v)).sort((a,b)=>b[1]-a[1]).slice(0,3);
 const tool=(icon,action,title)=>'<button type="button" data-'+action+'="'+id+'">'+squadGlyph(icon)+title+'</button>';
 return '<section class="squad-command" aria-label="선택 선수">'+
  '<div class="sq-spotlight">'+stadiumPhoto(t,"sq-backdrop",true)+
   '<button type="button" class="sq-hero-card" data-squad-profile="'+id+'" aria-label="'+name+' 상세정보">'+framedPlayer(p,t)+'</button>'+
   '<div class="sq-profile"><div class="sq-meta"><b>'+status+'</b> '+esc(p.position)+' · OVR '+p.overall+fit+'<span class="sq-more">상세 보기</span></div>'+
    '<h3>'+name+'</h3>'+""+
    (blocked?'<strong class="sq-unavailable">'+esc(discipline.label(s.discipline,p.id))+'</strong>':'')+
    '<div class="sq-vitals"><div><span>체력 <b>'+f+'</b></span><span>Lv. '+g.level+' · '+g.points+' PT</span></div>'+
    '<div class="sq-level '+squadLevel(f)+'"><i style="width:'+f+'%"></i></div>'+
    '<small>다음 레벨까지 '+(g.need-g.played)+'경기</small></div></div></div>'+
  '<div class="sq-attributes" aria-label="주요 능력치">'+best.map(([k,v])=>'<div><span>'+PLAYER_STATS[k]+'</span><b>'+v+'</b><i aria-hidden="true" style="--ability:'+Math.max(0,Math.min(100,v))+'%"></i></div>').join("")+'</div>'+
  '<div class="squad-command-tools">'+tool("detail","player","상세정보")+tool("train","growth-go","훈련")+
   '<button type="button" data-squad-tools aria-expanded="false" aria-controls="sq-manage">관리</button></div>'+
  '<div id="sq-manage">'+(window.ForzaHidden?.trigger(s,p)||"")+
   '<div class="sq-actions">'+placementActions(s,t,p,plan)+tool("archive","card-return","카드 보관함으로 반환")+'</div></div></section>';
}
function squadBoardRow(s,p,t,plan,selected,points){
 const blocked=discipline.blocked(s.discipline,p.id),f=Math.round(fitness.value(s.fitness,p.id)),i=plan.ids.indexOf(p.id),position=i>=0?lineup.slots(plan.formation)[i].position:p.position;
 const id=esc(p.id),name=esc(p.nameKo||p.name),level=p.enhancementLevel||0;
 const condition=blocked?esc(discipline.label(s.discipline,p.id)):'<span class="sq-energy '+squadLevel(f)+'"><i style="width:'+f+'%"></i></span>체력 '+f;
 return '<div class="squad-board-row '+(selected?'selected':'')+(blocked?' unavailable':'')+'">'+
  '<button type="button" class="squad-board-select" data-squad-select="'+id+'" aria-pressed="'+selected+'">'+
  '<span class="squad-board-photo">'+squadPortrait(p)+'</span><span class="squad-board-name"><strong><span class="sq-player-label">'+name+'</span>'+""+'</strong>'+
  '<small><b class="squad-board-position pos-'+ratings.group(position).toLowerCase()+'">'+esc(position)+'</b> '+condition+(points?'<b class="board-pt">'+points+' PT</b>':'')+'</small></span>'+
  '<span class="sq-rating"><small>OVR</small><strong class="squad-board-ovr">'+p.overall+'</strong>'+(level?window.FIFOSPlayerCards.enhancementBadge(level):'')+'</span></button>'+
  '<button type="button" class="squad-board-move" data-squad-choose="'+id+'" title="교체" aria-label="'+name+' 명단 이동" '+(blocked?'disabled':'')+'>'+squadGlyph("swap")+'<span>교체</span></button></div>';
}
function squadPanel(s,l,t){
 const plan=editorPlan(s,t),players=t.players,unavailable=players.filter(p=>discipline.blocked(s.discipline,p.id)).length;
 const metrics=lineup.metrics(discipline.eligible(t,s.discipline),plan);
 const loans=window.FIFOSSquadDevelopment?.read(s);
 return (loans&&(Object.keys(loans.loans).length||loans.returns.length)?squadLoanPanel(s):"")+
 '<section class="squad-workspace squad-list-workspace squad-board-workspace" aria-label="선수단 관리" '+clubTint(t)+'>'+
 '<header class="sq-banner"><label class="sq-find">'+squadGlyph("search")+'<input data-squad-query type="search" autocomplete="off" maxlength="60" enterkeyhint="search" aria-label="선수 이름 또는 등번호 검색" placeholder="선수명 또는 등번호" value="'+esc(state.squadQuery)+'"></label>'+
 '<div class="sq-summary"><span>등록 <b>'+players.length+'명</b></span>'+(unavailable?'<span class="sq-ineligible">출전 불가 <b>'+unavailable+'명</b></span>':'')+
 '<span title="포지션 적합도를 반영한 선발 평균">선발 OVR <b>'+metrics.effective.toFixed(1)+'</b></span></div>'+
 '<button type="button" data-tab="lineup">'+squadGlyph("pitch")+'<b>'+esc(plan.formation)+'</b> 전술</button></header>'+
 squadDesk(s,t,plan)+'<dialog id="squad-player-dialog" class="squad-dialog" aria-labelledby="squad-player-name"></dialog></section>';
}
const squadText=text=>String(text||"").normalize("NFC").toLowerCase().replace(/\s+/g,"");
function squadDesk(s,t,plan){
 const growthLog=window.FIFOSGrowth.ledger(s),query=squadText(state.squadQuery),filter=SQUAD_FILTERS.some(([k])=>k===state.squadFilter)?state.squadFilter:"all",groups=squadGroups(t,plan),players=t.players;
 const points=p=>window.FIFOSGrowth.info(s,p.id,growthLog).points;
 const matches=p=>!query||squadText(p.nameKo).includes(query)||squadText(p.name).includes(query)||
  (p.shirtNumber!=null&&String(p.shirtNumber)===query.replace(/^#/,""));
 const eligible=p=>matches(p)&&(filter==="all"||ratings.group(p.position)===filter)&&(!state.squadReady||points(p)>0);
 const visible=groups.flatMap(([,list])=>list.filter(eligible)),selected=visible.find(p=>p.id===state.squadSelected)||visible[0];
 if(selected)state.squadSelected=selected.id;
 state.squadGroup="all";
 const pool=players.filter(matches),readyCount=pool.filter(p=>points(p)>0&&(filter==="all"||ratings.group(p.position)===filter)).length;
 const readyButton='<button class="squad-ready" type="button" data-squad-ready="1" aria-pressed="'+!!state.squadReady+'">PT 보유 <small>'+readyCount+'</small></button>';
 const filters=SQUAD_FILTERS.map(([k,label])=>'<button type="button" data-squad-filter="'+k+'" class="'+(filter===k?"active":"")+'" aria-pressed="'+(filter===k)+'">'+label+' <small>'+pool.filter(p=>(k==="all"||ratings.group(p.position)===k)&&(!state.squadReady||points(p)>0)).length+'</small></button>').join("");
 const board=groups.map(([label,all],i)=>{
  const list=all.filter(eligible),kind=["start","bench","reserve"][i],count=query||filter!=="all"||state.squadReady?list.length+"명":all.length+(i===0?' / 11':i===1?' / '+lineup.BENCH:'명');
  return '<section class="squad-board-column '+kind+'"><header><h3>'+label+'</h3><span class="sq-group-metrics"><small>평균 OVR '+(list.length?(list.reduce((sum,p)=>sum+p.overall,0)/list.length).toFixed(1):"—")+'</small><strong>'+count+'</strong></span></header><div class="squad-board-list" data-board-group="'+kind+'">'+
   (list.length?list.map(p=>squadBoardRow(s,p,t,plan,p.id===selected?.id,points(p))).join(""):'<p class="squad-board-empty">해당 선수가 없습니다.</p>')+'</div></section>';
 }).join("");
 const undo=!state.lineupDirty&&lineupHistory.get(s)?.length;
 const notice=state.error?'<p class="tac-error" role="alert">'+esc(state.error)+'</p>':state.squadNotice?'<p class="card-transfer-notice" role="status">'+esc(state.squadNotice)+'</p>':"";
 const changes=state.lineupDirty?'<span class="tac-save-status dirty">변경 사항 저장 필요</span>'+button("변경 취소","reset-lineup","button secondary")+button("명단 저장","save-lineup","button primary"):
  undo?'<button class="sq-undo" type="button" data-squad-undo="1" title="이전 배치 복원 ('+undo+')">'+squadGlyph("undo")+'되돌리기</button>':"";
 return '<div class="sq-desk'+(visible.length?'':' is-empty')+'">'+squadSelection(s,t,selected,plan,growthLog)+
 '<div class="sq-rosters"><div class="squad-board-toolbar"><div class="squad-filters" role="group" aria-label="포지션 필터">'+filters+readyButton+'</div>'+
 '<span class="sq-hint" role="status">'+visible.length+'명 표시'+(state.lineupDirty?'':' · 자동 저장')+'</span></div>'+
 ((notice||changes)?'<div class="sq-updates">'+notice+changes+'</div>':'')+
 (visible.length?'<div class="squad-board-grid">'+board+'</div>':'<div class="sq-no-results"><p class="squad-board-empty">'+(state.squadReady&&!readyCount?'훈련 PT를 보유한 선수가 없습니다.':'선택한 조건에 맞는 선수가 없습니다.')+'</p><button type="button" data-squad-reset="1">전체 선수 보기</button></div>')+
 '</div></div>';
}
// Leave the input mounted throughout IME composition, including searches with no matches.
function searchSquad(e){
 const input=e.target;
 if(e.isComposing||state.tab!=="squad"||!input.matches?.("[data-squad-query]")||state.squadQuery===input.value)return;
 const s=state.career,t=byClub(s.clubId);
 state.squadQuery=input.value;
 el.querySelector(".sq-desk").outerHTML=squadDesk(s,t,editorPlan(s,t));
}
el.addEventListener("input",searchSquad);
el.addEventListener("compositionend",searchSquad);
// Keep the roster DOM and scroll position intact when previewing another player.
function previewSquadMember(id){
 const s=state.career,t=byClub(s.clubId),plan=editorPlan(s,t),p=t.players.find(x=>x.id===id);
 if(!p)return;
 state.squadSelected=id;selectLineupPlayer(s,t,plan,id);
 const panel=el.querySelector?.(".squad-command");
 if(!panel)return refreshSquadList();
 const row=[...el.querySelectorAll("[data-squad-select]")].find(b=>b.dataset.squadSelect===id);
 const current=el.querySelector(".squad-board-select[aria-pressed=true]");
 if(!row||row===current)return;
 current?.setAttribute("aria-pressed","false");
 current?.closest(".squad-board-row").classList.remove("selected");
 row.setAttribute("aria-pressed","true");
 row.closest(".squad-board-row").classList.add("selected");
 panel.outerHTML=squadSelection(s,t,p,plan,window.FIFOSGrowth.ledger(s));
}
function refreshSquadList(){const scrolls=Array.from(el.querySelectorAll?.("[data-board-group]")||[]).map(n=>[n.dataset.boardGroup,n.scrollTop]);render();for(const [key,scroll] of scrolls){const list=el.querySelector?.("[data-board-group="+key+"]");if(list)list.scrollTop=scroll;}}
function squadDetail(s,l,t,p,plan,reading=false){
 const f=Math.round(fitness.value(s.fitness,p.id)),blocked=discipline.blocked(s.discipline,p.id),group=ratings.group(p.position),own=t.id===s.clubId;
 const fixtures=own?[...s.fixtures,...Object.values(s.extraMatches||{}),...(s.crownCup?.season===s.season?s.crownCup.rounds||[]:[]).flatMap(r=>r.fixtures||[])].filter(x=>ownCupFixture(x,t.id)&&match.played(x)):[];
 const summary=own?seasonStats.summarize({...s,fixtures},l,null,t.id):{players:[],rated:0,played:0};
 const record=summary.players.find(x=>x.id===p.id),partial=summary.rated<summary.played;
 const appearances=[];
 for(const f of fixtures){
  const side=f.home===t.id?"home":"away",r=f.report;
  if(r?.ratings?.version!==1||!r.ratings.home?.length||!r.ratings.away?.length)continue;
  const row=ratings.rows(r,side).find(x=>x.id===p.id&&x.minutes>0);
  if(!row)continue;
  const opponent=rawClub(side==="home"?f.away:f.home);
  const xi=r[side+"XI"];
  appearances.push({row,opponent:opponent?.nameKo||opponent?.name||"—",label:f.cup?cupLabel(f):f.label||f.round+"R",start:xi?.length?(xi.some(x=>x.id===p.id)?"선발":"교체"):"—"});
 }
 const log=appearances.length?'<details class="fe-season-log"><summary>경기별 기록 · '+appearances.length+'경기</summary><div><span>상대 구단</span><span>출전</span><span>시간</span><span>골</span><span>도움</span></div>'+appearances.map(({row,opponent,label,start})=>'<div><span>'+esc(label)+' · '+esc(opponent)+'</span><span>'+start+'</span><span>'+num(row.minutes)+'분</span><span>'+num(row.goals||0)+'</span><span>'+num(row.assists||0)+'</span></div>').join("")+'</details>':"";
 const statKeys=[...(p.position==="GK"?["diving","handling","kicking","reflexes","positioning"]:["pace","shooting","passing","dribbling","defending","physical"]),"stamina","leadership"];
 const best=statKeys.filter(k=>Number.isFinite(p.stats?.[k])).sort((a,b)=>p.stats[b]-p.stats[a]).slice(0,2);
 const statRow=k=>{const v=p.stats?.[k],known=Number.isFinite(v),pct=known?Math.max(0,Math.min(100,v)):0;return '<div class="squad-detail-stat'+(known&&v>=100?' is-elite':known&&v>=90?' is-high':'')+(best.includes(k)?' is-key':'')+'"><span>'+PLAYER_STATS[k]+'</span><div class="squad-detail-track" aria-hidden="true"><i style="width:'+pct+'%"></i></div><b>'+esc(known?v:"—")+'</b></div>';};
 const cell=(label,value)=>'<div><span>'+label+'</span><strong>'+esc(value)+'</strong></div>';
 const metric=(key)=>record?num(record[key]??0):partial?"—":"0";
 const status=[discipline.medical(s.discipline?.[p.id]),discipline.label(s.discipline,p.id).replace(/^부상 \d+경기(?: · )?/,"")].filter(Boolean).join(" · "),available=blocked?"출전 불가":"출전 가능",profiles=window.FORZAPlayerProfiles,profileFacts=profiles.facts(p,profiles.profileDate(s,l));
 const growth=t.id===s.clubId?window.FIFOSGrowth.info(s,p.id):null;
 const profileNote=profiles.profileNote(p),seasonNote=partial?"이전 버전의 경기 기록이 일부 없어 확인 가능한 기록만 표시합니다.":!summary.rated?"시즌 첫 경기 전":"";
 const profile='<aside class="profile-rail"><div class="profile-identity"><div class="profile-club">'+logo(t,"profile-club-crest")+'<span>'+esc(t.nameKo)+'</span></div><h2 id="squad-player-name">'+esc(p.nameKo||p.name)+'</h2><p class="profile-roman">'+esc(p.name||"")+'</p><div class="profile-tags"><span class="pos-'+group.toLowerCase()+'">'+esc(p.position)+'</span><span class="profile-squad-role">'+squadStatus(p,plan)+'</span>'+(p.shirtNumber!=null?'<span class="profile-shirt-number">No. '+esc(p.shirtNumber)+'</span>':'')+'</div></div><div class="profile-card-stage">'+framedPlayer(p,t)+'</div><div class="profile-facts">'+profileFacts.map(([label,value])=>cell(label,value)).join("")+'</div>'+(profileNote?'<p class="profile-era-note">'+esc(profileNote)+'</p>':"")+(growth?'<div class="profile-growth"><b>LV '+growth.level+'</b><progress aria-label="다음 레벨까지 경기 진행도" max="'+growth.need+'" value="'+growth.played+'"></progress><span>'+growth.played+' / '+growth.need+'경기 · '+growth.points+' PT</span>'+(reading?'':'<button type="button" class="button secondary" data-growth-go="'+esc(p.id)+'">성장 포인트 배분</button>')+'</div>':"")+(!reading&&state.tab==="squad"&&t.id===s.clubId?'<button type="button" class="button secondary squad-card-return" data-card-return="'+esc(p.id)+'">카드 보관함으로 반환</button>':"")+'</aside>';
 const highlights=best.length?'<div class="profile-best"><span>주요 능력</span>'+best.map(k=>'<span>'+esc(PLAYER_STATS[k])+' <b>'+p.stats[k]+'</b></span>').join("")+'</div>':"";
 const abilities='<section class="profile-abilities" aria-labelledby="profile-ability-heading"><div class="profile-section-heading"><h3 id="profile-ability-heading">능력치</h3><div class="profile-overall"><span>종합 능력치</span><strong>'+esc(p.overall??"—")+'</strong></div></div>'+highlights+'<div class="profile-stat-list">'+statKeys.map(statRow).join("")+'</div></section>';
 const condition='<section class="profile-condition" aria-labelledby="profile-state-heading"><h3 id="profile-state-heading">선수 상태</h3><div class="profile-condition-grid"><div class="profile-condition-fitness"><div class="profile-condition-top"><span>체력 <strong class="profile-fitness-label">'+esc(fitness.label(f))+'</strong></span><strong>'+f+'<small> / 100</small></strong></div><div class="squad-detail-fitness '+squadLevel(f)+'" role="meter" aria-label="체력" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+f+'"><i style="width:'+f+'%"></i></div></div><div class="profile-availability '+(blocked?"is-blocked":"is-available")+'"><span>출전 상태</span><strong><i aria-hidden="true"></i>'+available+'</strong>'+(status!==available&&status!=="출전 가능"?'<small>'+esc(status)+'</small>':"")+'</div></div></section>';
 const season=!own?"":'<section class="profile-season" aria-labelledby="profile-season-heading"><div class="profile-section-heading"><h3 id="profile-season-heading">'+esc(s.season)+' 시즌 기록 · 내 구단</h3><span class="profile-season-status">'+summary.rated+' / '+summary.played+' 경기 집계</span></div><div class="profile-season-grid">'+cell("출전",metric("appearances"))+cell("출전 시간",record?num(record.minutes)+"분":partial?"—":"0분")+cell("득점",metric("goals"))+cell("도움",metric("assists"))+cell("평균 평점",record&&Number.isFinite(record.rating)?record.rating.toFixed(2):"—")+cell("MOM",metric("mom"))+'</div>'+(p.position==="GK"?'<p class="profile-season-note">선방 '+metric("saves")+' · 무실점 '+metric("cleanSheets")+'경기</p>':"")+log+(seasonNote?'<p class="profile-season-note">'+esc(seasonNote)+'</p>':"")+(t.id===s.clubId?window.ForzaHidden?.seasonPanel?.(s,p.id,id=>byClub(id)?.nameKo)||"":"")+'</section>' ;
 return '<div class="squad-detail-frame squad-player-profile" '+clubTint(t)+'><header class="squad-detail-top profile-top"><span>선수 상세정보</span><span class="profile-level">'+esc(p.position)+' · OVR '+esc(p.overall??"—")+'</span><button type="button" class="squad-close" data-action="close-player" aria-label="선수 상세정보 닫기" autofocus>×</button></header>'+(window.FORZAPlayerCompare?.profileControls(compareItems(s),t,p)||"")+'<div class="profile-layout" data-view="skills"><div class="profile-switch" role="group" aria-label="선수 정보 보기"><button type="button" data-profile-view="skills" aria-pressed="true">능력치</button><button type="button" data-profile-view="bio" aria-pressed="false">프로필</button><button type="button" data-profile-view="story" aria-pressed="false">선수 이야기</button>'+(own?'<button type="button" data-profile-view="season" aria-pressed="false">시즌 기록</button>':'')+(t.id===s.clubId?'<button type="button" data-profile-view="journey" aria-pressed="false">성장 이력</button><button type="button" data-profile-view="plan" aria-pressed="false">육성 계획</button><button type="button" data-profile-view="events" aria-pressed="false">관계·이벤트</button>':'')+'<button type="button" data-profile-view="value" aria-pressed="false">육성·영입 분석</button>'+'</div>'+profile+'<div class="profile-data">'+abilities+bidView(s,t,p)+developmentCard(s,t,p)+(window.FORZAPlayerStories?.render(p,s,t.id===s.clubId)||"")+(window.FORZAPlayerValue?.render(s,t,p,{ownTeam:t.id===s.clubId?t:byClub(s.clubId),quote:t.id===s.clubId?null:window.FIFOSRoster.quote(s,t,p),balance:t.id===s.clubId?null:transferBudget(s).balance,statName:k=>PLAYER_STATS[k]})||"")+(t.id===s.clubId?season+mindsetView(s,p)+condition+(window.FORZAPlayerJourney?.render(s,p,id=>byClub(id)?.nameKo,k=>PLAYER_STATS[k])||"")+(window.FORZAPlayerPlan?.render(s,t,p,k=>PLAYER_STATS[k])||"")+(window.FORZAPlayerEvents?.profile(s,t,p)||""):"")+'</div></div></div>';
}

function handlePlayerPlan(b){
 const action=b.dataset.playerPlanAction;if(!action)return false;
 if(state.page!=="dashboard"||!state.career||!window.FORZAPlayerPlan)return true;
 const c=state.career,t=byClub(c.clubId),p=t?.players.find(x=>x.id===b.dataset.playerPlanId),P=window.FORZAPlayerPlan,panel=b.closest(".fe-player-plan"),msg=panel?.querySelector(".plan-message");
 try{
  if(state.lineupDirty)throw Error("변경한 선발 명단을 먼저 저장해 주세요.");
  if(!p||!panel)throw Error("내 구단 등록 선수를 확인하세요.");
  let next,notice;
  if(action==="save"){const fields=Object.fromEntries([...panel.querySelectorAll("[data-plan-field]")].map(e=>[e.dataset.planField,e.value]));next=P.save(c,t,p,fields);notice="육성 계획을 저장했습니다.";}
  else if(action==="apply"){next=P.applyFocus(c,t,p);notice="기존 집중 훈련에 적용했습니다.";}
  else if(action==="cancel"){next=P.cancel(c,t,p);notice="계획을 종료했습니다. 기존 집중 훈련은 유지됩니다.";}else return true;
  core.update(careerStorage(),c,next);state.career=next;readSaves();b.closest("dialog.squad-dialog")?.close();render();openRecord(t.id,p.id,"plan");
  const m=el.querySelector('dialog.squad-dialog[open] .plan-message');if(m){m.hidden=false;m.textContent=notice;}
 }catch(e){if(msg){msg.hidden=false;msg.textContent=e.message;}}
 return true;
}
const playerCompare=window.FORZAPlayerCompare?.createSelection();
function compareScope(c=state.career){return c?.id?JSON.stringify([accountMode,accountMode==="cloud"?accountInfo()?.uid||"":"",c.id]):null;}
function compareItems(c=state.career){return playerCompare?.sync(compareScope(c))||[];}
function refreshCompareControls(){
 const items=compareItems(),count=items.length;
 const menu=el.querySelector(".menu-squad,.menu-training,.menu-market");
 if(menu){
  const entry=menu.querySelector(".compare-entry");
  if(!count)entry?.remove();
  else if(!entry){
   const guide=menu.querySelector(":scope > .coach-guide");
   (guide||menu).insertAdjacentHTML(guide?"afterend":"afterbegin",window.FORZAPlayerCompare.entryBar(items));
  }
 }
 el.querySelectorAll("[data-compare-count]").forEach(e=>{e.textContent=count+" / 3";});
 el.querySelectorAll('[data-compare-action="toggle"]').forEach(b=>{
  const selected=items.some(x=>x.id===b.dataset.comparePlayer),full=count>=3&&!selected;
  b.setAttribute("aria-pressed",String(selected));b.disabled=full;
  b.textContent=selected?"비교에서 제외":full?"비교 3명 선택됨":"비교에 추가";b.title=full?"비교 대상은 최대 3명입니다.":"";
 });
}
function paintPlayerComparison(d,restore=false){
 const c=state.career,A=window.FORZAPlayerCompare,balance=transferBudget(c).balance;
 const resolved=A.resolveEntries(c,compareItems(c),id=>byClub(id));
 const columns=A.build(c,resolved,{ownTeam:byClub(c.clubId),quote:(t,p)=>window.FIFOSRoster.quote(c,t,p),balance});
 const old=d.querySelector(".compare-table-scroll"),left=old?.scrollLeft||0,top=old?.scrollTop||0;
 d.innerHTML=A.render(c,columns,{balance,assetBase:base,portrait:squadPortrait});
 const scroll=d.querySelector(".compare-table-scroll");if(restore&&scroll){scroll.scrollLeft=left;scroll.scrollTop=top;}
 if(restore)d.querySelector('[data-compare-action="close"]')?.focus({preventScroll:true});
}
function openPlayerComparison(){
 if(state.page!=="dashboard"||!state.career||!playerCompare)return;
 let d=el.querySelector("#player-compare-dialog");
 if(!d){d=document.createElement("dialog");d.id="player-compare-dialog";d.className="fe-compare-dialog";d.setAttribute("aria-labelledby","player-compare-title");d.addEventListener("close",()=>d.remove(),{once:true});el.appendChild(d);}
 paintPlayerComparison(d);if(!d.open)d.showModal();
}
function handleCompare(b){
 const action=b.dataset.compareAction;if(!action)return false;
 if(state.page!=="dashboard"||!state.career||!playerCompare)return true;
 const c=state.career,key=compareScope(c),d=el.querySelector("#player-compare-dialog");
 if(action==="toggle"){const t=byClub(b.dataset.compareTeam),p=t?.players?.find(x=>x.id===b.dataset.comparePlayer);if(p)playerCompare.toggle(key,{id:p.id,teamId:t.id,name:p.nameKo||p.name});refreshCompareControls();}
 else if(action==="open")openPlayerComparison();
 else if(action==="close")d?.close();
 else if(action==="remove"||action==="clear"){if(action==="clear")playerCompare.clear(key);else playerCompare.remove(key,b.dataset.comparePlayer);refreshCompareControls();if(d?.open)paintPlayerComparison(d,true);}
 return true;
}

let playerDialogSerial=0;
function showPlayerProfileDialog(dialog,markup){
 dialog.innerHTML=markup;
 window.FORZAPlayerStories?.hydrate(dialog);
 const title=dialog.querySelector("#squad-player-name");
 if(title&&dialog.id!=="squad-player-dialog"){title.id=dialog.id+"-name";dialog.setAttribute("aria-labelledby",title.id);}
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
}
function openSquadPlayer(id,book){
 if(book&&state.page==="dashboard"){
  const s=state.career,l=careerLeague(s),t=byClub(book.dataset.club),p=t?.players.find(x=>x.id===id);
  const dialog=book.querySelector("dialog[data-club-player-detail]");if(!p||!dialog)return;
  const plan=t.id===s.clubId?savedLineup(s,t):lineup.defaultPlan(t);
  showPlayerProfileDialog(dialog,squadDetail(s,l,t,p,plan,true));return;
 }
 if(state.page!=="dashboard"||!["overview","squad","lineup","club","training"].includes(state.tab))return;
 const s=state.career,l=careerLeague(s),t=l?.teams.find(x=>x.id===s.clubId),p=t?.players.find(x=>x.id===id),dialog=document.getElementById("squad-player-dialog");if(!p||!dialog)return;
 let plan;try{plan=["lineup","squad"].includes(state.tab)?editorPlan(s,t):savedLineup(s,t)}catch{plan=lineup.defaultPlan(t)}
 showPlayerProfileDialog(dialog,squadDetail(s,l,t,p,plan));
}

// Game-native player transaction dialog. Nothing is persisted until confirmation.
function txFacts(facts=[]){return facts.length?'<dl class="tx-facts">'+facts.map(([k,v,highlight])=>'<div'+(highlight===true?' class="tx-total"':"")+'><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join("")+'</dl>':"";}
function txClubRoute(from,to){return '<div class="tx-route"><div>'+logo(from,"tx-crest")+'<small>이전 구단</small><strong>'+esc(from.nameKo)+'</strong></div><span aria-hidden="true">→</span><div>'+logo(to,"tx-crest")+'<small>영입 구단</small><strong>'+esc(to.nameKo)+'</strong></div></div>';}
function playerTransactionMarkup(x,done=false){
 const money=Number.isFinite(x.amount),signed=money?(x.amount>0?"+":x.amount<0?"−":"")+num(Math.abs(x.amount)):"";
 const label=x.moneyLabel||(x.amount<0?"지급 EP":"획득 EP");
 const before=Number.isFinite(x.balance)?x.balance-x.amount:0;
 // League players can share a portrait sheet with a collection without being pack cards.
 const packCard=x.player.collection&&x.player.face&&window.FIFOSPlayerPacks?.playerCard(x.player,base,false,true);
 const card=packCard||framedPlayer(x.player,x.team);
 if(x.kicker==="CARD SALE"){
  const remaining=x.stored-1;
  return `<dialog id="player-transaction" class="fe-sale ${done?"tx-done":"tx-confirm"}" aria-labelledby="tx-title">
   <div class="sale-head"><h2 id="tx-title">${done?"카드 판매 완료":"선수 카드 판매"}</h2><button type="button" aria-label="닫기" data-tx-close>×</button></div>
   <section><div class="sale-art">${card}</div>
    <div class="sale-details">
     <h3>${esc(x.player.nameKo||x.player.name)}</h3>
     <p>${esc(x.player.position)} · OVR ${esc(x.player.overall)} · 1장</p>
     <div class="sale-amount sale-ep"><span>${done?"판매 수익":"예상 수익"}</span><strong>${signed} <small>EP</small></strong></div>
     <dl><div><dt>${done?"현재 잔액":"판매 후 잔액"}</dt><dd>${num(x.balance)} EP</dd></div>
     <div><dt>${done?"보관함":"판매 후 보관함"}</dt><dd>${num(remaining)}장</dd></div>
     ${x.total>x.stored?'<div><dt>총 보유</dt><dd>'+num(x.total-1)+'장</dd></div>':""}</dl>
    </div>
   </section>
   ${done?"":'<p class="sale-note">'+esc(x.copy)+'</p>'}
   <p class="tx-error" role="alert" hidden></p>
   <div class="sale-actions">${done?'<button type="button" class="tx-primary" data-tx-close data-tx-ack>확인</button>':'<button type="button" data-tx-close data-tx-cancel>취소</button><button type="button" class="tx-primary" data-tx-confirm>1장 판매</button>'}</div>
  </dialog>`;
 }
 const club=x.source&&x.destination?txClubRoute(x.source,x.destination):x.destination?'<div class="tx-club">'+logo(x.destination,"tx-crest")+'<span><small>'+esc(x.destinationLabel||"이적 구단")+'</small><strong>'+esc(x.destination.nameKo)+'</strong></span></div>':"";
 return '<dialog id="player-transaction" class="player-transaction '+(done?"tx-done":"tx-confirm")+(x.kicker==="TRANSFER IN"?" tx-transfer-in":"")+(done&&x.kicker==="TRANSFER IN"?" tx-celebrate":"")+'" aria-labelledby="tx-title"><div class="tx-shell"><header class="tx-header"><div><span>'+esc(done&&x.kicker==="TRANSFER IN"?"TRANSFER COMPLETE":done?"TRANSACTION COMPLETE":x.kicker||"PLAYER TRANSACTION")+'</span><h2 id="tx-title">'+(done&&x.kicker==="TRANSFER IN"?'<span class="tx-result-mark" aria-hidden="true">✓</span>':"")+esc(done?x.successTitle:x.title)+'</h2></div>'+'<button type="button" data-tx-close aria-label="닫기">×</button></header><div class="tx-body"><div class="tx-card">'+card+'</div><div class="tx-info"><h3>'+esc(x.player.nameKo||x.player.name)+'</h3><p class="tx-meta">'+esc(x.player.position)+' · OVR '+esc(x.player.overall)+'</p>'+club+txFacts(x.kicker==="TRANSFER IN" && money?[...(x.facts||[]),["최종 이적료",num(Math.abs(x.amount))+" EP",true]]:x.facts||[])+(money?(x.kicker==="TRANSFER IN"?"":'<div class="tx-money"><small>'+label+'</small><strong>'+signed+' <span>EP</span></strong></div>')+'<div class="tx-balances"><div class="tx-balance"><span>기존 잔액</span><b>'+num(before)+' EP</b></div><div class="tx-balance"><span>'+(done?"현재 잔액":x.disabled&&x.balance<0?"부족 EP":x.kicker==="TRANSFER IN"?"영입 후 잔액":"처리 후 잔액")+'</span><b>'+num(x.disabled&&x.balance<0&&!done?Math.abs(x.balance):x.balance)+' EP</b></div></div>':"")+'<p class="tx-copy">'+esc(done?x.successCopy:x.copy)+'</p></div></div><p class="tx-error" role="alert" hidden></p><footer class="tx-actions">'+(done?'<button type="button" class="tx-primary" data-tx-close data-tx-ack>확인</button>':'<button type="button" data-tx-close data-tx-cancel>취소</button><button type="button" class="tx-primary" data-tx-confirm '+(x.disabled?"disabled":"")+'>'+esc(x.action)+'</button>')+'</footer></div></dialog>';
}
function showPlayerTransaction(x,commit){
 const done=typeof commit!=="function",prev=state.career,origin=document.activeElement;
 const existing=el.querySelector("#player-transaction");if(existing){existing.close();existing.remove();}
 el.insertAdjacentHTML("beforeend",playerTransactionMarkup(x,done));
 const dialog=el.querySelector("#player-transaction");if(!dialog)return;
 const close=(restore=true)=>{dialog.close();dialog.remove();if(restore&&origin?.isConnected)origin.focus?.({preventScroll:true});};
 let busy=false;
 dialog.addEventListener("cancel",e=>{e.preventDefault();if(!busy)close();});
 dialog.addEventListener("click",async e=>{
  const b=e.target.closest("button");if(!b)return;e.stopPropagation();if(busy)return;
  if(b.hasAttribute("data-tx-close")){close();return;}
  if(!b.hasAttribute("data-tx-confirm")||done||b.disabled)return;
  const label=b.textContent;busy=true;b.disabled=true;b.textContent="처리 중…";
  try{
   await careerPaint();
   if(state.career!==prev||!dialog.isConnected)throw Error("구단 정보가 변경되었습니다. 취소 후 다시 시도하세요.");
   const next=commit(); // commit function validates the current transaction before persisting.
   close(false);
   if(x.afterCommit){x.afterCommit(next);return;}
   render();const receipt=x.receipt?.(next)||{};showPlayerTransaction({...x,...receipt,balance:FIFOSEnhancement.ledger(next).balance},null);
  }catch(err){const target=dialog.querySelector(".tx-error");target.hidden=false;target.textContent=err.message||"처리에 실패했습니다.";b.disabled=false;b.textContent=label;busy=false;}
 });
 dialog.showModal();dialog.querySelector(done?"[data-tx-ack]":"[data-tx-cancel]")?.focus({preventScroll:true});
}
function transferToSquad(next,id,name,savesCurrent=false){
 state.career=next;state.lineupDraft=null;state.detailDraft=null;state.lineupDirty=false;state.squadSelected=id;state.squadFilter="all";state.squadQuery="";state.squadReady=false;state.squadGroup="all";state.squadNotice=name+" · 예비 명단 등록 완료";
 state.error="";resetPackUI();state.tab="squad";if(!savesCurrent)readSaves();
}
function clubCardPanel(s){
 const cards=window.FIFOSRoster.clubCards(s),t=rawClub(s.clubId);
 if(!cards.length)return "";
 return '<section class="pack-collection club-card-storage"><header><div><h3>구단 선수 카드</h3><span>'+cards.length+'명 보관 · 선수단으로 다시 등록할 수 있습니다.</span></div></header><div class="pack-collection-grid">'+cards.map(raw=>{const p=window.FIFOSRoster.effective(s,raw);return '<button type="button" class="pack-owned-item" data-club-card-register="'+esc(p.id)+'" aria-label="'+esc(p.nameKo||p.name)+' 선수단 등록">'+framedPlayer(p,t)+'<span class="pack-owned-label">선수단 등록</span></button>';}).join("")+'</div></section>';
}
function transferDialog(mode,id){
 const s=state.career,t=mode==="return"?byClub(s.clubId):rawClub(s.clubId),raw=mode==="return"?t.players.find(p=>p.id===id):window.FIFOSRoster.clubCards(s).find(p=>p.id===id);
 if(!raw)return;
 const p=mode==="return"?raw:window.FIFOSRoster.effective(s,raw);
 const existing=el.querySelector("#card-transfer-dialog");if(existing){if(existing.open)existing.close();existing.remove();}
 const detail=el.querySelector("#squad-player-dialog");if(detail?.open)detail.close();
 const title=mode==="return"?"카드 보관함으로 반환할까요?":"선수단에 등록할까요?",copy=mode==="return"?"선수단에서 제외되며, 선발 또는 후보에 배치되어 있다면 가능한 선수로 명단을 조정합니다. 성장과 경기 기록은 그대로 유지됩니다.":"예비 명단에 추가됩니다. 기존 선발 및 후보 명단은 그대로 유지됩니다.";
 el.insertAdjacentHTML("beforeend",'<dialog class="pack-dialog recruit-confirm-dialog card-transfer-dialog" id="card-transfer-dialog" data-mode="'+mode+'" data-id="'+esc(id)+'" aria-labelledby="card-transfer-title"><div class="recruit-confirm"><header><h2 id="card-transfer-title">'+title+'</h2><button type="button" data-card-transfer-cancel="1" class="recruit-confirm-close" aria-label="취소">×</button></header><div class="recruit-confirm-body"><div class="recruit-confirm-card">'+framedPlayer(p,t)+'</div><div><strong>'+esc(p.nameKo||p.name)+'</strong><p>'+esc(p.position)+' · OVR '+p.overall+'</p><p>'+copy+'</p></div></div><p class="pack-error" role="alert" id="card-transfer-error" hidden></p><footer><button type="button" class="pack-btn" data-card-transfer-cancel="1">취소</button><button type="button" class="pack-btn primary" data-card-transfer-confirm="1">'+(mode==="return"?"카드 반환":"예비 명단에 등록")+'</button></footer></div></dialog>');
 const dialog=el.querySelector("#card-transfer-dialog");dialog?.showModal();dialog?.querySelector('[data-card-transfer-cancel]')?.focus();
}
function handleCardTransfer(b){
 if(state.page!=="dashboard")return false;
 const d=b.dataset;
 if(d.cardReturn&&state.tab==="squad"){transferDialog("return",d.cardReturn);return true;}
 if(d.clubCardRegister&&state.tab==="cards"){transferDialog("register",d.clubCardRegister);return true;}
 if(!d.cardTransferCancel&&!d.cardTransferConfirm)return false;
 const dialog=el.querySelector("#card-transfer-dialog");if(!dialog?.open)return true;
 if(d.cardTransferCancel){dialog.close();dialog.remove();return true;}
 try{
  if(state.lineupDirty)throw Error("선발 명단의 변경 사항을 먼저 저장하거나 취소하세요.");
  const prev=state.career,t=rawClub(prev.clubId),id=dialog.dataset.id,mode=dialog.dataset.mode,api=window.FIFOSRoster;
  if(mode==="return"&&state.tab==="squad"){
   const p=byClub(prev.clubId).players.find(x=>x.id===id),next=api.returnToCards(prev,t,id);core.update(careerStorage(),prev,next);state.career=next;state.lineupDraft=null;state.detailDraft=null;state.lineupDirty=false;state.squadNotice="";state.error="";resetPackUI();packUI.notice=(p.nameKo||p.name)+" · 카드 반환 완료";state.tab="cards";readSaves();
  }else if(mode==="register"&&state.tab==="cards"){
   const p=api.clubCards(prev).find(x=>x.id===id);if(!p)throw Error("보관 중인 구단 카드가 아닙니다.");
   const next=api.register(prev,packPlayers||[],t,id);core.update(careerStorage(),prev,next);transferToSquad(next,id,p.nameKo||p.name);
  }else return true;
  const moved=mode==="return"?window.FIFOSRoster.clubCards(state.career).find(x=>x.id===id):byClub(state.career.clubId).players.find(x=>x.id===id);
  dialog.close();dialog.remove();render();
  if(moved&&mode==="return")showPlayerTransaction({player:moved,team:byClub(state.career.clubId),successTitle:"카드 반환 완료",successCopy:"선수를 카드 보관함으로 이동했습니다. 성장과 경기 기록은 유지됩니다."},null);
 }catch(e){const target=dialog.querySelector("#card-transfer-error");if(target){target.hidden=false;target.textContent=e.message||"카드 이동에 실패했습니다."}}
 return true;
}
function bulkCardToolbar(){
 const n=packUI.bulkIds?.length||0,on=!!packUI.bulkMode;
 const sale=FIFOSPlayerPacks.cardCopies(state.career).some(card=>card.state==="storage");
 if(!sale&&FIFOSRoster.clubCards(state.career).length<2)return "";
 return '<section class="bulk-card-tools" aria-label="카드 일괄 관리"><div><strong>카드 일괄 관리</strong><span data-bulk-card-count role="status">'+(on?n+' / 10명 선택':'최대 10명 선택')+'</span></div><div><button type="button" data-bulk-card-toggle aria-pressed="'+on+'">'+(on?'선택 취소':'선수단 일괄 등록')+'</button>'+(sale&&!on?'<button type="button" data-bulk-sale '+(!packPlayers?'disabled':'')+'>일괄 판매</button>':'')+'<button type="button" class="bulk-card-submit" data-bulk-card-submit '+(!on||!n?'disabled':'')+' '+(!on?'hidden':'')+'>선수단 등록 ('+n+'명)</button></div></section>';
}
function bulkCardEligible(){
 const c=state.career,existing=new Set((byClub(c.clubId)?.players||[]).map(p=>p.id.replace(/^PACK-/,"")));
 return new Set([...window.FIFOSRoster.clubCards(c).map(p=>p.id),...window.FIFOSPlayerPacks.cardCopies(c).filter(x=>x.state==="storage").map(x=>x.playerId)].filter(id=>!existing.has(id.replace(/^PACK-/,""))));
}
function syncBulkCards(){
 if(state.page!=="dashboard"||state.tab!=="cards")return;
 const on=!!packUI.bulkMode,eligible=bulkCardEligible(),ids=(packUI.bulkIds||[]).filter(id=>eligible.has(id));packUI.bulkIds=ids;
 const toolbar=el.querySelector(".bulk-card-tools");if(!toolbar)return;
 toolbar.outerHTML=bulkCardToolbar();
 for(const card of el.querySelectorAll(".pack-owned-item[data-pack-player],.pack-owned-item[data-club-card-register]")){
  const id=card.dataset.packPlayer||card.dataset.clubCardRegister,can=eligible.has(id),picked=ids.includes(id);
  card.classList.toggle("bulk-card-pickable",on&&can);card.classList.toggle("bulk-card-picked",on&&picked);card.classList.toggle("bulk-card-unavailable",on&&!can);
  let mark=card.querySelector(".bulk-card-check");
  if(on){
   card.setAttribute("aria-pressed",String(picked));card.setAttribute("aria-disabled",String(!can));
   if(!mark){mark=document.createElement("span");mark.className="bulk-card-check";mark.setAttribute("aria-hidden","true");card.append(mark);}
   mark.textContent=can?(picked?"✓":""):"–";
  }else{card.removeAttribute("aria-pressed");card.removeAttribute("aria-disabled");mark?.remove();}
 }
}
let bulkCardBusy=false;
async function commitBulkCards(){
 if(bulkCardBusy)return;
 const prev=state.career,ids=[...(packUI.bulkIds||[])];
 if(!ids.length||ids.length>10)return;
 if(state.lineupDirty){FIFOSDialogs.notice({title:"명단 저장 필요",kind:"warning",copy:"선발 명단의 변경 사항을 먼저 저장하거나 취소하세요."});return;}
 bulkCardBusy=true;
 try{
  const yes=await FIFOSDialogs.ask({title:ids.length+"명을 선수단에 등록할까요?",copy:"선택한 선수는 예비 명단에 추가됩니다. 기존 선발과 후보 명단은 유지됩니다.",action:"선수단 등록"});
  if(!yes||state.career!==prev||state.tab!=="cards")return;
  const eligible=bulkCardEligible();if(ids.some(id=>!eligible.has(id)))throw Error("등록할 수 없는 선수가 포함되어 있습니다.");
  const next=window.FIFOSRoster.registerMany(prev,packPlayers||[],rawClub(prev.clubId),ids);
  core.update(careerStorage(),prev,next);state.career=next;state.error="";state.lineupDraft=null;state.detailDraft=null;state.lineupDirty=false;
  packUI.bulkMode=false;packUI.bulkIds=[];packUI.notice=ids.length+"명 · 예비 명단 등록 완료";readSaves();render();
  FIFOSDialogs.notice({title:ids.length+"명 선수단 등록 완료",kind:"success",copy:"선수단 관리에서 등록된 선수를 확인하고 배치할 수 있습니다."});
 }catch(e){FIFOSDialogs.notice({title:"선수단 등록 실패",kind:"error",copy:e.message||"다시 시도해 주세요."});}
 finally{bulkCardBusy=false;}
}
function handleBulkCard(b){
 if(state.page!=="dashboard"||state.tab!=="cards")return false;
 const d=b.dataset;
 if(d.bulkSale!==undefined){
  if(!packPlayers||packUI.bulkMode||bulkCardBusy)return true;
  const prev=state.career;
  FEStars.openSale(el,prev,packPlayers,base,(next,count,total)=>{
   if(state.tab!=="cards"||state.career!==prev)throw Error("카드 목록이 변경됐습니다. 다시 선택하세요.");
   core.update(careerStorage(),prev,next);state.career=next;readSaves();
   packUI.error="";packUI.reveal=null;packUI.notice=count+"장 판매 완료 · +"+num(total)+" EP";render();
  });
  return true;
 }
 if(d.bulkCardToggle!==undefined){packUI.bulkMode=!packUI.bulkMode;packUI.bulkIds=[];syncBulkCards();return true;}
 if(d.bulkCardSubmit!==undefined){commitBulkCards();return true;}
 const id=d.packPlayer||d.clubCardRegister;
 if(!packUI.bulkMode||!id)return false;
 if(!bulkCardEligible().has(id))return true;
 const ids=packUI.bulkIds||[];
 if(ids.includes(id))packUI.bulkIds=ids.filter(x=>x!==id);
 else if(ids.length<10&&!ids.some(x=>x.replace(/^PACK-/,"")===id.replace(/^PACK-/,"")))packUI.bulkIds=[...ids,id];
 else{FIFOSDialogs.notice({title:"최대 10명 선택",copy:"최대 10명까지 서로 다른 선수를 선택할 수 있습니다."});return true;}
 syncBulkCards();b.focus({preventScroll:true});return true;
}
function resetPackUI(){clearTimeout(packTimer);packTimer=null;packUI={fast:!!packUI.fast,collectionMode:"owned",filter:"all",error:"",reveal:null};}
function loadStarChallenger(){
 if(challengerData)return Promise.resolve(challengerData);
 if(challengerRequest)return challengerRequest;
 challengerError="";
 challengerRequest=startupJson(new URL("data/star-challenger-league.json?v=active1",base),12000).then(data=>{
  window.FIFOSStarChallengerRoster.validate(data);
  if(!data.competition.enabled||!data.competition.cardPackEnabled)throw Error("대회가 준비 중입니다.");
  challengerTeams=window.FIFOSStarChallengerRoster.materialize(data);
  challengerData=data;return data;
 }).catch(err=>{challengerError="스타 챌린저 선수단을 불러오지 못했습니다. 다시 시도하세요.";console.error(err);return null;}).finally(()=>{challengerRequest=null;if(state.page==="dashboard"&&state.tab==="challenger")render();});
 return challengerRequest;
}
function loadSpecialPacks(){if(packPlayers)return Promise.resolve(packPlayers);if(packRequest)return packRequest;packLoadError="";
 packRequest=Promise.all([startupJson(new URL("data/special-players.json?v=historical-legend1",base),12000),loadStarChallenger()]).then(([data,challenger])=>{
  if(!challenger)throw Error("스타 챌린저 카드 데이터 오류");
  packPlayers=window.FIFOSPlayerPacks.careerCatalog(window.FIFOSPlayerPacks.validate(data),leagues,window.FIFOSStarChallengerRoster.cardPool(challenger));window.FIFOSRoster?.setCatalog(packPlayers,leagues.find(l=>l.id==="NED1")?.teams.flatMap(t=>t.players));
 }).catch(err=>{packLoadError="선수팩 데이터를 불러오지 못했습니다. 다시 시도하세요.";console.error(err)}).finally(()=>{packRequest=null;if(state.page==="dashboard"&&["packs","cards","legend-catalog"].includes(state.tab))render()});return packRequest;}

let legendCatalogUI={};
function legendCatalogContext(s,t){
 if(legendCatalogUI.careerId!==s.id)legendCatalogUI={careerId:s.id,series:"all",query:"",ownedOnly:false,page:0};
 return {ui:legendCatalogUI,status:FIFOSLegendCatalog.ownership(FIFOSPlayerPacks.cardCopies(s),t.players,window.FIFOSRoster?.clubCards(s)||[])};
}
function legendCatalogPanel(s,t){
 if(!packPlayers){
  if(!packRequest&&!packLoadError)loadSpecialPacks();
  return '<section class="legend-catalog-loading"><h2>선수 도감</h2><p role="status">'+(packLoadError?esc(packLoadError):"레전드 선수 데이터를 불러오는 중…")+'</p>'+(packLoadError?'<button type="button" class="pack-btn" data-pack-retry="1">다시 시도</button>':"")+'</section>';
 }
 const {ui,status}=legendCatalogContext(s,t);
 return FIFOSLegendCatalog.view(packPlayers,status,base,ui);
}
function packPanel(s,dialogOnly=false,reveal=packUI.reveal){if(!packPlayers){if(!packRequest&&!packLoadError)loadSpecialPacks();return '<section class="pack-workspace"><header class="pack-head"><div><h2>'+(state.tab==="cards"?"카드관리":"선수팩")+'</h2><p>'+(packLoadError?esc(packLoadError):"선수팩 데이터를 불러오는 중…")+'</p></div>'+(packLoadError?'<button type="button" class="pack-btn" data-pack-retry="1">다시 시도</button>':"")+'</header></section>';}try{return window.FIFOSPlayerPacks.view(s,packPlayers,base,{...packUI,reveal,dialogOnly,lazyOdds:true,rosterIds:dialogOnly&&reveal&&!reveal.detail&&(reveal.phase==="opening"||reveal.quote||reveal.boxTickets)?[]:byClub(s.clubId)?.players?.map(p=>p.id)||[],surface:state.tab==="cards"?"collection":"guide"});}catch(e){return '<section class="pack-workspace"><p role="alert" class="pack-error">'+esc(e.message)+'</p></section>'}}
el.addEventListener("change",e=>{
 if(e.target.matches?.('input[name="pack-reveal-mode"]')&&state.tab==="packs")packUI.fast=e.target.value==="fast";
});
function primePackSound(e){
 if(["packs","cards"].includes(state.tab)&&e.target.closest?.("button:is([data-pack-open],[data-pack-repeat],[data-ten-review],[data-pack-replay]):enabled"))window.ForzaPackSound?.prepare?.();
}
el.addEventListener("pointerdown",primePackSound,{passive:true});
el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" ")primePackSound(e);});
// The roster-wide odds are only needed if the manager expands the table.
el.addEventListener("toggle",e=>{
 const panel=e.target;
 if(!panel?.open||!panel.matches?.(".pack-all-odds[data-load-odds]")||!packPlayers)return;
 panel.querySelector("tbody").innerHTML=window.FIFOSPlayerPacks.oddsRows(packPlayers,state.career.specialPacks?.owned||[]);
 panel.removeAttribute("data-load-odds");
},true);
// Keep the shop mounted through the whole reveal. Reuse the native modal so
// that switching phases doesn't briefly restore focus to the purchase button.
function renderPackDialog(){
 const root=el.querySelector(".pack-workspace");
 if(!root||!packUI.reveal)return render();
 const template=document.createElement("template");
 template.innerHTML=packPanel(state.career,true);
 const fresh=template.content.firstElementChild;
 if(fresh?.id!=="pack-reveal")return render();
 // Keep the main flip and grade cues even on phones with tight GPU budgets.
 if(window.navigator?.deviceMemory<=4||window.navigator?.hardwareConcurrency<=4||window.matchMedia?.("(max-width: 760px)")?.matches){
  fresh.querySelector(".opening")?.classList.add("walk-compact");
  fresh.querySelector(".ten-grid")?.classList.add("ten-compact");
 }
 // On single draws, sync the delayed prize to the first frame of the wrapper.
 const prize=fresh.querySelector(".walk-prize");
 if((!packUI.reveal.quote||packUI.reveal.boxTickets)&&prize?.getAnimations&&window.requestAnimationFrame){
  prize.hidden=true;
  window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>{
   if(!prize.isConnected)return;
   prize.hidden=false;
   // Read the compositor's clock after layout. On slow devices the foil may
   // still be pending, so wall time since the click is not its playback time.
   window.requestAnimationFrame(()=>{
    if(!prize.isConnected)return;
    const stage=prize.closest(".walk-stage");
    const animations=stage.getAnimations({subtree:true});
    const foil=animations.find(a=>a.animationName==="walk-arrive");
    if(!foil)return;
    const cues=animations.filter(a=>a.animationName?.startsWith("walk-")&&prize.contains(a.effect?.target));
    Promise.all([foil,...cues].map(a=>a.ready)).then(()=>{
     if(!prize.isConnected||foil.startTime==null)return;
     for(const cue of cues)if(cue.startTime!=null)cue.startTime=foil.startTime;
    }).catch(()=>{}); // Skipping cancels any pending animations.
   });
  }));
 }
 const dialog=root.querySelector("#pack-reveal");
 if(!dialog){
  root.append(fresh);
  mountPackDialog();
  return;
 }
 // Remove the focused control before changing the dialog geometry. Doing
 // it afterwards forces layout of the old children under the new styles.
 dialog.replaceChildren(...fresh.childNodes);
 dialog.className=fresh.className;
 for(const attr of ["aria-labelledby","aria-describedby"]){
  if(fresh.hasAttribute(attr))dialog.setAttribute(attr,fresh.getAttribute(attr));
  else dialog.removeAttribute(attr);
 }
 mountPackDialog(true);
 if(dialog.classList.contains("ten-results"))dialog.scrollTop=0;
}
let walkoutStadium;
function preparePackStadium(){
 if(walkoutStadium||packUI.fast||packMotionReduced()||!window.Image)return;
 walkoutStadium=new Image();
 walkoutStadium.fetchPriority="low";
 walkoutStadium.decoding="async";
 walkoutStadium.src=new URL("public/assets/match-scenes/kickoff-ball.webp",base).href;
 walkoutStadium.decode?.().catch(()=>{walkoutStadium=null;});
}
function packMotionReduced(){
 return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches||document.documentElement?.dataset?.forzaReduceMotion==="true";
}
// Playback only reads a committed draw. Replays never run a shop action.
function playPackReveal(player,reveal){
 const api=window.FIFOSPlayerPacks,grade=reveal.boxTickets?null:api.grade(player);
 clearTimeout(packTimer);
 packUI.reveal=reveal;
 if(reveal.instant)finishPackReveal();
 else{
  renderPackDialog();
  packTimer=setTimeout(()=>{if(packUI.reveal===reveal)finishPackReveal();},api.revealMs(player,!!reveal.boxTickets));
 }
 window.ForzaPackSound?.play(grade?.id||"box",reveal.instant,grade?.hit);
}
// Draws change only their receipt ledger. Reuse the validated save/update path without
// a second encode/decode of the full career, while keeping synchronous stale-save checks.
function savePackDraw(previous,next){
 const records=core.updateGrowth(careerStorage(),previous,next);
 state.career=next;saves=records.filter(s=>Object.hasOwn(core.NAMES,s.leagueId));state.storageError="";
}
function presentDraw(result,extra={}){
 packUI.error="";packUI.collectionMode="owned";packUI.filter="all";
 // Keep visible balances current even while the inventory behind the modal is inert.
 const tickets=ticketBalance(state.career),ep=window.FIFOSEnhancement?.ledger(state.career)?.balance;
 const setBalance=(selector,value)=>{const node=document.querySelector?.(selector);if(node&&node.textContent!==num(value))node.textContent=num(value);};
 setBalance(".frame-tickets b",tickets);setBalance(".pack-balance strong",tickets);
 if(Number.isFinite(ep)){setBalance(".frame-ep b",ep);setBalance(".fe-ep-balance + strong",ep);}
 playPackReveal(result.player,{...extra,playerId:result.player?.id,cardId:result.record?.cardId,boxTickets:result.boxTickets,
  packId:result.pack.id,phase:"opening",instant:!!(packUI.fast||packMotionReduced())});
}
function replayPackReveal(){
 const r=packUI.reveal;
 if(!r||r.phase!=="revealed"||r.detail||r.confirmRegister||r.boxTickets||packMotionReduced())return;
 const player=packPlayers.find(p=>p.id===(r.items?.[0]?.playerId||r.playerId));
 if(!player)return;
 playPackReveal(player,{...r,playerId:player.id,phase:"opening",replay:true,instant:false,
  replayScroll:el.querySelector(r.quote?"#pack-reveal":"#pack-reveal .pack-profile-layout")?.scrollTop||0});
}
function finishPackReveal(skip=false){
 const r=packUI.reveal;
 if(r?.phase!=="opening")return;
 clearTimeout(packTimer);packTimer=null;
 if(skip)window.ForzaPackSound?.stop();
 packUI.reveal={...r,phase:"revealed",replay:false,instant:!!(r.instant||skip||r.replay)};
 if(state.page!=="dashboard"||!["packs","cards"].includes(state.tab))return;
 if(!showPreparedBatch(r))renderPackDialog();
 if(r.replay){
  const dialog=el.querySelector("#pack-reveal");
  if(dialog){
   const pane=dialog.querySelector(".pack-profile-layout")||dialog;
   pane.scrollTop=r.replayScroll;
   dialog.querySelector("[data-pack-replay]")?.focus({preventScroll:true});
  }
 }
}
function closePackReveal(){
 const reveal=packUI.reveal;
 if(reveal?.quote&&reveal.detail){
  packUI.reveal={...reveal,detail:false,confirmRegister:false,instant:true};packUI.error="";renderPackDialog();
  const dialog=el.querySelector(".ten-results");
  if(dialog)dialog.scrollTop=reveal.scroll||0;
  el.querySelector('[data-ten-index="'+reveal.index+'"]')?.focus({preventScroll:true});return;
 }
 if(reveal?.quote)packUI.error="";
 clearTimeout(packTimer);packTimer=null;packUI.reveal=null;render();
 // Wait for the shop tabs and collection search to restore their visible rows.
 window.requestAnimationFrame?.(()=>{
  if(packUI.reveal||state.page!=="dashboard"||!["packs","cards"].includes(state.tab))return;
  const target=reveal?.quote?el.querySelector('[data-ten-review="'+reveal.packId+'"]'):reveal?.origin==="grid"?Array.from(el.querySelectorAll("[data-pack-player]")).find(b=>b.dataset.packPlayer===reveal.playerId):reveal?.detail?el.querySelector("[data-pack-last]"):el.querySelector('[data-pack-open="'+reveal?.packId+'"]');
  const visible=target&&!target.disabled&&target.getClientRects().length;
  const fallback=el.querySelector('.menu-packs .ct-tabs [aria-pressed="true"],.menu-cards .pack-filter-group .active');
  const button=visible?target:fallback||el.querySelector(".pack-collection-link button");
  button?.focus({preventScroll:true});
  if(button&&!visible)button.scrollIntoView({block:"nearest"});
 });
}
function cancelRecruitConfirmation(){if(packUI.reveal){packUI.reveal={...packUI.reveal,confirmRegister:false};packUI.error="";renderPackDialog();}}
// Use the same modal throughout. Prepare the receipt under
// the opaque opening. Only the already committed draw can populate it.
const batchReceipts=new WeakMap();
// A stale CDN cache must never leave a thumbnail blank. Restore both the
// full-size URL and its crop before retrying, only once per image.
el.addEventListener("error",event=>{
 const image=event.target;
 if(!image.matches?.("#pack-reveal .ten-grid img[data-pack-full]"))return;
 const {packFull,fullStyle}=image.dataset;
 delete image.dataset.packFull;
 image.style.cssText=fullStyle;
 image.src=packFull;
},true);
function prepareBatchResult(dialog,reveal){
 const opening=dialog.querySelector(".opening");
 const wrapper=opening.querySelector(".walk-wrapper");
 // Use the time between the foil landing and the final hold. Waiting for
 // the flip to finish left only a few frames to lay out all ten cards.
 // Keep each mount in a separate idle slot and cancel on skip or replay.
 const active=()=>opening.isConnected&&packUI.reveal===reveal;
 const afterPaint=fn=>window.requestAnimationFrame(()=>{
  if(!active())return;
  if(window.requestIdleCallback)window.requestIdleCallback(fn,{timeout:42});
  else window.requestAnimationFrame(fn);
 });
 const prepare=()=>{
  if(!active())return;
  const template=document.createElement("template");
  template.innerHTML=packPanel(state.career,true,{...reveal,phase:"revealed"});
  const receipt=template.content.querySelector(".ten-results");
  if(!receipt)return;
  const title=receipt.querySelector("h2"),grid=receipt.querySelector(".ten-grid");
  title.removeAttribute("id");
  grid.dataset.instant="pending";
  if(opening.classList.contains("walk-compact"))grid.classList.add("ten-compact");
  const cards=Array.from(grid.children);
  grid.replaceChildren();
  const parts=Array.from(receipt.children);
  for(const part of parts)part.inert=true;
  dialog.append(...parts);
  // Defer unscheduled requests on slow connections. The hidden preloader
  // initiates two at a time. A skip releases any remaining URLs immediately.
  const sources=new Map(Array.from(opening.querySelectorAll("[data-pack-sheet]"),i=>[i.dataset.src,i]));
  const waiting=new Map();
  const mount=card=>{
   const image=card.querySelector("img"),src=image?.getAttribute("src");
   const sheet=sources.get(src);
   if(sheet&&!reveal.replay&&!sheet.hasAttribute("src")){
    image.removeAttribute("src");
    waiting.set(image,src);
    const ready=()=>{if(waiting.delete(image)&&active())image.src=src;};
    sheet.addEventListener("load",ready,{once:true});
    sheet.addEventListener("error",ready,{once:true});
   }
   grid.append(card);
  };
  const mountNext=()=>{
   if(!active())return;
   // The featured card gets its own pass. Append the other cards a row
   // at a time so the grid needn't reflow on every individual insertion.
   const count=grid.childElementCount?3:1;
   cards.splice(0,count).forEach(mount);
   if(cards.length)afterPaint(mountNext);
  };
  afterPaint(mountNext);
  batchReceipts.set(reveal,()=>{
   if(!opening.isConnected)return false;
   for(const [image,src] of waiting)image.src=src;
   waiting.clear();
   if(cards.length)grid.append(...cards);
   opening.remove();
   title.id="pack-dialog-title";
   for(const part of parts)part.inert=false;
   grid.dataset.instant=String(!!packUI.reveal.instant);
   dialog.className="ten-dialog ten-results";
   mountPackDialog(true);
   return true;
  });
 };
 wrapper?.addEventListener("animationend",event=>{
  if(event.animationName==="walk-arrive"&&event.target===wrapper)afterPaint(prepare);
 });
}
function showPreparedBatch(reveal){
 const show=batchReceipts.get(reveal);
 batchReceipts.delete(reveal);
 return show?.();
}
function mountPackDialog(reuse=false){
 const dialog=el.querySelector?.("#pack-reveal");if(!dialog)return;
 if(!reuse)try{dialog.showModal?.()}catch{}
 // The portrait on stage has priority. The other atlases have no src
 // until a slot is free. A skip detaches the queue and results load normally.
 if(packUI.reveal?.phase==="opening"){
  if(packUI.reveal.quote&&!packUI.reveal.boxTickets&&window.requestAnimationFrame)prepareBatchResult(dialog,packUI.reveal);
  const hero=dialog.querySelector?.(".walk-face .pack-face img");
  hero?.decode?.().catch(()=>{});
  const queue=Array.from(dialog.querySelectorAll?.("[data-pack-sheet]")||[]);
  if(queue.length&&!packUI.reveal.replay){
   // Let the browser fetch the small compressed files first. Decode them
   // in sequence on idle frames so a hot cache cannot monopolize the reveal.
   const ready=[];
   let busy=false;
   const schedule=()=>{
    if(busy||!ready[0]?.isConnected)return;
    busy=true;
    const decodeNext=async()=>{
     const image=ready.shift();
     if(!image.isConnected)return;
     try{await image.decode();}catch{} // Results retry a failed preview normally.
     busy=false;
     schedule();
    };
    if(window.requestIdleCallback)window.requestIdleCallback(decodeNext,{timeout:125});
    else window.requestAnimationFrame(decodeNext);
   };
   const warm=()=>{
    const image=queue.shift();
    if(!image?.isConnected)return;
    image.onload=()=>{
     if(!image.isConnected)return;
     if(image.decode){ready.push(image);schedule();}
     warm();
    };
    image.onerror=warm;
    image.src=image.dataset.src;
   };
   // Leave the first frames to the foreground art.
   const begin=()=>{warm();warm();};
   if(window.requestIdleCallback)window.requestIdleCallback(begin,{timeout:200});
   else window.requestAnimationFrame?.(begin);
  }
 }
 if(!reuse)dialog.addEventListener?.("cancel",event=>{
  event.preventDefault();
  if(packUI.reveal?.confirmRegister)cancelRecruitConfirmation();
  else if(packUI.reveal?.phase==="opening")finishPackReveal(true);
  else closePackReveal();
 });
 const target=packUI.reveal?.confirmRegister?"[data-pack-register-cancel]":packUI.reveal?.phase==="opening"?"[data-pack-skip]":dialog.classList?.contains("pack-award")?"#award-title":"[data-pack-close]";
 const control=dialog.querySelector?.(target);
 // Focus after painting so the click handler does not force a layout.
 const focus=()=>{if(control&&control.isConnected!==false&&control!==document.activeElement)control.focus?.({preventScroll:true});};
 if(reuse&&packUI.reveal?.quote&&window.requestAnimationFrame&&
    (packUI.reveal.phase==="opening"||!packUI.reveal.instant&&dialog.classList.contains("ten-results"))){
  const previous=document.activeElement;
  window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>{
   // Don't steal focus from someone who has already tabbed into the result.
   if(document.activeElement===previous||document.activeElement===document.body)focus();
  }));
 }
 else focus();
}
let cardTradeIds=[],cardTradeAnimating=false;
function cardTradeDialog(error=""){
 const api=window.FIFOSPlayerPacks,c=state.career;
 let dialog=el.querySelector("#card-trade-dialog");
 const scroll=dialog?.querySelector(".card-trade-pool")?.scrollTop||0;
 if(!dialog){
  dialog=document.createElement("dialog");dialog.id="card-trade-dialog";dialog.className="pack-dialog card-trade-dialog";dialog.setAttribute("aria-labelledby","card-trade-title");
  dialog.addEventListener("close",()=>{dialog.remove();cardTradeIds=[];});el.appendChild(dialog);
 }
 const markup=api.tradeMarkup(c,packPlayers,cardTradeIds,error,base);
 if(dialog.open&&dialog.querySelector(".card-trade-list")){
  // Keep the existing image nodes and scroll position; selection only changes controls.
  const t=document.createElement("template");t.innerHTML=markup;
  for(const selector of [".card-trade-summary",".card-trade-selection","footer"])dialog.querySelector(selector).replaceWith(t.content.querySelector(selector));
  for(const b of dialog.querySelectorAll(".card-trade-list [data-card-trade-pick]")){
   const picked=cardTradeIds.includes(b.dataset.cardTradePick);b.setAttribute("aria-pressed",String(picked));b.disabled=cardTradeIds.length===5&&!picked;
  }
 }else dialog.innerHTML=markup;
 if(!dialog.open)dialog.showModal();
 dialog.querySelector(".card-trade-pool").scrollTop=scroll;
}
function closeCardTrade(){
 const d=el.querySelector("#card-trade-dialog");if(d){d.close();d.remove();}cardTradeIds=[];
}
function animateCardTrade(result,dialog){
 const cards=Array.from(dialog.querySelectorAll(".card-trade-selection .trade-player-card"),node=>node.cloneNode(true));
 const grade=FIFOSPlayerPacks.grade(result.player),careerId=state.career.id;
 cardTradeAnimating=true;
 dialog.classList.add("trade-reveal-stage");dialog.style.setProperty("--trade-accent",grade.id==="legend"?"#f0c260":"#83c6f6");
 dialog.innerHTML='<header class="card-trade-head"><h2 id="card-trade-title">트레이드 진행 중</h2></header><div class="trade-merge"><div class="trade-merge-cards"></div><div class="trade-merge-core" aria-hidden="true"><span>FE</span></div><div class="trade-merge-light"></div><div class="trade-merge-label"><strong>카드 교환 중</strong><small>새 선수를 찾고 있습니다.</small></div><div class="trade-load"><i></i></div></div><footer><button class="pack-btn" type="button" data-trade-skip>결과 바로 보기</button></footer>';
 const holder=dialog.querySelector(".trade-merge-cards");cards.forEach((node,i)=>{node.style.setProperty("--i",i);holder.append(node)});
 const finish=()=>{
  if(!cardTradeAnimating)return;cardTradeAnimating=false;clearTimeout(timer);
  closeCardTrade();
  if(state.career?.id!==careerId||state.page!=="dashboard"||state.tab!=="cards")return;
  packUI.error="";packUI.notice=result.player.nameKo+" · OVR "+result.player.overall+" 트레이드 획득 완료";packUI.collectionMode="owned";packUI.filter="all";
  packUI.reveal={playerId:result.player.id,cardId:result.record.cardId,packId:"trade",phase:"revealed",detail:true,origin:"trade"};
  window.ForzaPackSound?.play(grade.id,packMotionReduced(),grade.hit);
  render();
 };
 dialog.querySelector("[data-trade-skip]").onclick=finish;
 dialog.addEventListener("cancel",event=>{event.preventDefault();finish()},{once:true});
 const timer=setTimeout(finish,packMotionReduced()?120:grade.id==="legend"?2550:1950);
}
function handlePackAction(b){if(state.page!=="dashboard"||(!["packs","cards"].includes(state.tab)&&!(["legend-catalog"].includes(state.tab)&&b.dataset.packRetry)))return false;const d=b.dataset,api=window.FIFOSPlayerPacks;
 if(d.cardTradeOpen!==undefined||d.cardTradePick!==undefined||d.cardTradeClose!==undefined||d.cardTradeConfirm!==undefined){
  if(state.tab!=="cards"||!packPlayers||cardTradeAnimating)return true;
  if(d.cardTradeClose!==undefined){closeCardTrade();return true;}
  try{
   if(d.cardTradeOpen!==undefined){cardTradeIds=[];cardTradeDialog();return true;}
   if(!el.querySelector("#card-trade-dialog[open]"))return true;
   if(d.cardTradePick!==undefined){
    const id=d.cardTradePick;cardTradeIds=cardTradeIds.includes(id)?cardTradeIds.filter(x=>x!==id):cardTradeIds.length<5?[...cardTradeIds,id]:cardTradeIds;
    cardTradeDialog();return true;
   }
   const prev=state.career,result=api.tradeCards(prev,packPlayers,cardTradeIds);
   core.update(careerStorage(),prev,result.next);state.career=result.next;readSaves();frameStatus();
   animateCardTrade(result,el.querySelector("#card-trade-dialog"));return true;
  }catch(e){if(el.querySelector("#card-trade-dialog[open]"))cardTradeDialog(e.message);else{packUI.error=e.message;render();}return true;}
 }
 if(d.packSell){
  try{
   const c=state.career,result=api.sell(c,packPlayers,d.packSell),name=result.player.nameKo,ep=result.record.ep;
   const active=api.cardCopies(c).filter(x=>x.playerId===result.player.id&&["storage","registered"].includes(x.state));
   const stored=active.filter(x=>x.state==="storage").length,registered=active.length-stored>0||api.marketInSquad(c,result.player.id);
   showPlayerTransaction({player:result.player,team:byClub(c.clubId),stored,total:active.length,kicker:"CARD SALE",moneyLabel:"카드 판매 수익",title:"선수카드 판매",successTitle:"카드 판매 완료",amount:ep,balance:FIFOSEnhancement.ledger(result.next).balance,copy:registered?"보관함 카드 1장만 판매합니다. 선수단에 등록한 선수는 유지됩니다.":active.length===1?"마지막 보유 카드입니다. 판매하면 보관함에서 사라집니다.":"가장 최근에 획득한 보관함 카드 1장을 판매합니다.",successCopy:"보관함에서 카드 1장이 제거되고 EP가 지급되었습니다.",action:"카드 판매"},()=>{
    const fresh=api.sell(c,packPlayers,d.packSell);core.update(careerStorage(),c,fresh.next);state.career=fresh.next;readSaves();
    packUI.error="";packUI.notice=name+" 카드 1장 판매 완료 · +"+num(ep)+" EP";packUI.reveal=null;state.tab="cards";return fresh.next;
   });
  }catch(e){packUI.error=e.message;render()}return true;
 }
 if(d.packRetry){packLoadError="";loadSpecialPacks();render();return true;}
 if(!packPlayers)return false;
 if(d.packSound){
  const on=window.ForzaPackSound?.toggle();b.setAttribute("aria-pressed",String(!!on));b.textContent=on?"효과음 켬":"효과음 끔";return true;
 }
 if(d.tenReview||d.tenConfirm||d.tenIndex!==undefined){
  if(state.tab!=="cards")return true;
  const r=packUI.reveal,c=state.career;
  if(d.tenReview&&api.freeCount(c,d.tenReview)<10)return true;
  try{
   if(d.tenReview&&!r){
    packUI.error="";packUI.reveal={phase:"review",packId:d.tenReview,quote:api.batchQuote(c,d.tenReview)};renderPackDialog();
   }else if(d.tenConfirm&&r?.phase==="review"&&r.packId===d.tenConfirm){
    const q=api.batchQuote(c,r.packId);
    if(q.free!==r.quote.free||q.balance!==r.quote.balance){r.quote=q;packUI.error="잔액이 변경되었습니다. 비용을 다시 확인하세요.";renderPackDialog();return true;}
    const result=api.openTen(c,packPlayers,r.packId);
    savePackDraw(c,result.next);
    presentDraw(result,{items:result.items,quote:result.quote,boxAmounts:result.boxAmounts});
   }else if(d.tenIndex!==undefined&&r?.phase==="revealed"&&!r.detail&&r.items?.[d.tenIndex]){
    packUI.reveal={...r,detail:true,scroll:b.closest("dialog")?.scrollTop,index:d.tenIndex,playerId:r.items[d.tenIndex].playerId};renderPackDialog();
   }
  }catch(e){packUI.error=e.message;render();}
  return true;
 }
 if(d.packReplay){replayPackReveal();return true;}
 if(d.packSkip){finishPackReveal(true);return true;}
 if(d.packClose){closePackReveal();return true;}
 if(d.packRegisterCancel){cancelRecruitConfirmation();return true;}
 if(d.packRegister){if(packUI.reveal?.phase!=="revealed"||packUI.reveal.playerId!==d.packRegister)return true;try{if(!api.ledger(state.career,packPlayers).owned.includes(d.packRegister)||byClub(state.career.clubId).players.some(p=>p.id.replace(/^PACK-/,"")===d.packRegister.replace(/^PACK-/,"")))throw Error("이미 선수단에 등록된 선수입니다.");packUI.reveal={...packUI.reveal,confirmRegister:true};packUI.error="";}catch(e){packUI.error=e.message;}renderPackDialog();return true;}
 if(d.packRegisterConfirm){if(!packUI.reveal?.confirmRegister||packUI.reveal.phase!=="revealed"||packUI.reveal.playerId!==d.packRegisterConfirm)return true;try{if(state.lineupDirty)throw Error("선발 명단의 변경 사항을 먼저 저장하거나 취소하세요.");const prev=state.career,id=d.packRegisterConfirm,p=packPlayers.find(x=>x.id===id),next=window.FIFOSRoster.register(prev,packPlayers,rawClub(prev.clubId),id);core.update(careerStorage(),prev,next);transferToSquad(next,id,p.nameKo||p.name);render();return true;}catch(e){packUI.error=e.message||"선수 등록에 실패했습니다.";}render();return true;}
 if(d.packTactics){const t=byClub(state.career.clubId),p=t.players.find(x=>x.id===d.packTactics);if(!p)return true;const plan=editorPlan(state.career,t);clearTimeout(packTimer);packTimer=null;packUI.reveal=null;packUI.error="";state.tab="lineup";state.lineupFilter=plan.ids.includes(p.id)?"start":plan.bench.includes(p.id)?"bench":"reserve";selectLineupPlayer(state.career,t,plan,p.id);state.error="";render();return true;}
 if(d.cardSort){packUI.cardSort=d.cardSort;render();return true;}
 if(d.packMode){packUI.collectionMode=["all","duplicates"].includes(d.packMode)?d.packMode:"owned";packUI.filter="all";render();return true;}
 if(d.packFilter){if(d.packFilter==="all"||[...api.GRADES,...api.CLASSES].some(c=>c.id===d.packFilter))packUI.filter=d.packFilter;render();return true;}
 if(d.packLast||d.packPlayer){packUI.error="";try{const log=api.ledger(state.career,packPlayers),last=api.cardCopies(state.career,log).filter(x=>["storage","registered"].includes(x.state)).at(-1),id=d.packPlayer||last?.playerId;if(packPlayers.some(p=>p.id===id)){packUI.reveal={playerId:id,packId:last?.packId,phase:"revealed",detail:true,origin:d.packPlayer?"grid":"last"};renderPackDialog();}}catch(e){packUI.error=e.message;render()}return true;}
 if(d.packOpen||d.packRepeat){
  const guide=state.tab==="packs"&&window.FIFOSOperationsGuide?.drawAllowed(state.career)&&d.packOpen==="starter";
  const reward=state.tab==="cards"&&d.packOpen&&api.freeCount(state.career,d.packOpen)>0;
  if(d.packRepeat||(!guide&&!reward))return true;
  const r=packUI.reveal;
  if(d.packRepeat){
   if(!r||r.detail||r.confirmRegister||r.phase!=="revealed"||r.cardId!==d.drawId||r.packId!==d.packRepeat||!api.freeCount(state.career,d.packRepeat))return true;
  }else if(r)return true;
  try{const prev=state.career,result=api.open(prev,packPlayers,d.packRepeat||d.packOpen);savePackDraw(prev,result.next);presentDraw(result);}catch(e){packUI.error=e.message||"선수팩 개봉에 실패했습니다.";render()}return true;}
 return false;
}
function dashboard(){
 dashboardTeams=new Map();
 try{return paintDashboard();}finally{dashboardTeams=null;}
}
function paintDashboard(){
 if(!CAREER_NAV.some(n=>n.tabs.includes(state.tab))&&!(state.tab==="packs"&&window.FIFOSOperationsGuide?.packAllowed(state.career)))state.tab="overview";
 // Management tabs need only the managed roster. League identity, titles and
 // standings use raw team IDs; full statistical/match views still project all squads.
 const s=state.career,rosterEditor=["squad","lineup"].includes(state.tab);
 const ownOnly=rosterEditor||["overview","finance","news","contracts","club","achievements","missions","rewards","hidden-skills","market","training","schedule"].includes(state.tab);
 const rawLeague=ownOnly?seasonLeagues(s).find(x=>x.id===s.leagueId):null;
 const l=ownOnly&&rawLeague?{...rawLeague,teams:rawLeague.teams.map(x=>x.id===s.clubId?(window.FIFOSRoster?.withTeam(s,x)||x):x)}:careerLeague(s);
 const t=l?.teams.find(x=>x.id===s.clubId);if(!t){state.error="현재 데이터에서 구단을 찾을 수 없습니다.";state.page="saves";return saveList()}
 if(dashboardTeams){if(ownOnly)dashboardTeams.set(t.id,t);else for(const team of l.teams)dashboardTeams.set(team.id,team);}
 const fixtures=["overview","schedule","match"].includes(state.tab)?s.fixtures.filter(f=>f.home===t.id||f.away===t.id):[];
 // Cup draw and eligible-XI calculations are not needed by office/search tabs.
 const next=["overview","match"].includes(state.tab)?(nextExtra(s)||fixtures.find(f=>f.round>=s.round)):null;
 let current;if(["overview","club","training","hidden-skills","match"].includes(state.tab)){try{current=savedLineup(s,t)}catch{current=lineup.defaultPlan(t)}}

 const guide=window.FIFOSOperationsGuide?.view(s,state.tab,state.trainingSection,t,state.lineupDirty,state.squadNotice)||window.FIFOSOnboardingMissions?.tourView?.(s,t,state.tab,l,state.lineupDirty)||"";
 let body="";
 if(state.tab==="finance")body=financePage(s,t,l);if(state.tab==="news")body=newsPage(s,t);if(state.tab==="contracts")body=contractPanel(s,t);if(state.tab==="overview")body=careerHome(s,l,t,fixtures,next,current,guide);if(state.tab==="club")body=clubPanel(s,t,l,current);if(state.tab==="achievements")body=managerOffice(s,t,l);if(state.tab==="missions")body=officeMission(s);if(state.tab==="rewards")body=officeRewards(s);
 if(state.tab==="squad")body=squadPanel(s,l,t);if(state.tab==="hidden-skills"){
  // Use the same effective XI and bench as the tactics editor.
  const plan=state.lineupDraft?editorPlan(s,t):current;
  body=window.ForzaHidden.view(s,squadGroups(t,plan),squadPortrait,logo(t,"hs-crest",true));
 }
 if(state.tab==="legend-catalog")body=legendCatalogPanel(s,t);if(state.tab==="packs"||state.tab==="cards")body=packPanel(s);if(state.tab==="cards"){const count=window.FIFOSPlayerPacks.cardCopies(s).filter(c=>c.state==="storage").length+window.FIFOSRoster.clubCards(s).length;body='<header class="vault-heading"><h1>선수 보관함</h1><strong>총 '+count+'장</strong></header>'+(packUI.notice?'<p class="card-transfer-notice" role="status">'+esc(packUI.notice)+'</p>':"")+bulkCardToolbar()+clubCardPanel(s)+body}if(state.tab==="market")body=marketPanel(s,t,true);if(state.tab==="training")body=plannedCareerPanel(state.tab,s,t,current);
 if(state.tab==="schedule")body=seasonCalendar(s,fixtures);
 if(state.tab==='lineup')body=(window.FIFOSOnboardingMissions?.tourStep?.(s)!=null?"":window.FIFOSOnboardingMissions?.lineupGuide?.(s,state.lineupDirty)||"")+lineupPanel(s,t);if(state.tab==='match')body=matchPanel(s,l,t,current);if(state.tab==='standings')body=rankPanel(s,l);if(state.tab==='world')body=worldSeasonPanel(s);if(state.tab==='records')body=statsPanel(s,l);if(state.tab==='cups')body=cupsPanel(s);if(state.tab==='europe')body=europePanel(s);if(state.tab==='legendary')body=legendaryPanel(s,t);if(state.tab==='challenger')body=challengerPanel(s,t);
 const inTour=!!guide;
 if(['match','news'].includes(state.tab)){
  const expired=window.ClubDesk?.contractReview(s,t)?.expired?.length;
  const covered=state.tab==='news'?body.includes('news-contract-alert'):inTour||state.tab==='overview'&&window.FIFOSCoachAdvice?.active(s);
  if(expired||!covered){
   const notice=contractReviewBanner(s,t);
   body=expired?notice+body:body+notice;
  }
 }
 if(state.tab==='match'){
  const career=journeyPanel(s,l,t),urgent=career.includes('journey-negative');
  body=(urgent?career:'')+derbyBanner(s,next)+body+(urgent?'':career)+legacyTactics(s);
 }
 if(state.tab==="achievements")body+=honourHall(s)+legacyHall(s);if(state.tab==="records")body+=legacyTactics(s);
 if(["world","cups","europe"].includes(state.tab))body='<div class="league-guide-entry"><span><b>수석 코치</b> · '+(state.tab==="cups"?"국내 컵대회 진행 방식":state.tab==="europe"?"유럽대항전 출전 조건":"국가별 리그 구조와 승강제")+'</span>'+(window.FIFOSLeagueGuide?.button("리그·대회 안내",state.tab==="cups"?"cup":state.tab==="europe"?"europe":"league")||"")+'</div>'+body;
 if(["squad","market","training"].includes(state.tab)){const selected=compareItems(s);if(selected.length)body=(window.FORZAPlayerCompare?.entryBar(selected)||"")+body;}
 if(state.tab!=="overview")body=guide+body;
 const shell='<section class="workspace dashboard career-shell brand-shell" data-career-view="'+esc(s.id)+'" '+clubTint(t)+'>'+careerNav(state.tab,t)+'<div class="career-content">'+(state.tab==="overview"?body:'<div class="career-menu-view menu-'+esc(state.tab)+'">'+menuIntro(state.tab,s,l,fixtures)+body+'</div>')+'</div></section>';
 const old=el.querySelector(".career-shell"),oldView=old?.querySelector(".menu-"+state.tab);
 if(rosterEditor&&old?.dataset.careerView===String(s.id)&&oldView&&!el.querySelector("dialog[open]")){
  const template=document.createElement("template");template.innerHTML=shell;
  const fresh=template.content.firstElementChild,freshView=fresh.querySelector(".menu-"+state.tab);
  // Keep identical player rows and decoded portraits during a same-tab edit.
  // Match exact markup so changes in ability, selection or condition are never hidden.
  const selector=".squad-board-row,.tac-pitch-player,.tac-roster-player,.tac-bench-player";
  const pool=new Map();for(const row of oldView.querySelectorAll(selector)){const key=row.outerHTML;if(!pool.has(key))pool.set(key,[]);pool.get(key).push(row);}
  for(const row of freshView.querySelectorAll(selector)){const prior=pool.get(row.outerHTML)?.shift();if(prior)row.replaceWith(prior);}
  const photos=new Map();for(const img of oldView.querySelectorAll("img")){const key=img.outerHTML;if(!photos.has(key))photos.set(key,[]);photos.get(key).push(img);}
  for(const img of freshView.querySelectorAll("img")){const prior=photos.get(img.outerHTML)?.shift();if(prior)img.replaceWith(prior);}
  for(const part of [".career-bar",".career-subnav"]){const a=old.querySelector(part),b=fresh.querySelector(part);if(a&&b&&!a.isEqualNode(b))a.replaceWith(b);}
  oldView.replaceWith(freshView);
 }else if(old?.dataset.careerView===String(s.id)&&old.querySelector(".career-content")&&!el.querySelector("dialog[open]")){
  // Keep the shell and unchanged navigation mounted across normal route changes.
  // This avoids resetting the sticky bar and re-laying out unrelated controls.
  const template=document.createElement("template");template.innerHTML=shell;
  const fresh=template.content.firstElementChild;
  const content=old.querySelector(".career-content");
  for(const selector of [".career-bar",".career-subnav"]){
   const prior=old.querySelector(selector),replacement=fresh.querySelector(selector);
   if(prior&&replacement){if(!prior.isEqualNode(replacement))prior.replaceWith(replacement);}
   else if(prior)prior.remove();else if(replacement)old.insertBefore(replacement,content);
  }
  content.replaceWith(fresh.querySelector(".career-content"));
 }else el.innerHTML=shell;
 // Measure after all panels have mounted, once per browser frame.
 if(navAlignFrame==null)navAlignFrame=requestAnimationFrame(()=>{
  navAlignFrame=null;if(state.page==="dashboard")alignCareerNav();
 });
 if(state.tab==="cards")syncBulkCards();

 if(state.tab==="legend-catalog"&&packPlayers){const {ui,status}=legendCatalogContext(s,t);FIFOSLegendCatalog.mount(el.querySelector(".legend-catalog"),packPlayers,status,base,ui);}
 if(state.tab==="training"){
  const list=el.querySelector(".growth-roster-list"),active=list?.querySelector?.(".growth-player.active");
  if(active)requestAnimationFrame(()=>{if(list.isConnected&&list.scrollWidth>list.clientWidth)list.scrollLeft=active.offsetLeft-(list.clientWidth-active.offsetWidth)/2;});
 }
 if(state.tab==="packs")preparePackStadium();
 if(["packs","cards"].includes(state.tab))mountPackDialog();
}

function slotRating(p,position){return Math.round(p.overall*lineup.fit(p,position));}
function knownIncidents(s){
 return s.spatialProgress==null?(s.fixture.report.incidents||[]).filter(e=>e.minute<=s.minute):spatialVisible(s).incidents;
}
function liveManagerPanel(s,labelsOnly=false,reviewOnly=false){
 if(!s.paused||s.finished||(!s.uiManagerOpen&&!s.halftimeBreak)||announcingHalftime(s)||s.halftimeSubs)return "";
 const currentFitness=live.fitnessAt(s),p=s.plan,ss=lineup.slots(p.formation),by=new Map(s.team.players.map(x=>[x.id,x]));
 const out=s.selectedOut,slot=Number.isInteger(out)?ss[out]:null,reason=live.subReason(s),allowed=!reason,selected=s.selectedIn;
 const events=knownIncidents(s),has=(id,type)=>events.some(e=>e.playerId===id&&e.type===type);
 const leaving=by.get(p.ids[out]),incoming=by.get(selected);
 const canConfirm=allowed&&slot&&leaving&&!has(leaving.id,"red")&&p.bench.includes(selected)&&lineup.fit(incoming,slot.position)>0;
 const condition=player=>Math.round(fitness.value(currentFitness,player.id));
 const card=(player,position,ovr,target,active,disabled,incident="")=>'<button type="button" class="broadcast-player '+(active?"active":"")+'" '+target+' aria-pressed="'+active+'" '+(disabled?"disabled":"")+'><span class="broadcast-player-photo">'+(labelsOnly?"":playerPortrait(window.FIFOSDevelopment?.withPortrait(player)||player))+'</span><span class="broadcast-player-info"><strong>'+esc(player.nameKo||player.name)+'</strong><small>'+esc(position)+' · 체력 '+Math.round(fitness.value(currentFitness,player.id))+'</small>'+incident+'</span><b>'+ovr+'</b></button>';
 const last=s.changes?.findLast(c=>c?.type==="sub");
 const cost=live.subWindowCost(s),signed=n=>n===0?"동일":(n>0?"+":"")+n;
 const impact=canConfirm?"OVR "+signed(slotRating(incoming,slot.position)-slotRating(leaving,slot.position))+" · 체력 "+signed(condition(incoming)-condition(leaving))+" · "+(cost?"교체 기회 1회 사용":s.halftimeBreak?"기회 차감 없음":"추가 차감 없음"):"";
 const hint=reason||(!slot?"교체할 선발 선수를 선택하세요.":!p.bench.some(id=>lineup.fit(by.get(id),slot.position))?slot.position+"에 투입할 후보가 없습니다. 다른 선발을 선택하세요.":canConfirm?impact:slot.position+" 적용 OVR 순으로 표시합니다. 투입할 후보를 선택하세요.");
 const selectedCard=(label,player)=>'<div><small>'+label+'</small><strong>'+esc(player.nameKo||player.name)+'</strong><span>'+esc(slot.position)+' · OVR '+slotRating(player,slot.position)+' · 체력 '+condition(player)+'</span></div>';
 const review='<div class="sub-review" role="status">'+(slot&&leaving?'<div class="sub-pair">'+selectedCard("나가는 선수",leaving)+(canConfirm?selectedCard("들어오는 선수",incoming):"")+'</div>':last?'<b>교체 완료 · '+esc(last.outName)+' → '+esc(last.inName)+'</b>':"")+'<p>'+esc(hint)+'</p></div>';
 if(reviewOnly)return {review,canConfirm};
 const starters=p.ids.map((id,i)=>{const player=by.get(id),red=has(id,"red"),injured=has(id,"injury");return card(player,ss[i].position,Math.round(player.overall*lineup.fit(player,ss[i].position)),'data-live-out="'+i+'"',i===out,!allowed||red,red?'<small class="squad-unavailable">퇴장</small>':injured?'<small class="squad-unavailable">부상 · 교체 필요</small>':has(id,"yellow")?'<small class="sub-booked">경고 1장</small>':'');}).join("");
 const reserves=p.bench.map(id=>{
  const player=by.get(id),fit=slot?lineup.fit(player,slot.position):0;
  return {player,fit,rating:fit?slotRating(player,slot.position):player.overall};
 }).sort((a,b)=>slot?Number(!!b.fit)-Number(!!a.fit)||b.rating-a.rating||condition(b.player)-condition(a.player):0)
 .map(({player,fit,rating})=>card(player,player.position,rating,'data-live-in="'+esc(player.id)+'"',selected===player.id,!allowed||!fit,
  slot?'<small class="sub-fit">'+(fit?esc(lineup.fitLabel(fit)):"배치 불가")+'</small>':"")).join("")||'<p class="comp-note">남은 후보가 없습니다.</p>';
 const sub='<div class="broadcast-sub-summary"><span>남은 교체 '+(live.MAX_SUBS-s.subCount)+'명 · 기회 '+(live.MAX_WINDOWS-s.windows.length)+'회</span><span>'+(s.halftimeBreak&&!s.halftimeDeadline?"후반 자동 시작 중지":!cost&&allowed?"지금 추가 교체 시 기회 유지":"하프타임은 기회 차감 없음")+'</span></div>'+review+'<div class="broadcast-sub-grid"><div><h4>현재 선발</h4><div class="broadcast-player-list">'+starters+'</div></div><div><h4>후보</h4><div class="broadcast-player-list">'+reserves+'</div></div></div><div class="broadcast-sub-actions">'+button("교체 적용","live-sub","button primary",!canConfirm)+button(s.halftimeBreak?"후반 킥오프":"경기 계속","live-toggle","button secondary")+'</div>';
 return '<section class="broadcast-manager" id="broadcast-manager-panel"><div class="broadcast-panel-head"><h2>선수 교체</h2><span>일시정지 · '+formatLiveClock(s)+'</span></div>'+(s.actionError?'<p class="error" role="alert">'+esc(s.actionError)+'</p>':'')+sub+'</section>';
}
function liveEventText(e,f=liveSession.fixture){const actor=eventActor(f,e),assist=e.assistId&&actor.t?.players?.find(p=>p.id===e.assistId);return {side:actor.side,team:esc(actor.t?.nameKo||"구단"),message:esc(actor.name)+" · "+(e.restart==="penalty"?"페널티킥 · ":e.restart==="freekick"?"프리킥 · ":e.restart==="corner"?(e.header?"코너킥 헤더 · ":"코너킥 · "):e.header||e.chance==="header"?(e.cross?"크로스 헤더 · ":"헤더 · "):e.chip?"1대1 칩슛 · ":e.curl?"감아차기 · ":e.chance==="one-on-one"?"1대1 찬스 · ":"")+({goal:"득점!",save:"골키퍼 선방","on-target":"유효 슈팅",miss:e.blocked?"차단된 슈팅":e.woodwork==="bar"?"크로스바 맞고 아웃":e.woodwork==="post"?"골포스트 맞고 아웃":e.nearMiss?"아슬아슬하게 빗나간 슈팅":"골문을 벗어난 슈팅"}[e.type]||"경기 진행")+(assist&&e.type==="goal"?" · 도움 "+esc(assist.nameKo||assist.name):"")};}
// The broadcast clock is half-relative; stored match events remain absolute.
function addedMinutes(s,half){return Number(s.fixture?.report?.addedTime?.[half]?.minutes)||0;}
function minuteSpan(s,minute=s.minute){return 1+(minute===45?addedMinutes(s,"first"):minute===90?addedMinutes(s,"second"):0);}
function playedClock(s){const minute=s.minute||0;if(!minute)return 0;return minute-1+(minute>45?addedMinutes(s,"first"):0)+minuteSpan(s)*Math.max(0,Math.min(1,s.spatialProgress??1));}
function clockFromPlayed(s,played){
 const first=addedMinutes(s,"first"),second=addedMinutes(s,"second"),half=45+first,end=90+first+second;
 const t=Math.max(0,Math.min(end,played));
 if(t===0)return {minute:0,progress:1};
 if(t>44&&t<=half)return {minute:45,progress:(t-44)/(1+first)};
 if(t>89+first)return {minute:90,progress:(t-89-first)/(1+second)};
 const regulation=t-(t>half?first:0),minute=Math.ceil(regulation-1e-9);
 return {minute,progress:Math.max(0,Math.min(1,regulation-minute+1))};
}
function addedInfo(s,minute=s.minute){return s.fixture?.report?.addedTime?.[minute===45?"first":minute===90?"second":""];}
// The engine records interval changes at 45, before playback has reached 45+.
// A manual order during added time has its own timestamp and remains in play.
function halftimeSub(c){return c.type==="sub"&&c.minute===45&&!c.stoppageMinute;}
function announcingHalftime(s){return s.halftimeBreak&&s.halftimeIntro&&s.halftimeDeadline!=null;}
function changeRevealed(s,c){
 if(c.minute!==s.minute)return c.minute<s.minute;
 if(c.minute===45&&!c.stoppageMinute)return !!s.halftimeShown&&!announcingHalftime(s);
 return c.at==null||c.at<=(s.spatialProgress??1)+1e-6;
}
function completedPacketMinutes(s,minute=s.minute){return Math.min(minuteSpan(s,minute),Math.floor((s.spatialProgress??1)*minuteSpan(s,minute)+1e-8));}
function livePossession(s){
 const values=s.fixture.report.possessions||[],samples=[];
 for(let i=0;i<Math.min(s.minute,values.length);i++){
  const minute=i+1,info=addedInfo(s,minute);
  if(info?.possessionSamples){samples.push(...info.possessionSamples.slice(0,minute===s.minute?completedPacketMinutes(s,minute):undefined));}
  else samples.push(values[i]);
 }
 return samples.length?Math.round(samples.reduce((sum,v)=>sum+v,0)/samples.length):null;
}
function pendingAddedPacket(s){return s.minute===45&&minuteSpan(s)>1&&!s.halftimeShown&&(s.spatialProgress??1)<1;}
function eventMinute(e){return String(e.minute)+(e.stoppageMinute?"+"+e.stoppageMinute:"")+"′";}
function addedClockMinute(s){
 if(s.secondKickoffDeadline||s.minute===45&&s.halftimeShown&&!s.halftimeBreak)return 0;
 if(s.minute!==45&&s.minute!==90)return 0;
 const span=minuteSpan(s);
 return Math.max(0,Math.min(span-1,Math.floor(Math.min(1,s.spatialProgress??1)*span+1e-8)));
}
function livePeriod(s){
 if(s.halftimeBreak||s.firstKickoffDeadline)return 1;
 if(s.secondKickoffDeadline||s.halftimeShown||s.minute>45)return 2;
 return 1;
}
function formatLiveClock(s){
 const period=livePeriod(s),minute=Math.max(0,Math.floor(Number(s.minute)||0));
 // Stoppage is explicit so 46' (second-half minute one) is never mistaken for added time.
 const added=Number(s.stoppageMinute)||addedClockMinute(s);
 if(Number.isInteger(added)&&added>0)return "45′ + "+added+"′";
 if(minute>90)return "45′ + "+(minute-90)+"′";
 const shown=period===2?Math.max(1,Math.min(45,minute-45)):Math.min(45,minute);
 return String(shown).padStart(2,"0")+"′";
}
function livePhase(s){return s.finished?"경기 종료":s.firstKickoffDeadline?"전반 킥오프":s.secondKickoffDeadline?"후반 킥오프":s.halftimeBreak?"전반 종료":s.paused?"일시정지":s.minute===0?"킥오프":livePeriod(s)===1?"전반전":"후반전";}
function broadcastProgress(s){return playedClock(s)/(90+addedMinutes(s,"first")+addedMinutes(s,"second"))*100;}
// Use only revealed match incidents, never the engine's future full-time record.
function broadcastDismissals(v,side){
 const players=new Set();
 let anonymous=0;
 for(const e of v.incidents||[]){
  if(e.type!=="red"||e.side!==side)continue;
  if(e.playerId!=null&&e.playerId!=="")players.add(e.playerId);else anonymous++;
 }
 return players.size+anonymous;
}
function broadcastRedCards(v,side){
 const count=broadcastDismissals(v,side);
 return count?'<span class="broadcast-red-cards" role="img" aria-label="퇴장 '+count+'명" title="퇴장 '+count+'명">'+Array.from({length:count},()=>'<i class="broadcast-red-card" aria-hidden="true"></i>').join("")+'</span>':"";
}
// Fixture scores are in the current home/away order. The first leg had reversed venues.
function aggregateScore(f,home=0,away=0){
 if(f?.leg!==1&&f?.leg!==2)return null;
 const valid=n=>Number.isInteger(n)&&n>=0;
 if(!valid(home)||!valid(away))return null;
 if(f.leg===1)return {leg:1,home,away};
 if(!valid(f.firstHome)||!valid(f.firstAway))return null;
 return {leg:2,home:home+f.firstAway,away:away+f.firstHome};
}
function aggregateScoreMarkup(f,home=0,away=0){
 const a=aggregateScore(f,home,away);
 if(!a)return "";
 return '<div class="fe-aggregate-score" aria-label="'+a.leg+'차전 합산 스코어 '+a.home+' 대 '+a.away+'"><span>'+a.leg+'차전 · 합산</span><em>'+a.home+' : '+a.away+'</em></div>';
}
function broadcastScoreKey(s,v){
 return [v.home.goals,v.away.goals,broadcastDismissals(v,"home"),broadcastDismissals(v,"away")].join("|");
}
// Kickoff, pause and stoppage time only change the centre label. Keeping
// the score shell mounted avoids decoding both SVG crests at the whistle.
function broadcastPhaseKey(s){return livePhase(s)+"|"+(s.minute===45||s.minute===90);}
function broadcastPhaseMarkup(s){
 return '<em class="air-tag">'+(s.finished?"FT":s.paused?"PAUSE":"LIVE")+'</em> '+esc(livePhase(s))+' <b>'+formatLiveClock(s)+'</b>'+((s.minute===45&&!s.secondKickoffDeadline&&(!s.halftimeShown||s.halftimeBreak)||s.minute===90)&&minuteSpan(s)>1?'<small class="broadcast-added-time" title="심판이 선언한 추가시간"> 추가 '+(minuteSpan(s)-1)+'분 </small>':"")+'';
}
// Match time on the pitch is cumulative. The second half always kicks
// off at 45:00, independent of first-half stoppage or the playback speed.
function pitchClock(s){
 const minute=s.minute||0,second=s.secondKickoffDeadline||minute===45&&livePeriod(s)===2;
 const progress=Math.max(0,Math.min(1,s.spatialProgress??1));
 const t=s.firstKickoffDeadline||!minute?0:second?45:minute-1+minuteSpan(s)*progress;
 const seconds=Math.floor(t*60+1e-7);
 const added=!second&&(minute===45||minute===90)?minuteSpan(s)-1:0;
 return String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0")+(added?" +"+added:"");
}
function pitchBoard(s,v,h,a,colors){
 const clubs=[h,a],sides=["home","away"],names=clubs.map((t,i)=>t?.nameKo||s.fixture[sides[i]]);
 const codes=clubs.map((t,i)=>t?.shortName||String(names[i]).slice(0,3));
 if(codes[0]===codes[1])codes.forEach((c,i)=>codes[i]=c.slice(0,3)+(i?"A":"H"));
 const team=i=>{
  const side=sides[i],cards=broadcastDismissals(v,side);
  const ink=colorLuminance(colors[side])>.18?"#020b17":"#fff";
  return '<div class="fe-side fe-'+side+'" style="--ink:'+ink+'"'+(cards?' data-red="'+cards+'"':'')+'><b>'+esc(codes[i])+'</b>'+broadcastRedCards(v,side)+'</div>';
 };
 // One mark and one pair of digits stay mounted through all camera and view switches.
 const mark='<svg viewBox="0 0 40 46" aria-hidden="true"><path d="M20 2 38 8v14q0 13-18 22Q2 35 2 22V8Z" fill="#081a34" stroke="#fff" stroke-width="2.4"/><path fill="#fff" d="M10 13h11l-1 4h-7l-.7 3H19l-1 4h-6.7L10 29H6Zm13 0h11l-1 4h-7l-.7 2.5h6.2l-1 3.8h-6.1L24 25h7l-1 4H19Z"/><path fill="#6bdaff" d="M15 33h10l-6 4Z"/></svg>';
 const tally='<div class="fe-tally"><b>'+v.home.goals+'</b>'+mark+'<b>'+v.away.goals+'</b></div>';
 const agg=aggregateScore(s.fixture,v.home.goals,v.away.goals);
 return '<div class="fe-tv" aria-hidden="true">'+team(0)+tally+team(1)+'<div class="fe-time"><time>'+pitchClock(s)+'</time></div>'+
  (agg?'<span class="fe-aggregate">합산 '+agg.home+'–'+agg.away+'</span>':'')+'</div>';
}
function updatePitchScore(s,v){
 const board=el.querySelector(".fe-tv");
 if(!board)return;
 setBroadcastText(board.querySelector("time"),pitchClock(s));
 if(!v)return;
 // Only consume the revealed snapshot. A VAR review can still erase a shot.
 const digits=board.querySelectorAll(".fe-tally b");
 for(const [i,side] of ["home","away"].entries()){
  const digit=digits[i],score=String(v[side].goals),node=board.querySelector(".fe-"+side);
  if(digit.textContent!==score){
   setBroadcastText(digit,score);
   digit.classList.add("fe-scored");
   digit.onanimationend=()=>digit.classList.remove("fe-scored");
  }
  const cards=broadcastDismissals(v,side);
  // Update only when a dismissal is revealed or removed by a replay seek.
  // Each card is a real, borderless rectangle, never a rendered count.
  if(Number(node.dataset.red||0)!==cards){
   node.querySelector(".broadcast-red-cards")?.remove();
   if(cards){
    node.dataset.red=String(cards);
    node.insertAdjacentHTML("beforeend",broadcastRedCards(v,side));
   }else delete node.dataset.red;
  }
 }
 const line=board.querySelector(".fe-aggregate"),agg=aggregateScore(s.fixture,v.home.goals,v.away.goals);
 if(line&&agg)setBroadcastText(line,"합산 "+agg.home+"–"+agg.away);
}
function broadcastScore(s,visible=null){
 const f=s.fixture,v=visible||live.snapshot(f,s.minute),h=byClub(f.home),a=byClub(f.away),goals=v.events.filter(e=>e.type==="goal"),goalList=side=>goals.filter(e=>e.side===side).map(e=>'<span>'+esc(e.playerName)+' '+eventMinute(e)+'</span>').join("")||'<span class="broadcast-no-goal">—</span>';
 return '<div class="broadcast-score-main"><div class="broadcast-team home">'+logo(h,"broadcast-team-crest")+'<div><small>홈</small><span class="broadcast-team-title"><strong>'+esc(h?.nameKo||f.home)+'</strong>'+broadcastRedCards(v,"home")+'</span></div></div><div class="broadcast-score-center"><span class="broadcast-phase">'+broadcastPhaseMarkup(s)+'</span><strong>'+v.home.goals+'<i>:</i>'+v.away.goals+'</strong>'+aggregateScoreMarkup(f,v.home.goals,v.away.goals)+'</div><div class="broadcast-team away"><div><small>원정</small><span class="broadcast-team-title"><strong>'+esc(a?.nameKo||f.away)+'</strong>'+broadcastRedCards(v,"away")+'</span></div>'+logo(a,"broadcast-team-crest")+'</div></div><div class="broadcast-goals"><div>'+goalList("home")+'</div><div>'+goalList("away")+'</div></div><div class="broadcast-progress" role="progressbar" aria-label="경기 진행" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.floor(broadcastProgress(s))+'"><i style="transform:scaleX('+broadcastProgress(s)/100+')"></i><span></span></div>';
}
function fatigueAutoEnabled(){
 try{return localStorage.getItem("forza.autoFatigue")!=="off"}catch{return true}
}
// Prepare at most one replacement on an isolated session. Its replay
// cannot become visible until the same selection is confirmed on the
// same fixture, at the same minute and added-time step.
const pendingReplacements=new WeakMap();
// A preview only owns unconfirmed data. Detach it before asking the
// worker to stop. Confirmed replacements are no longer in this map.
function discardReplacement(s,manualOnly=false){
 const ticket=pendingReplacements.get(s);
 if(!ticket||manualOnly&&ticket.automatic)return;
 pendingReplacements.delete(s);
 ticket.latest=null;
 if(ticket.control&&!ticket.ready){
  ticket.control.cancelled=true;
  ticket.control.abort?.();
 }
}
// A manual change can leave another exhausted starter on the pitch at
// the same scheduled check. Select against the *new* bench and window.
function replacementPair(s,index,id){
 if(!live.stageReplacement||!s.spatialHTML||!s.trace?.length||s.autoFatigue===false||
    s.minute<5||s.minute%5||s.minute===45||s.minute>=90||s.autoChecked===s.minute||
    s.subCount+1>=live.MAX_SUBS||s.halftimeBreak||s.medicalScene||s.goalScene||s.ruling||
    s.penaltyScene||s.penaltyRun||s.fixture.report.incidents?.some(e=>e.minute===s.minute&&
    (e.type==="injury"||e.type==="red"||e.violentConduct)))return;
 const draft=live.stageReplacement(s,index,id),choice=fatigueCandidate(draft);
 if(choice)return {draft,choice};
}
function prepareReplacement(s,index,id,minute,automatic=false){
 if(s.quick||!s.frames?.length||s.orderPending||!window.Worker||s.finished)return;
 // Do not start the single-player preview if
 // continuing the match can immediately require a second substitution.
 if(!automatic){
  try{if(replacementPair(s,index,id))return;}catch{return;}
 }
 const prior=pendingReplacements.get(s);
 if(prior&&!prior.ready)return;
 if(!window.FIFOSAI?.canPreviewOrder?.())return;
 const draft={...s,minute,windows:s.windows.slice(),paused:true};
 if(automatic)draft.spatialProgress=1;
 const ticket={fixture:s.fixture,minute,index,id,automatic,progress:draft.spatialProgress};
 draft.previewControl=ticket.control={};
 pendingReplacements.set(s,ticket);
 // Store early motion on the ticket until this exact selection is confirmed.
 const progress=(!automatic||minute%5===0)&&!s.halftimeBreak&&minute!==45&&minute<89?
  part=>{if(ticket.control.cancelled)return;if(ticket.playback)ticket.playback.receive(part);else ticket.latest=part;}:undefined;
 ticket.result=Promise.resolve().then(()=>!automatic&&ticket.control.cancelled?null:live.substitute(draft,index,id,true,progress))
  .then(()=>ticket.control.cancelled?null:draft,()=>null).finally(()=>{ticket.ready=true;});
}
async function resolveReplacementPair(s,original,index,id,pair,playback){
 const {draft,choice}=pair,control={};
 let resumed=false;
 playback.resumePair=()=>{
  resumed=true;
  control.cancelled=true;
  control.abort?.();
 };
 // Remaining in the manager panel commits only the requested change.
 // Continuing cancels the unshown single replay and computes both once.
 let single;
 try{
  single=await live.substitute({...original,previewControl:control},index,id,true);
 }catch(error){if(!resumed)throw error;}
 finally{delete playback.resumePair;}
 if(!resumed)return single;
 if(!playback.current())throw Error("경기 상태가 변경되었습니다.");
 const minute=original.minute;
 let admitted=false;
 playback.confirmPair=()=>{
  if(admitted)return true;
  if(s.minute!==minute||s.spatialProgress<1||s.autoFatigue===false||s.autoChecked===minute||
     s.plan!==original.plan||s.actions!==original.actions)return false;
  const actual=fatigueCandidate(draft);
  return admitted=actual?.index===choice.index&&actual.id===choice.id;
 };
 // Keep the first draft immutable for the boundary check even if the
 // final result arrives before the last sample of the current minute.
 const combined={...draft,windows:draft.windows.slice()};
 try{
  await live.substitute(combined,choice.index,choice.id,true,playback.receive);
  while(playback.current()&&!s.paused&&spatialRAF!==null&&!globalThis.document?.hidden&&
        s.minute===minute&&s.spatialProgress<1){
   await new Promise(resolve=>{
    function resume(){globalThis.document?.removeEventListener?.("visibilitychange",resume);resolve();}
    globalThis.document?.addEventListener?.("visibilitychange",resume);
    window.requestAnimationFrame(resume);
   });
  }
  if(playback.current()&&playback.confirmPair())return combined;
 }catch(error){if(admitted)throw error;}
 // A hidden tab, cancelled forecast or failed validation cannot debit an
 // automatic change or show motion from an abandoned combined replay.
 playback.confirmPair=()=>false;
 if(!playback.current())throw Error("경기 상태가 변경되었습니다.");
 return single||live.substitute(original,index,id,true);
}
function applyReplacement(s,index,id,automatic=false,playback=null){
 const ticket=pendingReplacements.get(s);
 pendingReplacements.delete(s);
 const matched=ticket&&ticket.fixture===s.fixture&&ticket.minute===s.minute&&ticket.index===index&&
    ticket.id===id&&ticket.automatic===automatic&&ticket.progress===s.spatialProgress;
 if(!matched&&ticket?.control&&!ticket.ready){
  ticket.control.cancelled=true;
  ticket.control.abort?.();
 }
 if(!matched&&!playback)return live.substitute(s,index,id,true);
 const original={...s,windows:s.windows.slice(),paused:true};
 const {fixture,minute}=original;
 const valid=()=>playback?playback.current():s.fixture===fixture&&s.minute===minute&&!s.finished;
 if(matched&&playback){
  ticket.playback=playback;
  if(ticket.latest)playback.receive(ticket.latest);
 }
 // Always calculate from the confirmed position, even if the manager
 // immediately returns to the pitch or a preview has to be retried.
 const compute=()=>live.substitute(original,index,id,true,playback?.receive);
 const pair=!automatic&&playback&&!matched&&replacementPair(original,index,id);
 const work=matched?ticket.result:pair?resolveReplacementPair(s,original,index,id,pair,playback):compute();
 return work.then(async draft=>{
  if(!valid())throw Error("경기 상태가 변경되었습니다.");
  if(!draft)draft=await compute();
  if(!valid())throw Error("경기 상태가 변경되었습니다.");
  playback?.verify(draft);
  if(pair&&draft.subCount===s.subCount+2)s.autoChecked=minute;
  for(const k of ["plan","fixture","next","actions","changes","trace","frames","subCount","windows"])s[k]=draft[k];
  s.selectedOut=s.selectedIn=null;
  return s;
 });
}
// Hold the committed boundary while the replacement is computed.
function queueReplacement(s,index,id,fatigue=false){
 // At a scheduled check the bench and eligibility have just been verified.
 // Use only the confirmed player's motion, and never stream past the next
 // mandatory check. Medical exits and the halftime screen stay atomic.
 const stream=fatigue&&s.spatialHTML&&s.frames?.length&&!s.halftimeBreak&&
  s.minute>0&&s.minute!==45&&s.minute<89&&s.spatialProgress===1;
 const playback=stream?beginOrderPlayback(s,s.minute,null,()=>true):null;
 let result;
 try{result=applyReplacement(s,index,id,true,playback);}
 catch(error){playback?.close();throw error;}
 if(!result?.then){playback?.close();s.autoRefresh=true;return;}
 s.orderPending=true;
 return result.catch(error=>{s.actionError=error.message||"교체 실패";}).finally(()=>{
  s.orderPending=false;playback?.close();s.autoRefresh=true;
  if(playback&&liveSession===s&&!s.actionError){
   const next=forecastAfterOrder(s);
   if(next)pendingReplacements.set(s,next);
  }
 });
}
function fatigueCandidate(s){
 if(!live.canSub(s))return;
 const slots=lineup.slots(s.plan.formation),energy=live.fitnessAt(s),level=id=>fitness.value(energy,id);
 const unavailable=new Set((s.fixture.report.incidents||[]).filter(e=>e.minute<=s.minute&&["injury","red"].includes(e.type)).map(e=>e.playerId));
 const tired=s.plan.ids.map((id,i)=>({id,i})).filter(({id,i})=>slots[i].position!=="GK"&&!unavailable.has(id)&&level(id)<55).sort((a,b)=>level(a.id)-level(b.id));
 if(!tired.length)return;
 const byId=new Map(s.team.players.map(p=>[p.id,p]));
 for(const {i} of tired){
  const rating=p=>lineup.fit(p,slots[i].position)*p.overall+level(p)*.15;
  const fresh=s.plan.bench.map(id=>byId.get(id)).filter(p=>p&&p.position!=="GK"&&!unavailable.has(p.id)&&level(p.id)>=68&&lineup.fit(p,slots[i].position)>0).sort((a,b)=>rating(b)-rating(a));
  if(!fresh.length)continue;
  return {index:i,id:fresh[0].id};
 }
}
function fatigueSub(s,cooperative=false,preview=null){
 if(!s||s.paused&&!s.halftimeBreak||s.finished||s.orderPending||s.minute<5||s.minute%5||s.minute>=90||s.autoChecked===s.minute||s.autoFatigue===false||s.subCount>=live.MAX_SUBS)return;
 s.autoChecked=s.minute;
 const wasPaused=s.paused;
 s.paused=true;
 try{
  const next=fatigueCandidate(s);
  if(!next)return;
  const {index,id}=next;
  if(preview)return prepareReplacement(preview,index,id,s.minute,true);
  if(s.quick)return live.substitute(s,index,id,true);
  if(cooperative)return queueReplacement(s,index,id,true);
  live.substitute(s,index,id);
  s.autoRefresh=true;
 }catch(err){s.actionError=err.message||"자동 교체 실패";s.autoRefresh=true}
 finally{s.paused=wasPaused}
}
function broadcastCommands(s,disabled=s.finished||!!s.firstKickoffDeadline||!!s.secondKickoffDeadline){
 const d=details.normalize(s.detail),t=match.TACTICS[s.tactic]||match.TACTICS.balanced;
 const opened=el.querySelector?.("#broadcast-command .tl-detail")?.open;
 const feedback='<p class="live-command-feedback" role="status">'+esc(s.actionError||s.commandNotice||"세부 지시는 다음 플레이부터 적용됩니다.")+'</p>';
 const instructions=Object.entries(details.GROUPS).map(([key,g])=>'<div class="live-instruction"><h4>'+esc(g.label)+'</h4><div class="live-tactic-options" role="group" aria-label="'+esc(g.label)+'">'+Object.entries(g.options).map(([v,opt])=>'<button type="button" data-live-detail="'+key+'" data-live-value="'+v+'" class="'+(d[key]===v?"active":"")+'" aria-pressed="'+(d[key]===v)+'" title="'+esc(opt[1])+'" '+(disabled?"disabled":"")+'>'+esc(opt[0])+'</button>').join("")+'</div></div>').join("");
 return '<section class="broadcast-command live-command-expanded">'+(s.halftimeBreak?halftimeReport(s):'')+
  '<details class="tl-detail" '+(opened?'open':'')+'><summary>세부 전술 <span>'+esc(t.name+(d.approach==="counter"?" · 역습":""))+'</span></summary>'+
  '<div class="broadcast-quick-tactic" role="group" aria-label="공수 성향">'+Object.entries(match.TACTICS).map(([id,t])=>'<button type="button" data-live-tactic="'+id+'" class="'+(s.tactic===id?"active":"")+'" aria-pressed="'+(s.tactic===id)+'" title="'+esc(t.description)+'" '+(disabled?"disabled":"")+'>'+esc(t.name)+'</button>').join("")+'</div><p class="live-mentality-note">'+esc(t.description)+'</p>'+feedback+'<div id="live-matchup" class="live-matchup">'+liveMatchupMarkup(s)+'</div>'+oppositionOrdersPanel(s.opponent,activeOpposition(s),d,true,disabled)+'<div class="live-command-instructions">'+instructions+'</div></details><div class="broadcast-command-actions">'+button("자동 교체 · "+(s.autoFatigue===false?"끔":"켜짐")+" (체력 55 미만)","live-fatigue","button secondary",disabled)+button("선수 교체 · "+s.subCount+"/"+live.MAX_SUBS,"live-manage","button primary",disabled)+ '</div></section>';
}
// A quick order often completes on the worker's message stack. Leave the
// collapsed instructions and opposition grid mounted until they are opened.
function patchCollapsedTactics(panel,s,cache){
 if(s.paused||s.finished||s.halftimeBreak||!panel)return false;
 const detail=panel.querySelector(".tl-detail");
 if(!detail||panel.querySelector(".halftime-adviser"))return false;
 if(detail.open&&!patchTacticButtons(detail,s))return false;
 const label=detail.querySelector("summary span"),fatigue=panel.querySelector('[data-action="live-fatigue"]'),manage=panel.querySelector('[data-action="live-manage"]');
 if(!label||!fatigue||!manage)return false;
 const tactic=match.TACTICS[s.tactic]||match.TACTICS.balanced;
 setBroadcastText(label,tactic.name+(details.normalize(s.detail).approach==="counter"?" · 역습":""));
 setBroadcastText(fatigue,"자동 교체 · "+(s.autoFatigue===false?"끔":"켜짐")+" (체력 55 미만)");
 setBroadcastText(manage,"선수 교체 · "+s.subCount+"/"+live.MAX_SUBS);
 cache.pendingTactics=!detail.open;
 delete cache["broadcast-command"];
 return true;
}
// A quick order changes selection state, not the labels, descriptions or
// option lists. Keep the same buttons, including the currently focused one.
// Fall back to a full render if this is not the live spatial command panel.
function patchTacticButtons(detail,s){
 if(!detail.querySelectorAll)return false;
 const note=detail.querySelector(".live-mentality-note"),message=detail.querySelector(".live-command-feedback");
 const buttons=detail.querySelectorAll("[data-live-tactic],[data-live-detail]");
 if(!note||!message||!buttons.length||!detail.querySelector("#live-matchup"))return false;
 const d=details.normalize(s.detail),t=match.TACTICS[s.tactic]||match.TACTICS.balanced;
 for(const b of buttons){
  const {liveTactic,liveDetail,liveValue}=b.dataset;
  const pressed=liveTactic?s.tactic===liveTactic:d[liveDetail]===liveValue;
  if(b.getAttribute("aria-pressed")!==String(pressed)){
   b.classList.toggle("active",pressed);
   b.setAttribute("aria-pressed",String(pressed));
  }
 }
 setBroadcastText(note,t.description);
 if(!s.orderPending)setBroadcastText(message,s.actionError||s.commandNotice||"세부 지시는 다음 플레이부터 적용됩니다.");
 return patchOppositionButtons(detail,s,d);
}
function patchOppositionButtons(detail,s,d){
 const grid=detail.querySelector(".opposition-orders"),ids=activeOpposition(s);
 const eligible=new Set(s.opponent?.players?.filter(p=>p.position!=="GK").map(p=>p.id));
 const fields=ids.filter(id=>eligible.has(id)),rows=grid?.querySelectorAll(".opposition-order-row");
 if((rows?.length||0)!==fields.length||fields.some((id,i)=>rows[i].querySelector("[data-live-opp]")?.dataset.liveOpp!==id)){
  // Only an opposing substitution, dismissal or injury can change this list.
  if(!grid)return false;
  grid.outerHTML=oppositionOrdersPanel(s.opponent,ids,d,true,false);
 }else if(grid){
  let count=0;
  for(const b of grid.querySelectorAll("[data-live-opp]")){
   const pressed=d?.opposition?.[b.dataset.liveOpp]?.[b.dataset.oppKey]===true;
   if(pressed)count++;
   if(b.getAttribute("aria-pressed")!==String(pressed))b.setAttribute("aria-pressed",String(pressed));
  }
  setBroadcastText(grid.querySelector("summary b"),count+"개 적용");
 }
 return true;
}
function refreshTacticOptions(detail,s){
 const cache=s.spatialHTML,summary=detail.firstElementChild;
 if(!cache?.pendingTactics||!summary||detail!==el.querySelector("#broadcast-command .tl-detail"))return false;
 if(patchTacticButtons(detail,s)){
  const html=liveMatchupMarkup(s),node=detail.querySelector("#live-matchup");
  if(cache["live-matchup"]!==html)node.innerHTML=html;
  cache["live-matchup"]=html;
  cache.matchupMinute=s.minute;
  cache.pendingTactics=false;
  return true;
 }
 const template=detail.ownerDocument.createElement("template");
 template.innerHTML=broadcastCommands(s,false);
 const next=template.content.querySelector(".tl-detail");
 // Keep the native disclosure and its focused summary in the document.
 while(summary.nextSibling)summary.nextSibling.remove();
 next.firstElementChild.remove();
 detail.append(...Array.from(next.childNodes));
 cache.pendingTactics=false;
 cache.matchupMinute=s.minute;
 delete cache["live-matchup"];
 return true;
}
// Replacing a text child makes :has() selectors on the app and body run
// again, including the off-screen tactical controls. Keep plain text nodes.
function setBroadcastText(node,text){
 const child=node.firstChild;
 if(child?.nodeType===3&&!child.nextSibling){
  if(child.data!==text)child.data=text;
 }else if(node.textContent!==text)node.textContent=text;
}
// The same mounted stat rows survive orders, replay seeks and substitutions.
// Compare numeric inputs before formatting percentages and touching CSSOM.
// Replacing the panel naturally invalidates the cache without pinning its DOM.
const liveBarValues=new WeakMap();
function broadcastStatBar(label,home,away,decimals=0,row=null){
 if(row){
  const last=liveBarValues.get(row);
  if(last&&last.home===home&&last.away===away&&last.decimals===decimals)return "";
 }
 const known=Number.isFinite(home)&&Number.isFinite(away),total=known?home+away:0,share=total>0?home/total*100:0,fmt=n=>Number.isFinite(n)?(decimals?n.toFixed(decimals):String(n)):"—";
 const left=share.toFixed(2)+"%",right=(total>0?100-share:0).toFixed(2)+"%";
 if(row){
  const values=row.firstElementChild,bars=row.lastElementChild;
  setBroadcastText(values.firstElementChild,fmt(home));
  setBroadcastText(values.lastElementChild,fmt(away));
  if(row.dataset.empty!==String(!total))row.dataset.empty=String(!total);
  bars.firstElementChild.style.width=left;
  bars.lastElementChild.style.width=right;
  liveBarValues.set(row,{home,away,decimals});
  return "";
 }
 return '<div class="match-stat broadcast-stat" data-empty="'+(!total)+'"><div><strong>'+fmt(home)+'</strong><span>'+esc(label)+'</span><strong>'+fmt(away)+'</strong></div><div class="match-bar" aria-hidden="true"><i style="width:'+left+'"></i><i style="width:'+right+'"></i></div></div>';
}
function spatialStatRows(bar,home,away){
 if(!Number.isInteger(home?.passes)||!Number.isInteger(away?.passes))return "";
 const accuracy=t=>t.passes?Math.round(t.completedPasses/t.passes*100):0;
 return bar("패스",home.passes,away.passes)+bar("패스 성공률 (%)",accuracy(home),accuracy(away))+bar("인터셉트",home.interceptions,away.interceptions)+bar("태클 성공",home.tackles,away.tackles);
}
function broadcastOfficiatingStats(home,away,bar){
 if(!Number.isInteger(home?.fouls)||!Number.isInteger(away?.fouls))return "";
 const fields=[["파울","fouls"],["경고","yellow"],["퇴장","red"],["페널티킥","penalties"],["프리킥","freeKicks"],["코너킥","corners"],["오프사이드","offsides"],["VAR 판독","varReviews"]].filter(([,key])=>Number.isInteger(home[key])&&Number.isInteger(away[key]));
 return '<div class="broadcast-officiating-stats" aria-label="판정 통계">'+fields.map(([label,key])=>bar(label,home[key],away[key])).join("")+'</div>';
}
function broadcastStats(s,visible=null,panel=null){
 const f=s.fixture,v=visible||live.snapshot(f,s.minute),phaseTrace=s.trace.findLast(p=>p.minute<=s.minute)||s.trace[0],currentFitness=live.fitnessAt(s),avgFitness=Math.round(s.plan.ids.reduce((sum,id)=>sum+fitness.value(currentFitness,id),0)/11),homePos=livePossession(s);
 // The stat schema is fixed for a fixture. Keep its bars mounted between
 // whistles, updating just the current figures and the tactical labels.
 const heading=(livePeriod(s)===2?"후반":"전반")+" "+formatLiveClock(s)+" 기준";
 const homeFormation=(f.report.homeFormation??"")+" · "+(match.TACTICS[phaseTrace.homeTactic]?.name||"");
 const awayFormation=(f.report.awayFormation??"")+" · "+(match.TACTICS[phaseTrace.awayTactic]?.name||"");
 const rows=panel?.querySelectorAll?.(".broadcast-stat");
 let index=0;
 const bar=(label,h,a,d)=>broadcastStatBar(label,h,a,d,rows?.[index++]);
 const stats=bar("점유율 (%)",homePos,homePos===null?null:100-homePos)+
  bar("슈팅",v.home.shots,v.away.shots)+
  bar("유효 슈팅",v.home.onTarget,v.away.onTarget)+
  bar("기대 득점 (xG)",v.home.xg,v.away.xg,2)+
  spatialStatRows(bar,v.home,v.away)+broadcastOfficiatingStats(v.home,v.away,bar);
 if(rows?.length){
  if(rows.length!==index)return broadcastStats(s,v);
  setBroadcastText(panel.querySelector(".broadcast-panel-head span"),heading);
  setBroadcastText(panel.querySelector(".live-fitness strong"),avgFitness+" / 100");
  const meter=panel.querySelector(".live-fitness i"),width=avgFitness+"%";
  if(meter.style.width!==width)meter.style.width=width;
  const formations=panel.querySelector(".live-formations");
  setBroadcastText(formations.firstElementChild,homeFormation);
  setBroadcastText(formations.lastElementChild,awayFormation);
  return null;
 }
 return '<section class="broadcast-stats"><div class="broadcast-panel-head"><h2>경기 통계</h2><span>'+heading+'</span></div><div class="broadcast-stat-sides">'+["home","away"].map(side=>'<span class="'+side+'"><i></i><span><b>'+matchSideName(f,side,s.previous.clubId)+'</b><small>'+esc(byClub(f[side])?.nameKo||f[side])+'</small></span></span>').join("")+'</div><div class="match-stats">'+stats+'</div><div class="live-fitness"><span>우리 팀 평균 체력</span><strong>'+avgFitness+' / 100</strong><div><i style="width:'+avgFitness+'%"></i></div></div><div class="live-formations"><span>'+esc(homeFormation)+'</span><span>'+esc(awayFormation)+'</span></div></section>';
}
function isKeyEvent(kind){
 return kind==="goal"||kind==="red"||kind==="injury"||kind==="var"||kind==="penalty"||kind==="offside";
}
function importantEvent(items){
 const latest=items.find(e=>isKeyEvent(e.kind));
 if(!latest)return "";
 return '<div class="live-key-event" role="status"><b>최근 주요 상황 · '+eventMinute(latest)+' · '+latest.comment.team+'</b><span>'+latest.comment.message+'</span></div>';
}
function broadcastTimeline(s,visible=null){
 const f=s.fixture,v=visible||live.snapshot(f,s.minute);
 // Keep source priority at identical timestamps, including reversed referee
 // decisions. Resolve names and escape text only for the 12 displayed rows
 // and, if older, the one key event pinned above the list.
 const items=[];
 for(const e of v.events)items.push({e,source:"shot"});
 for(let i=(v.decisions?.length||0)-1;i>=0;i--)items.push({e:v.decisions[i],source:"decision"});
 for(const e of v.incidents)items.push({e,source:"incident"});
 for(const e of f.report.changes||[])if(changeRevealed(s,e))items.push({e,source:"change"});
 items.sort((a,b)=>b.e.minute-a.e.minute||(b.e.at??1)-(a.e.at??1));
 const pinned=items.findIndex(({e})=>isKeyEvent(e.type));
 const format=({e,source})=>{
  let side=e.side,comment;
  if(source==="shot"){
   comment=liveEventText(e,f);side=comment.side;
  }else if(source==="decision"){
   const actor=eventActor(f,e);side=actor.side;
   comment={team:esc(actor.t?.nameKo||""),message:esc(refereeDecisionText(e))};
  }else{
   const team=esc(byClub(side==="home"?f.home:f.away)?.nameKo||"");
   const message=source==="incident"?
    esc(e.playerName||"선수")+" · "+({yellow:"경고",red:"퇴장",injury:"부상",foul:"파울"}[e.type]||"경기 상황"):
    e.type==="sub"?esc(e.outName)+" → "+esc(e.inName):"전술 변경 · "+esc((!e.ai&&window.ForzaTouchline?.name(e.tactic,e.detail))||match.TACTICS[e.tactic]?.name||"팀 전술");
   comment={team,message};
  }
  return {minute:e.minute,at:e.at,stoppageMinute:e.stoppageMinute,side,kind:e.type,comment};
 };
 const all=items.slice(0,12).map(format);
 if(pinned>=12)all.push(format(items[pinned]));
 const labels={goal:"골",save:"선방","on-target":"유효 슈팅",miss:"슈팅",yellow:"경고",red:"퇴장",injury:"부상",foul:"파울",var:"VAR",offside:"OFF",penalty:"PK",freekick:"FK",corner:"CK",sub:"교체",tactics:"전술"};
 return '<section class="broadcast-feed"><div class="broadcast-panel-head"><h2>문자 중계</h2><span>'+esc(livePhase(s))+'</span></div>'+importantEvent(all)+'<div class="broadcast-event-list">'+(all.length?all.slice(0,12).map(e=>'<div class="broadcast-event '+(e.kind==="goal"?"goal-event ":"")+(e.kind==="red"?"red-event ":"")+(f[e.side]===s.previous.clubId?"own-event":"rival-event")+'" data-side="'+esc(e.side)+'"><b>'+eventMinute(e)+'</b><span class="broadcast-event-kind '+(e.side==="away"?"away":"home")+'">'+esc(labels[e.kind]||"경기")+'</span><div><strong>'+e.comment.message+'</strong><small>'+matchSideBadge(f,e.side,s.previous.clubId)+' '+e.comment.team+'</small></div></div>').join(""):'<p class="comp-note">0′ · 킥오프</p>')+'</div></section>';
}
function broadcastControls(s){return (window.ForzaStadium?.button()||"")+matchActions(s)}
function matchActions(s){
 if(s.halftimeSubs||announcingHalftime(s))return button(s.halftimeSubs?"하프타임 교체":"전반 종료","live-toggle","button primary",true);
 if(s.firstKickoffDeadline||s.secondKickoffDeadline)return button(s.firstKickoffDeadline?"전반 킥오프 준비":"후반 킥오프 준비","live-toggle","button primary",true);
 if(s.finished&&!s.saveError)return button("경기 결과 준비","live-save","button primary",true);
 return s.finished?button(s.saveError?"결과 저장 재시도":"경기 결과 확인","live-save","button primary")+(s.saveError?button("저장 목록으로","live-reload","button secondary"):""):button(s.paused?(s.halftimeBreak?"후반전 시작":"경기 계속"):"일시정지","live-toggle","button primary")+'<div class="live-speeds" role="group" aria-label="경기 배속">'+live.SPEEDS.map(n=>'<button type="button" data-speed="'+n+'" class="'+(s.speed===n?"active":"")+'" aria-pressed="'+(s.speed===n)+'">'+n+'×</button>').join("")+'</div>';
}
// Renderer preference is independent of the career/save or the match engine.
function preferredMatchView(session){
 try{
  const preferred=localStorage.getItem("forza.matchView")==="3d"?"3d":"2d";
  return window.FIFOSMatchDisplay?.initialView?.(session,preferred)??preferred;
 }catch{return "2d";}
}
function matchViewButtons(s,prematch=false){
 const capable=s.opening||!!s.frames?.length,mode=capable&&(s.matchView==="3d")?"3d":"2d";
 return '<div class="match-view-picker" role="group" aria-label="경기 화면 선택"><span>'+(prematch?"경기 화면":"보기")+'</span>'+["2d","3d"].map(v=>'<button type="button" data-match-view="'+v+'" aria-pressed="'+(mode===v)+'" '+(!capable&&v==="3d"?"disabled":"")+'>'+v.toUpperCase()+'</button>').join("")+'</div>';
}
function matchCameraButtons(s){
 const mode=s.matchCamera||"broadcast",zoom=s.matchZoom||100;
 const modes=[["broadcast","중계"],["wide","전체"],["follow","공 추적"],["goal","골대 뒤"]];
 return '<div class="match-camera-picker" id="match-camera-picker" role="group" aria-label="3D 카메라" hidden>'+modes.map(([id,label])=>'<button type="button" data-match-camera="'+id+'" aria-pressed="'+(mode===id)+'">'+label+'</button>').join("")+'<div class="match-camera-zoom" role="group" aria-label="카메라 배율" '+(mode==="wide"?"hidden":"")+'><button type="button" data-match-zoom="-15" aria-label="축소" '+(zoom<=85?"disabled":"")+'>−</button><output>'+zoom+'%</output><button type="button" data-match-zoom="15" aria-label="확대" '+(zoom>=130?"disabled":"")+'>+</button></div></div>';
}
function syncMatchView(s,status,message=""){
 if(liveSession!==s||state.page!=="live")return;
 s.matchViewStatus=status;
 for(const b of el.querySelectorAll?.("[data-match-view]")||[])b.setAttribute("aria-pressed",String(b.dataset.matchView===s.matchView));
 const caption=el.querySelector("#match-view-status"),label=el.querySelector("#match-view-label"),cam=el.querySelector("#match-camera-picker");
 if(caption)caption.textContent=message||(s.recoveryView?"이전 경기 중 탭이 종료돼 이번 경기는 2D로 시작합니다. 3D로 전환할 수 있습니다.":"");
 if(label)label.textContent=status==="3d"?"실시간 3D 경기":"실시간 2D 경기";
 if(cam)cam.hidden=status!=="3d";
 const stage=el.querySelector(".broadcast-pitch-wrap");if(stage)stage.dataset.view=status;
}
function chooseMatchView(s,mode){
 if(!["2d","3d"].includes(mode)||mode==="3d"&&!s.opening&&!s.frames?.length)return;
 s.recoveryView=false;s.matchView=mode;try{localStorage.setItem("forza.matchView",mode);}catch{}
 if(state.page==="prematch"){
  for(const b of el.querySelectorAll?.("[data-match-view]")||[])b.setAttribute("aria-pressed",String(b.dataset.matchView===mode));
 }else if(state.page==="live"){
  pitchController?.setMode?.(mode);
  for(const b of el.querySelectorAll?.("[data-match-view]")||[])b.setAttribute("aria-pressed",String(b.dataset.matchView===s.matchView));
 }
}
// The matchday animation is already on screen. Prepare the real pitch behind
// it and move those same nodes (and their WebGL context) into the broadcast.
// No extra match, timers or fabricated frames are needed for the preview.
let stagedPitch=null;
function stageMatchPitch(s,onReady){
 if(s.matchView!=="3d"||!s.frames?.length||!window.FIFOSMatchDisplay?.mount||!window.FIFOSPitch)return;
 const intro=el.querySelector("#match-loading");
 if(!intro?.isConnected||!window.requestAnimationFrame)return;
 const prepare=()=>{
  if(liveSession!==s||state.page!=="match-loading"||!intro.isConnected||stagedPitch||s.matchView!=="3d")return;
  const stage=document.createElement("div"),canvas=document.createElement("canvas"),host=document.createElement("div");
  stage.setAttribute("aria-hidden","true");
  // Size the WebGL buffer in the live layout before its first upload.
  // The pitch shares the screen with the event column on wide displays.
  stage.style.cssText="position:fixed;inset:0;visibility:hidden;pointer-events:none;contain:strict";
  let pitch=stage;
  for(const name of ["workspace live-workspace broadcast-shell","broadcast-layout","broadcast-left","broadcast-pitch-card","broadcast-pitch-wrap"]){
   const box=document.createElement("div");box.className=name;
   pitch.append(box);pitch=box;
  }
  pitch.style.aspectRatio="1040/620";
  host.style.cssText="position:absolute;inset:0";
  canvas.hidden=true;
  pitch.append(canvas,host);intro.append(stage);
  const entry={session:s,canvas,host,status:"loading",message:"",onReady};
  try{
   entry.controller=createMatchPitch(s,canvas,host,entry);
   entry.controller.spatial(s,1,0,true);
   entry.controller.setMode("3d");
   stagedPitch=entry;
  }catch{
   entry.controller?.destroy?.();stage.remove();onReady?.(false);
  }
 };
 // On a small CPU the modal and WebGL setup otherwise share the same
 // paint. Recheck the session inside prepare in case the intro was skipped.
 window.requestAnimationFrame(()=>{
  if(intro.dataset?.compact==="true")setTimeout(prepare,0);
  else prepare();
 });
 return true;
}
function createMatchPitch(s,canvas,host,entry){
 if(host)host._fixtureWeather=fixtureWeather(s);
 const controller=host&&s.frames?.length&&window.FIFOSMatchDisplay?window.FIFOSMatchDisplay.mount(canvas,host,selectPitchPlayer,(status,message)=>{
  if(entry){entry.status=status;entry.message=message;}
  if(status==="2d"&&message)s.matchView="2d";
  syncMatchView(s,status,message);
  // The 3D controller reports activation just before drawing the opening
  // frame. Finish that draw (including its fallback) before moving the nodes.
  if(entry?.onReady&&(status==="3d"||status==="2d")){
   Promise.resolve().then(()=>{
    // A busy GPU (including another tab) is still preparing the scene.
    if(!entry.onReady||!["3d","2d"].includes(entry.status))return;
    const ready=entry.onReady;entry.onReady=null;ready(true);
   });
  }
 }):window.FIFOSPitch.mount(canvas,selectPitchPlayer);
 if(s.matchCamera)controller?.setCamera?.(s.matchCamera);
 if(s.matchZoom)controller?.setZoom?.(s.matchZoom/100);
 return controller;
}
function mountMatchPitch(s,entry=null){
 const canvas=el.querySelector("#broadcast-pitch"),host=el.querySelector("#broadcast-pitch3d");
 if(entry&&entry.session===s&&canvas&&host){
  entry.canvas.hidden=false;
  entry.canvas.id=canvas.id;entry.canvas.className=canvas.className;
  entry.canvas.setAttribute("aria-label",canvas.getAttribute("aria-label"));
  entry.canvas.textContent=canvas.textContent;
  entry.host.removeAttribute("style");entry.host.className=host.className;entry.host.id=host.id;
  canvas.replaceWith(entry.canvas);host.replaceWith(entry.host);
  pitchController=entry.controller;syncMatchView(s,entry.status,entry.message);
  return;
 }
 entry?.controller.destroy();
 if(canvas&&window.FIFOSPitch)pitchController=createMatchPitch(s,canvas,host);
}

function liveFrame(visible=null,cache=null){
 const s=liveSession,f=s.fixture,h=byClub(f.home),a=byClub(f.away),l=s.league||careerLeague(s.previous),colors=resultComparisonColors(h,a),v=visible||live.snapshot(f,s.minute);
 // Spatial kickoff locks the whole panel until the whistle. Preserve
 // its buttons, scroll and focus when only the match phase changes.
 s.autoFatigue??=fatigueAutoEnabled();const commands=cache?broadcastCommands(s,false):broadcastCommands(s);
 if(cache)cache["broadcast-command"]=commands;
 const commandPanel=cache?'<fieldset id="broadcast-command" aria-label="감독 지시"'+(s.finished||s.firstKickoffDeadline||s.secondKickoffDeadline||s.halftimeSubs||announcingHalftime(s)?' disabled':'')+'>'+commands+'</fieldset>':'<div id="broadcast-command" role="group" aria-label="감독 지시">'+commands+'</div>';
 return '<section class="workspace live-workspace broadcast-shell" id="live-broadcast" '+clubTint(s.team).slice(0,-1)+';--broadcast-home:'+colors.home+';--broadcast-away:'+colors.away+'" ><div class="broadcast-topbar"><div><h1>경기 중계</h1><span class="competition-label">'+fixtureLogo(f,l?.id,"competition-mark")+'<span>'+(f.cup?cupLabel(f):esc(l?.nameKo||"")+' · '+cupLabel(f))+'</span></span></div><div id="broadcast-controls" class="live-controls">'+broadcastControls(s)+'</div></div><div id="broadcast-error">'+(s.saveError?'<p class="error" role="alert">'+esc(s.saveError)+'</p>':'')+'</div><header class="broadcast-stadium">'+stadiumPhoto(h,"broadcast-stadium-image",true)+'<div class="broadcast-stadium-shade"></div><div class="broadcast-stadium-name">'+esc(h?.stadium?.nameKo||h?.stadium?.name||"홈 경기장")+'</div><div id="broadcast-score">'+broadcastScore(s,v)+'</div></header><div class="broadcast-layout"><section class="broadcast-event-dock" aria-label="경기 이벤트"><div id="broadcast-event-status" class="broadcast-event-status"><span>경기 흐름</span><strong>킥오프 준비</strong><small>전반전 · 경기 시작</small></div><div id="broadcast-pitch-alert" class="broadcast-pitch-alert" aria-live="polite"></div></section><div class="broadcast-left"><section class="broadcast-pitch-card"><div class="broadcast-pitch-heading"><div class="broadcast-legend">'+["home","away"].map(side=>'<span class="'+side+' '+(f[side]===s.previous.clubId?"own":"rival")+'"><i></i><b>'+matchSideName(f,side,s.previous.clubId)+'</b><small>'+esc(byClub(f[side])?.nameKo||f[side])+'</small></span>').join("")+'</div>'+matchViewButtons(s)+'</div><div class="broadcast-pitch-wrap" data-view="2d">'+pitchBoard(s,v,h,a,colors)+'<div class="fe-focus-bar"><span class="fe-focus-time"></span><button type="button" class="fe-focus-pause"></button><button type="button" class="fe-expand" aria-label="전체화면"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/><path d="M5 5l14 14M5 19L19 5"/></svg></button></div><canvas id="broadcast-pitch" width="1040" height="620" aria-label="실시간 2D 전술 경기장">2D 경기장</canvas><div id="broadcast-pitch3d" class="broadcast-pitch3d" hidden></div><div id="broadcast-penalty" role="status" hidden><b>PK</b><span></span></div><div id="broadcast-goal-flash"></div><div id="broadcast-ruling" aria-hidden="true"></div><div id="broadcast-phase-scene">'+(s.firstKickoffDeadline?kickoffAlertMarkup(false):s.secondKickoffDeadline?kickoffAlertMarkup(true):"")+'</div></div><div class="broadcast-pitch-caption"><span id="match-view-label">실시간 2D 경기</span>'+matchCameraButtons(s)+'<span id="match-view-status" role="status"></span><span>내 구단 선수 클릭 · 교체 선택</span></div></section><div id="broadcast-manager">'+liveManagerPanel(s)+'</div><div class="broadcast-analysis"><div id="broadcast-highlights">'+highlightPanel(f,v.events,true)+'</div><div id="broadcast-stats">'+broadcastStats(s,v)+'</div></div><details class="broadcast-officials"><summary>배정 심판 보기</summary>'+refereePanel(s.previous,f,"compact",true)+'</details></div>'+(window.ForzaTouchline?.markup(assistantPortrait(s.previous))||"")+'<aside class="broadcast-right"><div id="broadcast-feed">'+broadcastTimeline(s,v)+'</div>'+commandPanel+'</aside></div></section>';
}
let spatialRAF=null,spatialLast=null,halftimeTimer=null,fulltimeTimer=null;
function stopLiveTimer(){if(liveTimer!==null){clearTimeout(liveTimer);liveTimer=null;}if(spatialRAF!==null){window.cancelAnimationFrame?.(spatialRAF);spatialRAF=null;}spatialLast=null;if(halftimeTimer!==null){clearTimeout(halftimeTimer);halftimeTimer=null;}}
let broadcastIncidentTimers=[];
function clearBroadcastIncidents(){broadcastIncidentTimers.forEach(clearTimeout);broadcastIncidentTimers=[];}
function stopLivePitch(keepOrders=false){
 if(!keepOrders){
  if(liveSession?.frames)window.FIFOSAI?.releaseOrders?.(liveSession.frames,!!liveSession.finished);
  else if(pitchController)window.FIFOSAI?.releaseOrders?.();
 }
 clearMatchLoading();stagedPitch?.controller.destroy();stagedPitch=null;
 clearBackgroundMatch();closeFulltime();clearBroadcastIncidents();
 pitchController?.destroy?.();pitchController=null;
}
// Reveal the engine's real events only as the animated shot reaches its outcome.
function broadcastVisible(s,events,revealed,decisionCount=Infinity,incidentCount=Infinity){
 if(revealed>=events.length&&decisionCount===Infinity&&incidentCount===Infinity)return live.snapshot(s.fixture,s.minute);
 // The completed prefix has already counted previous incidents, passes
 // and decisions. Add only what has actually been revealed this minute.
 const v=live.snapshot(s.fixture,Math.max(0,s.minute-1));
 const reveal=(list,out,count)=>{
  if(count>0)for(const e of list||[])if(e.minute===s.minute){
   out.push(e);if(--count<=0)break;
  }
  return out;
 };
 for(const e of events.slice(0,revealed)){const t=v[e.side];t.shots++;t.goals+=e.type==="goal"?1:0;t.onTarget+=e.type==="miss"?0:1;t.xg+=e.xg;v.events.push(e);}
 for(const side of ["home","away"])v[side].xg=Math.round(v.events.filter(e=>e.side===side).reduce((sum,e)=>sum+e.xg,0)*100)/100;
 const incidents=reveal(s.fixture.report.incidents,v.incidents,incidentCount);
 if(Number.isInteger(v.home.fouls))for(const side of ["home","away"])Object.assign(v[side],discipline.counts(incidents,side));
 const decisions=reveal(s.fixture.report.decisions,v.decisions,decisionCount);
 if(Array.isArray(s.fixture.report.decisions))for(const side of ["home","away"]){v[side].penalties=v.events.filter(e=>e.side===side&&e.restart==="penalty").length;v[side].varReviews=decisions.filter(e=>e.side===side&&e.type==="var").length;if(Number.isInteger(v[side].offsides))v[side].offsides=match.offsideCount(decisions,side);if(Number.isInteger(v[side].freeKicks))v[side].freeKicks=decisions.filter(e=>e.side===side&&e.type==="freekick").length;if(Number.isInteger(v[side].corners))v[side].corners=decisions.filter(e=>e.side===side&&e.type==="corner").length;}
 const metrics=addedInfo(s)?.metricSamples;
 if(metrics)for(const side of ["home","away"])for(const key of ["passes","completedPasses","interceptions","tackles"])v[side][key]=(v[side][key]||0)+metrics.slice(0,completedPacketMinutes(s)).reduce((sum,m)=>sum+(m[side]?.[key]||0),0);
 return {...v,minute:s.minute,incidents,decisions};
}
function phaseElapsed(type,s){
 const deadline=type==="kickoff"?s?.firstKickoffDeadline:type==="second-kickoff"?s?.secondKickoffDeadline:type==="halftime"?s?.halftimeDeadline:null;
 const duration=type==="halftime"?HALFTIME_MS:KICKOFF_MS;
 return Number.isFinite(deadline)?Math.round(Math.max(0,Math.min(duration,duration-deadline+(window.performance?.now?.()??Date.now())))):0;
}
function kickoffAlertMarkup(second,s=liveSession){
 const type=second?"second-kickoff":"kickoff",label=second?"후반전":"전반전";
 return '<div class="pitch-kickoff-alert" data-phase-alert="'+type+'" style="--phase-elapsed:'+phaseElapsed(type,s)+'ms" role="status" aria-label="'+label+' 킥오프"><span class="pitch-kickoff-period" style="animation-delay:calc(180ms - var(--phase-elapsed))">'+label+'</span><strong style="font-family:inherit;animation-delay:calc(280ms - var(--phase-elapsed))">KICK OFF!</strong></div>';
}
// Only count goals through this event, including in the live feed.
function goalMoment(goals){
 const side=goals.at(-1)?.side;
 let home=0,away=0,trailed=false;
 for(const g of goals){
  if(g.side==="home")home++;else away++;
  if(side==="home"?home<away:away<home)trailed=true;
 }
 const lead=side==="home"?home-away:away-home;
 const label=goals.length===1?"선제골":lead===0?"동점골":lead<0?"추격골":lead>1?"추가골":trailed?"역전골":"앞서가는 골";
 return {label,score:home+" : "+away};
}
// One lower-third per goal. The official match clock/score stay in the HUD.
// Use the same roster portrait as the rest of the career; never generate a
// second image or award an assist that is not in the official event.
function goalPlayerMarkup(s,e){
 const {t,p,name}=eventActor(s.fixture,e);
 const assist=!e.provisional&&e.assistId&&e.assistId!==e.playerId?reportPlayer(t,e.assistId):null;
 const assistName=assist?.nameKo||assist?.name||"";
 const minute=Number.isFinite(e.minute)?eventMinute(e):"";
 const own=s.fixture[e.side]===s.previous.clubId;
 const portrait=p?squadPortrait(p).replace(/loading="lazy"/g,'loading="eager"'):'<span class="fe-goal-initial">'+esc((name||"?").slice(0,1))+'</span>';
 return '<article class="pitch-goal-ribbon fe-goal-card" role="status" data-result="'+(e.provisional?"review":"goal")+'" data-team="'+(own?"own":"rival")+'">'+
  '<div class="fe-goal-photo">'+portrait+'</div><div class="fe-goal-info">'+
  '<div class="fe-goal-meta"><span class="fe-goal-label">'+(e.provisional?"판정 대기":e.restart==="penalty"?"PK 골":"GOAL")+'</span>'+(minute?'<time>'+esc(minute)+'</time>':'')+'<span class="fe-goal-team">'+esc(t?.nameKo||t?.name||s.fixture[e.side]||"")+'</span></div>'+
  '<strong class="fe-goal-name">'+esc(name)+'</strong>'+(assistName?'<small class="fe-goal-assist">도움 '+esc(assistName)+'</small>':'')+'</div></article>';
}
function showPitchGoal(s,e){
 const node=el.querySelector("#broadcast-goal-flash");if(!node||!s||state.page!=="live")return;
 const missed=e.restart==="penalty"&&e.type!=="goal";
 if(missed){
  const team=byClub(s.fixture[e.side]),own=s.fixture[e.side]===s.previous.clubId;
  node.innerHTML='<div class="pitch-goal-ribbon fe-pitch-notice" role="status" data-result="miss" data-team="'+(own?"own":"rival")+'"><div class="fe-pitch-label"><strong>실축!</strong><small>'+(e.type==="save"?"PK · 선방":"PK · 골문 밖")+'</small></div><div class="fe-pitch-player"><b>'+esc(eventMinute(e)+" "+(e.playerName||""))+'</b><small>'+esc(team?.nameKo||"")+'</small></div></div>';
 }else{
  node.innerHTML=goalPlayerMarkup(s,e);
  for(const img of node.querySelectorAll?.(".fe-goal-photo img")||[]){
   const missing=()=>{img.hidden=true;img.closest(".squad-portrait")?.classList.add("portrait-missing");};
   img.addEventListener("error",missing,{once:true});
   if(img.complete&&!img.naturalWidth)missing();
  }
 }
 if(s.goalScene||missed&&s.ruling)return;
 const flash=node.firstElementChild;
 setTimeout(()=>{if(node.firstElementChild===flash)node.innerHTML="";},missed?1600:2600);
}
function pitchEndMarkup(type,s){
 const full=type==="fulltime",v=live.snapshot(s.fixture,full?90:s.minute),own=s.ownHome?v.home.goals:v.away.goals,rival=s.ownHome?v.away.goals:v.home.goals;
 const agg=s.fixture.leg?aggregateScore(s.fixture,v.home.goals,v.away.goals):null;
 const totalDiff=agg?.leg===2?(agg.home-agg.away)*(s.ownHome?1:-1):own-rival;
 const title=full?(agg?.leg===2?(totalDiff===0?"합산 동점 · 승부차기 진행":totalDiff>0?"합산 승리":"합산 패배"):s.cupBase&&s.fixture.knockout!==false&&own===rival?"승부차기 진행":own>rival?"승리":own<rival?"패배":"무승부"):"전반 종료";
 const next=full?"경기 결과로 이동합니다":s.halftimeDeadline?"후반 킥오프 준비 중":"후반 킥오프 버튼으로 재개";
 return '<div class="pitch-end-alert" data-phase-alert="'+type+'"'+(full?' id="match-fulltime"':'')+' style="--phase-elapsed:'+phaseElapsed(type,s)+'ms" role="status" aria-label="'+(full?"경기 종료":"전반 종료")+'"><span class="pitch-end-label">'+(full?"경기 종료":"전반 종료")+'</span><strong>'+(full?"FULL TIME":"HALF TIME")+'</strong><b class="pitch-end-score">'+v.home.goals+' : '+v.away.goals+'</b>'+(agg?aggregateScoreMarkup(s.fixture,v.home.goals,v.away.goals):'')+(full?'<span class="pitch-end-outcome">'+title+'</span>':'<button type="button" class="half-advice-hold" data-action="hold-halftime">전술 조언 · '+esc(halftimeReport(s,true))+'</button>')+'<span class="pitch-end-next"'+(full?'':' id="half-auto-count"')+'>'+next+'</span></div>';
}
function halftimeSubMarkup(s){
 const rows=s.halftimeSubs.slice(0,3).map(c=>{
  const team=c.side==="home"?s.fixture.home:s.fixture.away;
  return '<div><b>'+esc(byClub(team)?.nameKo||team)+'</b><span>'+esc(c.outName)+'</span><span>'+esc(c.inName)+'</span></div>';
 }).join("");
 return '<div class="pitch-end-alert" data-phase-alert="halftime-subs-'+s.halftimeSubs.length+'" style="--phase-text-delay:0ms" role="status"><span>하프타임 교체</span><div class="fe-half-subs"><div><b>구단</b><b>OUT</b><b>IN</b></div>'+rows+'</div></div>';
}
function broadcastPhaseScene(type,s){
 if(type==="halftime"&&s.halftimeSubs)type="halftime-subs-"+s.halftimeSubs.length;
 const node=el.querySelector("#broadcast-phase-scene");if(!node)return;
 if(!type){if(s?.fulltimeShown&&s.finished&&!s.saveError&&node.querySelector('[data-phase-alert="fulltime"]'))return;node.innerHTML="";return;}
 const flash=el.querySelector("#broadcast-goal-flash");if(flash)flash.innerHTML="";
 if(node.querySelector('[data-phase-alert="'+type+'"]'))return;
 if(type==="kickoff"||type==="second-kickoff"){
  node.innerHTML=kickoffAlertMarkup(type==="second-kickoff",s);return;
 }
 if(type==="halftime"||type==="fulltime")node.innerHTML=pitchEndMarkup(type,s);
 else if(s.halftimeSubs)node.innerHTML=halftimeSubMarkup(s);
}
// Publish only incidents revealed by the live clock, including calls hidden
// by the ordinary commentary dock's priority filter.
function stadiumCaption(s,e){
 if(!s||!e||!["red","yellow","var"].includes(e.type))return;
 const pitch=el.querySelector(".broadcast-pitch-wrap.fe-focus");
 if(!pitch)return;
 const review=e.type==="var",checking=review&&e.stage==="checking";
 const goals=s.fixture.report.timeline.filter(g=>g.type==="goal");
 const goal=e.type==="goal"?e:review&&!checking&&e.result==="confirmed"&&e.subject==="goal"&&e.decisionId?goals.find(g=>g.decisionId===e.decisionId):null;
 const actor=goal||e,{t,name,side}=eventActor(s.fixture,actor);
 const assist=goal?.assistId&&goal.assistId!==goal.playerId?reportPlayer(t,goal.assistId):null;
 const moment=goal&&goals.includes(goal)?goalMoment(goals.slice(0,goals.indexOf(goal)+1)):null;
 const kind=goal?"goal":e.type;
 const heading=goal?(review?"VAR · 득점 인정":goal.restart==="penalty"?"GOAL · PK":"GOAL"):review?(checking?"VAR CHECK":"VAR 판정"):kind==="red"?"RED CARD":"YELLOW CARD";
 const main=review&&!goal?refereeDecisionText({...e,playerName:""}):name;
 const sub=goal?(assist?"도움  "+(assist.nameKo||assist.name):moment?.label||"득점"):review?"":kind==="yellow"?"경고":e.violentConduct?"폭력 행위 퇴장":e.reason==="second-yellow"?"경고 누적 퇴장":"직접 퇴장";
 const key=[kind,actor.minute,actor.at,side,actor.playerId,e.stage,e.decisionId].join("/");
 const card=document.createElement("div");
 card.className="fe-call";card.dataset.kind=kind;card.dataset.side=side;
 card.setAttribute("role","status");
 if(checking)card.dataset.checking="true";
 card.innerHTML='<div class="fe-call-head"><b>'+esc(heading)+'</b><span>'+esc(t?.nameKo||"")+'</span><time>'+esc(eventMinute(e))+'</time></div><div class="fe-call-body">'+(t?.crest?logo(t,"fe-call-crest",true):"")+'<div><strong>'+esc(main)+'</strong>'+(sub?'<small>'+esc(sub)+'</small>':"")+'</div>'+(moment?'<b>'+esc(moment.score)+'</b>':"")+'</div>';
 const state=pitch.feCalls??={queue:[],seen:new Set()};
 if(state.seen.has(key))return;
 state.seen.add(key);
 function next(){
  if(pitch.feCalls!==state||!pitch.isConnected)return;
  state.current?.remove();state.current=null;
  if(!state.queue.length)return;
  const item=state.queue.shift();
  state.current=item.card;pitch.append(item.card);
  state.timer=setTimeout(next,item.ms);
 }
 if(review||e.provisional){
  // Never leave the apparent goal queued behind a card until after its verdict.
  clearTimeout(state.timer);
  state.queue.unshift({card,ms:checking?3200:goal?4200:2700});next();
 }else{
  state.queue.push({card,ms:goal?3900:2600});
  if(!state.current)next();
 }
}
function broadcastAlert(e,visible=null){
 if(!liveSession?.frames?.length||e?.stage)stadiumCaption(liveSession,e);
 if(!liveSession?.frames?.length)window.ForzaStadium?.event(e);
 const node=el.querySelector("#broadcast-pitch-alert");if(!node)return;
 delete node.dataset.art;
 const pkMiss=e?.restart==="penalty"&&(e.type==="save"||e.type==="miss");
 if(pkMiss&&liveSession)showPitchGoal(liveSession,e);
 if(e?.type==="goal"&&liveSession&&!liveSession.frames?.length)showPitchGoal(liveSession,e);
 const ribbon=el.querySelector("#broadcast-ruling");
 if(ribbon)ribbon.innerHTML="";
 if(!e){node.innerHTML="";return;}
 // Goal details are already visible on the pitch. Do not decode a second
 // portrait or cover the close-up with another duplicate event card.
 if(e.type==="goal"&&liveSession){node.innerHTML="";return;}
 if(liveSession&&window.ForzaDecisionOverlay&&["red","var","offside"].includes(e.type)){
  const info=eventActor(liveSession.fixture,e);
  const context={actor:info.name,team:info.t?.nameKo,minute:eventMinute(e),portrait:e.type==="red"&&info.p?squadPortrait(info.p).replace('loading="lazy"','loading="eager"'):""};
  if(info.t?.crest)context.crest=logo(info.t,"fe-pitch-crest",true);
  // Only a confirmed, linked goal can add a score to the decision graphic.
  if(e.stage==="result"&&e.subject==="goal"&&e.result==="confirmed"&&e.decisionId){
   const timeline=liveSession.fixture.report?.timeline||[];
   const index=timeline.findIndex(g=>g.type==="goal"&&g.decisionId===e.decisionId);
   if(index>=0)context.moment=goalMoment(timeline.slice(0,index+1).filter(g=>g.type==="goal"));
  }
  node.dataset.art="true";
  node.innerHTML=window.ForzaDecisionOverlay.render(e,context);
  if(ribbon)ribbon.innerHTML=window.ForzaDecisionOverlay.ribbon(e,context);
  return;
 }
 const art=pkMiss&&e.type==="miss"?{label:"MISS",description:"골문 밖"}:window.FORZAHighlights?.artwork(e.type)||(e.type==="injury"?{label:"INJURY",description:"부상 · 상태 확인"}:e.type==="freekick"?{label:"FREE KICK",description:e.direct?"직접 프리킥":"프리킥 선언"}:e.type==="corner"?{label:"CORNER KICK",description:"코너킥 · 크로스 준비"}:null);
 if(art&&liveSession){
  const f=liveSession.fixture,info=eventActor(f,e),{side,t}=info;
  const actor=info.name||art.description;
  const subtitle=e.violentConduct&&e.type==="red"?"폭력 행위 · 직접 퇴장":e.type==="var"?refereeDecisionText(e):e.type==="penalty"?"페널티킥 선언":e.type==="corner"?"코너킥 · 세트피스 준비":e.type==="red"&&e.deniedBreakaway?"결정적 득점 기회 저지 · 다이렉트 퇴장":e.type==="red"&&e.reason==="second-yellow"?"경고 누적 퇴장":e.restart==="penalty"?"페널티킥 · "+art.description:e.restart==="freekick"?"프리킥 · "+art.description:e.restart==="corner"?(e.header?"코너킥 헤더 · ":"코너킥 · ")+art.description:e.header||e.chance==="header"?(e.cross?"크로스 헤더 · ":"헤더 · ")+art.description:e.chip?"1대1 칩슛 · "+art.description:e.chance==="one-on-one"?"1대1 찬스 · "+art.description:art.description;
  const label=e.type==="var"&&e.stage==="result"?"VAR DECISION":art.label,actorText=e.type==="var"?"주심 판정":actor,photo=window.FORZAScenes?.event(e);
  const score=e.type==="goal"&&visible?'<span class="broadcast-art-score">'+visible.home.goals+' : '+visible.away.goals+'</span>':"";
  node.dataset.art="true";
  if(pkMiss||["goal","red","yellow","save","injury","freekick","penalty","corner","foul"].includes(e.type)){
   const contact=foulDecision(e);
   const person=info.p,own=f[info.side]===liveSession.previous.clubId,assist=t?.players?.find(p=>p.id===e.assistId);
   const title=pkMiss?(e.type==="save"?"PK 선방!":"PK 실축!"):e.restart==="penalty"?"PK 골!":e.type==="goal"?(own?"내 구단 득점!":"상대 구단 득점!"):e.type==="red"?"퇴장":e.type==="yellow"?"경고":e.type==="injury"?"부상":e.type==="freekick"?matchSideName(f,e.side,liveSession.previous.clubId)+" 프리킥":e.type==="penalty"?matchSideName(f,e.side,liveSession.previous.clubId)+" 페널티킥":e.type==="corner"?(own?"내 구단 코너킥":"상대 코너킥"):e.type==="foul"?"파울":"선방";
   const portrait=person?squadPortrait(person).replace('loading="lazy"','loading="eager"'):logo(t,"player-event-crest event-fallback-crest");
   const number=person?.shirtNumber,position=person?.position,playerDetail=[Number.isFinite(number)?"NO. "+number:"",position||""].filter(Boolean).join(" · ");
   const eventScore=e.type==="goal"&&visible?'<div class="event-score-block"><small>득점 직후</small><b>'+visible.home.goals+'<i>:</i>'+visible.away.goals+'</b></div>':"";
   const eventLabel=({miss:"MISS",goal:"GOAL",red:"RED CARD",yellow:"YELLOW CARD",save:"SAVE",injury:"INJURY",freekick:"FREE KICK",penalty:"PENALTY KICK",corner:"CORNER KICK",foul:"FOUL"})[e.type];
   const cause=foulCause(e);
   const detail=contact?["반칙 선수",playerDetail,cause].filter(Boolean).join(" · "):[playerDetail,e.type==="goal"&&assist?((e.restart==="corner"?(e.header?"코너킥 헤더 · ":"코너킥 · "):e.header||e.chance==="header"?(e.cross?"크로스 헤더 · ":"헤더 · "):e.chip?"1대1 칩슛 · ":e.curl?"감아차기 · ":e.chance==="one-on-one"?"1대1 · ":"")+"도움 "+(assist.nameKo||assist.name)):subtitle].filter(Boolean).join(" · ");
   node.innerHTML= '<article class="player-event-strip '+(own?"is-own":"is-rival")+'" data-kind="'+esc(e.type)+'" data-side="'+esc(info.side)+'" '+clubTint(t)+'><div class="player-event-portrait">'+(Number.isFinite(number)?'<span class="event-photo-number" aria-hidden="true">'+esc(number)+'</span>':'')+portrait+'</div><div class="player-event-info"><div class="player-event-meta"><b class="event-minute">'+esc(eventMinute(e))+'</b>'+matchSideBadge(f,info.side,liveSession.previous.clubId)+'<span class="event-club-name">'+esc(t?.nameKo||"")+'</span></div><div class="event-headline"><b class="player-event-title">'+title+'</b><span class="event-type-label">'+eventLabel+'</span></div><strong>'+esc(info.name)+'</strong><small class="event-player-detail">'+esc(detail)+'</small></div>'+eventScore+'</article>';
   const sprite=node.querySelector(".squad-sprite");
   sprite?.addEventListener("error",()=>{sprite.hidden=true;sprite.closest(".squad-portrait")?.classList.add("portrait-missing");},{once:true});
   if(sprite?.complete&&!sprite.naturalWidth){sprite.hidden=true;sprite.closest(".squad-portrait")?.classList.add("portrait-missing");}
   return;
  }
  node.innerHTML='<div class="broadcast-art-highlight" data-kind="'+esc(e.type)+'" data-stage="'+esc(e.stage||'')+'"'+(photo?' data-photo="true"':'')+' '+clubTint(t)+'><div class="broadcast-art-copy"><div class="broadcast-art-meta">'+logo(t,"broadcast-art-crest")+'<span>'+esc(eventMinute(e))+' · '+esc(t?.nameKo||"구단")+'</span></div><b>'+label+'</b><strong>'+esc(actorText)+' · '+esc(subtitle)+'</strong>'+score+'</div>'+(photo?'<div class="broadcast-art-image-wrap">':'')+'<img class="broadcast-art-image" src="'+esc(new URL((photo||art).path,base).href)+'" alt="" decoding="async">'+(photo?'<small>공통 연출 이미지</small></div>':'')+'</div>';
  node.querySelector(".broadcast-art-image")?.addEventListener("error",e=>e.currentTarget.closest(".broadcast-art-highlight")?.classList.add("art-missing"),{once:true});
  return;
 }
 const c=liveEventText(e),label=({goal:"GOAL!",save:"SAVE",miss:"슈팅", "on-target":"유효 슈팅"})[e.type]||"경기";
 node.innerHTML='<div class="broadcast-highlight '+(e.type==="goal"?"goal":"")+'"><b>'+label+'</b><span>'+eventMinute(e)+' · '+c.team+'</span><strong>'+c.message+'</strong></div>';
}
function openSubPanel(s){
 // A stationary sample is already on screen. Never submit it again
 // while inserting the substitution controls.
 if(!s.spatialHTML||s.halftimeBreak)return renderLive();
 const cache=s.spatialHTML;
 for(const [id,markup] of [["broadcast-manager",liveManagerPanel(s)],["broadcast-controls",broadcastControls(s)]]){
  const n=el.querySelector("#"+id);
  if(n&&cache[id]!==markup){n.innerHTML=markup;cache[id]=markup;}
 }
 const phase=el.querySelector("#broadcast-score .broadcast-phase");
 if(phase){phase.innerHTML=broadcastPhaseMarkup(s);cache.phase=broadcastPhaseKey(s);}
 if(!s.quick)window.FIFOSAI?.warmOrders?.();
}
function selectPitchPlayer(id){
 const s=liveSession;if(!s||s.orderPending||s.finished||s.firstKickoffDeadline||s.secondKickoffDeadline||s.halftimeSubs||announcingHalftime(s))return;const idx=s.plan.ids.indexOf(id);if(idx<0)return;
 stopLiveTimer();if(s.halftimeBreak)s.halftimeDeadline=null;s.paused=true;s.uiManager="sub";s.uiManagerOpen=true;s.actionError="";if(live.canSub(s)){const red=knownIncidents(s).some(e=>e.playerId===id&&e.type==="red");if(!red){s.selectedOut=idx;s.selectedIn=null;}}openSubPanel(s);
  // Scroll after layout. "auto" inherits smooth scrolling from the page
  // and can move a reserve away from a touch while the panel is opening.
  requestAnimationFrame(()=>{
   if(liveSession===s&&s.paused&&s.uiManagerOpen)el.querySelector("#broadcast-manager-panel")?.scrollIntoView?.({block:"nearest",behavior:"instant"});
  });
}
function scheduleLive(delay){
 stopLiveTimer();if(!liveSession||liveSession.paused||liveSession.finished)return;
 liveTimer=setTimeout(()=>{liveTimer=null;if(!liveSession||state.page!=="live")return;fatigueSub(liveSession);live.tick(liveSession);const events=liveSession.fixture.report.timeline.filter(e=>e.minute===liveSession.minute);renderLive(events,true);},delay??legacyMinuteMs(liveSession.speed));
}
// A single monotonic RAF clock governs the continuous match; overlays have their
// own match-clock expiration, never extend a football minute or suspend canvas motion.
// 2× keeps the original 1500 ms match minute. Cinematics have their own
// readable timing, so slowing open play never doubles a stoppage.
const SPATIAL_MINUTE_MS=3000,HALFTIME_MS=8000,HALFTIME_INTRO_MS=3000,KICKOFF_MS=3000,FULLTIME_MS=4200;
const playbackRate=speed=>speed/2;
const sceneRate=speed=>Math.max(1,playbackRate(speed));
const legacyMinuteMs=speed=>500/playbackRate(speed);
// A hidden browser tab can throttle timers or suspend RAF entirely. Keep a
// real-time position independently of rendering, including the two kickoffs
// and halftime; catch up before resuming instead of replaying expired popups.
let backgroundMatch=null,backgroundMatchTimer=null;
function backgroundClock(s,wall,mono,page){
 const unit=SPATIAL_MINUTE_MS/s.speed,firstLength=45+addedMinutes(s,"first"),secondLength=45+addedMinutes(s,"second"),half=KICKOFF_MS+firstLength*unit,second=half+HALFTIME_MS+KICKOFF_MS,end=second+secondLength*unit;
 if(s.saveError)return null;
 let position;
 if(page!=="live")return null;
 if(s.firstKickoffDeadline!=null)position=KICKOFF_MS-(s.firstKickoffDeadline-mono);
 else if(s.finished)position=end;
 else if(s.halftimeBreak&&s.halftimeDeadline!=null)position=half+HALFTIME_MS-(s.halftimeDeadline-mono);
 else if(s.secondKickoffDeadline!=null)position=second-(s.secondKickoffDeadline-mono);
 else if(s.paused)return null;
 else{
  const played=s.frames?.length?playedClock(s):s.minute;
  position=KICKOFF_MS+played*unit+(s.halftimeShown||played>firstLength?HALFTIME_MS+KICKOFF_MS:0);
 }
 return {session:s,wall,position:Math.min(end,Math.max(0,position)),unit,half,second,end,firstLength,secondLength};
}
function backgroundPosition(clock,wall){
 const position=Math.min(clock.end,clock.position+Math.max(0,wall-clock.wall));
 if(position>=clock.end)return {phase:"fulltime",played:clock.firstLength+clock.secondLength,remaining:0};
 if(position<KICKOFF_MS)return {phase:"kickoff",played:0,remaining:KICKOFF_MS-position};
 if(position<clock.half)return {phase:"playing",played:(position-KICKOFF_MS)/clock.unit,remaining:0};
 if(position<clock.half+HALFTIME_MS)return {phase:"halftime",played:clock.firstLength,remaining:clock.half+HALFTIME_MS-position};
 if(position<clock.second)return {phase:"second-kickoff",played:clock.firstLength,remaining:clock.second-position};
 return {phase:"playing",played:clock.firstLength+(position-clock.second)/clock.unit,remaining:0};
}
function clearBackgroundMatch(){
 if(backgroundMatchTimer!==null)clearTimeout(backgroundMatchTimer);
 backgroundMatchTimer=null;backgroundMatch=null;
}
function catchUpBackgroundMatch(clock,position){
 const s=clock.session,mono=window.performance?.now?.()??Date.now();
 clearBackgroundMatch();
 if(liveSession!==s||state.page!=="live")return;
 if(s.medicalScene){s.medicalScene=null;el.querySelector(".medical-caption")?.remove();}
 if(position.phase==="kickoff"){
  s.firstKickoffDeadline=mono+position.remaining;s.paused=true;s.minute=0;render();return;
 }
 s.firstKickoffDeadline=null;
 s.halftimeBreak=position.phase==="halftime";s.halftimeDeadline=s.halftimeBreak?mono+position.remaining:null;
 if(!s.halftimeBreak)s.halftimeSubs=null;
 s.halftimeIntro=s.halftimeBreak&&!s.halftimeSubs&&position.remaining>HALFTIME_MS-HALFTIME_INTRO_MS;
 s.secondKickoffDeadline=position.phase==="second-kickoff"?mono+position.remaining:null;
 s.halftimeShown=position.played>=clock.firstLength;s.halftime=s.halftimeShown;
 s.paused=position.phase!=="playing";s.uiManagerOpen=false;s.selectedOut=null;s.selectedIn=null;
 if(position.phase==="fulltime"){
  // The fixture was already simulated by the real match engine. Store that
  // one result through the normal commit path, without an off-screen ceremony.
  live.finish(s);s.spatialProgress=1;s.fulltimePending=false;commitLive();return;
 }
 s.finished=false;
 const played=Math.max(0,Math.min(clock.firstLength+clock.secondLength,position.played));
 const mapped=clockFromPlayed(s,played);
 s.minute=s.frames?.length?mapped.minute:Math.floor(played+1e-9);
 s.spatialProgress=s.frames?.length?mapped.progress:1;
 const report=s.fixture.report,revealed=(events,defaultAt)=>events.filter(e=>e.minute===s.minute&&(e.at??defaultAt)<=s.spatialProgress+1e-6).length;
 s.spatialRevealed=revealed(report.timeline,.82);s.spatialIncidents=revealed(report.incidents||[],0);s.spatialDecisions=revealed(report.decisions||[],0);
 // Missed incidents are still in the commentary, score and match statistics.
 // Do not replay their old cards or restart their reading timers.
 render();
}
function wakeBackgroundMatch(){
 const clock=backgroundMatch;if(!clock)return;
 if(liveSession!==clock.session||state.page!=="live"){clearBackgroundMatch();return;}
 const wall=Date.now(),position=backgroundPosition(clock,wall);
 if(!document.hidden||position.phase==="fulltime"){catchUpBackgroundMatch(clock,position);return;}
 if(backgroundMatchTimer!==null)clearTimeout(backgroundMatchTimer);
 // The deadline is merely a wake-up hint. A delayed/frozen timer always uses
 // actual wall time, so it cannot slow the match down or finish it twice.
 backgroundMatchTimer=setTimeout(wakeBackgroundMatch,Math.max(1,clock.end-clock.position-Math.max(0,wall-clock.wall)));
}
function suspendMatchRendering(){
 if(backgroundMatch)return;
 const s=liveSession;if(!s||s.orderPending)return;
 const clock=backgroundClock(s,Date.now(),window.performance?.now?.()??Date.now(),state.page);
 if(!clock)return; // previews and explicit user pauses must not advance
 clearGoalScene(s);s.ruling=null;
 s.penaltyPending=s.penaltyScene=s.penaltyRun=null;delete s.penaltyUntil;
 stopLiveTimer();clearBroadcastIncidents();closeFulltime();
 
 clearSpatialPopup(s);
 backgroundMatch=clock;wakeBackgroundMatch();
}
function onMatchVisibility(){if(document.hidden)suspendMatchRendering();else wakeBackgroundMatch();}
document.addEventListener?.("visibilitychange",onMatchVisibility);
window.addEventListener?.("pageshow",onMatchVisibility);
window.addEventListener?.("focus",()=>{if(!document.hidden)wakeBackgroundMatch();});

function spatialVisible(s){
 if(s.spatialProgress>=1&&!s.ruling&&!s.goalScene?.review||s.minute===0||s.finished)return live.snapshot(s.fixture,s.minute);
 const events=s.fixture.report.timeline.filter(e=>e.minute===s.minute);
 return broadcastVisible(s,events,s.spatialRevealed||0,s.spatialDecisions||0,s.spatialIncidents||0);
}
function refreshEventDock(s){
 updatePitchScore(s);
 const pk=s.penaltyScene,cue=el.querySelector("#broadcast-penalty");
 if(cue){
  if(cue.hidden===!!pk)cue.hidden=!pk;
  if(pk&&cue.dataset.phase!==pk.phase){
   cue.dataset.phase=pk.phase;
   setBroadcastText(cue.querySelector("span"),pk.label);
  }
 }
 const n=el.querySelector("#broadcast-event-status");if(!n)return;
 // The replay is lazy. A frozen score, penalty label or empty carrier
 // must not unpack an otherwise unread minute or materialize 22 players.
 const samples=pk||s.goalScene?null:s.frames?.[Math.max(0,s.minute-1)];
 const sample=samples?.[Math.min(samples.length-1,Math.floor((s.spatialProgress||0)*(samples.length-1)))];
 const f=s.fixture,side=sample?.ball.side,carrierId=sample?.ball.carrierId;
 const phase=s.ruling?(s.ruling.stage==="checking"?"VAR 판독 중":s.ruling.event.type==="red"?"퇴장":s.ruling.event.restart==="penalty"?(s.ruling.event.type==="save"?"PK 선방!":"PK 실축!"):refereeDecisionText(s.ruling.event)):s.finished?"경기 종료":s.firstKickoffDeadline?"전반 킥오프":s.secondKickoffDeadline?"후반 킥오프":s.halftimeBreak?"전반 종료":s.paused?"일시정지":s.goalScene?"득점":pk?.label||sample?.phase||"킥오프 준비";
 let detail;
 if(pk)detail="키커 · "+pk.event.playerName;
 else if(s.goalScene)detail=(s.goalScene.event.playerName||"")+" · "+(byClub(f[s.goalScene.event.side])?.nameKo||"");
 else if(phase==="전반 종료"||phase==="전반 킥오프"||phase==="후반 킥오프"||phase==="경기 종료")detail=livePhase(s);
 else{
  const carrier=carrierId==null?null:sample.players.find(p=>p.id===carrierId),t=side?byClub(f[side]):null;
  detail=carrier?carrier.name+" · "+(t?.nameKo||""):t?(t.nameKo||t.name):livePhase(s);
 }
 const key=phase+"|"+detail;if(s.eventDockKey===key)return;s.eventDockKey=key;
 setBroadcastText(n.querySelector("strong"),phase);
 setBroadcastText(n.querySelector("small"),detail);
}
function spatialRefresh(s,controls=false){
 const v=spatialVisible(s),cache=s.spatialHTML??={};
 // Live lists are newest first. Keep matching rows connected so a whistle
 // does not restart image decoding or animations on the preceding events.
 function patchList(panel,html,selector){
  const list=panel.querySelector?.(selector);
  if(!list||!panel.ownerDocument||list.parentElement!==panel.firstElementChild)return false;
  const fragment=panel.ownerDocument.createElement("template");
  fragment.innerHTML=html;
  const next=fragment.content.querySelector(selector);
  if(!next||next.parentElement!==fragment.content.firstElementChild)return false;
  const parent=list.parentElement;
  // Reconcile the heading and the optional key-event banner separately.
  let at=parent.firstElementChild;
  for(const node of Array.from(next.parentElement.children)){
   if(node===next)break;
   if(at===list)parent.insertBefore(node,list);
   else{
    const old=at;at=at.nextElementSibling;
    if(!old.isEqualNode(node))old.replaceWith(node);
   }
  }
  while(at&&at!==list){const old=at;at=at.nextElementSibling;old.remove();}
  let row=list.firstElementChild;
  for(const entry of Array.from(next.children)){
   if(row?.isEqualNode(entry)){row=row.nextElementSibling;continue;}
   list.insertBefore(entry,row);
  }
  while(row){const old=row;row=row.nextElementSibling;old.remove();}
  return true;
 }
 function update(id,html){
  const n=el.querySelector("#"+id);
  if(n&&cache[id]!==html){
   const selector=id==="broadcast-feed"?".broadcast-event-list":id==="broadcast-highlights"?".result-highlight-list":null;
   if(!selector||!patchList(n,html,selector))n.innerHTML=html;
   cache[id]=html;
  }
  return n;
 }
 shownHighlights=v.events;
 window.ForzaTouchline?.update(el.querySelector("#touchline"),s,v);
 // Future replay packets replace the report, but not the clubs or the
 // scoreboard. Invalidate each list separately, even on an inactive tab.
 const initial=!s.spatialHighlightFixture,reset=s.spatialHighlightFixture!==s.fixture;
 if(reset){
  s.spatialHighlightFixture=s.fixture;s.spatialHighlightKey=null;
  delete cache.feedKey;delete cache.matchupMinute;
 }
 const panel=el.querySelector(".broadcast-layout")?.dataset?.livePanel;
 const score=el.querySelector("#broadcast-score"),stats=!panel||panel==="stats"?el.querySelector("#broadcast-stats"):null;
 if(score){
  const key=broadcastScoreKey(s,v),phase=broadcastPhaseKey(s);
  let mounted=true;
  if(key!==cache.scoreKey){
   const cardKey=key.split("|").slice(2).join("|");
   const digits=cache.cardKey===cardKey&&!s.fixture.leg&&score.querySelector(".broadcast-score-center > strong");
   const lists=digits&&score.querySelectorAll?.(".broadcast-goals > div");
   if(digits?.firstChild?.nodeType===3&&digits.lastChild.nodeType===3&&lists?.length===2){
    if(cache.homeScore!==v.home.goals)digits.firstChild.data=String(v.home.goals);
    if(cache.awayScore!==v.away.goals)digits.lastChild.data=String(v.away.goals);
    for(const [i,side] of ["home","away"].entries()){
     if(cache[side+"Score"]===v[side].goals)continue;
     const goals=v.events.filter(e=>e.type==="goal"&&e.side===side);
     lists[i].innerHTML=goals.map(e=>'<span>'+esc(e.playerName)+' '+eventMinute(e)+'</span>').join("")||'<span class="broadcast-no-goal">—</span>';
    }
   }else{
    score.innerHTML=broadcastScore(s,v);mounted=false;
   }
   cache.scoreKey=key;cache.cardKey=cardKey;cache.homeScore=v.home.goals;cache.awayScore=v.away.goals;
   updatePitchScore(s,v);
  }
  if(mounted){
   if(cache.phase!==phase){
    score.querySelector(".broadcast-phase").innerHTML=broadcastPhaseMarkup(s);
   }else setBroadcastText(score.querySelector(".broadcast-phase b"),formatLiveClock(s));
   const progress=score.querySelector(".broadcast-progress"),value=broadcastProgress(s);
   const percent=String(Math.floor(value)),transform="scaleX("+value/100+")";
   if(progress.getAttribute?.("aria-valuenow")!==percent)progress.setAttribute("aria-valuenow",percent);
   if(progress.firstElementChild.style.transform!==transform)progress.firstElementChild.style.transform=transform;
  }
  cache.phase=phase;
 }
 if(stats){
  const markup=broadcastStats(s,v,initial?null:stats);
  if(markup!==null)stats.innerHTML=markup;
 }
 // The displayed feed changes only when the visible event prefix or phase
 // changes. Commands can replace the fixture without changing event counts.
 const feedKey=!panel||panel==="feed"?[livePhase(s),v.events.length,v.incidents.length,v.decisions.length,(s.fixture.report.changes||[]).filter(c=>changeRevealed(s,c)).length].join("|"):null;
 const highlightKey=v.events.length+"|"+s.fixture.report.timeline.length;
 const feed=feedKey!==null&&cache.feedKey!==feedKey;
 const clips=(!panel||panel==="highlights")&&s.spatialHighlightKey!==highlightKey;
 const matchup=(!controls||!s.finished&&!s.paused&&!s.halftimeBreak)&&el.querySelector("#broadcast-command .tl-detail")?.open&&
  (cache.matchupMinute!==s.minute||reset||controls);
 // Score, clock, alerts and controls are synchronous. The list of recent
 // highlights and the commentary can be painted after the pitch. Only
 // commit a revealed snapshot while its fixture and camera are current.
 const deferred=!s.paused&&!s.finished&&!s.ruling&&
  s.matchViewStatus==="3d"&&window.requestAnimationFrame;
 const fixture=s.fixture,minute=s.minute;
 const revision=cache.panelRevision=(cache.panelRevision||0)+1;
 function current(){
  return cache.panelRevision===revision&&liveSession===s&&s.fixture===fixture&&
   s.spatialHTML===cache&&s.minute===minute&&state.page==="live";
 }
 function paintClips(){
  if(clips){
   update("broadcast-highlights",highlightPanel(fixture,v.events,true));
   s.spatialHighlightKey=highlightKey;s.spatialHighlightFixture=fixture;
  }
  if(matchup){
   // AI changes do not necessarily trigger a controls refresh.
   if(!controls){
    const open=el.querySelector("#broadcast-command .tl-detail");
    if(open?.open&&open.querySelectorAll)patchOppositionButtons(open,s,s.detail);
   }
   if(el.querySelector("#live-matchup"))update("live-matchup",liveMatchupMarkup(s));
   cache.matchupMinute=minute;
  }
 }
 function paintFeed(){
  if(feed){update("broadcast-feed",broadcastTimeline(s,v));cache.feedKey=feedKey;}
 }
 if(deferred&&(feed||clips||matchup)){
  // The event card has priority. Give its 3D frame time to leave the GPU
  // queue before painting the two side panels. Bound the wait even on a
  // slow driver, and drop a revision superseded by a new minute or order.
  function schedule(paint){
   let first;
   function frame(ts){
    if(!current())return;
    first??=ts;
    if(ts-first<160&&typeof pitchController!=="undefined"&&pitchController?.readyForFrame?.(s)===false){
     window.requestAnimationFrame(frame);return;
    }
    paint();
   }
   window.requestAnimationFrame(frame);
  }
  schedule(()=>{
   paintFeed();
   if(clips||matchup){
    if(!feed)paintClips();
    else schedule(paintClips);
   }
  });
 }else{
  paintFeed();paintClips();
 }
 if(controls){
  update("broadcast-controls",broadcastControls(s));update("broadcast-manager",liveManagerPanel(s));
  // Full time locks the existing instructions without rebuilding the panel.
  const command=el.querySelector("#broadcast-command");
  if(command&&!s.finished&&!patchCollapsedTactics(command,s,cache)){
   cache.pendingTactics=false;
   delete cache["live-matchup"];cache.matchupMinute=minute;
   update("broadcast-command",broadcastCommands(s,false));
  }
  const locked=!!(s.finished||s.firstKickoffDeadline||s.secondKickoffDeadline||s.halftimeSubs||announcingHalftime(s));
  if(command&&command.disabled!==locked)command.disabled=locked;
  update("broadcast-error",s.saveError?'<p class="error" role="alert">'+esc(s.saveError)+'</p>':"");
 }
}
// The event dock follows the simulation clock, never a wall-clock FIFO.
const popupPriority=e=>e.type==="goal"?5:e.type==="red"?4:e.type==="offside"?3.5:e.type==="var"||e.type==="penalty"?3:e.type==="yellow"||e.type==="injury"||e.type==="freekick"&&e.direct?2:1;
const popupClock=s=>playedClock(s);
const popupSpan=(priority,speed=1)=>{
 // Keep a readable minimum even at 4x, but cap the age in match minutes.
 const [minutes,readMs,cap]=priority>=4?[1.6,850,2.3]:priority>=3?[1.25,650,1.8]:priority===2?[1,500,1.4]:[.75,380,1.05];
 return Math.min(cap,Math.max(minutes*Math.min(1,playbackRate(speed)),readMs*speed/SPATIAL_MINUTE_MS));
};
function clearSpatialPopup(s){
 s.spatialAlertItem=null;
 const node=el.querySelector("#broadcast-pitch-alert");
 if(node){delete node.dataset.duration;node.style.removeProperty("--event-progress");}
 broadcastAlert(null);
}
function syncSpatialPopup(s){
 const item=s.spatialAlertItem;if(!item)return;
 const age=Math.max(0,popupClock(s)-item.startedAt),span=item.e.type==="offside"?Math.max(2.3*Math.min(1,playbackRate(s.speed)),playbackRate(s.speed)*2.1):popupSpan(item.priority,s.speed);
 if(age>=span){clearSpatialPopup(s);return;}
 // broadcastAlert clears this dock for a goal; the lower third animates
 // separately. Keep expiry above, but don't query the empty node each tick.
 if(item.e.type==="goal"&&s.goalScene)return;
 const node=el.querySelector("#broadcast-pitch-alert");
 // Goals use the separate pitch ribbon. Keep the match-time expiry
 // above, but do not invalidate an empty dock's style every 3D frame.
 if(!node||node.hasChildNodes?.()===false)return;
 if(node.dataset.duration!=="match")node.dataset.duration="match";
 const remaining=s.goalScene?1-s.goalScene.elapsedMs/s.goalScene.durationMs:1-age/span;
 // Only animate the 3px rule. A changing inherited property on the
 // whole strip forces style work on the crest, text and portrait too.
 const strip=node.firstElementChild;
 if(strip?.matches?.(".player-event-strip,.broadcast-art-highlight,.fe-ref-dock")){
  let rule=strip.lastElementChild;
  if(!rule?.classList.contains("event-clock-rule")){
   rule=document.createElement("i");rule.className="event-clock-rule";
   rule.setAttribute("aria-hidden","true");strip.append(rule);
  }
  const transform="scaleX("+Math.round(Math.max(0,remaining)*10000)/10000+")";
  if(rule.style.transform!==transform)rule.style.transform=transform;
 }else node.style.setProperty("--event-progress",String(remaining));
}
function spatialPopup(s,e){
 stadiumCaption(s,e);
 window.ForzaStadium?.event(e);
 if(!e||!["goal","red","yellow","var","offside","penalty","injury","save","freekick","corner","foul"].includes(e.type))return;
 if(e.type==="goal")showPitchGoal(s,e);
 syncSpatialPopup(s);
 const priority=popupPriority(e),now=popupClock(s),eventAt=e.minute-1+(e.minute>45?addedMinutes(s,"first"):0)+minuteSpan(s,e.minute)*(e.at??((e.type==="goal"||e.type==="save") ? .82 : 0)),current=s.spatialAlertItem;
 // A new decisive incident interrupts immediately. Ordinary incidents never
 // queue behind it; text commentary and statistics still record every event.
 if(current){
  if(eventAt<current.eventAt-1e-6&&!(priority>=4&&current.priority<4))return;
  if(e.type!=="penalty"&&priority<4&&(current.priority>=4||priority<=current.priority&&now-current.startedAt<popupSpan(current.priority,s.speed)*.72))return;
 }
 // Only a confirmed goal can show the score on an incident card.
 // The regular HUD refresh still validates the revealed event prefix.
 const item={e,visible:e.type==="goal"&&!e.provisional?spatialVisible(s):null,priority,startedAt:now,eventAt};
 s.spatialAlertItem=item;
 broadcastAlert(e,item.visible);syncSpatialPopup(s);
}
function spatialNextMinute(s){
 if(!s.orderPending)fatigueSub(s,true);
 if(s.orderPending&&s.minute>=(s.orderThrough??s.minute))return;
 live.tick(s);if(s.minute===90){s.finished=false;s.paused=false;}
 // Start the immutable fatigue check two minutes before its boundary.
 // Always repeat eligibility at the boundary so a card, injury or new
 // manager instruction invalidates the preview.
 const at=s.minute+2;
 if(at%5===0&&at<90&&at!==45&&s.autoFatigue!==false&&s.subCount<live.MAX_SUBS&&window.Worker)
  fatigueSub({...s,minute:at,spatialProgress:1},true,s);
 s.spatialProgress=0;s.spatialRevealed=0;s.spatialDecisions=0;s.spatialIncidents=0;
}
// Bound the animation step at a consequential whistle, including at 45+ and 90+.
// Only the display clock waits. Decisions and their actual order belong to the engine.
function rulingDistance(s,span,{decisions,incidents}){
 let at=Infinity;
 for(let i=s.spatialDecisions||0;i<decisions.length;i++){
  if(decisions[i].type==="var"||decisions[i].type==="penalty"){at=decisions[i].at??0;break;}
 }
 for(let i=s.spatialIncidents||0;i<incidents.length;i++){
  if(incidents[i].type==="red"){at=Math.min(at,incidents[i].at??0);break;}
 }
 return Math.max(0,(at-s.spatialProgress)*span);
}
// One simulated minute contains five seconds of football. Keep following
// the shot on the live clock, including the goalkeeper, ball and runners.
// An event at 18:59 must not lose its rebound at 19:00. Reconstruct each
// window from the report so pause, seek and tactical edits own no timers.
function shotWindows(s,minute){
 const windows=[],span=minuteSpan(s,minute);
 if(!s.frames?.length)return windows;
 function include(e){
  if(!Number.isFinite(e.at)||Math.abs(e.minute-minute)>1||
     (minute>45)!==(e.minute>45)||e.restart==="penalty")return;
  const at=e.minute===minute?e.at*span:
   e.minute<minute?(e.at-1)*minuteSpan(s,e.minute):span+e.at*minuteSpan(s,e.minute);
  // Both confirmed and provisional goals use the same approach. The
  // existing celebration and PK directors own their post-contact time.
  const goal=e.type==="goal"||e.type==="var";
  const save=e.type==="save",parry=save&&e.contact?.parry;
  const tail=goal ? 0 : e.blocked ? .12 : e.woodwork||e.nearMiss ? .20 : save&&!parry ? .22 : .18;
  // One envelope per shot, including a lob's apex or a curling approach.
  // A second, absolute speed limit here used to override fast playback.
  const lead=e.chip?.43:e.chance==="header"?.26:e.woodwork?.19:e.curl&&!e.blocked&&!e.restart?.17:.12;
  const reaction=e.blocked?1050:e.woodwork?1460:e.nearMiss?1370:save&&!parry?1300:parry?1160:1210;
  const start=at-lead,settle=at+tail,end=settle+(goal?0:.06);
  if(end>0&&start<span)windows.push({start,at,settle,end,reaction});
 }
 for(const e of s.fixture.report.timeline)if(e.type==="goal"||e.type==="save"||e.type==="miss")include(e);
 for(const e of s.fixture.report.decisions||[])if(e.type==="var"&&e.subject==="goal"&&e.result!=="confirmed")include(e);
 return windows;
}
// Start on the recorded set-piece formation, not on the preceding foul.
// Follow the service only until its first touch; a clearance, shot or
// break in play then owns the next sample. Each packet can begin mid-run.
function deliveryWindows(samples,span){
 const windows=[],steps=samples?.at(-1)?.step;
 if(!steps)return windows;
 let active;
 for(const {step,restart,trail} of samples){
  const setup=restart?.kind==="freekick"&&restart.delivery;
  const cross=trail?.restart==="freekick"&&trail.cross&&!trail.shot;
  if(!active&&!setup&&!cross)continue;
  const now=step*span/steps;
  if(!active){
   active={start:now,at:span,settle:span,end:span,delivery:true};
   windows.push(active);
  }
  if(cross)active.at=Math.min(active.at,now);
  if(!setup&&!cross){
   active.at=Math.min(active.at,now);
   active.settle=Math.max(active.at,now-.06);
   active.end=now;active=null;
  }
 }
 return windows;
}
function shotEase(t){
 t=Math.max(0,Math.min(1,t));
 return t*t*(3-2*t);
}
// Keep the whistle and run-up at their choreographed pace. Only the
// recorded release accelerates the ball, keeper and runners together.
function penaltyPlayRate(run,clock,base){
 if(!run)return 3400;
 if(!Number.isFinite(run.kickClock))return 5400;
 const flight=2800+.55*base;
 const pace=5400+(flight-5400)*shotEase((clock-run.kickClock)/.018);
 if(!run.parried)return pace;
 return pace+(base-pace)*shotEase((clock-run.resultClock)/.08);
}
// Keep the approach, contact and fall moving at a readable rate at every
// replay speed. In added time at/contactAt are fractions of the entire span.
function contactStep(progress,span,packet,rate,distance,speed){
 const {decisions,incidents}=packet;
 let watching=false,shot=false;
 const now=progress*span;
 for(const cue of packet.windows){
  if(now>=cue.end-1e-7)continue;
  if(now<cue.start-1e-7){distance=Math.min(distance,cue.start-now);continue;}
  watching=true;
  // Ease back to the selected speed while the keeper recovers or a new
  // ball is supplied. Overlapping rebounds share time instead of queuing.
  const approach=now<cue.at-1e-7,settling=now>=cue.settle-1e-7;
  const until=approach?cue.at:settling?cue.end:cue.settle;
  if(cue.delivery){
   const target=(approach?3400:3600)/(1+.10*Math.max(0,speed-2));
   const weight=settling?Math.min(1,(cue.end-now)/.06):1;
   rate=Math.max(rate,rate+(target-rate)*weight);
  }else{
   shot=true;
   // Start each curve at the selected pace, not the previous cue's
   // rate. A parry and a second attempt must never compound the delay.
   const base=SPATIAL_MINUTE_MS/speed;
   const flight=1000+.66*base,reaction=cue.reaction+.60*base;
   const target=flight+(reaction-flight)*shotEase((now-cue.at)/.035);
   const weight=shotEase((now-cue.start)/.04)*(settling?shotEase((cue.end-now)/.06):1);
   rate=Math.max(rate,base+(target-base)*weight);
  }
  distance=Math.min(distance,until-now);
 }
 for(const e of [decisions,incidents]){
  for(const hit of e){
   if(!Number.isFinite(hit.contactAt)||!Number.isFinite(hit.at))continue;
   const pk=hit.type==="penalty"||hit.subject==="penalty";
   const foul=hit.type==="freekick"||hit.type==="foul";
   if(!pk&&!foul&&hit.type!=="red"&&hit.type!=="yellow"&&!hit.direct)continue;
   const start=(hit.contactAt-progress)*span-.04,end=(hit.at-progress)*span+((pk||foul)?.33:.13);
   if(end<=1e-7)continue;
   if(start>1e-7)distance=Math.min(distance,start);
   else {
    rate=Math.max(rate,hit.violentConduct?6200:pk?5100:foul?3400:3100);
    distance=Math.min(distance,end);
   }
  }
 }
 return {rate,distance,watching,shot};
}
function showRuling(s,event,stage){
 window.ForzaStadium?.event(event,stage);
 const normal=stage==="checking"?1650:event.type==="red"?2050:1850;
 const durationMs=Math.max(stage==="checking"?1100:1350,Math.round(normal/Math.sqrt(sceneRate(s.speed))));
 s.ruling={event,stage,durationMs,elapsedMs:0};
 clearSpatialPopup(s);
 broadcastAlert({...event,stage});
}
// Both sides of a close offside call have a real goal-line crossing, but
// only a confirmed one has a shot in the official timeline. Animate the
// crossing without publishing the verdict or mutating the report.
function apparentGoal({minute,stoppageMinute,at,side,playerId,playerName,decisionId,origin,end}){
 return {type:"goal",provisional:true,minute,stoppageMinute,at,side,playerId,playerName,decisionId,origin,end};
}
function advanceRuling(s,dt){
 const r=s.ruling;
 r.elapsedMs+=dt;
 if(r.elapsedMs<r.durationMs)return false;
 if(r.stage==="checking"){
  const call=r.event;
  s.spatialDecisions++;
  showRuling(s,call,"result");
  // The goal stays in the hidden prefix until the actual decision is announced.
  // A rejected attempt never has a corresponding scoring event.
  if(call.subject==="goal"&&call.result==="confirmed"){
   const e=s.fixture.report.timeline.filter(e=>e.minute===s.minute)[s.spatialRevealed];
   if(e?.type==="goal"&&e.decisionId===call.decisionId)s.spatialRevealed++;
  }
  return false;
 }
 if(r.event.restart==="penalty"){
  const flash=el.querySelector("#broadcast-goal-flash");if(flash)flash.innerHTML="";
 }
 s.ruling=null;
 clearGoalScene(s);clearSpatialPopup(s);
 if(r.stage==="result"&&r.event.subject==="goal"&&r.event.result==="confirmed"&&r.event.decisionId){
  const goal=s.fixture.report.timeline.find(g=>g.type==="goal"&&g.decisionId===r.event.decisionId);
  if(goal)showPitchGoal(s,goal);
 }
 return true;
}
function spatialRevealOfficials(s,{incidents,decisions}){
 const at=e=>e.at??0;
 let changed=false;
 while((s.spatialIncidents||0)<incidents.length&&at(incidents[s.spatialIncidents||0])<=s.spatialProgress+1e-6){
  const e=incidents[s.spatialIncidents||0];s.spatialIncidents=(s.spatialIncidents||0)+1;changed=true;
  if(e.type==="injury")continue;
  if(e.type==="red"){showRuling(s,e,"result");return true;}
  if(e.type!=="foul"||!decisions.some(d=>d.offenderId===e.playerId&&Math.abs(at(d)-at(e))<.005))spatialPopup(s,e);
 }
 while((s.spatialDecisions||0)<decisions.length&&at(decisions[s.spatialDecisions||0])<=s.spatialProgress+1e-6){
  const e=decisions[s.spatialDecisions||0];
  if(e.type==="var"){
   if(e.subject==="goal"&&!document.hidden){
    const event=apparentGoal(e);
    s.goalScene={...createGoalScene(s,event),review:e};
    spatialPopup(s,event);
   }else showRuling(s,e,"checking");
   return true;
  }
  s.spatialDecisions=(s.spatialDecisions||0)+1;changed=true;
  if(e.type==="penalty"){
   s.penaltyUntil=playedClock(s)+.85;
   s.penaltyRun=null;s.penaltyPending=window.FIFOSPenalty?.locate(s,e);
  }
  spatialPopup(s,e);
 }
 return changed;
}
function scheduleHalftime(s){
 if(!s.halftimeBreak||!s.paused||!s.halftimeDeadline)return;
 if(halftimeTimer!==null)clearTimeout(halftimeTimer);
 const update=()=>{
  halftimeTimer=null;if(liveSession!==s||state.page!=="live"||!s.halftimeBreak||!s.paused||!s.halftimeDeadline)return;
  const remaining=Math.max(0,s.halftimeDeadline-(window.performance?.now?.()??Date.now())),label=el.querySelector("#half-auto-count");
  // The HALF TIME copy fades in at 1.2s. Only open the substitution
  // panel after the whistle and score have had a readable beat.
  if(s.halftimeIntro&&remaining>0&&remaining<=HALFTIME_MS-HALFTIME_INTRO_MS){
   s.halftimeIntro=false;renderLive();return;
  }
  if(label)label.textContent=remaining>0?Math.ceil(remaining/1000)+"초 후 후반 킥오프":"후반 킥오프 준비";
  if(remaining>0){halftimeTimer=setTimeout(update,Math.min(200,remaining));return;}
  beginSecondKickoff(s);
 };
 update();
}
function returnToBroadcast(s){
 // renderLive just replaced part of the controls. Read their geometry
 // after that paint instead of forcing a layout on the command stack.
 const restore=()=>{
  if(liveSession!==s||state.page!=="live"||s.uiManagerOpen||s.finished)return;
  const pitch=el.querySelector(".broadcast-pitch-wrap")?.getBoundingClientRect?.();
  const score=el.querySelector("#broadcast-score")?.getBoundingClientRect?.();
  const y=window.scrollY||0;
  const top=pitch&&score?Math.max(0,Math.min(score.top+y-56,pitch.bottom+y-window.innerHeight+8)):0;
  el.querySelector("#broadcast-controls")?.querySelector?.("button:enabled")?.focus?.({preventScroll:true});
  if(Math.abs(y-top)>1)window.scrollTo?.({top,behavior:"instant"});
 };
 if(!window.requestAnimationFrame)return restore();
 window.requestAnimationFrame(()=>window.setTimeout(restore,0));
}
function beginSecondKickoff(s){
 if(liveSession!==s||state.page!=="live"||s.finished||!s.halftimeBreak)return;
 // Keep the existing fatigue check at the exit of management. Wait for
 // its real changes before announcing the final XIs or starting play.
 if(!s.halftimeSubs&&s.plan){
  const pending=fatigueSub(s,true);
  if(pending)return pending.then(()=>{if(!document.hidden||!s.halftimeDeadline)beginSecondKickoff(s);});
 }
 const subs=s.halftimeSubs?s.halftimeSubs.slice(3):(s.fixture?.report?.changes||[]).filter(halftimeSub);
 s.halftimeIntro=false;s.halftimeSubs=subs.length?subs:null;
 if(s.halftimeSubs){
  s.halftimeDeadline=(window.performance?.now?.()??Date.now())+2800;
  s.uiManagerOpen=false;renderLive();returnToBroadcast(s);return;
 }
 s.halftimeBreak=false;s.halftimeDeadline=null;s.secondKickoffDeadline=true;
 s.paused=true;s.uiManagerOpen=false;s.selectedOut=null;s.selectedIn=null;renderLive();returnToBroadcast(s);
}
function scheduleKickoff(s,second){
 window.ForzaStadium?.prepare();
 const key=second?"secondKickoffDeadline":"firstKickoffDeadline";
 if(!s[key]||!s.paused)return;
 if(s[key]===true)s[key]=(window.performance?.now?.()??Date.now())+KICKOFF_MS;
 if(halftimeTimer!==null)clearTimeout(halftimeTimer);
 const update=()=>{
  halftimeTimer=null;if(liveSession!==s||state.page!=="live"||s.finished||!s[key])return;
  const remaining=Math.max(0,s[key]-(window.performance?.now?.()??Date.now()));
  if(remaining>0){halftimeTimer=setTimeout(update,Math.min(200,remaining));return;}
  s[key]=null;s.paused=false;window.ForzaStadium?.kickoff();
  if(s.frames?.length&&s.matchViewStatus==="3d")renderSpatialLive(s,true);
  else renderLive();
 };
 update();
}
function scheduleFirstKickoff(s){scheduleKickoff(s,false);}
function scheduleSecondKickoff(s){scheduleKickoff(s,true);}
function beginHalftime(s){
 window.ForzaStadium?.halftime?.();
 clearSpatialPopup(s);s.halftimeBreak=true;s.halftimeShown=true;s.halftimeIntro=true;s.paused=true;s.halftimeDeadline=(window.performance?.now?.()??Date.now())+HALFTIME_MS;spatialLast=null;
 renderLive();
}
// Only a visible pitch uses presentation time. The simulation, result
// and the off-screen wall clock always stay on the original match timeline.
const GOAL_HOLD_MS=3550;
function reducedGoalMotion(){
 return globalThis.document?.documentElement?.dataset?.forzaReduceMotion==="true"||
  globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
}
function goalHoldMs(speed,s,reduced=reducedGoalMotion()){
 const scale=Math.sqrt(sceneRate(speed));
 if(reduced)
  return Math.round(1650/scale);
 return s.matchViewStatus==="3d"?Math.round(GOAL_HOLD_MS/(1+.38*(scale-1))):Math.max(950,Math.round(1450/scale));
}
// Draw once at the goal crossing. Only use goals that have already happened,
// so replays are stable and a later VAR decision cannot affect this shot.
const goalStyles=["fists","badge","ear","sky","jump","knees","wings","punch","clap"];
function goalStyle(fixture,event){
 let lead=0,count=0,first;
 for(const g of fixture.report?.timeline||[]){
  if(g===event||g.minute>event.minute||g.minute===event.minute&&(g.at??1)>=(event.at??1))break;
  if(g.type!=="goal"||g.provisional)continue;
  first??=g;count++;lead+=g.side===event.side?1:-1;
 }
 if(event.minute>=88&&lead===0||event.minute>=90&&lead===-1)return "corner";
 const opening=first||event;
 const seed=[fixture.id,fixture.round,fixture.home,fixture.away,opening.playerId,opening.minute,opening.at].join("|");
 let state=2166136261;
 for(let k=0;k<seed.length;k++)state=Math.imul(state^seed.charCodeAt(k),16777619);
 const bag=goalStyles.slice();
 for(let i=bag.length-1;i>0;i--){
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  const j=Math.floor(state/4294967296*(i+1));
  [bag[i],bag[j]]=[bag[j],bag[i]];
 }
 return bag[count%bag.length];
}
function createGoalScene(s,event){
 const reduced=reducedGoalMotion(),durationMs=goalHoldMs(s.speed,s,reduced);
 const scene={event,elapsedMs:0,durationMs};
 if(s.matchViewStatus!=="3d"||reduced)return scene;
 scene.style=goalStyle(s.fixture,event);
 if(scene.style==="corner"){
  // Leave time for the approach and a separate gathering at the flag.
  // The game clock stays at the goal, including at accelerated playback.
  const frames=s.frames?.[event.minute-1];
  // The ordinary player sample can already contain the restart XI.
  const index=frames?Math.floor((frames.length-1)*(event.at??.82)):0;
  const contact=frames?.[index+1]?.goalContact||frames?.[index]?.goalContact;
  const shooter=contact?.players?.find(p=>p.id===event.playerId)||event.origin;
  const x=event.end?.x<.5?-50.9:50.9;
  const distance=Math.hypot(x-((shooter?.x??.5)-.5)*105,32.55-Math.abs(((shooter?.y??.5)-.5)*68));
  scene.motionMs=Math.round(1000*(Math.max(2.2,distance/7.35+.55)+2.45));
  scene.durationMs=Math.round(scene.motionMs*durationMs/GOAL_HOLD_MS);
 }
 return scene;
}
function clearGoalScene(s){
 if(!s.goalScene)return;
 s.goalScene=null;
 const node=el.querySelector("#broadcast-goal-flash");if(node)node.innerHTML="";
}
// Use wall time for the impact, then the user's 4x match clock for the
// reaction when a live instruction and a regular goal share a boundary.
// The renderer still gets the entire motion timeline, including the huddle.
// Return only *wall* milliseconds that the restart can actually consume.
function advanceGoalClock(s,budget,visible){
 const scene=s.goalScene;
 if(!visible)return budget;
 const near=s.goalOrderMinute===s.minute||s.goalOrderMinute===s.minute-1&&s.minute!==46;
 const quick=near&&s.speed===4&&s.matchViewStatus==="3d"&&scene.style&&scene.style!=="corner"&&
  !scene.review&&!scene.event.provisional&&scene.event.restart!=="penalty";
 const left=Math.max(0,scene.durationMs-scene.elapsedMs);
 const impact=quick?Math.min(left,Math.max(0,460-scene.elapsedMs)):left;
 const rate=quick?sceneRate(s.speed):1;
 const cost=impact+(left-impact)/rate;
 if(budget>=cost)return budget-cost;
 scene.elapsedMs+=budget<=impact?budget:impact+(budget-impact)*rate;
 return -1;
}
function goalDistance(s,events,span){
 // Stop at the exact goal crossing, not in a slow-motion approach zone.
 const e=events.find((event,index)=>index>=s.spatialRevealed&&event.type==="goal");
 return e?Math.max(0,((e.at??.82)-s.spatialProgress)*span):Infinity;
}
// Work in wall milliseconds between drawable frames. An isolated stall
// must not consume the ball flight in one sample, even in fast playback.
function presentationStep(){
 let carried=0,previous=0,older=0,ceiling=0,active=true;
 return (dt,visible,speed=1)=>{
  if(!visible||!active){
   const total=dt+carried;
   active=visible;carried=previous=older=ceiling=0;
   return total;
  }
  if(!(dt>0))return 0;
  // 82.5 ms at 1x is 0.1375 seconds of motion, within the planted-foot
  // window. Adapt to repeated slow draws instead of slowing a whole match.
  // A single long frame can only raise the next ceiling by half.
  const base=Math.min(55,82.5/speed);
  ceiling=Math.max(base,Math.min(ceiling*1.5,Math.max(previous,older)*1.25));
  older=previous;previous=dt;
  // Keep the short-frame limit through ordinary recovery. Only relax it
  // for repeated hitches with more than 450 ms still pending. Bound the
  // queue at 1.5s, or one longer gap, with at most 25% catch-up per frame.
  const available=dt+carried,reserve=Math.max(1500,dt,carried);
  const limit=Math.max(ceiling,(carried-450)*.5);
  const played=Math.max(available-reserve,Math.min(available,dt*1.25,limit));
  carried=available-played;
  return played;
 };
}
// Complete the current simulation packet before making an injury substitution.
// A cutaway can be paused, but cannot consume playing time or affect the RNG.
function injuryScene(s,event){
 let point=null,opponent=null,best=Infinity;
 for(const frame of s.frames?.[event.minute-1]||[]){
  const p=frame.players.find(a=>a.id===event.playerId);
  if(!p)continue;
  point??=p;
  if(frame.restart)continue;
  for(const q of frame.players){
   if(q.side===p.side)continue;
   const d=Math.hypot((p.x-q.x)*105,(p.y-q.y)*68);
   if(d<best){best=d;point=p;opponent=q.id;}
  }
 }
 const severe=event.games>=2;
 return {event,point:point||{x:.5,y:.5},opponent:best<1.9?opponent:null,severe,ms:0,duration:severe?8050:5750};
}
function injuryChange(s,e,preview=false){
 if(e.side!==(s.ownHome?"home":"away"))return;
 const i=s.plan.ids.indexOf(e.playerId);
 if(i<0||s.minute>=90)return;
 const wasPaused=s.paused;
 s.paused=true;
 try{
  if(!live.canSub(s))return;
  const pos=lineup.slots(s.plan.formation)[i].position,energy=live.fitnessAt(s);
  const available=s.team.players.filter(p=>s.plan.bench.includes(p.id)&&lineup.fit(p,pos)>0&&
   (pos==="GK")===(p.position==="GK")&&!discipline.removed(s.fixture.report.incidents,p.id,s.minute));
  const score=p=>p.overall*lineup.fit(p,pos)+fitness.value(energy,p.id)*.15;
  const sub=available.sort((a,b)=>score(b)-score(a))[0];
  if(!sub)return;
  // The worker receives a draft at the injury boundary. Re-select the
  // eligible bench player on exit, so a new order invalidates the draft.
  if(preview)prepareReplacement(s,i,sub.id,s.minute,true);
  else queueReplacement(s,i,sub.id);
 }catch(err){if(preview)return;s.actionError=err.message;s.autoRefresh=true;}
 finally{s.paused=wasPaused;}
}
function advanceMedical(s,dt,visible){
 if(s.orderPending)return true;
 const events=(s.fixture.report.incidents||[]).filter(e=>e.minute===s.minute&&e.type==="injury");
 for(const e of events){
  const key=e.minute+"|"+e.playerId;
  if(s.medicalDone?.has(key))continue;
  const c=s.medicalScene??=injuryScene(s,e);
  if(!c.started){
   c.started=true;clearSpatialPopup(s);stadiumCaption(s,e);window.ForzaStadium?.event(e);
   if(visible&&s.spatialProgress===1)injuryChange(s,e,true);
  }
  c.ms+=Math.min(110,dt)*(1+.23*(sceneRate(s.speed)-1));
  const short=s.matchViewStatus!=="3d"||document.documentElement.dataset.forzaReduceMotion==="true"||window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const duration=short?2100:c.duration;
  const host=el.querySelector(".broadcast-pitch-wrap");
  if(visible&&c.ms<duration){
   if(host){
    let tag=host.querySelector(".medical-caption");
    if(!tag){
     tag=document.createElement("div");tag.className="medical-caption";tag.setAttribute("role","status");
     tag.style.cssText="position:absolute;bottom:9%;left:4%;z-index:12;background:#0d233df5;border-left:4px solid #ff8854;color:white;padding:7px 12px;font-size:clamp(11px,1.1vw,15px);font-weight:700;pointer-events:none";
     host.append(tag);
    }
    const phase=short?(c.severe?"들것 이송":"부상 교체"):c.ms<1300?"부상":c.ms<3500?"의료진 진입":c.severe?c.ms<5500?"응급 처치":"들것 이송":"걸어서 퇴장";
    const text=e.playerName+" · "+phase;
    if(tag.textContent!==text)tag.textContent=text;
   }
   return true;
  }
  host?.querySelector(".medical-caption")?.remove();
  (s.medicalDone??=new Set()).add(key);
  s.medicalScene=null;
  injuryChange(s,e);
 }
 return false;
}
function spatialLoop(s){
 if(s.paused||s.finished||!window.requestAnimationFrame)return;
 // A new loop starts after a command, pause or resume. Within a minute
 // every frame shares the same ordered event lists, including stoppage time.
 let elapsed=presentationStep(),waiting=false;
 let packet;
 const current=()=>{
  const report=s.fixture.report,minute=s.minute;
  if(packet?.minute!==minute||packet.report!==report){
   const here=e=>e.minute===minute;
   const windows=shotWindows(s,minute).concat(deliveryWindows(s.frames?.[minute-1],minuteSpan(s,minute)));
   packet={report,minute,events:report.timeline.filter(here),incidents:(report.incidents||[]).filter(here),decisions:(report.decisions||[]).filter(here),windows};
  }
  return packet;
 };
 const step=ts=>{
  spatialRAF=null;if(liveSession!==s||state.page!=="live"||s.paused||s.finished)return;
  const cinematic=!document.hidden,priorMinute=s.minute;
  // A skipped RAF is not a displayed frame. Keep the old timestamp so
  // the next drawable frame receives the entire gap just once. Don't
  // reveal a score or play a whistle while the previous draw is pending.
  const ready=cinematic&&s.matchViewStatus==="3d"?pitchController?.readyForFrame?.(s):undefined;
  if(ready===false){
   if(s.orderPending&&s.spatialProgress===1)spatialLast=ts;
   else spatialLast??=ts;
   spatialRAF=window.requestAnimationFrame(step);return;
  }
  const dt=spatialLast===null?0:Math.max(0,ts-spatialLast);spatialLast=ts;
  // Cutaways own their elapsed time. Repay any delayed open play only
  // after the celebration, ruling, penalty setup or treatment has ended.
  const held=s.goalScene||s.ruling||s.penaltyScene||s.medicalScene;
  let budget=held||!s.frames?.length?dt:elapsed(dt,cinematic,s.speed),refresh=false;
  // Keep the budget in wall milliseconds across minute and rate boundaries.
  do{
   if(s.medicalScene){
    if(advanceMedical(s,budget,cinematic))break;
    budget=0;refresh=true;
   }else if(s.ruling){
    // A VAR result gets a complete readable beat even on a slow frame.
    const shown=s.ruling;
    if(!advanceRuling(s,budget)){refresh=refresh||shown!==s.ruling;break;}
    budget=0;refresh=true;
    if(spatialRevealOfficials(s,current())&&(s.ruling||s.goalScene))break;
   }else if(s.penaltyScene){
    // The clock and the revealed score stay on the restart. A tab pause or
    // a long frame cannot consume the hand-off and the shot in one step.
    const scene=s.penaltyScene;
    const stepMs=Math.min(105,budget*(1+(sceneRate(s.speed)-1)*.18));
    const previousPhase=scene.phase;
    const waiting=cinematic&&!window.FIFOSPenalty.advance(scene,stepMs);
    if(cinematic&&scene.phase==="signal"&&scene.phaseT>=.12&&!scene.signalled){
     scene.signalled=true;window.ForzaStadium?.penaltyWhistle?.();
    }
    if(waiting){
     if(previousPhase!==scene.phase)s.eventDockAt=null;
     break;
    }
    s.penaltyScene=null;
    if(cinematic){
     s.penaltyRun=scene;
     if(Number.isFinite(scene.kickAt))scene.kickClock=playedClock(s)+scene.kickAt/5;
    }
    budget=0;refresh=true;
   }else if(s.goalScene){
    // The first rendered frames still belong to the ball and net. A
    // late draw must not jump straight to the celebration close-up.
    if(cinematic&&s.frames?.length&&s.matchViewStatus==="3d"&&s.goalScene.style&&s.goalScene.elapsedMs<900)
     budget=Math.min(budget,125);
    const remaining=advanceGoalClock(s,budget,cinematic);
    if(remaining<0)break;
    const review=s.goalScene.review;
    budget=remaining;clearGoalScene(s);refresh=true;
    if(review){showRuling(s,review,"checking");break;}
    // A late celebration frame may straddle the restart. Only the
    // remainder belongs to open play and must pass through its clock.
    if(cinematic&&s.frames?.length&&budget>0)budget=elapsed(budget,true,s.speed);
    clearSpatialPopup(s);
   }else{
    // Play verified motion at the selected pace. A boundary wait must
    // not be repaid as a burst of catch-up motion when the worker returns.
    if(s.orderPending&&s.spatialProgress>=1){
     s.orderPlayback?.extend();
     if(s.minute>=(s.orderThrough??s.minute)){
      if(!waiting){elapsed=presentationStep();waiting=true;}
      break;
     }
    }
    waiting=false;
    // An injury, VAR or goal cut can interrupt the last sample of a
    // half. Deliver the period whistle before entering the next minute.
    // The same guard finishes 90+ when a cut resolves on the last tick.
    if(s.spatialProgress>=1){
     if(current().incidents.some(e=>e.type==="injury")&&advanceMedical(s,0,cinematic))break;
     if(s.minute===45&&!s.halftimeShown){pitchController?.spatial?.(s,45,1);beginHalftime(s);return;}
     if(s.minute===90){s.finished=true;s.paused=true;refresh=true;break;}
    }
    if(s.minute===0||s.spatialProgress>=1){if(s.minute>=90)break;spatialNextMinute(s);if(s.orderPending&&!s.orderThrough)break;refresh=true;}
    const span=minuteSpan(s),beforeAdded=addedClockMinute(s),remaining=(1-(s.spatialProgress||0))*span;
    const events=current().events;
    let distance=Math.min(rulingDistance(s,span,packet),cinematic?goalDistance(s,events,span):Infinity);
    const pending=s.penaltyPending;
    if(pending?.minute===s.minute)distance=Math.min(distance,Math.max(0,(pending.progress-s.spatialProgress)*span));
    let rate=SPATIAL_MINUTE_MS/s.speed;
    // Ease in and out on the sampled touch, without a cut or a zoom.
    // The action clock and all 22 players continue to move together.
    if(cinematic&&s.speed>1&&s.speed<=2){
     const frames=s.frames?.[s.minute-1];
     if(frames?.length>1){
      const pos=s.spatialProgress*(frames.length-1),i=Math.floor(pos);
      const x=pos-i,a=frames[i]?.footwork||0,b=frames[i+1]?.footwork||0;
      rate+=(3150-rate)*(a+(b-a)*x*x*(3-2*x));
     }
    }
    if(cinematic&&(events.length||packet.windows.length||packet.decisions.length||packet.incidents.length)){
     const step=contactStep(s.spatialProgress,span,packet,rate,distance,s.speed);
     rate=step.rate;distance=step.distance;
     // A slow RAF may span an entire save. Show successive moving samples
     // rather than consuming both contact and the restart in that frame.
     if(step.watching)budget=Math.min(budget,125,step.shot?Math.max(55,rate*.036):125);
    }
    // Preserve the run-up across minute boundaries, even at 4x.
    const fromSpot=cinematic&&s.penaltyUntil!=null&&playedClock(s)<s.penaltyUntil;
    if(fromSpot){
     rate=Math.max(penaltyPlayRate(s.penaltyRun,playedClock(s),SPATIAL_MINUTE_MS/s.speed),rate);
     if(s.penaltyRun)budget=Math.min(budget,95);
    }
    const advance=Math.min(remaining,distance,budget/rate);
    s.spatialProgress=Math.min(1,(s.spatialProgress||0)+advance/span);budget=Math.max(0,budget-advance*rate);
    window.ForzaStadium?.frame(s);
    if(fromSpot&&advance>0)budget=0;
    if(beforeAdded!==addedClockMinute(s))refresh=true;
    if(spatialRevealOfficials(s,packet))refresh=true;
    if(s.ruling||s.goalScene){
     // A stalled frame can span an earlier shot in this same minute.
     while(s.spatialRevealed<events.length&&(events[s.spatialRevealed].at??.82)<s.spatialProgress-1e-6)s.spatialRevealed++;
     break;
    }
    while(s.spatialRevealed<events.length&&(events[s.spatialRevealed].at??.82)<=s.spatialProgress+1e-6){
     const e=events[s.spatialRevealed++];refresh=true;
     if(e.restart==="penalty"){
      delete s.penaltyUntil;
      if(s.penaltyRun){
       s.penaltyRun.resultClock=playedClock(s);
       s.penaltyRun.saved=e.type==="save";
       s.penaltyRun.parried=s.penaltyRun.saved&&!!e.contact?.parry;
      }
      if(cinematic&&e.type==="save"&&e.contact?.parry){
       // Keep the ball live. Do not freeze a loose rebound behind the PK result.
       s.penaltyUntil=playedClock(s)+.32;
      }else if(cinematic&&e.type!=="goal"){
       s.spatialProgress=e.at??s.spatialProgress;
       showRuling(s,e,"result");break;
      }
     }
     if(cinematic&&e.type==="goal"){s.spatialProgress=e.at??.82;s.goalScene=createGoalScene(s,e);}
     spatialPopup(s,e);
     if(s.goalScene)break;
    }
    if(s.goalScene||s.ruling)break;
    if(pending?.minute===s.minute&&s.spatialProgress>=pending.progress-1e-8){
     s.penaltyPending=null;
     if(cinematic){
      s.spatialProgress=pending.progress;
      s.penaltyScene=window.FIFOSPenalty.create(s,pending);
      if(s.penaltyScene){
       clearSpatialPopup(s);refresh=true;break;
      }
     }
    }
   }
   if(s.spatialProgress>=1-1e-8){s.spatialProgress=1;refresh=true;
    if(packet?.incidents.some(e=>e.type==="injury")&&advanceMedical(s,0,cinematic))break;
    if(s.minute===45&&!s.halftimeShown){pitchController?.spatial?.(s,45,1);beginHalftime(s);return;}
    if(s.minute===90){s.finished=true;s.paused=true;break;}
   }
  }while(budget>1e-8&&!s.finished);
  if(s.penaltyRun?.resultClock!=null){
   const elapsed=5*(playedClock(s)-s.penaltyRun.resultClock);
   if(elapsed>=3||!s.penaltyRun.saved&&elapsed>1e-6||s.penaltyPending)s.penaltyRun=null;
   else s.penaltyRun.after=elapsed>1e-6?elapsed:0;
  }
  pitchController?.spatial?.(s,s.minute,s.spatialProgress,false,ready);
  // The clock and scorer/kicker stay fixed inside a cut. A new PK
  // phase explicitly invalidates eventDockAt above.
  const sameCut=held&&(held===s.goalScene||held===s.penaltyScene);
  syncSpatialPopup(s);
  if(refresh||s.finished||s.eventDockAt==null||!sameCut&&ts-s.eventDockAt>=120){s.eventDockAt=ts;refreshEventDock(s);}
  if(s.autoRefresh){s.autoRefresh=false;spatialRefresh(s,true)}else if(refresh||s.finished)spatialRefresh(s,s.finished||priorMinute!==s.minute&&(s.minute===45||s.minute===90));
  if(!s.finished)spatialRAF=window.requestAnimationFrame(step);else {spatialLast=null;beginFulltime(s);}
 };spatialRAF=window.requestAnimationFrame(step);
}
function renderSpatialLive(s,resumeKickoff=false){
 stopLiveTimer();clearBroadcastIncidents();
 const initial=!el.querySelector("#live-broadcast");
 if(s.spatialProgress===undefined){s.spatialProgress=1;s.spatialRevealed=0;s.spatialDecisions=0;}
 if(initial){
  const entry=stagedPitch;stagedPitch=null;
  // Switching presentation keeps the live replay and its worker warm.
  stopLivePitch(true);
  // Populate the shell once with the revealed prefix. Rebuilding every
  // panel after mounting the pitch costs a second layout at kickoff.
  const visible=spatialVisible(s);shownHighlights=visible.events;
  s.spatialHTML={scoreKey:broadcastScoreKey(s,visible),phase:broadcastPhaseKey(s)};
  el.innerHTML=liveFrame(visible,s.spatialHTML);
  window.ForzaTouchline?.update(el.querySelector("#touchline"),s,visible);
  s.spatialHighlightFixture=s.fixture;s.spatialHighlightKey=visible.events.length+"|"+s.fixture.report.timeline.length;
  s.eventDockKey=null;s.spatialAlertItem=null;
  mountMatchPitch(s,entry);
  if(s.recoveryView)syncMatchView(s,"2d");
  // Import the tactical worker after the first pitch has mounted, before a manager needs it.
  if(!s.quick&&window.FIFOSAI?.warmOrders)setTimeout(()=>{if(liveSession===s&&!s.finished&&!s.quick)window.FIFOSAI?.warmOrders?.();},350);
 }
 // The paused kickoff has already presented minute 1 or 46. On the
 // whistle keep that frame until the first live sample arrives. Forcing
 // the old minute here redraws 45 after 46 and triggers a second cut.
 if(initial||!resumeKickoff)pitchController?.spatial?.(s,s.secondKickoffDeadline?46:s.minute||1,s.firstKickoffDeadline||s.secondKickoffDeadline?0:s.minute?s.spatialProgress:0,true);
 if(initial)pitchController?.setMode?.(s.matchView||"2d");
 else spatialRefresh(s,true);
 if(initial&&s.pitchStartupError){syncMatchView(s,"2d",s.pitchStartupError);delete s.pitchStartupError;}
 syncSpatialPopup(s);refreshEventDock(s);
 if(s.firstKickoffDeadline){broadcastPhaseScene("kickoff",s);scheduleFirstKickoff(s);}
 else if(s.secondKickoffDeadline){broadcastPhaseScene("second-kickoff",s);scheduleSecondKickoff(s);}
 else if(s.halftimeBreak&&s.paused){broadcastPhaseScene("halftime",s);scheduleHalftime(s);}
 else {broadcastPhaseScene(null,s);if(s.finished&&!s.saveError)beginFulltime(s);else if(!s.paused&&!s.finished)spatialLoop(s);}
 if(document.hidden)suspendMatchRendering();
}
function renderLive(events=[],tick=false){
 const s=liveSession;if(!s)return;if(s.frames?.length)return renderSpatialLive(s);clearBroadcastIncidents();
 const art=window.FORZAHighlights,stages=tick?(art?.decisionStages(s.fixture.report,s.minute)||[]):[];
 const initial=!el.querySelector("#live-broadcast");
 if(initial){shownHighlights=live.snapshot(s.fixture,s.minute).events;stopLivePitch(true);window.FORZAHighlights?.warm(base);el.innerHTML=liveFrame();window.ForzaTouchline?.update(el.querySelector("#touchline"),s,live.snapshot(s.fixture,s.minute));mountMatchPitch(s);}
 else{
  const set=(id,html)=>{const n=el.querySelector("#"+id);if(n)n.innerHTML=html;};
  const visible=tick&&(events.length||stages.length)?broadcastVisible(s,events,0,0):null;
  const revealed=visible||live.snapshot(s.fixture,s.minute);
  window.ForzaTouchline?.update(el.querySelector("#touchline"),s,revealed,!!visible);
  updatePitchScore(s,revealed);
  shownHighlights=revealed.events;set("broadcast-score",broadcastScore(s,visible));set("broadcast-stats",broadcastStats(s,visible));set("broadcast-feed",broadcastTimeline(s,visible));set("live-matchup",liveMatchupMarkup(s));set("broadcast-highlights",highlightPanel(s.fixture,shownHighlights,true));
  if(!tick||s.paused||s.finished||s.autoRefresh){s.autoRefresh=false;set("broadcast-controls",broadcastControls(s));set("broadcast-manager",liveManagerPanel(s));set("broadcast-command",broadcastCommands(s));set("broadcast-error",s.saveError?'<p class="error" role="alert">'+esc(s.saveError)+'</p>':'');}
 }
 if(!tick){
  pitchController?.show?.(s);broadcastAlert(null);
  if(s.firstKickoffDeadline){broadcastPhaseScene("kickoff",s);scheduleFirstKickoff(s);if(document.hidden)suspendMatchRendering();return;}
  if(s.secondKickoffDeadline){broadcastPhaseScene("second-kickoff",s);scheduleSecondKickoff(s);if(document.hidden)suspendMatchRendering();return;}
  if(s.halftimeBreak){broadcastPhaseScene("halftime",s);scheduleHalftime(s);return;}
  broadcastPhaseScene(null,s);
  if(s.finished&&!s.saveError)beginFulltime(s);else scheduleLive(legacyMinuteMs(s.speed));return;
 }
 broadcastPhaseScene(null,s);
 const minute=s.minute,valid=()=>liveSession===s&&state.page==="live"&&s.minute===minute;
 const later=(fn,delay)=>{if(delay<=0){if(valid())fn();}else broadcastIncidentTimers.push(setTimeout(()=>{if(valid())fn();},delay));};
 let revealed=0,decisionCount=0;
 function refresh(visible){
  updatePitchScore(s,visible);
  window.ForzaTouchline?.update(el.querySelector("#touchline"),s,visible,true);
  shownHighlights=visible.events;
  for(const [id,html] of [["broadcast-score",broadcastScore(s,visible)],["broadcast-stats",broadcastStats(s,visible)],["broadcast-feed",broadcastTimeline(s,visible)],["broadcast-highlights",highlightPanel(s.fixture,shownHighlights,true)]]){const node=el.querySelector("#"+id);if(node)node.innerHTML=html;}
 }
 function playShots(){
  let duration=0;
  if(pitchController){duration=pitchController.play(s,events,playbackRate(s.speed),e=>{
   if(!valid())return;if(!e){broadcastAlert(null);return;}const visible=broadcastVisible(s,events,++revealed,decisionCount);broadcastAlert(e,visible);refresh(visible);
  });}else{const visible=broadcastVisible(s,events,events.length,decisionCount);broadcastAlert(events.at(-1)||null,visible);refresh(visible);}
  if(events.at(-1)&&art?.artwork(events.at(-1).type))duration+=Math.round((events.at(-1).type==="goal"?1300:620)/Math.sqrt(sceneRate(s.speed)));
  for(const incident of art?.remainingIncidents(s.fixture.report,minute)||[]){
   later(()=>broadcastAlert(incident),duration);duration+=art.hold(incident.type,sceneRate(s.speed));
  }
  if(s.minute===45&&s.paused&&!s.finished)later(()=>{broadcastAlert(null);beginHalftime(s);},duration);
  if(s.finished)later(()=>beginFulltime(s),duration);else scheduleLive(Math.max(legacyMinuteMs(s.speed),duration));
 }
 let delay=0;
 if(stages.length)pitchController?.show?.(s);
 for(const stage of stages){
  later(()=>{if(stage.reveal){decisionCount++;refresh(broadcastVisible(s,events,0,decisionCount));}broadcastAlert(stage);},delay);
  delay+=art.hold(stage.type,sceneRate(s.speed))*(stage.stage==="result"?.82:1);
 }
 later(playShots,delay);
}
// The same session is previewed and played. Never advance the match clock during introductions.
const PREMATCH_STAGES=["매치 프리뷰","선발 라인업","경기장 · 심판"];
let prematchStep=0,prematchReturn=null;
function prematchResume(s){
 const r=prematchReturn;
 if(!r||r.id!==s.id||r.season!==s.season||r.round!==s.round)return "";
 if(r.challenger)return '<div class="pm-resume"><span>스타 챌린저 리그 선발 명단 수정</span><button type="button" class="button primary" data-challenger="play">대회 경기 프리뷰로 돌아가기</button></div>';
 if(r.legendary)return '<div class="pm-resume"><span>레전더리 리그 선발 명단 수정</span><button type="button" class="button primary" data-legendary="play">대회 경기 프리뷰로 돌아가기</button></div>';
 return '<div class="pm-resume"><span>선발 명단 수정</span>'+button("경기 프리뷰로 돌아가기","simulate","button primary")+'</div>';
}
function prematchColors(s){return 'style="--pm-home-color:'+clubColor(prematchTeam(s,"home"))+';--pm-away-color:'+clubColor(prematchTeam(s,"away"))+'"';}
function prematchTeam(s,side){return (side==="home")===s.ownHome?s.team:s.opponent;}
function prematchPast(s){
 const career=s.cupBase||s.previous;
 const special=s.challengerBase||s.legendaryBase;
 const cutoff=s.fixture.cup&&!special?career.round:s.fixture.round;
 const fixtures=s.challengerBase?window.FIFOSStarChallengerLeague.current(s.challengerBase).fixtures:s.legendaryBase?window.FIFOSLegendaryLeague.allFixtures(window.FIFOSLegendaryLeague.current(s.legendaryBase)):career.fixtures;
 return fixtures.filter(f=>f.round<cutoff&&match.played(f)).sort((a,b)=>b.round-a.round);
}
function prematchForm(s,id){
 const c=s.cupBase||s.previous;
 const other=s.fixture.cup&&seasonLeagues(c).find(l=>l.id!==c.leagueId&&l.teams.some(t=>t.id===id));
 const past=other?window.FIFOSWorldSeason.fixtures(c,other,c.completedSeason).filter(match.played).sort((a,b)=>b.round-a.round):prematchPast(s);
 return past.filter(f=>f.home===id||f.away===id).slice(0,5).map(f=>{
  const home=f.home===id,gf=home?f.homeGoals:f.awayGoals,ga=home?f.awayGoals:f.homeGoals;
  return {round:f.round,opponent:home?f.away:f.home,home,gf,ga,result:gf>ga?"win":gf===ga?"draw":"loss"};
 });
}
function prematchCrest(t,cls="pm-crest"){
 return '<span class="pm-crest-frame">'+logo(t,cls)+'</span>';
}
function prematchTeamHero(s,side){
 const t=prematchTeam(s,side),own=t.id===s.previous.clubId;
 return '<article class="pm-team-hero '+side+'" '+clubTint(t)+'>'+prematchCrest(t)+'<div><span class="pm-side-label">'+(side==="home"?"HOME · 홈":"AWAY · 원정")+(own?" · 내 구단":" · 상대 구단")+'</span><h2>'+esc(t.nameKo||t.name)+'</h2><p>'+esc(t.city||"")+'</p></div></article>';
}
function prematchFormPanel(s,side){
 const t=prematchTeam(s,side),form=prematchForm(s,t.id),labels={win:"승",draw:"무",loss:"패"},wins=form.filter(f=>f.result==="win").length,draws=form.filter(f=>f.result==="draw").length;
 const standings=s.cupBase?null:comp.standings(s.league.teams.map(t=>t.id),prematchPast(s)).find(r=>r.id===t.id);
 return '<section class="pm-panel pm-form-panel" '+clubTint(t)+'><header class="pm-panel-head"><div>'+logo(t,"pm-small-crest")+'<h3>'+esc(t.nameKo||t.name)+'</h3></div><span>'+(s.cupBase?divisionInfo(s.cupBase,t.id):!standings?.p?"시즌 시작 전":"리그 "+standings.rank+"위 · "+standings.points+"점")+'</span></header><div class="pm-form-summary"><strong>최근 '+(form.length||5)+'경기</strong>'+(form.length?'<span>'+wins+'승 '+draws+'무 '+(form.length-wins-draws)+'패</span>':"")+'</div>'+(form.length?'<ul class="pm-results">'+form.map(f=>{const opponent=byClub(f.opponent)||s.league.teams.find(x=>x.id===f.opponent);return '<li><span class="pm-round">'+f.round+'R</span><span class="pm-result '+f.result+'">'+labels[f.result]+'</span>'+logo(opponent,"pm-opponent-crest")+'<strong>'+esc(opponent?.nameKo||f.opponent)+'</strong><span class="pm-location">'+(f.home?"홈":"원정")+'</span><b>'+f.gf+' : '+f.ga+'</b></li>';}).join("")+'</ul>':'<p class="pm-empty">아직 완료된 경기가 없습니다. 첫 경기부터 전적이 기록됩니다.</p>')+'</section>';
}
function prematchHeadToHead(s){
 const f=s.fixture,list=prematchPast(s).filter(x=>(x.home===f.home&&x.away===f.away)||(x.home===f.away&&x.away===f.home)),h=prematchTeam(s,"home"),a=prematchTeam(s,"away"),wins=list.filter(x=>(x.home===f.home?x.homeGoals>x.awayGoals:x.awayGoals>x.homeGoals)).length,draws=list.filter(x=>x.homeGoals===x.awayGoals).length,last=list[0];
 return '<section class="pm-panel pm-h2h"><header class="pm-panel-head"><h3>시즌 상대 전적</h3><span>'+list.length+'경기</span></header>'+(list.length?'<div class="pm-h2h-score"><div>'+logo(h,"pm-small-crest")+'<b>'+wins+'승</b></div><div><b>'+draws+'무</b></div><div><b>'+(list.length-wins-draws)+'승</b>'+logo(a,"pm-small-crest")+'</div></div><p class="pm-last-encounter">최근 맞대결 · '+last.round+'라운드 · '+esc(s.league.teams.find(t=>t.id===last.home)?.nameKo||last.home)+' '+last.homeGoals+' : '+last.awayGoals+' '+esc(s.league.teams.find(t=>t.id===last.away)?.nameKo||last.away)+'</p>':'<p class="pm-empty">이번 시즌 첫 맞대결입니다.</p>')+'</section>';
}
function prematchScenePhoto(s,type){
 const scene=window.FORZAScenes?.phase(type);
 return scene?'<img class="pm-hero-photo" src="'+esc(new URL(scene.path,base).href)+'" alt="" decoding="async" fetchpriority="high">':stadiumPhoto(prematchTeam(s,"home"),"pm-hero-photo",true);
}
function prematchXI(s,side){
 const team=prematchTeam(s,side),report=s.fixture.report;
 const players=(report[side+"XI"]||[]).map(x=>{
  const p=team.players.find(p=>p.id===x.id);
  if(!p||!Number.isFinite(p.overall))return null;
  return {name:p.nameKo||p.name,position:x.position,ovr:p.overall};
 }).filter(Boolean);
 const average=players.length===11?(players.reduce((n,p)=>n+p.ovr,0)/11).toFixed(1):"—";
 return {team,average,formation:report[side+"Formation"],best:players.sort((a,b)=>b.ovr-a.ovr)[0]};
}
function prematchComparison(s){
 const own=prematchXI(s,s.ownHome?"home":"away"),other=prematchXI(s,s.ownHome?"away":"home"),key=other.best;
 const column=(xi,label)=>'<div><small>'+label+' · '+esc(xi.formation)+'</small><strong>'+esc(xi.team.nameKo||xi.team.name)+'</strong><b>'+xi.average+'</b></div>';
 return '<section class="pm-scout" aria-label="선발 전력 비교"><div class="pm-scout-row">'+column(own,"내 구단")+'<span>선발 평균<br>OVR</span>'+column(other,"상대 구단")+'</div>'+(key?'<div class="pm-key"><span>상대 최고 OVR</span><strong>'+esc(key.name)+'</strong><b>'+esc(key.position)+' · '+key.ovr+'</b></div>':"")+'</section>';
}
function prematchPreview(s){
 return derbyBanner(s.previous,s.fixture)+'<div class="pm-fixture-hero" data-scene="preview" '+prematchColors(s)+'>'+prematchScenePhoto(s,"preview")+'<div class="pm-hero-shade"></div><div class="pm-fixture-label"><em class="matchday-label">MATCHDAY</em>'+fixtureLogo(s.fixture,s.league.id,"pm-league-logo night-mark")+'<span>'+esc(s.league.nameKo||s.league.name)+' · '+esc(s.previous.season)+' 시즌</span><b>'+(s.fixture.cup?s.fixture.cup:'정규 리그 · '+cupLabel(s.fixture))+'</b></div><div class="pm-versus">'+prematchTeamHero(s,"home")+'<div class="pm-vs">VS</div>'+prematchTeamHero(s,"away")+'</div>'+aggregateScoreMarkup(s.fixture)+'<div class="pm-hero-venue">'+esc(prematchTeam(s,"home").stadium?.nameKo||prematchTeam(s,"home").stadium?.name||"홈 경기장")+'</div></div>'+prematchComparison(s)+oppositionAnalysis(s.previous,s.team,s.opponent,s.initialPlan||s.plan,s.initialTactic||s.tactic,s.initialDetail||s.detail||s.previous.detailTactics)+selectionReport(s.cupBase||s.previous,s.team,s.initialPlan||s.plan,"prematch")+'<div class="pm-recent-grid">'+prematchFormPanel(s,"home")+prematchFormPanel(s,"away")+'</div>'+prematchHeadToHead(s);
}
function prematchLineupTeam(s,side){
 const t=prematchTeam(s,side),r=s.fixture.report,formation=r[side+"Formation"],xi=r[side+"XI"]||[],shape=lineup.F[formation];
 let index=0;
 const rows=(shape||[xi.map(x=>x.position)]).map(row=>row.map(()=>{
  const x=xi[index++],p=t.players.find(p=>p.id===x?.id);
  if(!p)return '<div class="pm-player-slot pm-player-missing">선수 정보 없음</div>';
  // Reuse the established card artwork but show the actual kickoff position, not the natural position.
  return '<div class="pm-player-slot" data-player-id="'+esc(p.id)+'" data-position="'+esc(x.position)+'">'+framedPlayer({...p,position:x.position},t)+
   '<span class="pm-shirt-number"><strong class="pm-list-name">'+esc(p.nameKo||p.name)+'</strong><span>'+esc(p.shirtNumber??"—")+' · '+esc(x.position)+'</span><b class="pm-list-ovr">OVR '+esc(p.overall??"—")+'</b></span></div>';
 }).join("")).reverse();
 return '<section class="pm-lineup-team '+side+'" data-lineup-side="'+side+'" '+clubTint(t)+'><header class="pm-lineup-header"><div>'+prematchCrest(t,"pm-lineup-crest")+'<div><span class="pm-side-label">'+(side==="home"?"홈":"원정")+(t.id===s.previous.clubId?" · 내 구단":" · 상대 구단")+'</span><h3>'+esc(t.nameKo||t.name)+'</h3></div></div><div class="pm-formation"><b>'+esc(formation)+'</b><span>'+esc(match.TACTICS[r[side+"Tactic"]]?.name||"균형")+'</span></div></header><div class="pm-lineup-pitch" style="--pm-row-scale:'+(Math.max(...["home","away"].map(k=>lineup.F[r[k+"Formation"]]?.length||4))*1.82)+'" aria-label="'+esc(t.nameKo||t.name)+' 선발 '+xi.length+'명"><div class="pm-pitch-details" aria-hidden="true"><i></i><i></i><i></i></div>'+rows.map((row,i)=>'<div class="pm-lineup-row" style="--pm-row:'+i+'">'+row+'</div>').join("")+'</div></section>';
}
function prematchLineups(s){
 return '<div class="pm-lineups" role="group" aria-label="홈·원정 선발 라인업">'+prematchLineupTeam(s,"home")+prematchLineupTeam(s,"away")+'</div>';
}
function kickoffWeather(c,f,cup=false,special=false){
 if(!f||!window.ForzaWeather)return null;
 return fixtureWeather({previous:c,cupBase:cup?c:null,challengerBase:special?c:null,fixture:f,ownHome:true,team:rawClub(f.home)||{id:f.home}});
}
function fixtureWeather(s){
 if(!window.ForzaWeather)return null;
 if(s.weather)return s.weather;
 const c=s.cupBase||s.previous,f=s.fixture,h=prematchTeam(s,"home");
 const {days}=diaryDates(c),day=86400000;
 let date=days[Math.min(days.length-1,c.round-1)];
 if(s.cupBase&&!s.challengerBase&&!s.legendaryBase){
  if(f.domestic)date=crown(c)?.current?.date||date;
  else if(f.competition==="PO")date=days.at(-1)+((f.cup?.startsWith("결승")?15:5)+(f.leg===2?5:0))*day;
  else if(days[f.leagueRound-1])date=days[f.leagueRound-1]-2*day;
 }
 if(!Number.isFinite(date))date=Date.UTC(parseInt(c.season,10)||2026,7,1);
 return s.weather=window.ForzaWeather.forecast(date,h,f.away,f.competition||c.leagueId);
}
function prematchVenue(s){
 const h=prematchTeam(s,"home"),a=prematchTeam(s,"away"),venue=h.stadium||{};
 return '<div class="pm-venue"><div class="pm-venue-picture">'+stadiumPhoto(h,"pm-venue-photo")+'<div class="pm-venue-caption"><span>HOME STADIUM</span><h2>'+esc(venue.nameKo||venue.name||"홈 경기장")+'</h2></div></div><section class="pm-venue-details"><div class="pm-venue-header"><h3>경기장 정보</h3><p>'+esc(venue.name||"")+'</p></div><dl><div><dt>연고지</dt><dd>'+esc(venue.city||h.city||"—")+'</dd></div><div><dt>수용 인원</dt><dd>'+(Number.isFinite(venue.capacity)?num(venue.capacity)+"명":"—")+'</dd></div><div><dt>개장</dt><dd>'+esc(venue.openedYear?venue.openedYear+"년":"—")+'</dd></div></dl>'+(fixtureWeather(s)?window.ForzaWeather.markup(s.weather):'')+'<div class="pm-venue-teams"><div>'+prematchCrest(h,"pm-lineup-crest")+'<span><small>HOME · 홈 · '+(s.ownHome?"내 구단":"상대 구단")+'</small><b>'+esc(h.nameKo)+'</b></span></div><div>'+prematchCrest(a,"pm-lineup-crest")+'<span><small>AWAY · 원정 · '+(!s.ownHome?"내 구단":"상대 구단")+'</small><b>'+esc(a.nameKo)+'</b></span></div></div></section></div><section class="pm-officials">'+(refereePanel(s.previous,s.fixture,"full",true)||'<p class="pm-empty">심판 배정 정보를 불러올 수 없습니다.</p>')+'</section>';
}
const MATCH_LOADING_MS=3600;
const MATCH_PITCH_TIMEOUT_MS=20000;
let matchLoadingTimer=null,matchLoadingWatch=null;
function endMatchLoadingWatch(){matchLoadingWatch?.();matchLoadingWatch=null;}
const matchLoadingNow=()=>window.performance?.now?.()??Date.now();
function clearMatchLoading(){
 if(matchLoadingTimer!==null){clearTimeout(matchLoadingTimer);matchLoadingTimer=null;}
 endMatchLoadingWatch();
}
function renderMatchLoading(){
 const s=liveSession;if(!s||el.querySelector("#match-loading"))return;
 const home=prematchTeam(s,"home"),away=prematchTeam(s,"away");
 const elapsed=Math.max(0,Math.min(s.matchDuration,matchLoadingNow()-s.matchLoadingStarted));
 const own=s.team;
 const name=t=>esc(t.nameKo||t.name||"");
 const entry=(t,label)=>{
  const side=label.toLowerCase(),report=s.fixture.report;
  const rows=report[side+"XI"].map(x=>{
   const p=t.players.find(player=>player.id===x.id);
   return `<li><b>${esc(p?.shirtNumber??"—")}</b><span>${esc(p?.nameKo||p?.name||"—")}</span><small>${esc(x.position)}</small></li>`;
  }).join("");
  return `<section><header>${logo(t,"fe-xi-logo",true)}<div><small>${label} · ${esc(report[side+"Formation"]||"")}</small><strong>${name(t)}</strong></div></header><ol>${rows}</ol></section>`;
 };
 const compact=window.navigator?.hardwareConcurrency<=4||window.navigator?.deviceMemory<=4;
 el.innerHTML=`<dialog id="match-loading" class="md-air" data-compact="${!!compact}" aria-labelledby="match-loading-title" style="--club:${clubColor(own)};--home:${clubColor(home)};--away:${clubColor(away)};--offset:-${elapsed}ms;--length:${s.matchDuration}ms">
 ${stadiumPhoto(home,"md-bg",true).replace('loading="lazy"','loading="eager"')}<div class="md-light"></div>
 <div class="fe-xi"><div id="match-loading-title">선발 라인업</div>
 <div class="md-pair">${entry(home,"HOME")}<i>VS</i>${entry(away,"AWAY")}</div></div>
 <button type="button">건너뛰기</button><p class="md-wait" role="status" hidden>경기 데이터를 준비하고 있습니다.</p><div class="md-track"></div></dialog>`;
 const dialog=el.querySelector("#match-loading");
 const skip=()=>{if(liveSession===s&&state.page==="match-loading")s.skipIntro?.();};
 dialog.addEventListener("cancel",e=>{e.preventDefault();skip();});
 dialog.querySelector("button").addEventListener("click",e=>{e.stopPropagation();skip();});
 if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");
 dialog.querySelector("button").focus({preventScroll:true});

}
function startPrematchKickoff(s,skipSteps=false){
 if(liveSession!==s||state.page!=="prematch"||(!skipSteps&&prematchStep!==2)||s.minute!==0||s.finished)return;
 clearMatchLoading();s.paused=true;s.matchDuration=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches?MATCH_LOADING_MS/3:MATCH_LOADING_MS;s.matchLoadingStarted=matchLoadingNow();
 state.page="match-loading";render();
 matchLoadingWatch=window.FIFOSMatchDisplay?.watchMatch?.(true,false)||null;
 s.prepareRound?.();
 let pitchPending=false,waitingForPitch=false;
 const pitchReady=ok=>{
  if(!pitchPending||liveSession!==s||state.page!=="match-loading")return;
  pitchPending=false;
  if(!ok){
   // Only this match falls back. Keep the user's saved 3D preference.
   s.matchView="2d";
   s.pitchStartupError="3D 경기장을 준비할 수 없어 이번 경기는 2D로 시작합니다.";
   stagedPitch?.controller.setMode("2d");
  }
  if(!waitingForPitch)return;
  clearTimeout(matchLoadingTimer);finish();
 };
 const preparePitch=()=>{
  if(s.matchView!=="3d"||!s.frames?.length)return;
  pitchPending=true;
  if(!stageMatchPitch(s,pitchReady))pitchReady(false);
 };
 if(s.opening&&s.roundReady)s.roundReady.then(()=>{if(liveSession===s&&state.page==="match-loading"&&s.next)preparePitch();});
 else preparePitch();
 const finish=()=>{
  matchLoadingTimer=null;
  if(liveSession!==s||state.page!=="match-loading"||s.finished)return;
  const remaining=s.matchDuration-(matchLoadingNow()-s.matchLoadingStarted);
  if(remaining>0){matchLoadingTimer=setTimeout(finish,remaining);return;}
  if(s.roundReady&&!s.next||pitchPending){
   if(s.roundError){
    stopLivePitch();liveSession=null;state.page="dashboard";
    state.error=s.roundError.message||"라운드 처리 실패";return render();
   }
   const loading=el.querySelector("#match-loading");
   const wait=loading?.querySelector(".md-wait");
   if(wait){wait.hidden=false;if(pitchPending)wait.textContent="3D 경기장을 준비하고 있습니다.";}
   const skip=loading?.querySelector("button");
   if(skip){skip.disabled=true;skip.textContent="준비 중";}
   if(pitchPending){
    // Skipping the intro never skips the first 3D frame. Bound the wait
    // for stalled downloads or a driver that never completes compilation.
    waitingForPitch=true;
    matchLoadingTimer=setTimeout(()=>pitchReady(false),MATCH_PITCH_TIMEOUT_MS);
   }else if(!s.waitingRound){s.waitingRound=true;s.roundReady.then(finish);}
   return;
  }
  delete s.matchLoadingStarted;delete s.matchDuration;delete s.skipIntro;endMatchLoadingWatch();
  // Keep the existing kickoff cue and start the live engine at 0'.
  s.firstKickoffDeadline=true;state.page="live";render();
  requestAnimationFrame(()=>{
   if(liveSession!==s||state.page!=="live")return;
   const pitch=el.querySelector(".broadcast-pitch-wrap");
   if(!pitch)return;
   const rect=pitch.getBoundingClientRect();
   const target=Math.max(56,Math.min(innerHeight*.60-rect.height/2,innerHeight-rect.height-54));
   if(rect.top>target+8)window.scrollBy({top:rect.top-target,behavior:"instant"});
  });
 };
 s.skipIntro=()=>{if(waitingForPitch)return;if(matchLoadingTimer!==null){clearTimeout(matchLoadingTimer);matchLoadingTimer=null;}s.matchLoadingStarted=matchLoadingNow()-s.matchDuration;finish();};
 matchLoadingTimer=setTimeout(finish,s.matchDuration);
}
function renderPrematch(){
 const s=liveSession;if(!s)return;
 const titles=["경기 프리뷰","선발 라인업","경기장 및 심판 안내"],next=["선발 확인","경기장 확인","킥오프"];
 el.innerHTML='<section class="workspace pm-shell" aria-labelledby="pm-stage-title"><header class="pm-top"><div><span>'+(s.fixture.cup?cupLabel(s.fixture):esc(s.league.nameKo||s.league.name)+' · '+cupLabel(s.fixture))+'</span><h1 id="pm-stage-title" tabindex="-1">'+titles[prematchStep]+'</h1></div><ol class="pm-steps" aria-label="경기 시작 준비 과정">'+PREMATCH_STAGES.map((label,i)=>'<li '+(i===prematchStep?'aria-current="step"':"")+' class="'+(i===prematchStep?"active":i<prematchStep?"done":"")+'">'+(i+1)+'. '+label+'</li>').join("")+'</ol>'+button("경기 준비 나가기","prematch-cancel","button secondary pm-cancel")+'</header><div class="pm-content" data-pm-stage="'+prematchStep+'">'+[prematchPreview,prematchLineups,prematchVenue][prematchStep](s)+'</div><footer class="pm-actions" data-step="'+prematchStep+'"><div>'+button(prematchStep>0?"이전 단계":"뒤로가기","prematch-back","button secondary")+(prematchStep===1?button("선발 수정","prematch-edit","button secondary"):"")+'</div>'+matchViewButtons(s,true)+(prematchStep===0?button("바로 킥오프","prematch-direct","button secondary pm-direct"):"")+firstMatchAction(button(next[prematchStep],prematchStep===2?"prematch-kickoff":"prematch-next","button primary"),["preview","lineup","venue"][prematchStep],firstMatchGuideActive(s.previous))+'</footer></section>';
}
function handlePrematch(b){
 const s=liveSession;if(!s||state.page!=="prematch")return;
 if(b.dataset.matchView)return chooseMatchView(s,b.dataset.matchView);
 switch(b.dataset.action){
 case "prematch-next":if(prematchStep<2)prematchStep++;else return;break;
 case "prematch-back":
  if(prematchStep>0){prematchStep--;break;}
  // At the first stage, Back exits preparation without starting the match.
  // falls through
 case "prematch-cancel":case "prematch-edit":
  s.cancelled=true;
  window.ForzaStadium?.stop();
  stopLiveTimer();stopLivePitch();liveSession=null;prematchStep=0;prematchReturn=null;state.page="dashboard";if(s.challengerBase)state.tab="challenger";else if(s.legendaryBase)state.tab="legendary";if(b.dataset.action==="prematch-edit"){state.tab="lineup";const c=state.career;prematchReturn={id:c.id,round:c.round,season:c.season,legendary:!!s.legendaryBase,challenger:!!s.challengerBase};}return render();
 case "prematch-direct":
  return startPrematchKickoff(s,true);
 case "prematch-kickoff":
  return startPrematchKickoff(s);
 default:return;
 }
 render();el.querySelector("#pm-stage-title")?.focus?.({preventScroll:true});
}

// Legendary League is an optional isolated tournament, never a regular league or player market.
function loadLegendary(){
 if(legendaryTeams)return Promise.resolve(legendaryTeams);
 if(legendaryRequest)return legendaryRequest;
 legendaryError="";
 const json=async path=>{const response=await fetch(new URL(path,base));if(!response.ok)throw Error("HTTP "+response.status);return response.json();};
 legendaryRequest=Promise.all([json("data/legendary-league.json?v=active1"),json("data/special-players.json?v=legendary1")]).then(([dataset,catalog])=>{
  if(!dataset.competition?.enabled)throw Error("대회가 준비 중입니다.");
  const stadiums=[20,8,32,28,24,16,4,8,16,4,8,12,4,8,40];
  legendaryTeams=window.FIFOSLegendaryRoster.materialize(dataset,catalog).map((team,i)=>({...team,stadium:{id:team.id+"-STADIUM",name:team.name+" Arena",nameKo:team.nameKo+" 아레나",capacity:60000,assetId:"STAD-"+String(stadiums[i]).padStart(2,"0")}}));
  return legendaryTeams;
 }).catch(err=>{legendaryError="레전더리 구단을 불러오지 못했습니다. 다시 시도하세요.";console.error(err);return null;}).finally(()=>{legendaryRequest=null;if(state.page==="dashboard"&&state.tab==="legendary")render();});
 return legendaryRequest;
}
function specialCompetitionHub(s){
 const values=[["legendary","LEGENDARY","레전더리 리그","정규 리그 최종 1위",window.FIFOSLegendaryLeague],["challenger","STAR-CHALLENGER","스타 챌린저 리그","정규 리그 최종 4위 이내",window.FIFOSStarChallengerLeague]];
 return '<section class="sp-hub" aria-label="스페셜 대회"><header><h2>스페셜 대회</h2><span>'+esc(s.season)+' 시즌</span></header><div class="sp-hub-grid">'+values.filter(v=>v[4]).map(([tab,id,title,condition,api])=>{
  const t=api.current(s),entry=api.eligibility(s),active=t?.status==="active",done=t?.status==="completed",withdrawn=t?.status==="withdrawn";
  const status=active?(tab==="legendary"?t.rounds.at(-1).label+" 진행 중":t.played+" / 30경기"):done?(tab==="legendary"?(t.champion===s.clubId?"우승 완료":"대회 종료"):"최종 "+t.rank+"위"):withdrawn?"중도 포기":entry.canEnter?(entry.qualificationSeason!==s.season?"직전 시즌 "+entry.rank+"위 · 참가 가능":"참가 가능"):entry.status==="ineligible"?"조건 미달 · 최종 "+entry.rank+"위":entry.status==="used"?"참가 기회 사용":"시즌 종료 후 자격 확정";
  const cta=active?"이어하기":done||withdrawn?"결과 보기":entry.canEnter?"참가하기":"참가 조건 보기";
  return '<button type="button" class="sp-hub-card sp-'+tab+(!t&&!entry.canEnter?' sp-hub-locked':'')+'" data-tab="'+tab+'">'+competitionTrophy(id,"sp-hub-trophy")+cupLogo(id,"sp-hub-brand")+'<span class="sp-hub-title">'+title+'</span><span class="sp-hub-description">'+condition+' · 시즌당 1회</span><span class="sp-hub-actions"><span class="sp-hub-cta">'+cta+'</span><span class="sp-hub-state">'+esc(status)+'</span></span></button>';
 }).join("")+'</div></section>';
}
async function withdrawSpecial(kind){
 if(preparingMatch||state.page!=="dashboard"||state.tab!==kind)return;
 const c=state.career,api=kind==="legendary"?window.FIFOSLegendaryLeague:window.FIFOSStarChallengerLeague,title=kind==="legendary"?"레전더리 리그":"스타 챌린저 리그";
 if(api?.current(c)?.status!=="active")return;
 const accepted=await opsDialog(title+" 포기",'<p>이번 시즌 대회를 중도 포기하시겠습니까?</p><p>이미 진행한 경기와 획득한 보상은 유지됩니다. 남은 경기 및 미획득 보상은 종료되며 이번 시즌에는 다시 참가할 수 없습니다.</p>',"대회 포기");
 if(!accepted||state.career!==c||state.page!=="dashboard"||state.tab!==kind||preparingMatch)return;
 try{const next=api.withdraw(c);core.update(careerStorage(),c,next);state.career=next;prematchReturn=null;state.error="";readSaves();}
 catch(err){state.error=err.message||"대회 포기 저장 실패";}
 render();
}
function selectSpecialView(b){
 const page=b.closest(".sp-page"),id=b.dataset.specialView;if(!page||!id)return;
 const tab=page.querySelector('.sp-tabs [data-special-view="'+id+'"]');if(!tab)return;
 page.querySelectorAll('.sp-tabs [role="tab"]').forEach(x=>{const active=x===tab;x.setAttribute("aria-selected",String(active));x.tabIndex=active?0:-1;});
 page.querySelectorAll("[data-special-panel]").forEach(x=>{x.hidden=x.dataset.specialPanel!==id;});
 if(b!==tab)tab.focus({preventScroll:true});
}
el.addEventListener("keydown",e=>{
 const tab=e.target.closest?.('.sp-tabs [role="tab"]');if(!tab||!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;
 const tabs=[...tab.parentElement.querySelectorAll('[role="tab"]')],i=tabs.indexOf(tab);
 const next=tabs[e.key==="Home"?0:e.key==="End"?tabs.length-1:(i+(e.key==="ArrowRight"?1:tabs.length-1))%tabs.length];
 if(next){e.preventDefault();selectSpecialView(next);next.focus();}
});
function legendaryPanel(s,t){
 if(!legendaryTeams){
  if(!legendaryRequest&&!legendaryError)loadLegendary();
  return '<section class="ll-load"><h1>레전더리 리그</h1><p role="status">'+esc(legendaryError||"전설의 구단 선수단을 준비하고 있습니다.")+'</p>'+(legendaryError?'<button class="button primary" data-legendary="retry">다시 시도</button>':"")+'</section>';
 }
 try{return (state.error?'<p class="error" role="alert">'+esc(state.error)+'</p>':"")+window.FIFOSLegendaryLeague.render(s,[t,...legendaryTeams],{esc,logo,asset:p=>esc(new URL(p,base).href)});}
 catch(e){return '<section class="ll-load"><h1>레전더리 리그</h1><p class="error" role="alert">'+esc(e.message)+'</p></section>';}
}
function legendaryAction(action){
 if(state.page!=="dashboard"||!state.career)return;
 if(action==="retry"){legendaryError="";return loadLegendary();}
 if(action==="withdraw")return withdrawSpecial("legendary");
 const c=state.career,LL=window.FIFOSLegendaryLeague;state.error="";
 if(action==="lineup"||action==="play"&&state.lineupDirty){
  state.tab="lineup";prematchReturn={id:c.id,round:c.round,season:c.season,legendary:true};
  if(state.lineupDirty)state.error="전술과 명단을 저장한 후 경기 진행을 선택하세요.";
  return render();
 }
 if(!legendaryTeams||preparingMatch)return;
 if(action==="enter"){
  try{const next=LL.start(c,legendaryTeams);core.update(careerStorage(),c,next);state.career=next;readSaves();}
  catch(err){state.error=err.message||"대회 참가 실패";}
  return render();
 }
 if(action==="play")return beginLegendaryMatch();
}
async function beginLegendaryMatch(){return beginSpecialMatch("legendary");}
async function beginSpecialMatch(kind){
 if(preparingMatch)return;
 const c=state.career,tab=state.tab,challenger=kind==="challenger",LL=challenger?window.FIFOSStarChallengerLeague:window.FIFOSLegendaryLeague,title=challenger?"스타 챌린저 리그":"레전더리 리그";
 let overlay=null;preparingMatch=true;
 try{
  const f=LL.due(c),t=LL.current(c);
  if(!f||!playableCup(f))throw Error("대회 상대 선수단을 불러올 수 없습니다.");
  if(typeof HTMLDialogElement!=="undefined"){
   overlay=document.createElement("dialog");overlay.className="match-preparing";overlay.setAttribute("aria-label",title+" 경기 준비");overlay.innerHTML='<strong>경기 준비 중</strong><p role="status">두 구단의 선발 명단과 전술을 확인하고 있습니다.</p><div aria-hidden="true"></div>';
   overlay.addEventListener("cancel",e=>e.preventDefault());document.body.append(overlay);try{overlay.showModal();}catch{}
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  }
  if(state.career!==c||state.page!=="dashboard"||state.tab!==tab)return;
  const tmp={...c,growthParticipationContext:window.FIFOSGrowth?.participation(c),round:f.round,fixtures:[window.FIFOSReferees?.attach(c,f)||f],completedSeason:false,fitness:t.fitness,discipline:ClubDesk.contractDiscipline({...c,discipline:t.discipline})};
  validateContractLineup(tmp,byClub(c.clubId));
  const session=await live.create(tmp,{id:c.leagueId,nameKo:title,ready:true,teams:[rawClub(f.home),rawClub(f.away)]},state.tactic,false,true,kickoffWeather(c,f,true,true));
  if(state.career!==c||state.page!=="dashboard"||state.tab!==tab)return;
  session.cupBase=c;if(challenger)session.challengerBase=c;else session.legendaryBase=c;session.quick=false;session.uiManager="sub";session.matchView=session.frames?.length?preferredMatchView(session):"2d";session.paused=true;
  liveSession=session;if(session.matchView==="3d")window.FIFOSMatchDisplay?.preload(session).catch(()=>{});
  prematchStep=0;prematchReturn=null;state.page="prematch";window.ForzaStadium?.entry();state.tab=kind;render();
 }catch(err){stopLivePitch();liveSession=null;state.page="dashboard";state.tab=kind;state.error=err.message||"대회 경기 시작 실패";render();}
 finally{preparingMatch=false;if(overlay){if(overlay.open)overlay.close();overlay.remove();}el.querySelector("#pm-stage-title")?.focus?.({preventScroll:true});}
}

function challengerPanel(c,t){
 if(!challengerTeams){
  if(!challengerRequest&&!challengerError)loadStarChallenger();
  return '<section class="ll-load"><h1>스타 챌린저 리그</h1><p role="status">'+esc(challengerError||"스타 구단 준비 중…")+'</p>'+(challengerError?'<button class="button primary" data-challenger="retry">다시 시도</button>':"")+'</section>';
 }
 try{return (state.error?'<p class="error" role="alert">'+esc(state.error)+'</p>':"")+window.FIFOSStarChallengerLeague.render(c,[t,...challengerTeams],{esc,logo,asset:p=>esc(new URL(p,base).href)});}
 catch(err){return '<section class="ll-load"><h1>스타 챌린저 리그</h1><p class="error" role="alert">'+esc(err.message)+'</p></section>';}
}
function challengerAction(action){
 if(state.page!=="dashboard"||!state.career)return;
 if(action==="retry"){challengerError="";return loadStarChallenger();}
 if(action==="withdraw")return withdrawSpecial("challenger");
 const c=state.career,SC=window.FIFOSStarChallengerLeague;state.error="";
 if(action==="lineup"||action==="play"&&state.lineupDirty){
  state.tab="lineup";prematchReturn={id:c.id,round:c.round,season:c.season,challenger:true};
  if(state.lineupDirty)state.error="전술과 명단을 저장한 후 경기 진행을 선택하세요.";
  return render();
 }
 if(!challengerTeams||preparingMatch)return;
 if(action==="enter"){
  try{const next=SC.start(c,challengerTeams);core.update(careerStorage(),c,next);state.career=next;readSaves();}
  catch(err){state.error=err.message||"대회 참가 실패";}
  return render();
 }
 if(action==="play")return beginSpecialMatch("challenger");
}
function challengerCommit(session){
 const c=session.challengerBase,SC=window.FIFOSStarChallengerLeague,{next,fixture}=SC.settle(c,session.fixture,challengerTeams,{fitness:session.next.fitness,discipline:session.next.discipline});
 const key=c.season+"|cup|"+fixture.id+"|"+fixture.home+"|"+fixture.away;
 const saved=window.FIFOSPlayerPacks.reward(next,packPlayers||[],fixture,key,match.rng(c.id+"|bonus|"+key));
 if(!saved.matchRewards?.[key]?.specialBonus)throw Error("스타 챌린저 보상 정산에 실패했습니다.");
 core.update(careerStorage(),c,saved);showPostmatch(fixture,saved);
}
function legendaryCommit(session){
 const c=session.legendaryBase,LL=window.FIFOSLegendaryLeague,{next,fixture}=LL.settle(c,session.fixture,legendaryTeams,{fitness:session.next.fitness,discipline:session.next.discipline});
 const key=c.season+"|cup|"+fixture.id+"|"+fixture.home+"|"+fixture.away;
 const saved=window.FIFOSPlayerPacks.reward(next,packPlayers||[],fixture,key,match.rng(c.id+"|bonus|"+key));
 if(!saved.matchRewards?.[key]?.specialBonus)throw Error("레전더리 보상 정산에 실패했습니다.");
 saved.quickLeft=2;core.update(careerStorage(),c,saved);
 showPostmatch(fixture,saved);showOwnCupOutcome(fixture,c.clubId);
}
let preparingMatch=false;
let activeQuickProgress=null;
 function quickProgress(label,done,total){
  const overlay=activeQuickProgress;if(!overlay)return;
  overlay.querySelector("[role=status]").textContent=label;
  const bar=overlay.querySelector("progress");
  if(Number.isFinite(done)&&total>0){bar.max=total;bar.value=done;}
  else bar.removeAttribute("value");
 }
 function requestMatch(quick=false){
 if(preparingMatch||state.page!=="dashboard")return;
 if(window.FIFOSJourney?.read(state.career).fired){state.tab="overview";state.error="새 구단 부임 제안을 수락하세요.";return render();}
 if(!quick)return beginLive(false);
 if(state.lineupDirty||typeof HTMLDialogElement==="undefined")return beginLive(quick);
 const career=state.career,tab=state.tab,overlay=document.createElement("dialog");
 overlay.className="match-preparing";
 overlay.setAttribute("aria-labelledby","preparing-title");
 overlay.innerHTML='<strong id="preparing-title">퀵매치 진행 중</strong><p role="status" aria-live="polite">선발 명단 및 경기 준비 중</p><progress class="quick-progress" aria-label="퀵매치 진행률"></progress>';
 activeQuickProgress=overlay;
 overlay.addEventListener("cancel",e=>e.preventDefault());
 document.body.append(overlay);preparingMatch=true;
 const finishWatch=quick?null:window.FIFOSMatchDisplay?.watchMatch?.();
 const run=async()=>{
  try{
   if(state.page==="dashboard"&&state.career===career&&state.tab===tab)await beginLive(quick);
  }finally{
   finishWatch?.();preparingMatch=false;activeQuickProgress=null;overlay.close();overlay.remove();
   el.querySelector("#pm-stage-title, #postmatch-heading")?.focus?.({preventScroll:true});
  }
 };
 // Let the browser paint the modal before match computation.
 try{overlay.showModal();requestAnimationFrame(()=>requestAnimationFrame(run));}
 catch{run();}
}
function validateContractLineup(c,t){
 if(!window.ClubDesk||!t)return;
 if(!ClubDesk.contractReview(c,t).expired.length)return;
 try{discipline.plan(t,c.lineup,ClubDesk.contractDiscipline(c),c.fitness)}catch{throw Error("계약이 만료된 선수가 있어 선발 명단을 구성할 수 없습니다. 선수 계약 관리에서 재계약하세요.");}
}
async function quickFatigue(session){
 session.quick=true;
 session.autoFatigue=fatigueAutoEnabled();
 if(!session.autoFatigue)return;
 for(let minute=5;minute<90;minute+=5){
  session.minute=minute;
  const pending=fatigueSub(session);
  if(pending)await pending;
  if(session.subCount>=live.MAX_SUBS)break;
 }
}
async function beginLive(quick=false){if(state.lineupDirty){state.tab="lineup";state.error="전술과 명단을 저장한 후 경기 진행을 선택하세요.";return render();}try{const prev=state.career,l=careerLeague(prev);const due=nextExtra(prev);
 validateContractLineup(prev,l.teams.find(t=>t.id===prev.clubId));
 if(quick&&(due||!quickLeft(prev)))throw Error(due?"컵과 플레이오프는 직접 진행하세요.":"직접 한 경기를 마치면 빠른 진행 2회가 충전됩니다.");
 if(due&&!playableCup(due))throw Error("대회 상대 선수단을 불러올 수 없습니다.");
 const pendingSession=due?cupMatch(prev,due):live.create(prev,l,state.tactic,quick,true,kickoffWeather(prev,prev.fixtures.find(f=>f.round===prev.round&&[f.home,f.away].includes(prev.clubId))),{instant:!quick,defer:!quick,traceOnly:quick&&fatigueAutoEnabled(),progress:(done,total)=>quickProgress("리그 경기 계산 · "+done+" / "+total,done,total)});
 const session=pendingSession?.then?await pendingSession:pendingSession;
 if(quick){quickProgress("선수 평점 및 교체 확인 중");await quickFatigue(session);quickProgress("경기 결과 저장 중");await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));}
 if(state.career!==prev){session.cancelled=true;return;}
 liveSession=session;liveSession.quick=quick;liveSession.uiManager="sub";liveSession.matchView=(liveSession.opening||liveSession.frames?.length)?preferredMatchView(liveSession):"2d";if(quick){state.page="live";live.finish(liveSession);return commitLive();}liveSession.paused=true;prematchStep=0;prematchReturn=null;state.page="prematch";window.ForzaStadium?.entry();render();el.querySelector("#pm-stage-title")?.focus?.({preventScroll:true});}catch(err){stopLivePitch();liveSession=null;state.page="dashboard";state.error=err.message||"경기 시작 실패";render();}}
function closeFulltime(){
 if(fulltimeTimer!==null){clearTimeout(fulltimeTimer);fulltimeTimer=null;}
 el.querySelector("#match-fulltime")?.remove();
}
function beginFulltime(s,afterAlerts=false){
 if(liveSession!==s||state.page!=="live"||!s.finished||s.fulltimeShown||s.fulltimePending&&!afterAlerts||s.saveError)return;
 stopLiveTimer();clearBroadcastIncidents();
 
 // Only a decisive event still on screen at the final whistle may finish
 // its reading window. Never replay earlier incidents after the match ends.
 if(!afterAlerts){
  const item=s.spatialAlertItem;
  if(item?.priority>=4){
   const left=(popupSpan(item.priority,s.speed)-Math.max(0,popupClock(s)-item.startedAt))*SPATIAL_MINUTE_MS/s.speed;
   if(left>0){
    s.fulltimePending=true;
    fulltimeTimer=setTimeout(()=>{fulltimeTimer=null;s.fulltimePending=false;beginFulltime(s,true);},Math.min(1200,left));
    return;
   }
  }
 }
 s.fulltimePending=false;s.fulltimeShown=true;clearSpatialPopup(s);broadcastPhaseScene(null,s);
 const duration=FULLTIME_MS;
 window.ForzaStadium?.final();broadcastPhaseScene("fulltime",s);
 if(!el.querySelector("#match-fulltime")){commitLive();return;}
 fulltimeTimer=setTimeout(()=>{fulltimeTimer=null;if(liveSession===s&&state.page==="live"&&s.finished)commitLive();},duration);
}
function commitLive(){stopLiveTimer();closeFulltime();const s=liveSession;if(!s||!s.finished)return;let readback;try{
 // Retain the final report and trace for a save retry, not the replay buffers.
 if(s.matchView==="3d"&&!s.quick)window.FIFOSAI?.releaseOrderCache?.(true);
 stopLivePitch();s.frames=[];
 if(s.challengerBase)return challengerCommit(s);
 if(s.legendaryBase)return legendaryCommit(s);
 if(s.cupBase)return cupCommit(s.cupBase,s.fixture,s.initialPlan.ids);
 const tournament=crown(s.previous);
 let saved=payMatch(cupSave(live.forStorage(s),tournament),s.fixture,false,s.previous,s.initialPlan.ids);
 // Batch the season objectives with the match save instead of serializing
 // the entire career again when the manager dismisses the result.
 const missions=window.FIFOSOnboardingMissions;
 if(missions&&s.team?.players?.length)saved=missions.syncSeason(missions.visit(saved),s.team.players);
 saved.quickLeft=s.quick?Math.max(0,quickLeft(s.previous)-1):2;
 const newFinal=tournament?.champion===s.previous.clubId&&tournament.rounds.length>(s.previous.crownCup?.rounds.length||0)?tournament.rounds.at(-1).fixtures[0]:null;
 s.cupFinal=ownCupVictory(newFinal,s.previous.clubId)?newFinal:null;if(s.quick)saveCareerEdit(s.previous,saved);else readback=core.update(careerStorage(),s.previous,saved,true);s.next=saved;}catch(err){s.saveError=err.message||"결과 저장 실패";return renderLive();}const fixture=s.next.fixtures.find(f=>f.round===s.fixture.round&&f.home===s.fixture.home&&f.away===s.fixture.away)||s.fixture;showPostmatch(fixture,s.next,readback);
 if(s.cupFinal)crownShow(s.cupFinal,true)
}

// Keep the pitch, clock, tactical controls and player thumbnails mounted
// throughout selection. Reorder substitutes without reloading their images.
function patchSubPanel(s,focus){
 const node=el.querySelector("#broadcast-manager");
 if(!node||!s.spatialHTML||!node.querySelector(".broadcast-sub-grid"))return false;
 // Candidate selection changes only the highlighted row and confirmation.
 // Do not regenerate/re-sort all the starter and reserve cards on each tap.
 if(focus==="in"){
  const next=liveManagerPanel(s,true,true),review=node.querySelector(".sub-review"),confirm=node.querySelector('[data-action="live-sub"]');
  if(!next||!review||!confirm)return false;
  for(const row of node.querySelectorAll("[data-live-in]")){
   const selected=row.dataset.liveIn===s.selectedIn;
   if(row.classList.contains("active")!==selected){row.classList.toggle("active",selected);row.setAttribute("aria-pressed",String(selected));}
  }
  review.outerHTML=next.review;confirm.disabled=!next.canConfirm;
  node.querySelector(".error")?.remove();delete s.spatialHTML["broadcast-manager"];
  return true;
 }
 const markup=liveManagerPanel(s,true);
 if(!markup)return false;
 const next=document.createElement("template");
 next.innerHTML=markup;
 const panel=node.querySelector("#broadcast-manager-panel");
 const lists=panel.querySelectorAll(".broadcast-player-list");
 const updated=next.content.querySelectorAll(".broadcast-player-list");
 for(let i=0;i<lists.length;i++){
  const list=lists[i],index=new Map(Array.from(list.children,b=>[b.dataset.liveIn??b.dataset.liveOut,b]));
  let pos=0;
  for(const fresh of updated[i].children){
   const row=index.get(fresh.dataset.liveIn??fresh.dataset.liveOut);
   if(!row)return false;
   if(row!==list.children[pos])list.insertBefore(row,list.children[pos]);
   pos++;
   if(row.className!==fresh.className){
    row.className=fresh.className;
    row.setAttribute("aria-pressed",fresh.getAttribute("aria-pressed"));
   }
   if(row.disabled!==fresh.disabled)row.disabled=fresh.disabled;
   if(i===1){
    const info=row.querySelector(".broadcast-player-info"),to=fresh.querySelector(".broadcast-player-info");
    if(info.textContent!==to.textContent)info.replaceChildren(...to.childNodes);
    if(row.lastElementChild.textContent!==fresh.lastElementChild.textContent)
     row.lastElementChild.textContent=fresh.lastElementChild.textContent;
   }
  }
 }
 panel.querySelector(".broadcast-sub-summary").replaceWith(next.content.querySelector(".broadcast-sub-summary"));
 panel.querySelector(".sub-review").replaceWith(next.content.querySelector(".sub-review"));
 panel.querySelector('[data-action="live-sub"]').disabled=next.content.querySelector('[data-action="live-sub"]').disabled;
 panel.querySelector(".error")?.remove();
 delete s.spatialHTML["broadcast-manager"];
 return true;
}
function refreshSubSelection(s,focus){
 const lists=()=>Array.from(el.querySelectorAll?.(".broadcast-player-list")||[]);
 const offsets=focus==="done"?lists().map(n=>n.scrollTop):null;
 if(focus==="done"&&s.spatialHTML){
  spatialRefresh(s,true);
  refreshEventDock(s);
 }else if(!s.spatialHTML||!patchSubPanel(s,focus))renderLive();
 if(offsets)lists().forEach((n,i)=>{n.scrollTop=offsets[i]||0;});
 else if(focus==="out"){const bench=lists()[1];if(bench)bench.scrollTop=0;}
 const target=el.querySelector(focus==="done"?'.broadcast-sub-actions [data-action="live-toggle"]':'[data-live-'+focus+'].active');
 if(target&&target!==document.activeElement)target.focus?.({preventScroll:true});
}
// A command near a packet boundary gets one additional immutable minute.
// Never cross a period break, injury, or scheduled fatigue check.
function runningOrder(s,tactic,d){
 const m=s.minute,fixture=s.fixture;
 const ticket=s.frames?.length&&pendingReplacements.get(s);
 // At 4x a full minute lasts only 750 ms. Once this match has received a
 // validated stream, leave one extra minute only for late clicks. Keep
 // the proposed automatic change on its original, shared boundary.
 const sameWindow=ticket?.automatic&&ticket.fixture===fixture&&ticket.minute===m+1;
 // A cutaway freezes the match clock, sometimes for an entire review.
 // The instruction can be calculated from the end of this immutable
 // minute instead of waiting through the cut for a second boundary.
 const cut=fixture.report.timeline?.some(e=>e.minute===m&&e.type==="goal")||
  fixture.report.decisions?.some(e=>e.minute===m&&(e.type==="var"||e.type==="penalty"))||
  fixture.report.incidents?.some(e=>e.minute===m&&e.type==="red");
 const lead=s.streamReady&&!sameWindow?420:1150;
 const buffer=!cut&&m>0&&m<89&&m!==44&&m!==45&&(m%5!==0||s.autoFatigue===false||s.subCount>=live.MAX_SUBS)&&
  (1-s.spatialProgress)*SPATIAL_MINUTE_MS/s.speed<lead&&
  !s.ruling&&!s.goalScene&&!s.medicalScene&&!s.penaltyScene&&!s.penaltyRun&&
  !fixture.report.incidents?.some(e=>e.type==="injury"&&e.minute===m);
 const through=m+(buffer?1:0);
 if(ticket?.automatic){
  // Invalidate the obsolete simulation, keeping only the proposed players.
  if(ticket.control&&!ticket.ready){
   ticket.control.cancelled=true;
   ticket.control.abort?.();
  }
  pendingReplacements.delete(s);
  if(ticket.fixture===fixture&&ticket.minute===through&&through!==45&&through<90&&
     !s.quick&&s.autoFatigue!==false&&s.autoChecked!==through&&live.planTacticalSub&&
     !fixture.report.incidents?.some(e=>e.type==="injury"&&e.minute>=m&&e.minute<=through))
   return runOrderWithSub(s,tactic,d,ticket);
 }
 const playback=beginOrderPlayback(s,through,{tactic,detail:d});
 const draft={...s,minute:through,spatialProgress:buffer?0:s.spatialProgress,paused:true};
 return Promise.resolve(live.setTactics(draft,tactic,d,true,playback.receive)).then(async()=>{
  const preview=playback.current()&&s.minute<=through?forecastAfterOrder(draft):null;
  // Allow an early result to wait for the announced minute. A hidden
  // tab can suspend RAF, so release the wait on visibility changes too.
  while(buffer&&playback.current()&&s.minute===m&&!s.paused&&spatialRAF!==null&&!globalThis.document?.hidden){
   await new Promise(resolve=>{
    function resume(){globalThis.document?.removeEventListener?.("visibilitychange",resume);resolve();}
    globalThis.document?.addEventListener?.("visibilitychange",resume);
    window.requestAnimationFrame(resume);
   });
  }
  if(!playback.current()||s.minute<through&&!globalThis.document?.hidden)throw Error("경기 상태가 변경되었습니다.");
  playback.verify(draft);
  for(const key of ["tactic","detail","fixture","next","actions","changes","trace","frames"])s[key]=draft[key];
  const next=s.minute<=through?preview:forecastAfterOrder(s);
  if(next)pendingReplacements.set(s,next);
 });
}
async function runOrderWithSub(s,tactic,detail,ticket){
 const {minute,index,id}=ticket,actions=s.actions;
 const initial={...s,paused:true,minute,spatialProgress:1};
 let admitted=false;
 function confirm(){
  // The 50th-minute check sees the real lineup, injury and card state.
  // A later checkpoint must never evaluate this player against a new XI.
  if(!admitted&&s.minute===minute&&s.spatialProgress>=1&&s.autoFatigue!==false&&s.autoChecked!==minute){
   const choice=fatigueCandidate({...s,paused:true});
   admitted=choice?.index===index&&choice.id===id;
  }
  return admitted;
 }
 const playback=beginOrderPlayback(s,minute,{tactic,detail},confirm);
 const valid=()=>playback.current()&&s.actions===actions;
 const combined=await live.planTacticalSub(s,minute,tactic,detail,index,id,playback.receive).catch(()=>null);
 if(!valid())throw Error("경기 상태가 변경되었습니다.");
 // If the worker finishes early, publish at the actual substitution boundary.
 // A hidden document may stop issuing animation frames altogether.
 while(valid()&&!s.paused&&spatialRAF!==null&&!globalThis.document?.hidden&&
       (s.minute<minute||s.minute===minute&&s.spatialProgress<1)){
  await new Promise(resolve=>{
   function resume(){globalThis.document?.removeEventListener?.("visibilitychange",resume);resolve();}
   globalThis.document?.addEventListener?.("visibilitychange",resume);
   window.requestAnimationFrame(resume);
  });
 }
 if(!valid())throw Error("경기 상태가 변경되었습니다.");
 if(combined&&confirm()){
  playback.verify(combined);
  for(const k of ["plan","tactic","detail","fixture","next","actions","changes","trace","frames","subCount","windows"])s[k]=combined[k];
  s.autoChecked=minute;s.autoRefresh=true;s.selectedOut=s.selectedIn=null;
  // A streamed 50' order can cross 53' before final validation. The
  // normal 55' forecast was suppressed then. Use the committed XI now.
  const next=forecastAfterOrder(s);
  if(next)pendingReplacements.set(s,next);
  return;
 }
 // No obsolete partial motion or early window debit if eligibility changed.
 if(admitted)throw Error("경기 상태가 변경되었습니다.");
 await live.setTactics(initial,tactic,detail,true);
 if(!valid())throw Error("경기 상태가 변경되었습니다.");
 for(const k of ["tactic","detail","fixture","next","actions","changes","trace","frames"])s[k]=initial[k];
}
function forecastAfterOrder(s){
 if(!s.frames?.length||s.quick||!window.Worker||s.autoFatigue===false||s.finished||s.subCount>=live.MAX_SUBS)return;
 // A buffered command at 49 can already be effective at 50. Include the
 // current boundary, but never forecast across halftime or full time.
 const at=Math.ceil(s.minute/5)*5;
 if(at<5||at===45||at>=90||at-s.minute>2||s.autoChecked===at)return;
 // Keep eligibility and all speculative writes off the live session.
 // applyReplacement checks the fixture, player and clock again at commit.
 const shadow={...s,orderPending:false,paused:false};
 fatigueSub({...shadow,minute:at,spatialProgress:1},true,shadow);
 return pendingReplacements.get(shadow);
}
// The worker sends the first completed minutes of the NEW replay while
// it finishes the match. Keep the manager's plan, bench, substitution
// windows and save data on their committed version until full validation.
function beginOrderPlayback(s,from,plan=null,confirmSub=null){
 const original={fixture:s.fixture,frames:s.frames,trace:s.trace},start=s.minute;
 const limit=from<45?44:89;
 let active=s.fixture,latest=null;
 const current=()=>s===liveSession&&state.page==="live"&&!s.finished&&s.fixture===active&&
  s.orderPlayback===playback&&s.minute>=start&&s.minute<=s.orderThrough;
 const playback={
  current,
  receive(part){
   if(current()&&part.through>s.orderThrough&&part.through<=limit){
    latest=part;
    playback.hasStream=true;
   }
  },
  extend(){
   if(!latest||s.paused||s.minute<s.orderThrough||!current())return;
   const {through,result,frames,trace}=latest;
   if(!frames[through-1]?.length)return;
   // Never skip a scheduled fatigue check, period or medical exit.
   let end=through;
   if(s.autoFatigue!==false&&s.subCount<live.MAX_SUBS){
    end=Math.min(end,(Math.floor(s.minute/5)+1)*5);
    if(confirmSub||playback.confirmPair)end=Math.min(end,from+5);
    if(!confirmSub&&!playback.confirmPair&&s.minute%5===0&&s.autoChecked!==s.minute&&s.trace?.length){
     // A tired starter cannot block playback when the last window is
     // spent. A pending single replacement still changes bench eligibility.
     if(s.applyingSub){
      const energy=live.fitnessAt(s);
      if(s.plan.ids.some(id=>fitness.value(energy,id)<55))return;
     }else if(fatigueCandidate({...s,paused:true}))return;
    }
   }
   for(const e of result.report.incidents||[])if(e.type==="injury"&&e.minute>=s.minute)end=Math.min(end,e.minute);
   if(end<=s.minute)return;
   if(active===original.fixture){
    if(confirmSub&&!confirmSub()||playback.confirmPair&&!playback.confirmPair())return;
    playback.playingPlan=plan;
    for(const key of ["minute","spatialProgress","spatialRevealed","spatialIncidents","spatialDecisions",
                       "penaltyPending","penaltyUntil","penaltyScene","penaltyRun"])
     original[key]=s[key];
   }
   active=s.fixture={...original.fixture,...result};
   s.frames=frames;s.trace=trace;s.orderThrough=end;
   if(end===through)latest=null;
  },
  verify(draft){
   if(active!==original.fixture&&JSON.stringify(live.snapshot(active,s.minute))!==JSON.stringify(live.snapshot(draft.fixture,s.minute)))
    throw Error("지난 경기 기록 변경 감지");
  },
  close(){
   // Both the worker and its local retry failed. Never leave a partial
   // report as the career's full-time result.
   if(s.fixture===active&&active!==original.fixture){
    clearGoalScene(s);clearSpatialPopup(s);
    s.ruling=null;s.eventDockAt=null;
    Object.assign(s,original);
   }
   delete s.orderThrough;delete s.orderPlayback;
  }
 };
 s.orderThrough=from;s.orderPlayback=playback;
 return playback;
}
async function handleLive(b){
 const s=liveSession;if(!s)return;
 if(s.orderPending){
  // A second click cannot spend another window. Allow the manager to
  // return to play immediately while preserving the committed time limit.
  if(s.applyingSub&&b.dataset.action==="live-toggle"&&s.paused&&!s.halftimeBreak&&
     s.minute>0&&s.minute!==45&&s.minute<90&&!s.medicalScene&&!s.goalScene&&!s.ruling&&!s.penaltyScene){
   s.orderPlayback?.resumePair?.();
   s.paused=s.uiManagerOpen=false;
   const manager=el.querySelector("#broadcast-manager");
   if(manager)manager.replaceChildren();
   if(s.spatialHTML)s.spatialHTML["broadcast-manager"]="";
   spatialRefresh(s,true);spatialLoop(s);returnToBroadcast(s);
  }else if(s.applyingSub&&b.dataset.action==="live-toggle"&&s.paused&&s.uiManagerOpen&&
           !s.halftimeBreak&&!s.finished){
   // A goal or ruling can start between opening the panel and committing.
   // Keep a single request to resume once the new replay is safe to use.
   s.resumeAfterSub=true;
  }
  return;
 }
 if(b.dataset.matchView)return chooseMatchView(s,b.dataset.matchView);
 if(b.dataset.matchCamera||b.dataset.matchZoom){
  const picker=el.querySelector("#match-camera-picker"),group=picker.querySelector(".match-camera-zoom");
  if(b.dataset.matchCamera){
   s.matchCamera=b.dataset.matchCamera;pitchController?.setCamera?.(s.matchCamera);
   for(const x of picker.querySelectorAll("[data-match-camera]"))x.setAttribute("aria-pressed",String(x.dataset.matchCamera===s.matchCamera));
   group.hidden=s.matchCamera==="wide";
  }else{
   s.matchZoom=Math.max(85,Math.min(130,(s.matchZoom||100)+Number(b.dataset.matchZoom)));
   pitchController?.setZoom?.(s.matchZoom/100);group.querySelector("output").textContent=s.matchZoom+"%";
   for(const x of group.querySelectorAll("[data-match-zoom]"))x.disabled=Number(x.dataset.matchZoom)<0?s.matchZoom<=85:s.matchZoom>=130;
  }
  return;
 }
 if(s.firstKickoffDeadline||s.secondKickoffDeadline||s.halftimeSubs||s.finished&&!s.saveError)return;s.actionError="";
 if(b.dataset.action==="hold-halftime"&&s.halftimeBreak){stopLiveTimer();s.halftimeDeadline=null;s.paused=true;renderLive();const label=el.querySelector("#half-auto-count");if(label)label.textContent="후반 킥오프 버튼으로 재개";el.querySelector(".halftime-adviser")?.scrollIntoView({block:"center"});return;}
 const choice=b.dataset.livePlan,quickPlan=choice&&window.ForzaTouchline?.preset(choice,s.detail);
 if(choice&&(!quickPlan||s.minute>=90||window.ForzaTouchline.current(s.tactic,s.detail)===choice))return;
 const individualOrder=b.dataset.liveOpp,adviceKey=b.dataset.liveAdvice;
 const restore=b.dataset.action==="live-restore";
 if(restore&&!s.priorOrder)return;
 const counter=b.dataset.action==="live-counter",order=quickPlan||restore||counter||b.dataset.liveTactic||b.dataset.liveDetail||individualOrder||adviceKey;
 if(s.halftimeBreak&&(order||b.dataset.liveOut!==undefined||b.dataset.liveIn||b.dataset.action==="live-sub")){
  stopLiveTimer();s.halftimeDeadline=null;const label=el.querySelector("#half-auto-count");if(label)label.textContent="후반 킥오프 버튼으로 재개";
 }
 if(!s.finished&&order){
  
  // Re-selecting the active instruction does not need a timer restart.
  if(!quickPlan&&!counter&&!restore&&!individualOrder&&!adviceKey&&(b.dataset.liveDetail?s.detail?.[b.dataset.liveDetail]===b.dataset.liveValue:b.dataset.liveTactic===s.tactic))return;
  const wasRunning=!s.paused,oldTactic=s.tactic,oldDetail=details.normalize(s.detail),key=b.dataset.liveDetail||adviceKey;
  // A live order can use the existing animation clock. Preserve the
  // pending frame instead of cancelling it and rendering a zero-delta tick.
  const keepClock=wasRunning&&spatialRAF!==null&&s.frames?.length&&s.minute>0&&s.minute!==45&&s.minute<90&&s.spatialProgress<1;
  if(!keepClock)stopLiveTimer();
  s.paused=true;
  try{
   if(key&&!Object.hasOwn(details.GROUPS,key))throw Error("전술 설정 오류");
   const preset=quickPlan||(counter?details.counterPreset():null);
   const tactic=restore?s.priorOrder.tactic:preset?.tactic||b.dataset.liveTactic||s.tactic,d=individualOrder?details.toggleOrder(oldDetail,individualOrder,b.dataset.oppKey):restore?s.priorOrder.detail:preset?details.withOrders(preset.detail,oldDetail):(key?{...oldDetail,[key]:b.dataset.liveValue}:oldDetail);
   if(individualOrder&&!activeOpposition(s).includes(individualOrder))throw Error("현재 출전하지 않는 상대입니다.");
   if(adviceKey&&!s.halftimeBreak)throw Error("하프타임에 적용하세요.");
   if(typeof window.requestAnimationFrame==="function"&&typeof window.performance?.now==="function"){
    s.orderPending=true;
    try{
     window.ForzaTouchline?.update(el.querySelector("#touchline"),s,s.frames?.length?spatialVisible(s):live.snapshot(s.fixture,s.minute));
     const changed=tactic!==oldTactic||JSON.stringify(details.normalize(d))!==JSON.stringify(oldDetail);
     if(changed)discardReplacement(s,keepClock);
     if(changed&&wasRunning&&s.frames?.length&&s.minute>0&&!s.halftimeBreak)s.goalOrderMinute=s.minute;
     const feedback=changed&&el.querySelector(".live-command-feedback");
     if(feedback){
      feedback.textContent="전술 적용 중…";
      delete s.spatialHTML?.["broadcast-command"];
     }
     const pending=keepClock&&changed?runningOrder(s,tactic,d):live.setTactics(s,tactic,d,true);
     if(wasRunning&&s.frames?.length&&s.minute>0&&s.minute!==45&&s.minute<90&&s.spatialProgress<1){
      s.paused=false;
      if(!keepClock)spatialLoop(s);
     }
     await pending;
     if(changed&&!keepClock&&s===liveSession&&state.page==="live"){
      const preview=forecastAfterOrder(s);
      if(preview)pendingReplacements.set(s,preview);
     }
     if(s.orderPlayback?.hasStream)s.streamReady=true;
    }finally{s.orderPending=false;s.orderPlayback?.close();delete s.orderThrough;}
   }else live.setTactics(s,tactic,d);
   if(oldTactic!==s.tactic||JSON.stringify(oldDetail)!==JSON.stringify(s.detail)){
    s.priorOrder=restore?null:{tactic:oldTactic,detail:oldDetail};
    const label=quickPlan||restore?window.ForzaTouchline?.name(s.tactic,s.detail)||match.TACTICS[s.tactic].name:individualOrder?details.ORDER_LABELS[b.dataset.oppKey]:counter?"역습 전술":key?details.GROUPS[key].label+" "+details.GROUPS[key].options[s.detail[key]][0]:match.TACTICS[s.tactic].name;
    // A streamed replay can already be minutes ahead by final validation.
    const applied=s.changes?.findLast(c=>c.type==="tactics"&&!c.ai);
    const stamp=applied?{...s,minute:applied.minute,stoppageMinute:applied.stoppageMinute,spatialProgress:0}:s;
    s.commandNotice=formatLiveClock(stamp)+" · "+(restore?"이전 전술 다시 적용 · "+label:label+" 적용");
   }
  }catch(err){delete s.goalOrderMinute;s.actionError=err.message||"감독 지시 실패";}
  if(s!==liveSession||state.page!=="live")return;
  s.paused=!wasRunning;
  // Keep the running pitch and its frame clock. Refresh only the controls
  // and the revealed prefix, without forcing a second WebGL draw.
  if(s.frames?.length&&s.spatialHTML&&!document.hidden&&(wasRunning?spatialRAF!==null:!s.halftimeIntro)){
   spatialRefresh(s,true);refreshEventDock(s);
  }else renderLive();
  const selected=quickPlan||restore?'#touchline [data-live-plan][aria-pressed=true]':individualOrder?'[data-live-opp="'+CSS.escape(individualOrder)+'"][data-opp-key="'+b.dataset.oppKey+'"]':counter?'[data-action="live-counter"]':key?'[data-live-detail="'+key+'"].active':'.broadcast-quick-tactic .active';
  const target=el.querySelector(selected);
  if(target?.focus){
   const previous=document.activeElement;
   // focus() can synchronously lay out the entire broadcast. Let the next
   // pitch frame paint first, and never steal focus back after a new input.
   const restoreFocus=()=>{
    if(liveSession===s&&state.page==="live"&&!s.orderPending&&target.isConnected&&
       document.activeElement===previous&&el.querySelector(selected)===target)
     target.focus({preventScroll:true});
   };
   if(previous!==target){
    if(wasRunning&&window.requestAnimationFrame)window.requestAnimationFrame(()=>window.setTimeout(restoreFocus,0));
    else restoreFocus();
   }
  }
  return;
 }
 if(s.paused&&!s.finished){try{
  if(b.dataset.liveOut!==undefined){const idx=Number(b.dataset.liveOut);if(live.canSub(s)&&Number.isInteger(idx)&&s.plan.ids[idx]){discardReplacement(s,true);s.selectedOut=idx;s.selectedIn=null;}return refreshSubSelection(s,"out");}
  if(b.dataset.liveIn){if(live.canSub(s)&&Number.isInteger(s.selectedOut)&&s.plan.bench.includes(b.dataset.liveIn)){if(s.selectedIn!==b.dataset.liveIn)discardReplacement(s,true);s.selectedIn=b.dataset.liveIn;}refreshSubSelection(s,"in");
   // Debounce speculative work while a manager compares several candidates.
   if(s.selectedIn&&s.spatialHTML){
    const index=s.selectedOut,id=s.selectedIn,minute=s.minute,fixture=s.fixture;
    setTimeout(()=>{if(liveSession===s&&s.paused&&!s.orderPending&&s.fixture===fixture&&s.minute===minute&&s.selectedOut===index&&s.selectedIn===id)prepareReplacement(s,index,id,minute);},180);
   }
   return;}
  if(b.dataset.action==="live-sub"){
   s.orderPending=true;
   s.applyingSub=!!s.spatialHTML;
   const panel=el.querySelector("#broadcast-manager-panel");
   const feedback=panel?.querySelector(".sub-review p");
   if(feedback)feedback.textContent="선수 교체를 적용하고 있습니다.";
   panel?.setAttribute?.("aria-busy","true");
   b.disabled=true;
   const playback=s.applyingSub&&s.minute>0&&s.minute<89&&s.minute!==45&&!s.halftimeBreak?
    beginOrderPlayback(s,s.minute):null;
   let resume=false;
   try{
    await applyReplacement(s,s.selectedOut,s.selectedIn,false,playback);
    resume=s.resumeAfterSub;
   }finally{
    delete s.resumeAfterSub;
    s.orderPending=false;
    playback?.close();
    delete s.applyingSub;
    panel?.removeAttribute?.("aria-busy");
    b.disabled=false;
   }
   if(liveSession===s){
    if(!s.paused){s.autoRefresh=true;if(document.hidden)suspendMatchRendering();return;}
    if(resume&&s.uiManagerOpen&&!s.halftimeBreak&&!s.finished)return handleLive({dataset:{action:"live-toggle"}});
    return refreshSubSelection(s,"done");
   }
   return;
  }
 }catch(err){s.actionError=err.message||"감독 지시 실패";return renderLive();}}
 if(b.dataset.speed){const n=Number(b.dataset.speed);if(live.SPEEDS.includes(n)&&!s.finished){s.speed=n;renderLive();}return;}
 switch(b.dataset.action){
 case "live-fatigue":s.autoFatigue=s.autoFatigue===false;if(!s.autoFatigue&&pendingReplacements.get(s)?.automatic)discardReplacement(s);try{localStorage.setItem("forza.autoFatigue",s.autoFatigue?"on":"off")}catch{}renderLive();break;
 case "live-manage":case "live-details":if(!s.finished){stopLiveTimer();if(s.halftimeBreak)s.halftimeDeadline=null;s.paused=true;s.uiManagerOpen=true;s.uiManager="sub";openSubPanel(s);
  // Scroll after layout. "auto" inherits smooth scrolling from the page
  // and can move a reserve away from a touch while the panel is opening.
  requestAnimationFrame(()=>{
   if(liveSession===s&&s.paused&&s.uiManagerOpen)el.querySelector("#broadcast-manager-panel")?.scrollIntoView?.({block:"nearest",behavior:"instant"});
  });}break;
 case "live-toggle":if(!s.finished){
  if(s.paused&&pendingReplacements.has(s))discardReplacement(s,true);
  if(s.halftimeBreak)return beginSecondKickoff(s);
  const resumeSub=s.paused&&s.uiManagerOpen&&s.spatialHTML&&s.frames?.length&&!document.hidden;
  s.paused=!s.paused;if(!s.paused){s.halftimeBreak=false;s.halftimeDeadline=null;s.uiManagerOpen=false;}
  s.selectedOut=null;s.selectedIn=null;
  if(resumeSub){
   spatialRefresh(s,true);refreshEventDock(s);spatialLoop(s);
  }else renderLive();
  if(!s.paused)returnToBroadcast(s);}break;
 case "live-save":if(s.finished)commitLive();break;
 case "live-reload":if(s.finished&&s.saveError){stopLiveTimer();stopLivePitch();liveSession=null;state.page="saves";readSaves();render();}break;
 }
}

function showPostmatch(fixture,saved,readback){
 const wasQuick=!!liveSession?.quick,celebrate=!wasQuick&&!liveSession?.fulltimeShown;
 // Saving has succeeded. Pending UI callbacks need no replay buffers.
 if(liveSession){
  pendingReplacements.delete(liveSession);
  liveSession.frames=[];liveSession.trace=[];
  window.FIFOSAI?.releaseOrderCache?.();
 }
 postMatch={fixture,firstMatchGuide:firstMatchGuideActive(liveSession?.previous||state.career)};state.career=saved;state.error="";state.reportRound=null;state.tab="match";state.page="postmatch";liveSession=null;if(!wasQuick)readSaves(readback);render();
 if(celebrate&&!fixture.kicks&&!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches){
  el.insertAdjacentHTML?.("beforeend",finalScene(fixture));
  const scene=el.querySelector(".final-scene");
  if(scene){scene.onclick=()=>scene.remove();setTimeout(()=>scene.remove(),3100);}
 }
}
function renderPostmatch(){
 const f=postMatch?.fixture,s=state.career;if(!f||!s){state.page="dashboard";state.tab="overview";return render();}
 el.innerHTML='<section class="workspace postmatch-shell" aria-labelledby="postmatch-heading"><header class="postmatch-header"><h1 id="postmatch-heading" tabindex="-1">경기 결과</h1><span>'+esc(cupLabel(f))+'</span></header><div class="postmatch-body">'+matchResultPanels(f,s)+'</div><footer class="postmatch-actions"><span>경기 결과 저장 완료</span>'+firstMatchAction(button(f.competition==="STAR-CHALLENGER"?"다음으로 · 순위표":f.competition==="LEGENDARY"?"다음으로 · 대진표":"다음으로 · 홈","postmatch-next","button primary"),"result",postMatch.firstMatchGuide)+'</footer><dialog id="crown-show" aria-label="컵 대회 결과"></dialog></section>';
 el.querySelector("#postmatch-heading")?.focus?.({preventScroll:true});
}
function refreshMissionLayer(button,key,markup){
 const panel=button.closest("#om-body-"+key);
 if(!panel)return;
 const template=document.createElement("template");template.innerHTML=markup;
 const fresh=template.content.querySelector("#om-body-"+key);
 if(!fresh)return;
 panel.replaceChildren(...fresh.childNodes);
 panel.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
}
function missionOverlay(key){
 const button=el.querySelector('[data-onboard-toggle="'+key+'"]'),panel=el.querySelector("#om-body-"+key);
 if(!button||!panel)return;
 const dialog=document.createElement("dialog"),source=panel.parentElement,planButton=key==="season"?el.querySelector(".season-plan [data-season-plan=missions]"):null;
 dialog.className="mission-layer"+(planButton?" season-plan-layer":"");
 const title=button.closest("section").getAttribute("aria-label");
 dialog.setAttribute("aria-label",title);
 dialog.innerHTML='<header><strong></strong><button type="button" class="om-fold" autofocus>접기 −</button></header>';
 dialog.querySelector("strong").textContent=title;
 if(planButton)el.append(dialog);else panel.before(dialog);dialog.append(panel);panel.hidden=false;
 button.setAttribute("aria-expanded","true");
 dialog.querySelector("button").onclick=()=>dialog.close();
 dialog.addEventListener("click",e=>{
  if(e.target===dialog)dialog.close();
 });
 dialog.onclose=()=>{
  if(!dialog.isConnected)return;
  panel.hidden=true;if(planButton)source.append(panel);else dialog.before(panel);dialog.remove();
  button.setAttribute("aria-expanded","false");(planButton||button).focus({preventScroll:true});
 };
 dialog.showModal();
}
function finishPostmatch(tab="overview"){
 if(state.page!=="postmatch")return;
 const finished=postMatch?.fixture;
 if(tab==="overview"&&finished?.competition==="LEGENDARY")tab="legendary";
 if(tab==="overview"&&finished?.competition==="STAR-CHALLENGER")tab="challenger";
 postMatch=null;state.page="dashboard";state.tab=tab;state.reportRound=null;render();
 if(tab==="overview"&&window.FIFOSOperationsGuide?.step(state.career)==null)careerNotice(state.career,finished);
 queueManagerRewards();
}
let lastScreenKey="";
const syncedDashboards=new WeakSet();
function render(){
 if(["account","launch","wizard","saves"].includes(state.page)||!state.career)playerCompare?.sync(null);
 if(!["live","prematch","match-loading"].includes(state.page)&&liveSession)window.ForzaStadium?.stop();
 clearTacticPlayerDrag();if(state.page!=="dashboard"||state.tab!=="lineup")state.lineupSwapSource="";
 if(state.page==="dashboard"){
  const c=state.career,M=window.FIFOSOnboardingMissions;
  if(c){try{
   const visited=M?M.visit(M.advanceTour?.(c,state.tab)||c):c;
   if(!syncedDashboards.has(visited)){
   const players=byClub(c.clubId)?.players||[];
   const current=window.FIFOSRoster?.reconcileOffice?.(visited,players)??visited;
   const next=M?M.syncSeason(current,players):current;
   if(next!==c)saveCareerEdit(c,next);
   if(players.length)syncedDashboards.add(next);
   }state.missionSaveError="";}catch(err){state.missionSaveError=err.message;}}
  window.ClubDesk?.syncWeekend?.();
 }
 if(state.page!=="dashboard"||state.tab!=="world"){
  state.historyReturn=null;
  if(state.worldSeason){state.worldSeason=null;state.worldLeague=null}
 }
 const key=[state.page==="saves"?"launch":state.page,state.page==="prematch"?prematchStep:state.page==="wizard"?state.step:state.page==="dashboard"?[state.career?.id,state.tab,state.career?.round].join(":"):""].join(":");const changed=lastScreenKey!==key;lastScreenKey=key;if(el.dataset){el.dataset.screenEnter=String(changed);el.dataset.scene=state.page;}if(changed&&(window.scrollX||window.scrollY))window.scrollTo?.({top:0,behavior:"instant"});applyClubTheme();frameStatus();if(state.page==="match-loading")return renderMatchLoading();if(state.page==="live")return renderLive();if(state.page==="prematch")return renderPrematch();if(state.page==="postmatch")return renderPostmatch();if(state.page==="account")renderAccount();else if(state.page==="account-import")renderAccountImport();else if(state.page==="wizard")wizard();else if(state.page==="saves")saveList();else if(state.page==="dashboard"){const entry=pendingAppointmentEntry;pendingAppointmentEntry=null;dashboard();showAppointmentEntry(entry);window.FIFOSCoachDialog?.mount(el,state.career,assistantPortrait(state.career),state.tab);}else launch();}
function opsDialog(title,body,action="확인",manage=false,onAccept=null,confirmation="",seasonHeader=""){
 return new Promise(resolve=>{
  const d=document.createElement("dialog");
  d.className=seasonHeader?"league-launch season-review":"ops-dialog";d.setAttribute("aria-label",title);
  const content=seasonHeader?'<section>'+seasonHeader+body+'</section>':'<header>'+esc(title)+'</header><main>'+body+(confirmation?'<label class="ops-confirm-label" for="ops-confirm-text">삭제하려면 <strong>'+esc(confirmation)+'</strong>를 정확히 입력하세요.</label><input id="ops-confirm-text" type="text" autocomplete="off" spellcheck="false" placeholder="삭제에 동의합니다.">':"")+'</main>';
  d.innerHTML=content+'<footer>'+(manage?'<button value="manage">계약 관리</button>':'')+(action?'<button autofocus value="cancel">취소</button>':'')+'<button class="ops-ok" value="ok">'+esc(action||"확인")+'</button></footer>';
  const input=confirmation?d.querySelector("#ops-confirm-text"):null,okButton=d.querySelector(".ops-ok");
  if(input){const syncConsent=()=>{okButton.disabled=input.value!==confirmation;};syncConsent();for(const event of ["input","change","keyup","compositionend"])input.addEventListener(event,syncConsent);}
  d.addEventListener("click",e=>{const b=e.target.closest("footer button");if(!b||b.disabled||(b.value==="ok"&&input&&input.value!==confirmation))return;d.close(b.value);});
  d.addEventListener("close",()=>{const v=d.returnValue,accepted=v==="ok"&&(!input||input.value===confirmation);if(accepted)onAccept?.(d);d.remove();resolve(accepted);if(v==="manage"){state.tab="contracts";render()}},{once:true});
  document.body.append(d);d.showModal();
 });
}
function opsNote(msg){return opsDialog("구단 안내",esc(msg),null)}
function opsSeason(c,advance){
 const verdict=advance?seasonVerdict(c):null;
 const raw=rawClub(c.clubId),{changes,total}=ClubDesk.settlementPreview(c,raw,advance);
 const labels={protected:"계약 만료 · 잔류",card:"보관함 복귀",fa:"FA 전환"};
 const counts=Object.entries(labels).map(([key,label])=>[label,changes.filter(x=>x.status===key).length]).filter(([,n])=>n);
 const roster='<div class="season-roster"><strong>'+(c.settledContracts?"정산 완료":"정산 후")+' · 등록 '+total+'명</strong><span>'+counts.map(([label,n])=>label+' '+n+'명').join(" · ")+'</span></div>';
 const list=changes.map(({player:p,status})=>'<div class="ops-person" data-outcome="'+status+'">'+squadPortrait(p)+'<span>'+esc(p.nameKo||p.name)+'</span><small>'+labels[status]+'</small></div>').join("");
 const protection=changes.some(x=>x.status==="protected")?'<p>최소 선수단 보호로 잔류한 만료 선수는 재계약 전까지 출전할 수 없습니다.</p>':'';
 if(!advance)return opsDialog("시즌 계약 정산",'<section class="season-check"><strong>'+esc(raw.nameKo)+' · '+esc(c.season)+'</strong>'+roster+list+protection+'</section>',"정산 확정",changes.length>0);
 const title=FIFOSWorldSeason.yearAfter(c.season)+" 시즌 시작";
 const header='<header><small>'+esc(title)+'</small>'+logo(raw,"launch-crest",true)+
  '<h2>'+esc(raw.nameKo)+'</h2><strong'+(verdict.promoted?' class="review-promotion-title"':'')+'>'+esc(verdict.title)+'</strong><p>'+esc(verdict.target)+'</p>'+(verdict.promoted?promotionRoute(c.leagueId,verdict.nextLeague):"")+(verdict.detail?'<div class="review-playoff"><small>승격·잔류 플레이오프</small><span>'+verdict.detail+'</span></div>':"")+'</header>';
 const assets='<div class="review-assets"><div>보유 EP<b>'+num(FIFOSEnhancement.ledger(c).balance)+'</b></div>'+
  '<div>감독 레벨<b>LV. '+window.FIFOSPlayerPacks.managerProgress(c).level+'</b></div></div>';
 const contracts=changes.length?'<details><summary>계약 변동 '+changes.length+'명</summary><p>'+counts.map(([label,n])=>label+' '+n+'명').join(" · ")+'</p>'+list+protection+'</details>':'';
 const specialApis=[];
 const endingSpecial=specialApis.filter(([,api])=>api.current(c)?.status==="active").map(([name])=>name);
 const carrySpecial=specialApis.filter(([,api])=>{const entry=api.eligibility(c);return entry.canEnter&&entry.qualificationSeason===c.season;}).map(([name])=>name);
 const specialWarning=(endingSpecial.length?'<p class="review-note sp-season-warning"><strong>진행 중인 스페셜 대회 종료</strong><br>'+esc(endingSpecial.join(" · "))+' 남은 경기는 시즌 종료와 함께 사라집니다. 이미 획득한 보상은 유지됩니다.</p>':"")+(carrySpecial.length?'<p class="review-note"><strong>스페셜 대회 참가 자격 이월</strong><br>'+esc(carrySpecial.join(" · "))+' 미사용 참가 자격은 다음 시즌에도 유지됩니다.</p>':"");
 const body='<div class="review-body"><div class="review-row"><strong>'+esc(c.season)+' 최종 성적</strong><b>'+esc(verdict.rank)+'</b></div>'+
  '<h3>다음 시즌 이월</h3>'+assets+'<div class="review-row"><strong>정산 후 등록 선수</strong><b>'+num(total)+'명</b></div>'+contracts+specialWarning+
  '<p class="review-note">시즌 기록은 구단 역사에 남습니다.<br>진행 중인 이적 협상과 남은 퀵매치 횟수는 초기화됩니다.</p></div>';
 return opsDialog(title,body,"다음 시즌 시작",changes.length>0,null,"",header);
}
async function renewGroup(button){
 const c=state.career,t=byClub(c.clubId),panel=button.closest(".desk-contract"),years=Number(panel.querySelector(".ops-years").value);
 const ids=Array.from(panel.querySelectorAll("[data-renew-id]:checked"),x=>x.dataset.renewId);
 const players=t.players.filter(p=>ids.includes(p.id)),rows=players.map(p=>[p,ClubDesk.terms(c,p).demand]);
 if(!rows.length)return opsNote("재계약할 선수를 선택하세요.");
 const cost=rows.reduce((n,[,w])=>n+ClubDesk.fee(w,years),0),balance=FIFOSEnhancement.ledger(c).balance;
 const body=rows.map(([p,w])=>'<div class="ops-person">'+squadPortrait(p)+'<span>'+esc(p.nameKo)+'</span><small>연봉 '+num(w)+' EP</small></div>').join("")+
  '<dl class="ops-cost"><dt>계약금 합계</dt><dd>'+num(cost)+' EP</dd><dt>'+(balance<cost?'부족 금액':'계약 후 잔액')+'</dt><dd>'+num(Math.abs(balance-cost))+' EP</dd></dl>';
 if(balance<cost)return opsDialog("계약금이 부족합니다",body,null);
 if(!await opsDialog(rows.length+"명 · "+years+"시즌 재계약",body,"일괄 재계약")||state.career!==c)return;
 try{const next=ClubDesk.renewMany(c,t,ids,years);core.update(careerStorage(),c,next);state.career=next;readSaves();render();opsNote(rows.length+"명 재계약 완료 · 계약금 "+num(cost)+" EP 지급")}catch(e){opsNote(e.message)}
}
function squadDrop(id,target,group){
 const s=state.career,t=byClub(s.clubId),plan=editorPlan(s,t);
 if(id===target||[id,target].some(x=>x&&discipline.blocked(s.discipline,x)))return;
 const player=t.players.find(p=>p.id===id);if(!player)return;
 const from=squadRole(plan,id);
 // Dropping on a group header asks for a valid replacement, even if the bench is full.
 if(!target){
  if(from!==group&&placementOptions(s,t,player,plan,group).length)openSquadPlacement(id,group);
  return;
 }
 if(group==="reserve"&&from==="bench")return lineupEdit("squad-move",{id:target,target:"bench:"+id});
 const dest=group==="start"?"start:"+plan.ids.indexOf(target):group==="bench"?"bench:"+target:group==="reserve"&&from==="start"?"reserve:replace:"+target:null;
 if(dest)lineupEdit("squad-move",{id,target:dest});
 else if(from!==group)openSquadPlacement(id,group,true);
}
let boardDrag=null;
el.addEventListener("pointerdown",e=>{
 const row=e.target.closest(".squad-board-row:not(.unavailable)");
 if(!row||e.button!==0||e.target.closest(".squad-board-move")||!e.isPrimary)return;
 if(e.pointerType==="touch"&&!e.target.closest(".squad-board-photo"))return;
 const id=row.querySelector("[data-squad-select]").dataset.squadSelect;
 boardDrag={id,row,x:e.clientX,y:e.clientY,p:e.pointerId};
});
function clearBoardDrag(){
 const d=boardDrag;if(!d)return;
 d.row.classList.remove("ops-source");d.hit?.classList.remove("ops-target");d.ghost?.remove();boardDrag=null;
}
el.addEventListener("pointermove",e=>{
 const d=boardDrag;if(!d||e.pointerId!==d.p)return;
 if(!d.ghost){
  if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<7)return;
  d.row.setPointerCapture(d.p);d.row.classList.add("ops-source");d.ghost=document.createElement("div");d.ghost.className="ops-ghost";d.ghost.textContent=d.row.querySelector(".squad-board-name strong").textContent;document.body.append(d.ghost);
 }
 d.ghost.style.transform='translate('+(e.clientX+10)+'px,'+(e.clientY+8)+'px)';
 d.hit?.classList.remove("ops-target");d.hit=document.elementFromPoint(e.clientX,e.clientY)?.closest(".squad-board-row,.squad-board-column,[data-board-drop]");d.hit?.classList.add("ops-target");
});
el.addEventListener("pointerup",e=>{
 const d=boardDrag;if(!d||d.p!==e.pointerId)return;
 const group=d.hit?.dataset.boardDrop||d.hit?.closest(".squad-board-column")?.querySelector("[data-board-group]")?.dataset.boardGroup,target=d.hit?.matches(".squad-board-row")?d.hit.querySelector("[data-squad-select]").dataset.squadSelect:null;
 clearBoardDrag();if(d.ghost&&group)squadDrop(d.id,target,group);
});
el.addEventListener("pointercancel",clearBoardDrag);
el.addEventListener("dragstart",e=>{if(e.target.closest(".squad-board-row"))e.preventDefault()});
document.getElementById("game-logout")?.addEventListener("click",async()=>{
 if(state.page==="account")return;
 if(state.page==="launch"){
  if(accountMode==="cloud"){try{await accountApi.logout();}catch(e){FIFOSDialogs.notice({title:"로그아웃 안내",kind:"error",copy:e.message});}return;}
  openAccountGate();return;
 }
 if(["live","prematch","match-loading"].includes(state.page)){const session=liveSession;if(!await FIFOSDialogs.ask({title:"경기 종료",kind:"warning",copy:"현재 경기를 종료하고 시작 화면으로 돌아갑니다. 저장된 커리어는 유지되지만 진행 중인 경기 결과는 저장되지 않습니다.",action:"경기 종료"}))return;if(liveSession!==session)return;if(session?.matchView==="3d")window.FIFOSAI?.releaseOrderCache?.(true);stopLiveTimer();stopLivePitch();liveSession=null;}
 if(state.lineupDirty){state.tab="lineup";state.error="변경한 전술과 명단을 저장하거나 취소하세요.";render();return;}
 if(state.page==="wizard"&&!await FIFOSDialogs.ask({title:"커리어 설정 종료",copy:"현재 구단 선택을 종료하고 시작 화면으로 돌아갑니다.",action:"종료하기",kind:"warning"}))return;
 postMatch=null;state.page="launch";state.error="";state.career=null;readSaves();render();window.scrollTo(0,0);
});
// Refresh immediately on tab selection or a wider viewport, even paused.
el.addEventListener("forza-live-panel",()=>{
 if(state.page==="live"&&liveSession?.frames?.length)spatialRefresh(liveSession);
});
el.addEventListener("click",e=>{
 if(state.page!=="live"||!liveSession?.spatialHTML?.pendingTactics)return;
 const detail=e.target.closest?.("#broadcast-command .tl-detail > summary")?.parentElement;
 if(detail&&!detail.open)refreshTacticOptions(detail,liveSession);
},true);
el.addEventListener("toggle",e=>{
 if(state.page!=="live"||!liveSession?.spatialHTML||!e.target.matches?.("#broadcast-command .tl-detail")||!e.target.open)return;
 if(refreshTacticOptions(e.target,liveSession))return;
 // The capturing click handler refreshed these controls before the native
 // toggle event. Do not serialize the same analysis tree a second time.
 if(liveSession.spatialHTML.matchupMinute===liveSession.minute&&liveSession.spatialHTML["live-matchup"])return;
 patchOppositionButtons(e.target,liveSession,liveSession.detail);
 const node=e.target.querySelector("#live-matchup");if(node){const html=liveMatchupMarkup(liveSession);if(liveSession.spatialHTML["live-matchup"]!==html)node.innerHTML=html;liveSession.spatialHTML.matchupMinute=liveSession.minute;liveSession.spatialHTML["live-matchup"]=html;}
},true);
el.addEventListener("input",e=>{if(state.page==="wizard"&&state.step===0&&e.target.id==="manager"){state.manager=e.target.value;const b=el.querySelector('[data-action="next"]');if(b)b.disabled=!validManagerName(state.manager);const count=el.querySelector('.manager-name-count');if(count)count.textContent=state.manager.length+' / 24';updateManagerNameFeedback(e.target)}});
el.addEventListener("change",e=>{
 if(e.target.matches?.("[data-career-sort]")){
  state.careerMetric=e.target.value;render();el.querySelector("[data-career-sort]")?.focus({preventScroll:true});return;
 }
 if(!e.target.matches?.("[data-history-filter]"))return;
 const box=e.target.closest(".career-history");
 let count=0;
 for(const row of box.querySelectorAll("[data-results]")){
  row.hidden=!row.dataset.results.split(" ").includes(e.target.value);
  if(!row.hidden)count++;
 }
 box.querySelector('[role="status"]').hidden=count>0;
});
el.addEventListener("change",e=>{if(e.target.id==="stats-round"&&state.tab==="records"){state.statRound=Number(e.target.value);render()}});
el.addEventListener("error",e=>{if(e.target.tagName==="IMG"&&e.target.closest?.(".pack-face")){e.target.hidden=true;return;}if(e.target.classList?.contains("squad-sprite")){e.target.hidden=true;e.target.parentElement?.classList.add("portrait-missing")}},true);
let coachSwipe=null,coachSwipeAt=0;
el.addEventListener("keydown",e=>{
 if(state.page!=="wizard"||e.altKey||e.ctrlKey||e.metaKey)return;
 if(state.step===0&&e.target.id==="manager"&&e.key==="Enter"&&!e.isComposing&&e.keyCode!==229){e.preventDefault();if(validManagerName(state.manager))el.querySelector('[data-action="next"]')?.click();return;}
 if(draftOrbitKind()&&e.target.closest?.(".draft-orbit-stage")&&["ArrowLeft","ArrowRight","Home","End"].includes(e.key)){e.preventDefault();moveDraftOrbit(e.key==="ArrowLeft"?-1:e.key==="ArrowRight"?1:e.key,true);return;}
 if(state.step!==1||!e.target.closest?.(".coach-carousel-stage"))return;
 const moves={ArrowLeft:-1,ArrowRight:1};if(!Object.hasOwn(moves,e.key)&&!["Home","End"].includes(e.key))return;
 e.preventDefault();selectCoachAt(e.key==="Home"?0:e.key==="End"?coaches.profiles.length-1:coachIndex()+moves[e.key],true);
});
// Drag the whole card rail with mouse, pen or touch; update the selection only on release.
function carouselTrack(target){const track=target.closest?.(".coach-carousel-track,.draft-orbit-track");return track?.closest?.('.draft-orbit[data-orbit-view="grid"]')?null:track||null;}
function carouselStride(track){
 const cards=Array.from(track.querySelectorAll?.(".coach-carousel-card,.draft-orbit-card")||[]).filter(c=>c.dataset.visible==="true");
 const positions=cards.map(c=>{const r=c.getBoundingClientRect();return r.left+r.width/2;}).sort((a,b)=>a-b);
 const gaps=positions.slice(1).map((x,i)=>x-positions[i]).filter(x=>x>1);
 return gaps.length?Math.min(...gaps):Math.max(100,track.clientWidth?track.clientWidth/4:260);
}
function resetCarouselDrag(){
 const s=coachSwipe;coachSwipe=null;if(!s)return;
 s.track.classList?.remove("is-dragging");s.track.style?.removeProperty("--carousel-drag-x");
 for(const card of s.cards||[]){delete card.dataset.railVisible;delete card.dataset.railOffset;card.style?.removeProperty("--rail-offset");card.style?.removeProperty("--rail-scale");card.style?.removeProperty("--rail-lift");}
 if(s.track.hasPointerCapture?.(s.id))s.track.releasePointerCapture(s.id);
}
const wrapCarouselIndex=(i,n)=>((i%n)+n)%n;
function paintCarouselDrag(s,dx){
 const n=s.items.length;if(!n)return;
 // Recycle the visual window each time a whole card passes the center. Keep four neighbours on either side.
 const shift=n>2?Math.round(-dx/s.stride):0,active=wrapCarouselIndex(s.active+shift,n);
 const remainder=n>2?dx+shift*s.stride:Math.max(-s.stride*.75,Math.min(s.stride*.75,dx));
 for(let i=0;i<s.cards.length;i++){
  const card=s.cards[i],relative=n>2?wrapCarouselIndex(i-active+Math.floor(n/2),n)-Math.floor(n/2):i-(n-1)/2;
  const distance=Math.abs(relative+remainder/s.stride);
  card.dataset.railOffset=String(relative);card.dataset.railVisible=String(distance<=4.5);
  card.style.setProperty("--rail-offset",String(relative));
  card.style.setProperty("--rail-scale",String(1-.15*Math.min(1,distance)-.13*Math.min(1,Math.max(0,distance-1))));
  card.style.setProperty("--rail-lift",(-7*Math.max(0,1-distance))+"px");
 }
 s.track.style?.setProperty("--carousel-drag-x",remainder+"px");
}
el.addEventListener("pointerdown",e=>{
 if(state.page!=="wizard"||state.step<1||state.step>4||e.isPrimary===false||e.button>0)return;
 const track=carouselTrack(e.target);if(!track)return;
 resetCarouselDrag();coachSwipeAt=0;
 const kind=draftOrbitKind(),items=state.step===1?coaches.profiles:draftOrbitItems(kind);
 const active=state.step===1?coachIndex():draftOrbitActive(items,state[kind]);
 if(items.length<2)return;
 coachSwipe={id:e.pointerId,x:e.clientX,y:e.clientY,step:state.step,track,stride:carouselStride(track),cards:Array.from(track.querySelectorAll?.(".coach-carousel-card,.draft-orbit-card")||[]),items,active,kind,dragging:false};
});
el.addEventListener("pointermove",e=>{
 const s=coachSwipe;if(!s||s.id!==e.pointerId)return;
 if(state.page!=="wizard"||state.step!==s.step){resetCarouselDrag();return;}
 const dx=e.clientX-s.x,dy=e.clientY-s.y;
 if(!s.dragging){
  if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)*1.35){resetCarouselDrag();return;}
  if(Math.abs(dx)<8||Math.abs(dx)<=Math.abs(dy)*1.15)return;
  s.dragging=true;s.track.classList?.add("is-dragging");s.track.setPointerCapture?.(e.pointerId);
 }
 if(e.cancelable)e.preventDefault();
 paintCarouselDrag(s,dx);
});
function finishCarouselDrag(e,cancelled=false){
 const s=coachSwipe;if(!s||s.id!==e.pointerId)return;
 const dx=e.clientX-s.x,dy=e.clientY-s.y, n=s.items.length;
 const horizontal=Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.35;
 const shouldMove=!cancelled&&state.page==="wizard"&&state.step===s.step&&horizontal;
 if(s.dragging||shouldMove)coachSwipeAt=Date.now();
 if(shouldMove){
  const direction=dx<0?1:-1,steps=n<=2?1:Math.max(1,Math.round(Math.abs(dx)/s.stride)),target=wrapCarouselIndex(s.active+direction*steps,n);
  if(s.step===1)selectCoachAt(target);
  else for(let j=0;j<n;j++){const p=s.items[wrapCarouselIndex(target+j*direction,n)];if(p.ready){selectDraftOrbit(s.kind,p.id);break;}}
 }
 resetCarouselDrag();
}
el.addEventListener("pointerup",e=>finishCarouselDrag(e));
el.addEventListener("pointercancel",e=>finishCarouselDrag(e,true));
el.addEventListener("lostpointercapture",e=>finishCarouselDrag(e,true));
el.addEventListener("pointerleave",e=>{if(coachSwipe?.id===e.pointerId&&!coachSwipe.dragging)resetCarouselDrag();});
el.addEventListener("toggle",e=>{if(e.target.matches?.(".opposition-orders")&&state.page==="live"&&liveSession)liveSession.oppOrdersOpen=e.target.open;},true);
// Paint the feedback before local save validation and squad setup take
// the main thread. Hidden tabs may suspend animation frames entirely.
function careerPaint(){
 return new Promise(resolve=>{
  if(document.hidden)return resolve();
  const fallback=setTimeout(resolve,250);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(fallback);resolve();}));
 });
}
let careerLoading=false,missionSaving=false;
function careerLoadLabel(b){
 if(b.dataset.save)return "저장된 커리어를 불러오는 중";
 if(state.page!=="wizard")return "";
 const action=b.dataset.action,step=state.step;
 if(action==="start"&&step===5)return "새 커리어를 준비하는 중";
 if(action==="next"&&(step===3||step===1&&firstCareerRestricted())||action==="back"&&step===5)return "구단 목록을 불러오는 중";
 if(action==="next"&&step===4)return "부임 정보를 불러오는 중";
 return "";
}
async function loadCareerScreen(b,label){
 const {page,step}=state;
 const entry=b.dataset.save||b.dataset.action==="start";
 const club=rawClub(b.dataset.save?saves.find(s=>s.id===b.dataset.save)?.clubId:state.club);
 let overlay;
 careerLoading=true;
 try{
  if(entry){
   overlay=document.createElement("dialog");
   overlay.className="match-preparing career-loading";
   overlay.setAttribute("aria-label",label);
   overlay.innerHTML='<section>'+(club?logo(club,"career-loading-crest",true):'')+
    '<header>'+(club?'<strong>'+esc(club.nameKo)+'</strong>':'')+
    '<p role="status">'+label+'…</p></header></section><div aria-hidden="true"></div>';
   overlay.addEventListener("cancel",e=>e.preventDefault());
   document.body.append(overlay);
   overlay.showModal();
  }else{
   const status=document.createElement("span");
   status.className="career-step-status";
   status.setAttribute("role","status");
   status.textContent=label+"…";
   b.closest(".onboarding-action-inner").append(status);
   b.disabled=true;
  }
  await careerPaint();
  // A sign-out or account refresh can replace the source during the yield.
  if(!b.isConnected||state.page!==page||state.step!==step)return;
  finishGameAction(b);
 }finally{
  overlay?.remove();
  if(b.isConnected&&!entry){
   b.disabled=false;
   b.closest(".onboarding-actions")?.querySelector(".career-step-status")?.remove();
  }
  careerLoading=false;
 }
 focusCareerStep(b);
}
el.addEventListener("click",async e=>{if(careerLoading||missionSaving)return;
 if(e.detail>0&&coachSwipeAt&&Date.now()-coachSwipeAt<500&&carouselTrack(e.target)){coachSwipeAt=0;e.preventDefault?.();return;}if(e.target.id==="squad-player-dialog"||e.target.matches?.("dialog.squad-dialog")){e.target.close();return;}const book=e.target.closest("[data-book]")?.dataset?.book;if(book&&state.page==="dashboard"&&["schedule","match","standings","records","world","cups","europe","news"].includes(state.tab))return openClubBook(book);
 const columns=e.target.closest(".stats-columns");
 if(columns?.dataset?.statsColumns){
  const open=columns.getAttribute("aria-expanded")!=="true";
  columns.setAttribute("aria-expanded",String(open));
  columns.textContent=open?"주요 기록만 보기":"상세 기록 보기";
  columns.nextElementSibling.scrollLeft=0;
  return;
 }
 if(state.page==="dashboard"&&state.tab==="records"){
  const record=e.target.closest("[data-record-id]")?.dataset;
  if(record?.recordId)return openRecord(record.recordTeam,record.recordId);
 }
 const b=e.target.closest("button");if(!b||b.disabled)return;
 if(menuClubs&&(b.dataset.save||b.dataset.action==="new"||["import","import-one","delete"].includes(b.dataset.accountAction))){
  if(!await prepareCareerData(b))return;
 }
 if(state.page==="live")return handleLive(b);
 if(state.page==="dashboard"){
  if(b.dataset.officePopupClose!==undefined)return closeOfficePopup();
  if(["missions","rewards"].includes(b.dataset.tab))return showOfficePopup(b.dataset.tab,b);
  if(b.dataset.tab&&officePopup()&&CAREER_NAV.some(n=>n.tabs.includes(b.dataset.tab)))closeOfficePopup(officePopup(),true);
 }
 if(handlePlayerPlan(b)||handleCompare(b))return;if(b.dataset.leagueGuide){window.FIFOSCoachDialog?.closeForGuide(b);const c=state.page==="dashboard"?state.career:null,code=c?(state.tab==="world"&&state.worldLeague?state.worldLeague.slice(0,3):state.tab==="cups"&&state.cupCode?state.cupCode:c.leagueId.slice(0,3)):state.country||state.league?.slice(0,3)||"ENG";const previous=b.closest("dialog.career-map");if(previous?.open)previous.close();window.FIFOSLeagueGuide?.open({world:c?seasonLeagues(c):leagues,career:c,code,section:b.dataset.leagueGuide,leagueLogo,cupLogo,countryFlag,onContinue:c&&state.tab==="overview"&&FIFOSOnboardingMissions.tourStep(c)===0?()=>el.querySelector('[data-onboard-tour="club"]')?.click():null});return;}if(b.dataset.journeyOffer)return acceptJourney(b);if(b.dataset.legacyInvest)return legacyInvest(b);if(handleCareer9(b)||handleSquadDevelopment(b)||handleDevelopment(b))return;if(b.matches?.("[data-card-trade-open],[data-card-trade-confirm],[data-pack-open],[data-pack-repeat],[data-ten-confirm],[data-ten-review]")&&!(b.dataset.packOpen==="starter"&&state.tab==="packs"&&window.FIFOSOperationsGuide?.packAllowed(state.career))&&!(state.page==="dashboard"&&state.tab==="cards"&&((b.dataset.packOpen&&window.FIFOSPlayerPacks?.freeCount(state.career,b.dataset.packOpen)>0)||((b.dataset.tenReview||b.dataset.tenConfirm)&&window.FIFOSPlayerPacks?.freeCount(state.career,b.dataset.tenReview||b.dataset.tenConfirm)>=10))))return;if(b.dataset.ratingView)return ratingView(b);if(b.dataset.accountAction)return accountAction(b);if(state.page==="account"||state.page==="account-import")return;if(state.page==="postmatch"){if(b.dataset.action==="postmatch-next")finishPostmatch();else if(["cards"].includes(b.dataset.tab))finishPostmatch(b.dataset.tab);return;}if(state.page==="match-loading")return;if(state.page==="prematch")return handlePrematch(b);if(b.dataset.specialView)return selectSpecialView(b);if(b.dataset.legendary)return legendaryAction(b.dataset.legendary);if(b.dataset.challenger)return challengerAction(b.dataset.challenger);if(b.dataset.hsFilter)return window.ForzaHidden.filter(b);if(b.dataset.hiddenPlayer)return openHiddenSkills(b);if(b.dataset.weekTrain&&state.page==="dashboard"&&state.tab==="training"&&state.career){
  if(b.disabled)return;let feedback;
  try{const c=state.career,t=byClub(c.clubId);if(state.lineupDirty)throw Error("선발 명단을 먼저 저장하세요.");const plan=savedLineup(c,t),before=details.context(c,plan,state.tactic,detailPlan(c)),trained=details.train(c,t,plan,state.tactic,detailPlan(c),b.dataset.weekTrain);
   persistTeam({weeklyTraining:trained.weeklyTraining,tacticalProgress:trained.tacticalProgress,rolePractice:trained.rolePractice,fitness:trained.fitness});
   const after=details.context(state.career,plan,state.tactic,detailPlan(state.career)),focus=b.dataset.weekTrain;
   const roles=v=>Math.round(plan.ids.reduce((n,id,i)=>n+details.roleLevel(v,id,lineup.slots(plan.formation)[i].position,lineup.roleAt(plan,i)),0)/11),condition=v=>Math.round(t.players.reduce((n,p)=>n+fitness.value(v.fitness,p.id),0)/Math.max(t.players.length,1));
   const effect=focus==="roles"?"역할 숙련도 "+roles(c)+" → "+roles(state.career):focus==="recovery"?"선수단 체력 "+condition(c)+" → "+condition(state.career):focus==="shape"?"팀 조직력 "+before.cohesion+" → "+after.cohesion:focus==="passing"?"전술 숙련도 "+before.familiarity+" → "+after.familiarity:"전술 "+before.familiarity+" → "+after.familiarity+" · 조직력 "+before.cohesion+" → "+after.cohesion;
   feedback=[details.TRAINING[focus].label,effect];
  }catch(err){state.error=err.message;}
  render();if(feedback)experienceSignal("training","팀 훈련 완료",feedback[0],feedback[1]);el.querySelector(".weekly-training")?.scrollIntoView({block:"nearest"});return;
 }if(handleGrowthAction(b))return;if(handleBulkCard(b))return;if(handleCardTransfer(b))return;if(handlePackAction(b))return;state.error="";
 if(state.page==="dashboard"&&state.tab==="overview"&&window.FIFOSCoachAdvice&&(b.dataset.coachAdviceDismiss||b.hasAttribute("data-coach-advice-reset")||b.dataset.coachAdviceGo)){
  const A=window.FIFOSCoachAdvice,c=state.career;
  if(b.dataset.coachAdviceGo==="condition"){
   state.tab="training";state.trainingSection="condition";state.growthMessage="";state.growthError=false;state.growthKeepSelection=false;return render();
  }
  if(b.dataset.coachAdviceDismiss)A.dismiss(c,b.dataset.coachAdviceDismiss,b.dataset.coachAdviceSignature);
  else if(b.hasAttribute("data-coach-advice-reset"))A.clear(c);
  render();el.querySelector(".coach-advice .ca-go,.coach-advice [data-coach-advice-reset]")?.focus({preventScroll:true});return;
 }
 if(b.dataset.seasonPlan&&state.page==="dashboard"&&state.tab==="overview"){
  if(b.dataset.seasonPlan==="missions")return missionOverlay("season");
  if(b.dataset.seasonPlan==="growth"){state.tab="training";state.trainingSection="stats";state.growthFilter="all";state.growthKeepSelection=false;state.growthMessage="";state.growthError=false;render();}
  return;
 }
 if(state.page==="dashboard"&&["overview","missions"].includes(state.tab)&&(b.dataset.onboardToggle||b.dataset.onboardDay)){
  const M=window.FIFOSOnboardingMissions,c=state.career;
  if(b.dataset.onboardToggle)return missionOverlay(b.dataset.onboardToggle);
  M.selectDay(c,b.dataset.onboardDay);
  return refreshMissionLayer(b,"daily",M.dailyView(c,true));
 }
 if(b.dataset.opsTour!==undefined&&state.page==="dashboard"){
  const c=state.career,G=window.FIFOSOperationsGuide,n=G?.step(c),value=b.dataset.opsTour;
  if(n==null)return;
  if(state.lineupDirty&&value!=="skip"){return opsNote("선발 명단의 변경 사항을 먼저 저장하거나 취소하세요.");}
  try{
   const target=Number(value);
   if(value!=="skip"&&(!Number.isInteger(target)||(target!==n&&target!==n+1)))return;
   const next=value==="skip"?G.dismiss(c):G.move(c,target),dest=value==="skip"?null:G.destination(target);
   if(next!==c){core.update(careerStorage(),c,next);state.career=next;readSaves();}
   if(dest){if(dest.tab==="training"){state.trainingSection=dest.section;state.growthMessage="";state.growthError=false;state.growthKeepSelection=false;}if(dest.tab==="packs")resetPackUI();state.tab=dest.tab;state.error="";state.reportRound=null;}
   else if(state.tab==="packs")state.tab="cards";
   render();window.scrollTo({top:0,behavior:"instant"});
  }catch(err){opsNote(err.message||"안내 저장 실패");}
  return;
 }
 if(b.dataset.onboardTour&&state.page==="dashboard"){
  const c=state.career,action=b.dataset.onboardTour,M=window.FIFOSOnboardingMissions;
  if(M&&M.tourStep(c)!==null&&["club","squad","market","lineup","match","done"].includes(action)){
   if(state.lineupDirty&&action!=="done"){state.error="선발 명단의 변경 사항을 먼저 저장하거나 취소하세요.";return render();}
   try{
    let next=action==="done"?M.dismissTour(c):M.advanceTour(c,action);
    // Confirm the default XI using the original lineup-mission validation;
    // no duplicate confirmation panel or reward transaction.
    if(action==="match"&&state.tab==="lineup"&&!M.facts(c).lineup){
     const t=byClub(c.clubId),plan=lineup.validate(discipline.eligible(t,c.discipline),savedLineup(c,t));
     next={...next,lineup:plan};
    }
    if(next!==c){core.update(careerStorage(),c,next);state.career=next;readSaves();}
    if(action!=="done"){state.tab=action;state.reportRound=null;}
    render();
   }catch(err){opsNote(err.message||"안내 저장 실패");}
  }return;
 }

 if(b.dataset.onboardSeasonSelect&&state.page==="dashboard"&&(state.tab==="overview"||state.tab==="missions"||officePopup()?.dataset.officeTab==="missions")){
  const M=window.FIFOSOnboardingMissions;
  M.selectSeason(state.career,b.dataset.onboardSeasonSelect);
  if(state.tab==="missions"||officePopup()?.dataset.officeTab==="missions"){
   state.officeSeason=b.dataset.onboardSeasonSelect;refreshMissionBoard();
   (officePopup()||el).querySelector('.office-missions [data-onboard-season-select][aria-pressed="true"]')?.focus({preventScroll:true});
   return;
  }
  return refreshMissionLayer(b,"season",M.seasonView(state.career,true));
 }
 if((b.dataset.onboardClaim||b.dataset.onboardDaily||b.dataset.onboardSeason)&&state.page==="dashboard"&&(["overview","missions","rewards"].includes(state.tab)||officePopup()?.contains(b))){
  const c=state.career,M=window.FIFOSOnboardingMissions,id=b.dataset.onboardSeason||b.dataset.onboardDaily||b.dataset.onboardClaim;
  const label=b.textContent;
  missionSaving=true;b.disabled=true;b.textContent="저장 중…";
  try{
   await careerPaint();
   if(!b.isConnected||state.career!==c||state.page!=="dashboard")return;
   const next=b.dataset.onboardSeason?M.claimSeason(c,b.dataset.missionSeason,id):b.dataset.onboardDaily?M.claimDaily(c,id):M.claim(c,id),reward=M.reward(c,id);
   saveCareerEdit(c,next);
   // A receipt changes only the ledger and claim flags, not the squad or fixtures.
   if(syncedDashboards.has(c))syncedDashboards.add(next);
   const popup=officePopup();
   if(popup){popup._dirty=true;frameStatus();paintOfficePopup(popup,popup.dataset.officeTab,true);}
   else if(state.tab==="missions"){frameStatus();refreshMissionBoard();}else if(state.tab==="rewards"&&el.querySelector(".office-rewards")){frameStatus();el.querySelector(".office-rewards").outerHTML=officeRewards(next);}else render();
   FIFOSDialogs.notice({kind:"success",variant:"mission-reward",kicker:"MISSION REWARD",title:"미션 보상 수령 완료",status:"보상 지급 완료",amount:reward.ep,amountLabel:"획득 EP",facts:[["미션",reward.title||"전체 완료 보상"]],copy:"보상이 커리어에 저장되었습니다.",action:"확인"});
  }catch(err){opsNote(err.message||"미션 보상 저장 실패");}
  finally{missionSaving=false;if(b.isConnected){b.disabled=false;b.textContent=label;}}
  return;
 }
 if(b.dataset.onboardLineup&&state.page==="dashboard"&&state.tab==="lineup"){
  try{if(state.lineupDirty)throw Error("변경한 선발 명단을 먼저 저장하세요.");const c=state.career,t=byClub(c.clubId),plan=lineup.validate(discipline.eligible(t,c.discipline),savedLineup(c,t)),next={...c,lineup:plan};core.update(careerStorage(),c,next);state.career=next;state.error="";readSaves();render();}catch(err){state.error=err.message;render();}return;
 }
 if((b.dataset.trainingSection||b.dataset.trainingJump)&&state.page==="dashboard"&&state.tab==="training"){
  const id=b.dataset.trainingSection||b.dataset.trainingJump;if(!TRAINING_SECTIONS.some(([key])=>key===id))return;
  state.trainingSection=id;state.error="";render();
  el.querySelector('[data-training-section="'+id+'"]')?.focus({preventScroll:true});
  window.scrollTo({top:0,behavior:"instant"});return;
 }
 if(b.dataset.officeSettings!==undefined){const d=document.getElementById("game-settings");if(d&&!d.open)d.showModal();return;}
 if(b.dataset.officeMission&&["debut","daily","season"].includes(b.dataset.officeMission)&&state.page==="dashboard"){
  const popup=officePopup(),current=popup?.dataset.officeTab==="missions";
  if(current&&b.getAttribute("aria-pressed")==="true")return;
  state.officeMission=b.dataset.officeMission;
  if(current){refreshMissionBoard(b);popup.querySelector(".office-popup-body").scrollTop=0;return;}
  return showOfficePopup("missions",b);
 }
 if(b.dataset.openMenu)return openCareerMenu();
 if(b.dataset.answerChoice!==undefined){
  const interview=b.closest(".pr-interview"),c=state.career;
  if(!interview||c.press?.[0]?.key!==b.dataset.report||c.press[0].reply!=null)return;
  const submit=interview.querySelector("[data-press]");
  interview.querySelectorAll("[data-answer-choice]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));
  const fans=c.fans??60,after=Math.max(0,Math.min(100,fans+Number(b.dataset.support)));
  interview.querySelector('[role="status"]').textContent=b.querySelector(".news-reply-index").textContent+" 선택 · 팬 지지율 "+fans+"% → "+after+"%";
  submit.dataset.press=b.dataset.answerChoice;
  submit.disabled=false;
  return;
 }
 if(b.dataset.press!==undefined){
  const c=state.career;
  try{const next=LeaguePress.answer(c,b.dataset.report,Number(b.dataset.press),byClub(c.clubId));core.update(careerStorage(),c,next);state.career=next;readSaves();render()}catch(e){FIFOSDialogs.notice({title:"처리할 수 없습니다",kind:"error",copy:e.message})}return;
 }
 if(b.dataset.partnerType!==undefined){state.partnerType=Number(b.dataset.partnerType);return render();}
 if(b.dataset.partner){
  const c=state.career,p=ClubFinance.offers(c).find(x=>x.id===b.dataset.partner);
  if(!p)return;
  const brand={src:new URL("public/assets/brand/sponsors/"+p.id+".svg",base).href,name:p.name,subtitle:p.type+" 중심 · 메인 스폰서"};
  const color=GAME_UI_NAVY.ui,facts=[["계약 기간",c.season+" 시즌 종료까지"],["경기당 지원",num(p.pay)+" EP"],["승리 추가 수당",num(p.win)+" EP"],...(p.gate?[["홈 관중 지원","1천 명당 "+num(p.gate)+" EP"]]:[]),...(p.xp?[["감독 경험치",p.xp+"경기마다 +1"]]:[]),["계약 후 보유 EP",num(FIFOSEnhancement.ledger(c).balance+p.upfront)+" EP"]];
  if(!await FIFOSDialogs.ask({title:"스폰서 계약",kicker:"SPONSOR AGREEMENT",brand,color,amount:p.upfront,amountLabel:"즉시 지급 계약금",facts,copy:"계약금은 즉시 지급됩니다. 이번 시즌 동안 계약을 변경할 수 없습니다.",action:"계약 확정"}))return;
  try{if(state.career!==c)throw Error("구단 정보가 변경되었습니다. 다시 시도하세요.");const next=ClubFinance.sign(c,p.id);core.update(careerStorage(),c,next);state.career=next;readSaves();render();FIFOSDialogs.notice({title:"스폰서 계약 완료",kicker:"CONTRACT COMPLETE",kind:"success",status:"메인 스폰서 계약 체결",brand,color,amount:p.upfront,amountLabel:"지급된 계약금",facts:[["현재 보유 EP",num(FIFOSEnhancement.ledger(next).balance)+" EP"],["계약 기간",c.season+" 시즌 종료까지"]],copy:"계약이 저장되었습니다. 다음 경기부터 스폰서 지원 혜택이 적용됩니다."})}catch(e){FIFOSDialogs.notice({title:"처리할 수 없습니다",kind:"error",copy:e.message})}return;
 }
 if((b.dataset.marketInterest||b.dataset.marketAll||b.dataset.marketScouting||b.dataset.marketScoutBack)&&state.page==="dashboard"){
  const panel=el.querySelector(".menu-market .scout");if(!panel)return;
  if(b.dataset.marketScouting){const desk=el.querySelector(".menu-market .development-desk");desk?.scrollIntoView({block:"start",behavior:"instant"});desk?.querySelector("h2")?.focus({preventScroll:true});return;}
  panel.open=true;const form=panel.querySelector("form");
  if(!b.dataset.marketScoutBack){form.reset();form.elements.scope.value=b.dataset.marketInterest?"shortlist":"";form.querySelector(".tm-limits").hidden=true;form.querySelector("[data-scout-more]").setAttribute("aria-expanded","false");}
  searchPlayers(panel,0);
  if(b.dataset.marketScoutBack||!b.closest(".scout")){panel.scrollIntoView({block:"start",behavior:"instant"});panel.querySelector("[data-market-all]")?.focus({preventScroll:true});}
  return;
 }
 if(b.dataset.marketScout&&state.page==="dashboard"){
  const c=state.career,D=window.FIFOSDevelopment,t=marketTeam(b.dataset.marketTeam),id=b.dataset.marketScoutId;
  try{const next=D.scout(c,t,id);refreshMarketScouting(c,next);b.disabled=true;b.textContent="관찰 중 0/"+D.reportGoal(D.read(next).reports[id]);}catch(err){FIFOSDialogs.notice({title:"스카우팅 의뢰",kind:"error",copy:err.message});}return;
 }
 if(b.dataset.marketShortlist&&state.page==="dashboard")return toggleMarketShortlist(b);
 if(b.dataset.marketProfile&&state.page==="dashboard")return expandMarketProfile(b);
 if(b.dataset.scoutPage!==undefined){const panel=b.closest(".scout");searchPlayers(panel,Number(b.dataset.scoutPage));const heading=panel.querySelector(".tm-result-summary strong");heading?.focus({preventScroll:true});heading?.scrollIntoView({block:"nearest",behavior:"instant"});return;}
 if(b.dataset.marketLegend&&state.page==="dashboard"&&state.tab==="market")return openMarketLegend(b.dataset.marketLegend);
 if(b.dataset.scout&&state.page==="dashboard"){
  if(b.dataset.pid&&state.tab==="market"&&!b.dataset.eventOpen&&!b.dataset.planOpen&&!b.dataset.valueOpen)return openMarketPlayer(b.dataset.scout,b.dataset.pid);
  if(b.dataset.pid)return openRecord(b.dataset.scout,b.dataset.pid,b.dataset.eventOpen?"events":b.dataset.planOpen?"plan":b.dataset.valueOpen?"value":null);
  openClubBook(b.dataset.scout);
  const roster=el.querySelector(".cb-dialog .cb-roster")?.closest("details");
  if(roster){roster.open=true;roster.scrollIntoView({block:"start"});}
  return;
 }
 if(b.dataset.scoutMore){
  const limits=b.closest("form").querySelector(".tm-limits");
  limits.hidden=!limits.hidden;
  b.setAttribute("aria-expanded",String(!limits.hidden));
  return;
 }
 if(b.dataset.scoutBudget&&state.page==="dashboard"){
  const panel=b.closest(".scout"),limit=Math.max(0,transferBudget(state.career).balance);
  panel.querySelector('[name="feeMin"]').value="";
  panel.querySelector('[name="feeMax"]').value=b.getAttribute("aria-pressed")==="true"?"":String(limit);
  return searchPlayers(panel);
 }
 if(b.dataset.bid&&state.page==="dashboard"){
  const c=state.career,{bid:k,pid:id,seller}=b.dataset,l=seasonLeagues(c).find(x=>x.id===c.leagueId);
  try{
   const t=marketTeam(seller),p=t.players.find(x=>x.id===id);
   if(k==="sign"){
    const fee=c.bids[id].fee,box=b.closest(".bid-box"),years=+box.querySelector("[data-contract-years]").value,wage=+box.querySelector("[data-contract-wage]").value;
    const demand=bidTerms(c,t,p,years).wage;
    if(!Number.isSafeInteger(wage)||wage<demand||wage>999999){
     box.querySelector("[data-demand]").textContent="선수 역제안 · "+years+"시즌 연봉 "+num(demand)+" EP 이상 (최대 999,999 EP)";
     box.querySelector("[data-contract-wage]").focus();box.querySelector("[data-contract-wage]").select();return;
    }
    const home=byClub(c.clubId);
    const payroll=ClubFinance.payroll({...c,contracts:{...c.contracts,[id]:{years,wage}}},{...home,players:[...home.players,p]});
    showPlayerTransaction({player:p,team:t,source:t,destination:byClub(c.clubId),receipt:()=>({team:byClub(c.clubId),player:byClub(c.clubId).players.find(q=>q.id===id)||p}),kicker:"TRANSFER IN",moneyLabel:"이적료 지급",title:"선수 영입 확정",successTitle:"선수 영입 완료",amount:-fee,balance:FIFOSEnhancement.ledger(c).balance-fee,facts:[["계약 기간",years+"시즌"],["시즌 연봉",num(wage)+" EP"],...(payroll.remaining?[["다음 리그 경기 구단 급여",num(payroll.due)+" EP"]]:[])],copy:"이적료는 즉시 차감되고 연봉은 리그 경기마다 나눠 지급합니다. 선수는 예비 명단에 등록됩니다.",successCopy:"새 선수가 선수단에 등록되었습니다.",action:"영입 확정"},()=>{
     const next=window.FIFOSRoster.bid(c,l,seller,id,k,seasonLeagues(c),{years,wage});saveCareerEdit(c,next);state.tab="squad";state.squadGroup="all";state.squadFilter="all";state.squadQuery="";state.squadReady=false;state.squadSelected=id;state.squadNotice=p.nameKo+" 영입 완료 · "+num(fee)+" EP 지급";return next;
    });return;
   }
   const next=window.FIFOSRoster.bid(c,l,seller,id,k,seasonLeagues(c),{fee:+b.closest(".bid-box").querySelector("[data-offer-fee]")?.value});
   const panel=saveMarketEdit(c,next);
   const response=transferBidResponse(k,t,p,next.bids?.[id]);
   const dialog=b.closest("dialog");
   b.closest(".bid-box").outerHTML=bidView(next,t,p);
   const pending=panel?.closest(".market")?.querySelector(".tm-pending-bids");
   if(pending)pending.innerHTML=pendingBidRows(next);
   const focus=()=>dialog?.querySelector(".bid-box button:enabled")?.focus({preventScroll:true});
   if(response)FIFOSDialogs.notice(response).then(focus);
   else focus();
   return;
  }catch(err){FIFOSDialogs.notice({title:"처리할 수 없습니다",kind:"error",copy:err.message});return;}
 }
 if(b.dataset.deal&&state.page==="dashboard"){
  const c=state.career,id=b.dataset.target,k=b.dataset.deal;
  if(k==="buyer")return openClubBook(c.sales.find(x=>x.player.id===id).buyer);
  try{
   if(k==="accept"){
    const l=seasonLeagues(c).find(x=>x.id===c.leagueId);
    const o=c.market.offers[id],p=byClub(c.clubId).players.find(q=>q.id===id);
    showPlayerTransaction({player:p,team:byClub(c.clubId),destination:byClub(o.buyer),kicker:"TRANSFER OUT",moneyLabel:"이적료 수입",title:"선수 이적 승인",successTitle:"선수 이적 완료",amount:o.fee,balance:FIFOSEnhancement.ledger(c).balance+o.fee,copy:"승인하면 선수와 해당 카드는 구단을 떠납니다. 선발 명단이 필요한 경우 자동으로 조정됩니다.",successCopy:"이적이 확정되었으며 이적료가 지급되었습니다.",action:"이적 승인"},()=>{
     const next=window.FIFOSRoster.trade(c,l,id,k,seasonLeagues(c));core.update(careerStorage(),c,next);state.career=next;state.error="";state.lineupDraft=null;state.detailDraft=null;state.lineupDirty=false;readSaves();return next;
    });return;
   }
   const original=c.market?.offers?.[id];
   // Offers only alter the market ledger, not squads, budget or search results.
   const row=b.closest(".deal-line"),market=row?.closest(".market"),search=market?.querySelector(".scout");
   if(row)row.querySelectorAll("button").forEach(x=>x.disabled=true);
   b.setAttribute("aria-busy","true");b.textContent="처리 중…";
   await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
   if(state.career!==c||state.page!=="dashboard")throw Error("구단 정보가 변경되었습니다. 다시 시도하세요.");
   const l=seasonLeagues(c).find(x=>x.id===c.leagueId),p=byClub(c.clubId).players.find(q=>q.id===id);
   const next=window.FIFOSRoster.trade(c,l,id,k);
   saveCareerEdit(c,next);state.error="";
   if(search){const index=scoutIndexes.get(search);if(index?.career===c)index.career=next;}
   if(market&&row?.isConnected){
    // Patch just the negotiation section; keep every search, photo and scroll position.
    const fresh=document.createElement("template");
    fresh.innerHTML=marketPanel(next,byClub(c.clubId),!!search);
    const replacement=fresh.content.querySelector(".market");
    if(search){
     const newSearch=replacement.querySelector(".scout");
     if(newSearch){let node=search.nextSibling;while(node){const after=node.nextSibling;node.remove();node=after;}
      while(newSearch.nextSibling)market.append(newSearch.nextSibling);}
     else render();
    }else if(replacement)market.replaceWith(replacement);else market.remove();
   }else render();
   frameStatus();
   if(["5","15"].includes(k)&&original){
    const reply=next.market.offers[id],club=byClub(original.buyer),requested=Math.round(original.fee*(100+Number(k))/100),approved=!reply.counter;
    FIFOSDialogs.notice({title:approved?"상대 구단이 제안을 승인했습니다":"상대 구단이 인상 요청을 거절했습니다",kind:approved?"success":"warning",status:approved?"인상 요청 승인":"인상 요청 거절 · 역제안",copy:approved?"변경된 이적료에 동의했습니다. 선수 판매를 승인하면 이적이 확정됩니다.":"요청한 금액은 거절했지만, 상대 구단이 아래 금액을 최종 제안했습니다. 수락하거나 제안을 거절할 수 있습니다.",facts:[["상대 구단",club?.nameKo||original.buyer],["선수",p?.nameKo||p?.name||id],["기존 제안",num(original.fee)+" EP"],["인상 요청","+"+k+"% · "+num(requested)+" EP"],[approved?"승인 금액":"최종 역제안",num(reply.fee)+" EP"]],action:"확인"});
   }
   return;
  }catch(err){
   if(b.isConnected&&b.hasAttribute("aria-busy")){b.removeAttribute("aria-busy");b.textContent=k==="reject"?"거절":k==="list"?"이적 명단 등록":k==="unlist"?"등록 취소":"+"+k+"% 요청";b.closest(".deal-line")?.querySelectorAll("button").forEach(x=>x.disabled=false);}
   FIFOSDialogs.notice({title:"처리할 수 없습니다",kind:"error",copy:err.message});return;
  }
 }
 if(b.dataset.profileView){
  const layout=b.closest(".profile-layout");
  layout.dataset.view=b.dataset.profileView;
  layout.querySelectorAll("[data-profile-view]").forEach(tab=>tab.setAttribute("aria-pressed",String(tab===b)));
  b.closest("dialog").scrollTop=0;return;
 }
 if(b.dataset.action==="close-player"){b.closest("dialog.squad-dialog")?.close();return;}
 if(b.dataset.player||b.dataset.squadProfile){return openSquadPlayer(b.dataset.player||b.dataset.squadProfile,b.closest?.(".cb-dialog")||null);}
 if(state.page==="dashboard"&&["lineup","squad"].includes(state.tab)){
  if(b.dataset.squadPlacementClose){closeSquadPlacement();return;}
  if(b.dataset.squadDestination&&b.dataset.squadSource){openSquadPlacement(b.dataset.squadSource,b.dataset.squadDestination,true);return;}
  if(b.dataset.squadChoose){previewSquadMember(b.dataset.squadChoose);openSquadPlacement(b.dataset.squadChoose);return;}
  if(b.dataset.squadMove&&b.dataset.target){closeSquadPlacement();lineupEdit("squad-move",{id:b.dataset.squadMove,target:b.dataset.target});return;}
  if(b.dataset.squadUndo&&state.tab==="squad")return restoreFormation();
 }
 if(state.page==="dashboard"&&state.tab==="squad"){
  if(b.dataset.squadTools!==undefined){b.setAttribute("aria-expanded",String(b.getAttribute("aria-expanded")!=="true"));return;}
  if(b.dataset.squadSelect){previewSquadMember(b.dataset.squadSelect);return;}
  if(b.dataset.squadGroup){if(LINEUP_FILTERS.some(([k])=>k===b.dataset.squadGroup)){state.squadGroup=b.dataset.squadGroup;render();}return;}
  if(b.dataset.squadReset){state.squadFilter="all";state.squadQuery="";state.squadReady=false;render();el.querySelector?.("[data-squad-filter=all]")?.focus?.({preventScroll:true});return;}
  if(b.dataset.squadReady){state.squadReady=!state.squadReady;render();el.querySelector?.("[data-squad-ready]")?.focus?.({preventScroll:true});return;}
  if(b.dataset.squadFilter){const k=b.dataset.squadFilter;if(SQUAD_FILTERS.some(([v])=>v===k)){state.squadFilter=k;render();el.querySelector?.('[data-squad-filter="'+k+'"]')?.focus?.({preventScroll:true});}return;}
 }
 if(b.dataset.coachMove){const move=Number(b.dataset.coachMove);if(move===1||move===-1)selectCoachAt(coachIndex()+move);return;}
 if(b.dataset.coach){const index=coaches.profiles.findIndex(p=>p.id===b.dataset.coach);if(index>=0)selectCoachAt(index,true);return;}
 if(b.dataset.orbitView&&draftOrbitKind()&&["grid","rail"].includes(b.dataset.orbitView)){const kind=draftOrbitKind();draftOrbitViews[kind]=b.dataset.orbitView;resetCarouselDrag();render();el.querySelector?.('.setup-view-switch [data-orbit-view="'+draftOrbitViews[kind]+'"]')?.focus?.({preventScroll:true});return;}
 if(b.dataset.orbitMove){moveDraftOrbit(Number(b.dataset.orbitMove));return;}
 if(b.dataset.country){selectDraftOrbit("country",b.dataset.country,true);return;}
 if(b.dataset.league){selectDraftOrbit("league",b.dataset.league,true);return;}
 if(b.dataset.club){selectDraftOrbit("club",b.dataset.club,true);return;}
 if(b.dataset.bulk){
  if(b.dataset.bulk==="renew")return renewGroup(b);
  for(const x of b.closest(".desk-contract").querySelectorAll("[data-renew-id]"))x.checked=!x.closest(".ops-contract").hidden&&(b.dataset.bulk==="all"||b.dataset.bulk==="due"&&x.dataset.due==="true");
  refreshContracts(b.closest(".desk-contract"));return;
 }
 if(b.dataset.renew||b.dataset.settleContracts||b.dataset.freeAgent){
  const c=state.career,t=byClub(c.clubId);
  try{
   let next;
   if(b.dataset.renew){
    const row=b.closest(".desk-row");
    const id=b.dataset.renew,p=t.players.find(q=>q.id===id),wage=Number(row.querySelector("input").value),years=Number(row.querySelector("select").value),fee=ClubDesk.fee(wage,years);
    if(!p)throw Error("계약 대상 선수를 확인하세요.");
    const terms=ClubDesk.terms(c,p),quote=ClubDesk.estimate([{...terms,offer:wage}],years,FIFOSEnhancement.ledger(c).balance);
    if(quote.reason)throw Error(quote.reason);
    showPlayerTransaction({player:p,team:t,kicker:"CONTRACT RENEWAL",moneyLabel:"계약금 지급",title:"재계약 제안",successTitle:"재계약 완료",amount:-fee,balance:FIFOSEnhancement.ledger(c).balance-fee,facts:[["계약 기간",years+"시즌"],["계약 연봉",num(wage)+" EP / 시즌"]],copy:"계약금은 즉시 차감되고 연봉은 리그 경기마다 분할 차감됩니다.",successCopy:"재계약 기간과 연봉이 선수 계약에 반영되었습니다.",action:"계약 제안"},()=>{
     const next=ClubDesk.renew(c,t,id,years,wage);core.update(careerStorage(),c,next);state.career=next;readSaves();return next;
    });return;
   }else if(b.dataset.freeAgent){
    const id=b.dataset.freeAgent,p=c.freeAgents?.find(q=>q.id===id);
    if(!p)throw Error("계약할 수 없는 선수입니다.");
    const years=2,wage=ClubDesk.terms(c,p).demand,fee=ClubDesk.fee(wage,years);
    showPlayerTransaction({player:p,team:t,destination:t,kicker:"FREE AGENT",moneyLabel:"계약금 지급",title:"자유계약 선수 영입",successTitle:"자유계약 영입 완료",amount:-fee,balance:FIFOSEnhancement.ledger(c).balance-fee,facts:[["계약 기간",years+"시즌"],["계약 연봉",num(wage)+" EP / 시즌"]],copy:"계약금은 즉시 차감되고 연봉은 리그 경기마다 분할 차감됩니다.",successCopy:"선수단과 계약 정보에 반영되었습니다.",action:"영입 확정"},()=>{
     const next=ClubDesk.sign(c,id);core.update(careerStorage(),c,next);state.career=next;readSaves();return next;
    });return;
   }
   else{
    if(!await opsSeason(c,false)||state.career!==c)return;
    next=ClubDesk.settle(c,rawClub(c.clubId));
   }
   core.update(careerStorage(),c,next);state.career=next;readSaves();return render();
  }catch(err){FIFOSDialogs.notice({title:"처리할 수 없습니다",kind:"error",copy:err.message});return;}
 }
 if(b.dataset.officeChoice){
  const c=state.career;
  try{
   const p=byClub(c.clubId).players.find(x=>x.id===b.dataset.person);
   let next=window.FIFOSOffice.answer(c,p,b.dataset.officeChoice);next=window.FORZAPlayerEvents?.recordMeeting(c,next,byClub(c.clubId),p)||next;
   core.update(careerStorage(),c,next);state.career=next;state.error="";readSaves();
  }catch(err){state.error=err.message}
  return render();
 }
 if(b.dataset.historyBack!==undefined&&state.tab==="world"){
  const back=state.historyReturn;
  state.historyReturn=null;
  state.tab=back?.tab||"world";
  state.worldSeason=back?.season||null;
  state.worldLeague=back?.league||state.career.leagueId;
  render();
  const box=el.querySelector(".career-history");
  if(!box)return;
  box.open=true;
  const filter=box.querySelector("[data-history-filter]");
  if(filter){
   filter.value=back?.filter||"all";
   filter.dispatchEvent(new Event("change",{bubbles:true}));
  }
  const origin=box.querySelectorAll("[data-archive-season]")[back?.index];
  const target=origin&&!origin.hidden?origin:box.querySelector("summary");
  target.focus({preventScroll:true});
  target.scrollIntoView({block:"center",behavior:"instant"});
  return;
 }
 if(b.dataset.collectPrizes!==undefined)return showManagerRewards(true);
 if(b.dataset.managerAward)return equipAward(b);
 if(b.dataset.openingNight!==undefined)return openingNight(state.career);
 if(b.dataset.ceremony){
  const c=state.career,year=b.dataset.ceremony;
  if(year===c.season&&c.completedSeason)return seasonCeremony(c);
  const past=c.seasonHistory?.find(h=>h.season===year);
  if(past)seasonCeremony(c,past);
  return;
 }
 if(b.dataset.archiveSeason){
  const entry=state.career.seasonHistory?.find(x=>x.season===b.dataset.archiveSeason);if(!entry)return;
  const box=b.closest(".career-history");
  state.historyReturn={tab:state.tab,season:state.worldSeason,league:state.worldLeague,
   filter:box.querySelector("[data-history-filter]").value,index:[...box.querySelectorAll("[data-archive-season]")].indexOf(b)};
  state.worldSeason=entry.season;state.worldLeague=entry.ownLeague;state.tab="world";render();
  el.querySelector("[data-history-back]")?.focus({preventScroll:true});
  el.querySelector(".world-final")?.scrollIntoView({block:"start"});return;
 }
 if(b.dataset.finalCup&&state.tab==="world"){
  const c=state.career,w=window.FIFOSWorldSeason,h=c.season===b.dataset.finalSeason?w.complete(c,leagues):c.seasonHistory?.find(x=>x.season===b.dataset.finalSeason);
  const f=h&&w.seasonRecord(h,c.clubId)?.cups.find(x=>x.key===b.dataset.finalCup)?.final;
  if(f)crownShow(f,true,h.season);return;
 }
 if(b.dataset.europeSeason){state.europeSeason=b.dataset.europeSeason;return render()}
 if(b.dataset.worldCountry){
  const country=b.dataset.worldCountry==="all"?"":b.dataset.worldCountry;
  const panel=el.querySelector(".world-picker"),y=panel.getBoundingClientRect().top;
  const target=panel.querySelector('[data-world-league][aria-pressed="true"]')?.dataset.worldLeague;
  state.worldCountry=country;
  if(country&&!target?.startsWith(country)){
   const own=(state.career.seasonHistory||[]).find(h=>h.season===state.worldSeason)?.ownLeague||state.career.leagueId;
   state.worldLeague=own.startsWith(country)?own:seasonLeagues(state.career).find(q=>q.id.startsWith(country)).id;
  }
  render();
  const next=el.querySelector(".world-picker");
  if(next){
   window.scrollBy(0,next.getBoundingClientRect().top-y);
   next.querySelector('[data-world-country][aria-pressed="true"]')?.focus({preventScroll:true});
  }
  return;
 }
 if(b.dataset.worldLeague){
  state.worldLeague=b.dataset.worldLeague;render();
  const table=el.querySelector(".world-table");
  if(table&&table.getBoundingClientRect().top>window.innerHeight*.6)table.scrollIntoView({behavior:"instant",block:"start"});
  return;
 }
 if(b.dataset.worldSeason){state.worldCountry="";state.historyReturn=null;state.worldSeason=b.dataset.worldSeason;state.worldLeague=(state.career.seasonHistory||[]).find(h=>h.season===state.worldSeason)?.ownLeague||state.career.leagueId;return render()}
 if(b.dataset.action==="next-season"){if(state.page!=="dashboard"||!["world","overview","schedule","match"].includes(state.tab))return;try{const c=state.career;if(state.lineupDirty)throw Error("선발 명단 변경을 먼저 저장하세요.");if(nextExtra(c))throw Error("남은 대회 경기를 먼저 완료하세요.");if(!await opsSeason(c,true)||state.career!==c)return;const extra=seasonStats.archive(c,careerLeague(c));const next=core.advanceSeason(careerStorage(),c,leagues,extra);state.career=next;state.tab="overview";state.europeSeason=null;state.cupCode=null;state.cupStage=0;state.worldSeason=null;state.worldLeague=next.leagueId;state.reportRound=null;state.diaryMonth=null;state.statRound=null;state.statMode="rank";state.statClub="all";state.lineupDraft=null;state.detailDraft=null;state.lineupDirty=false;state.squadNotice="";state.error="";readSaves();render();openingNight(state.career);queueManagerRewards();return}catch(err){state.error=err.message;return render()}}
 if(b.dataset.tab){if(!CAREER_NAV.some(n=>n.tabs.includes(b.dataset.tab)))return;state.tab=b.dataset.tab;if(state.tab==="training")state.trainingSection="stats";if(state.tab!=="squad"){state.squadNotice="";state.squadReady=false;state.squadQuery="";state.squadFilter="all";}if(state.tab!=="training"){state.growthMessage="";state.growthError=false;state.growthKeepSelection=false;}if(state.tab!=="cards"){packUI.notice="";packUI.bulkMode=false;packUI.bulkIds=[];}if(state.tab==="schedule")state.diaryMonth=null;if(state.tab==="cups"){state.cupCode=null;state.cupStage=0;state.koPage=0}if(state.tab==="match")state.reportRound=null;if(!["packs","cards"].includes(state.tab)){clearTimeout(packTimer);packTimer=null;packUI.reveal=null;packUI.error="";}return render()}
 if(b.dataset.openCareer){state.tab="records";state.statMode="career";return render()}
 if(b.dataset.statMode){if(["rank","round","awards","career"].includes(b.dataset.statMode)){state.statMode=b.dataset.statMode;state.statAll=false;}return render()}
 if(b.dataset.statMetric){if(Object.hasOwn(seasonStats.METRICS,b.dataset.statMetric)){state.statMetric=b.dataset.statMetric;state.statAll=false;}return render()}
 if(b.dataset.statClub){state.statClub=b.dataset.statClub==="own"?"own":"all";state.statAll=false;return render()}
 if(b.dataset.statAll){state.statAll=!state.statAll;return render()}
 if(b.dataset.planManage){const panel=el.querySelector(".tac-selected-panel");panel.tabIndex=-1;panel.focus({preventScroll:true});panel.scrollIntoView({block:"center"});return;}
 if(b.dataset.tacSwapCancel){state.lineupSwapSource="";state.lineupCandidate="";state.error="";return render();}
 if(b.dataset.slot!==undefined&&state.page==="dashboard"&&state.tab==="lineup"){
  const i=Number(b.dataset.slot);if(!Number.isInteger(i)||i<0||i>10)return;
  const c=state.career,t=byClub(c.clubId),plan=editorPlan(c,t),id=state.lineupSwapSource;
  if(id&&id!==plan.ids[i]){if(tacticSwap(id,"start:"+i))return;state.error="이 선수는 해당 포지션으로 교체할 수 없습니다.";return render();}
  state.lineupSwapSource="";state.lineupCandidate="";state.slotIndex=i;state.error="";return render();
 }
 if(b.dataset.lineupPlayer&&state.page==="dashboard"&&state.tab==="lineup"){
  const id=state.lineupSwapSource;
  if(id&&b.dataset.dropBench&&id!==b.dataset.dropBench&&tacticSwap(id,"bench:"+b.dataset.dropBench))return;
  return selectTacticSwap(b.dataset.lineupPlayer);
 }
 if(b.dataset.lineupFilter&&state.tab==="lineup"){if(LINEUP_FILTERS.some(([k])=>k===b.dataset.lineupFilter)){state.lineupFilter=b.dataset.lineupFilter;render();el.querySelector?.('[data-lineup-filter="'+state.lineupFilter+'"]')?.focus?.({preventScroll:true});}return;}
 if(b.dataset.action==="counter-tactic"&&state.career){try{const p=details.counterPreset();persistTeam({tactic:p.tactic,detailTactics:details.withOrders(p.detail,detailPlan(state.career))});state.tactic=p.tactic;}catch(e){state.error=e.message}return render()}
 if(b.dataset.kicker&&state.tab==="lineup"&&state.career){
  const s=state.career,key=b.dataset.kicker,id=b.dataset.kickerId;
  try{
   const plan=editorPlan(s,byClub(s.clubId));
   if(!Object.hasOwn(kickerLabels,key)||(id&&!plan.ids.slice(1).includes(id)))throw Error("선발 필드 선수를 선택하세요.");
   persistTeam({lineup:plan,setPieceTakers:{...s.setPieceTakers,[key]:id}});
  }catch(err){state.error=err.message}
  render();el.querySelector(".fe-kickers")?.scrollIntoView({block:"nearest"});return;
 }
 if(b.dataset.detail&&state.career){try{const key=b.dataset.detail;if(!Object.hasOwn(details.GROUPS,key))throw Error("전술 항목 오류");persistTeam({detailTactics:details.normalize({...detailPlan(state.career),[key]:b.dataset.value})})}catch(err){state.error=err.message}return render()}
 if(b.dataset.restoreFormation)return restoreFormation();
 if(b.dataset.formation)return lineupEdit("formation",b.dataset.formation);
 if(b.dataset.role)return lineupEdit("role",b.dataset.role);
 if(b.dataset.pick)return lineupEdit("pick",b.dataset.pick);
 if(b.dataset.bench)return lineupEdit("bench",b.dataset.bench);
 if(b.dataset.oppId&&state.career&&state.tab==="match"){
  try{const s=state.career,f=nextExtra(s)||s.fixtures.find(x=>x.round===s.round&&[x.home,x.away].includes(s.clubId)),team=f&&byClub(f.home===s.clubId?f.away:f.home);if(!team?.players.some(p=>p.id===b.dataset.oppId)||state.lineupDirty)return;persistTeam({detailTactics:details.toggleOrder(detailPlan(s),b.dataset.oppId,b.dataset.oppKey)});}catch(e){state.error=e.message}render();const node=el.querySelector(".opposition-orders");if(node)node.open=true;return;
 }
 if(b.dataset.matchupPreset&&state.career){try{const preset=details.PRESETS[b.dataset.matchupPreset];if(!preset||state.lineupDirty)return;persistTeam({tactic:preset.tactic,detailTactics:details.withOrders(preset.detail,detailPlan(state.career))});state.tactic=preset.tactic;}catch(e){state.error=e.message}return render()}
 if(b.dataset.tactic&&match.TACTICS[b.dataset.tactic]){try{persistTeam({tactic:b.dataset.tactic});state.tactic=b.dataset.tactic}catch(e){state.error=e.message}return render()}
 if(b.dataset.report){state.reportRound=Number(b.dataset.report);state.tab="match";return render()}
 if(b.dataset.diaryView){state.diaryView=b.dataset.diaryView;return render()}
 if(b.dataset.europeView){state.europeView=b.dataset.europeView;return render()}
 if(b.dataset.month){state.diaryMonth=b.dataset.month;return render()}
 if(b.dataset.pens){const [r,id]=b.dataset.pens.split(":");const stage=crown(state.career)?.rounds[Number(r)-1],f=stage?.fixtures.find(g=>g.id===id);if(f)return crownShow({...f,cup:stage.label});return}
 if(b.dataset.trophy)return crownShow(crown(state.career)?.rounds.at(-1)?.fixtures[0],true);
 if(b.dataset.preview){const [key,i,page]=b.dataset.preview.split(":");state.previewKey=key;state.previewIndex=+i;state.previewPage=+page;render();return el.querySelector?.("#preview-"+key)?.scrollIntoView?.({block:"start"})}
 if(b.dataset.koPage!==undefined){state.koPage=Number(b.dataset.koPage);render();return el.querySelector?.(".ko-tree")?.scrollIntoView?.({block:"start"})}
 if(b.dataset.cupStage){state.koPage=0;state.cupStage=Number(b.dataset.cupStage);state.cupCode=state.career.leagueId.slice(0,3);state.tab="cups";return render()}
 if(b.dataset.drill){state.drill=b.dataset.drill;return render()}
 if(b.dataset.cup){state.cupCode=b.dataset.cup;return render()}
 const label=careerLoadLabel(b);
 if(label&&window.requestAnimationFrame&&window.HTMLDialogElement?.prototype.showModal)return loadCareerScreen(b,label);
 const result=finishGameAction(b);
 focusCareerStep(b);
 return result;
});
function finishGameAction(b){
 if(b.dataset.save){const saved=saves.find(s=>s.id===b.dataset.save),l=saved&&seasonLeagues(saved).find(x=>x.id===saved?.leagueId);if(!saved||!l?.ready||!l.teams.some(t=>t.id===saved.clubId)){state.error="현재 구단 데이터로 불러올 수 없습니다.";return render()}state.career=saved;state.europeSeason=null;state.worldSeason=null;state.worldLeague=null;state.squadNotice="";resetPackUI();state.squadFilter="all";state.squadQuery="";state.squadReady=false;state.squadGroup="all";state.squadSelected="";state.lineupCandidate="";state.lineupFilter="all";state.lineupAdvanced=false;state.lineupDraft=null;state.detailDraft=null;state.lineupDirty=false;state.slotIndex=5;state.tactic=match.TACTICS[saved.tactic]?saved.tactic:"balanced";state.reportRound=null;state.statMode="rank";state.statMetric="goals";state.statClub="all";state.statAll=false;state.statRound=null;state.page="dashboard";state.tab="overview";render();queueManagerRewards();return}
 switch(b.dataset.action){
 case "launch":if(state.page==="saves"){state.page="launch";readSaves();render();(el.querySelector('[data-action="saves"]:enabled')||el.querySelector('[data-action="new"]:enabled'))?.focus({preventScroll:true});return;}if(state.lineupDirty){state.tab="lineup";state.error="변경한 전술과 명단을 저장하거나 취소하세요.";break}state.page="launch";readSaves();break;
 case "lineup-tab":state.tab="lineup";break;
 case "auto-lineup":return lineupEdit("auto");
 case "reset-details":try{persistTeam({detailTactics:details.normalize()})}catch(e){state.error=e.message}break;
 case "toggle-tactics":state.lineupAdvanced=!state.lineupAdvanced;break;
 case "reset-lineup":state.squadNotice="";state.lineupDraft=null;state.detailDraft=null;state.lineupDirty=false;state.slotIndex=5;state.lineupCandidate="";break;
 case "save-lineup":try{state.squadNotice="";const prev=state.career,t=byClub(prev.clubId),plan=lineup.validate(discipline.eligible(t,prev.discipline),editorPlan(prev,t)),next={...prev,lineup:plan,detailTactics:details.normalize(detailPlan(prev))};core.update(careerStorage(),prev,next);state.career=next;state.lineupDraft=null;state.detailDraft=null;state.lineupDirty=false;readSaves()}catch(err){state.error=err.message||"명단 저장 실패"}break;
 case "match-tab":state.tab="match";state.reportRound=null;break;
 case "simulate":return requestMatch();
 case "quick-sim":return requestMatch(true);
 case "new":if(saves.length>=3){state.error="커리어는 최대 3개입니다.";return render();}Object.keys(draftOrbitViews).forEach(k=>draftOrbitViews[k]="grid");lastWizardPreviewKey="";resetCarouselDrag();coachSwipeAt=0;state.page="wizard";state.step=0;state.manager="";state.coachId="";state.coachSet=1;state.country=firstCareerRestricted()?"ENG":"";state.league=firstCareerRestricted()?"ENG3":"";state.club="";break;
 case "saves":readSaves();state.page="saves";break;
 case "back":state.step=firstCareerRestricted()&&state.step===4?1:Math.max(0,state.step-1);break;
 case "next":if(state.step===0&&!validManagerName(state.manager)||state.step===1&&(!coaches.byId(state.coachId)||!validManagerName(state.manager))||state.step===2&&(!state.country||!leagues.some(l=>l.id.startsWith(state.country)&&canStartLeague(l)))||state.step===3&&!canStartLeague(currentLeague())||state.step===4&&(!canStartLeague(currentLeague())||!byClub(state.club)))return;if(state.step===0)state.manager=state.manager.trim();if(state.step===1&&firstCareerRestricted()){state.country="ENG";state.league="ENG3";state.club="";if(!canStartLeague(currentLeague())){state.error="잉글랜드 3부 리그를 불러올 수 없습니다. 잠시 후 다시 시도하세요.";return render();}state.step=4;}else state.step=Math.min(5,state.step+1);break;
 case "start":if(state.page!=="wizard"||state.step!==5)return;try{if(saves.length>=3)throw Error("커리어는 최대 3개입니다.");if(!canStartLeague(currentLeague()))throw Error(firstCareerRestricted()?"첫 커리어는 잉글랜드 3부 리그에서 시작합니다.":"현재 준비된 리그를 선택하세요.");if(!currentLeague()?.teams.some(t=>t.id===state.club))throw Error("부임할 구단을 선택하세요.");if(!validManagerName(state.manager))throw Error(core.managerNameError(state.manager));if(!coaches.byId(state.coachId))throw Error("감독 프로필을 선택하세요.");const id=globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2),s={...core.createCareer(state.manager,currentLeague(),state.club,id),managerProfileId:state.coachId,welcomeTour:{version:2,step:0},};core.write(careerStorage(),s);if(accountMode==="local"){try{localStorage.setItem("forza.firstCareerCreated","1")}catch{}}state.career=s;resetPackUI();state.squadFilter="all";state.squadQuery="";state.squadReady=false;state.squadGroup="all";state.squadSelected="";state.lineupCandidate="";state.lineupFilter="all";state.lineupAdvanced=false;state.lineupDraft=null;state.detailDraft=null;state.lineupDirty=false;state.slotIndex=5;state.tactic="balanced";state.reportRound=null;state.statMode="rank";state.statMetric="goals";state.statClub="all";state.statAll=false;state.statRound=null;state.page="dashboard";state.tab="overview";pendingAppointmentEntry={clubId:s.clubId,careerId:s.id};readSaves()}catch(err){state.error=err.message||"저장 실패"}break;
 default:return;
 }render();
}
function focusCareerStep(b){
 if(b.dataset.save||["new","back","next","launch","start"].includes(b.dataset.action)){window.scrollTo?.({top:0,behavior:"instant"});const heading=el.querySelector?.(state.page==="dashboard"?".hub-greeting h1, .club-hero h2":state.page==="wizard"&&state.step===0?"#manager":"#onboarding-title");if(heading){if(state.page==="dashboard")heading.setAttribute("tabindex","-1");heading.focus?.({preventScroll:true});}}
}
"use strict";
// Fictional milestones for the second division's original short-form profiles.
const clubStories=[
"1903 조선소 교대조가 부두 옆 훈련장 조성|1962 폐선의 뱃종을 홈 개막전 종으로 채택|2008 항만 청소년 압박 훈련반 개설",
"1911 강 양안의 제철소 팀 통합|1955 강변 침수 이후 주민 모금으로 구장 복구|2011 지역 학교와 수비수 육성반 창설",
"1922 해변 상점들이 여름 초청전 개최|1961 관광 비수기 주민 시즌권 도입|2018 해안 산책로에 구단 사진전 개막",
"1907 방직공장 간 토요 리그 주관|1949 직조공이 만든 첫 대형 응원기 공개|2004 옛 공장 건물에 유소년 실내 구장 개관",
"1912 면직공 자녀를 위한 주니어팀 창설|1967 지역 졸업생 대상 공개 선발전 도입|2015 아카데미 출신 선수 멘토단 출범",
"1901 공장 대항 겨울 대회 출범|1958 폐공장 부지에 체력 훈련장 개장|2009 공격수와 수비수 합동 공중볼 교실 개설",
"1919 양조장 마당에서 첫 후원 바자회 개최|1972 상점 연합이 원정 버스 운영 시작|2014 경기일 전통시장 재개장",
"1933 운하 창고 노동자 대표팀과 합병|1968 창고 지붕을 활용한 관람석 준공|2016 수변 훈련장 야간 조명 설치",
"1910 도공들이 수제 기념 타일 제작|1964 홈 관중석 입구에 도자 벽화 완성|2017 지역 공방과 시즌 최우수 선수상 제작",
"1904 금속 장인들이 첫 철제 관람석 건립|1952 상인회 후원으로 상설 선수단 운영|2012 옛 철공소에 구단 기록관 개관",
"1928 가죽 장인들이 선수단 축구화 공동 제작|1966 수제 공을 내건 소년 대회 개최|2019 공방 골목에 원정 팬 안내소 설치",
"1902 연합 구단 공통 유니폼 도입|1956 지역 생활체육 결승전 개최지로 선정|2010 주민 체육회와 주말 축구학교 설립",
"1921 강변 부두와 역을 잇는 원정 응원단 발족|1963 철도 부지에 보조구장 확보|2013 유소년 수상 안전 교육 시작",
"1913 철도 정비창 대항전 개최|1959 정비공들이 경기장 시계탑 복원|2018 옛 역사를 활용한 팬 전시관 개관",
"1919 시장 휴장일에 첫 청년 대회 개최|1970 시장 상인회 원정비 지원 기금 조성|2012 역습 전담 코치 선임",
"1906 모자 공방이 구단색 응원 모자 제작|1951 공장 대항전 결승을 홈구장에 유치|2016 창단 기념 모자 행진 부활",
"1926 학생 대표팀과 정기 교류전 시작|1969 대학 운동장 공동 사용 협약|2013 볼 컨트롤 전문 아카데미 개관",
"1938 철도 창고에 겨울 연습장 마련|1975 청년 체육회와 주니어 리그 창설|2015 옛 화물 승강장에 팬 광장 조성",
"1912 선박 수리공들이 강변 스탠드 건설|1960 조선소 초청 공격 축구 대회 개최|2007 지역 공격수 장학금 신설",
"1939 주민 회비로 전용 연습장 매입|1971 상근 코칭스태프 도입|2017 주민 총회에서 서포터 대표 선출",
"1921 학생부와 성인부 분리 운영|1965 상인회와 축구 장학생 첫 선발|2014 학교 순회 코치단 발족",
"1932 해안 마을 초청전 출범|1974 방풍 시설을 갖춘 훈련장 완공|2016 측면 선수 여름 캠프 개설",
"1905 양모 공장 연합 응원단 창설|1957 지역 방직소가 구단 머플러 첫 생산|2011 직조 역사관에 구단 전시실 개관",
"1930 석공들이 홈구장 진입 계단 완공|1962 철도 동호회와 첫 원정 열차 운영|2019 석재 관문에 창단 선수 명판 설치"
];
const derbyArchive=new Map();
function registerDerbies(raw){
 for(const league of raw)for(const d of league.rivalries||[])derbyArchive.set(d.id,d);
}
// Fictional local milestones, keyed by stable club ID.
const localEvents={"FRA2-A": [1950, "하역반 교대 시간에 맞춰 훈련을 두 차례 편성"],
"FRA2-B": [1967, "종탑과 성벽을 잇는 홈 행진 시작"],
"FRA2-C": [1984, "수로 관리인들이 잔디 배수로 정비"],
"FRA2-D": [1957, "다리 양편 주민을 위한 정기전 창설"],
"FRA2-E": [1974, "포도 수확기 자선 경기 개최"],
"FRA2-F": [1991, "언덕 위 자연 관람석 정비"],
"FRA2-G": [1964, "공장 정비공들이 연습장 조명 설치"],
"FRA2-H": [1981, "강변 정원에 팬 기념수 식재"],
"FRA2-I": [1954, "돛 제작소가 주황색 응원막 기증"],
"FRA2-J": [1971, "갈대 습지 보전 경기 개최"],
"FRA2-K": [1988, "화산석으로 구단 기념벽 축조"],
"FRA2-L": [1961, "철교 기술자들이 보조 관중석 설계"],
"FRA2-M": [1978, "유리 장인들이 회관 채광창 제작"],
"FRA2-N": [1951, "백악 언덕에 크로스컨트리 훈련장 조성"],
"FRA2-O": [1968, "론강 아치교 도보 응원단 출범"],
"FRA2-P": [1985, "선착장에서 원정 환영식 개최"],
"FRA2-Q": [1958, "망루까지 오르는 여름 합숙 도입"],
"FRA2-R": [1975, "산악 마을 순회 코칭 시작"],
"GER1-A": [1978, "이자르강 공방과 대학팀의 동계 교류전 개최"],
"GER1-B": [1951, "항만 크레인 기사들이 야간 응원단 결성"],
"GER1-C": [1969, "성벽 아래 강변 훈련장 개방"],
"GER1-D": [1985, "제강소 장인들이 우승 기념 왕관 제작"],
"GER1-E": [1958, "쌍탑 광장에서 회원 총회 개최"],
"GER1-F": [1975, "강변 조정 클럽과 합동 체력 훈련 시작"],
"GER1-G": [1992, "기계공들이 도시문 모양 선수 입구 제작"],
"GER1-H": [1965, "등대 관리인 가족 초청전 개최"],
"GER1-I": [1982, "교량 개통 기념 시민 대회 유치"],
"GER1-J": [1955, "인쇄공들이 보리수 문양 연감 창간"],
"GER1-K": [1972, "호숫가에서 여름 골키퍼 캠프 개최"],
"GER1-L": [1989, "숲길 지구력 훈련반 개설"],
"GER1-M": [1962, "갱도 입구에 광부 선수 기념판 설치"],
"GER1-N": [1979, "두 강 사이 학교 대항전 창설"],
"GER1-O": [1952, "성벽 복원 자선 경기 개최"],
"GER1-P": [1969, "산악 구조대와 선수 응급처치 강습 시작"],
"GER1-Q": [1986, "광부 등불을 드는 개막 행렬 시작"],
"GER1-R": [1959, "범선 동호회와 해풍 적응 훈련 도입"],
"ENG1-A": [1962, "금속공들이 만든 황동 시즌권 발행"],
"ENG1-B": [1979, "부두 선원 가족을 위한 토요 관람석 개방"],
"ENG1-C": [1952, "항구 언덕에 원정 팬 숙소 마련"],
"ENG1-D": [1969, "방직소별 응원단을 단일 서포터회로 통합"],
"ENG1-E": [1986, "농산물 시장 광장에서 공개 선수 선발전 개최"],
"ENG1-F": [1959, "구역별 학교 대표팀 초청전 창설"],
"ENG1-G": [1976, "공장 야간 근무자를 위한 저녁 경기 도입"],
"ENG1-H": [1993, "강변 다리에서 출발하는 홈 응원 행진 시작"],
"ENG1-I": [1966, "제강소에서 기증한 철골로 지붕 보강"],
"ENG1-J": [1983, "숲길 달리기를 동계 훈련에 도입"],
"ENG1-K": [1956, "해양학교와 해변 체력 캠프 개최"],
"ENG1-L": [1973, "해안 산책로에 경기 안내소 개설"],
"ENG1-M": [1990, "조선소 견습공 대상 축구학교 운영"],
"ENG1-N": [1963, "철도 정비창에서 원정 응원 열차 편성"],
"ENG1-O": [1980, "대학 동아리와 전술 연구회 발족"],
"ENG1-P": [1953, "군항 가족을 위한 친선 경기 개최"],
"ENG1-Q": [1970, "동네 공원마다 순회 축구 교실 개설"],
"ENG1-R": [1987, "자전거 공방 후원으로 원정 자전거단 창설"],
"ENG1-S": [1960, "지역 상인들이 수익금을 모아 선수 재활실 마련"],
"ENG1-T": [1977, "어시장 개장에 맞춘 새벽 훈련반 운영"],
"ITA2-A": [1954, "도라강 기술학교에 실습형 축구부 개설"],
"ITA2-B": [1971, "제철공들이 강변 훈련장 울타리 설치"],
"ITA2-C": [1988, "왕립공원 인근에서 어린이 축구제 개최"],
"ITA2-D": [1961, "호수 범선 조합과 여름 캠프 운영"],
"ITA2-E": [1978, "현악기 장인들이 홈 개막 연주회 개최"],
"ITA2-F": [1951, "공장 기사들이 금빛 명예 방패 제작"],
"ITA2-G": [1968, "네 잎 클로버 어린이 회원단 창설"],
"ITA2-H": [1985, "성문 앞에 푸른 별 응원 광장 개설"],
"ITA2-I": [1958, "회랑에 역대 주장 사진 전시"],
"ITA2-J": [1975, "언덕길 구단 기념 기둥 설치"],
"ITA2-K": [1992, "항구 맞바람에 대비한 크로스 훈련 도입"],
"ITA2-L": [1965, "선박 정비소가 이동식 훈련 장비 제작"],
"ITA2-M": [1982, "등대 옆 해변에서 골키퍼 교실 개최"],
"ITA2-N": [1955, "언덕 응원석에 그리핀 벽화 제작"],
"ITA2-O": [1972, "강철 노동자 가족 리그 출범"],
"ITA2-P": [1989, "돛 천으로 파란 응원막 제작"],
"FRA1-A": [1990, "센강 인쇄소가 첫 전술 해설지 발행"],
"FRA1-B": [1963, "범선 조합과 항구 소년 대회 개최"],
"FRA1-C": [1980, "두 강변 방직공 팀의 통합 축제 개최"],
"FRA1-D": [1953, "종탑 광장에 직조 응원기 전시"],
"FRA1-E": [1970, "지붕 장인들이 홈 관중석 차양 설치"],
"FRA1-F": [1987, "벽돌공 조합이 구단 회관 건립"],
"FRA1-G": [1960, "라인강 양안 청소년 교류전 출범"],
"FRA1-H": [1977, "해안 곶에 선수 휴양소 개설"],
"FRA1-I": [1950, "산악 성채 계단 훈련 도입"],
"FRA1-J": [1967, "강 굽이 선착장에 팬 전용 배편 개설"],
"FRA1-K": [1984, "브르타뉴어 응원가 경연 개최"],
"FRA1-L": [1957, "대장장이들이 직접 만든 컵 트로피 기증"],
"FRA1-M": [1974, "정원 축제에 어린이 미니 구장 개설"],
"FRA1-N": [1991, "저장고 아치를 활용한 팬 전시실 개관"],
"FRA1-O": [1964, "어부 가족 초청 해변 경기 개최"],
"FRA1-P": [1981, "광산 철탑 아래 야간 훈련장 개설"],
"FRA1-Q": [1954, "강변 은공예가들이 기념 메달 제작"],
"FRA1-R": [1971, "바위 해안 원정길 사진전 개최"],
"ITA1-A": [1974, "운하 수상택시로 팬 원정단 운송"],
"ITA1-B": [1991, "기계 공방이 첫 회전식 출입문 제작"],
"ITA1-C": [1964, "강변 광장에 독수리 응원기 게양"],
"ITA1-D": [1981, "성벽 아래 늑대 응원단 결성"],
"ITA1-E": [1954, "다리 건너 상인들과 장학 경기 개최"],
"ITA1-F": [1971, "화산 기슭 마을 순회전 개최"],
"ITA1-G": [1988, "돌다리에 백합 문양 구단기 게양"],
"ITA1-H": [1961, "등대 부두에서 선원 가족 축제 개최"],
"ITA1-I": [1978, "회랑에 축구 전문 작은 도서관 개설"],
"ITA1-J": [1951, "성벽 광장에서 수비수 공개 훈련 개최"],
"ITA1-K": [1968, "강변 둔치에 미니 구장 조성"],
"ITA1-L": [1985, "석호의 섬들을 잇는 소년 대회 개최"],
"ITA1-M": [1958, "수로변 궁정 광장에 구단 자료 전시"],
"ITA1-N": [1975, "동문 항만에 단체 응원선 취항"],
"ITA1-O": [1992, "감귤 농가 후원 원정 장학금 조성"],
"ITA1-P": [1965, "해안 탑까지 이어지는 모래 훈련 도입"],
"ITA1-Q": [1982, "평야 농촌 학교에 이동식 골대 보급"],
"ITA1-R": [1955, "석공들이 빛 반사 표지석 제작"],
"ITA1-S": [1972, "강둑에 시민 관람 테라스 조성"],
"ITA1-T": [1989, "절벽길을 잇는 원정 팬 셔틀 도입"],
"ENG4-A": [1966, "온천수 재활 프로그램 도입"],
"ENG4-B": [1983, "곡물 창고를 실내 훈련장으로 개조"],
"ENG4-C": [1956, "개울가 삼나무 쉼터 조성"],
"ENG4-D": [1973, "귀소비둘기로 원정 결과를 전한 기록 전시"],
"ENG4-E": [1990, "바닷바람을 막는 석벽 관람석 완공"],
"ENG4-F": [1963, "강변 산책길에 구단 표지석 설치"],
"ENG4-G": [1980, "종탑 타종과 함께 홈 개막 행사 시작"],
"ENG4-H": [1953, "목공 조합이 언덕 관람대 제작"],
"ENG4-I": [1970, "지역 작가들이 경기 수필집 발간"],
"ENG4-J": [1987, "홈 응원단의 언덕 숲 가꾸기 시작"],
"ENG4-K": [1960, "항만 성벽 아래 첫 팬 광장 조성"],
"ENG4-L": [1977, "호수 유람선을 이용한 단체 응원 시작"],
"ENG4-M": [1950, "방직공장 자녀를 위한 강변 축구 교실 개설"],
"ENG4-N": [1967, "교량 개통을 기념한 양안 친선전 개최"],
"ENG4-O": [1985, "기계공들이 참나무 소재 선수 벤치 제작"],
"ENG4-P": [1957, "계곡 오솔길을 동계 훈련 코스로 정비"],
"ENG4-Q": [1974, "습지 보호 기금 마련 친선전 개최"],
"ENG4-R": [1991, "정원사들이 선수 입장로에 장미 아치 조성"],
"GER2-A": [1950, "조선소 폐목재로 첫 응원단 단상 제작"],
"GER2-B": [1967, "성문 부두에 선수단 환영 깃발 설치"],
"GER2-C": [1984, "성탑 시계 수리공들이 경기 시계 제작"],
"GER2-D": [1957, "소금길을 따라가는 동계 훈련 도입"],
"GER2-E": [1974, "공장 아치 아래 실내 패스 훈련장 개설"],
"GER2-F": [1991, "지역 목공소가 성문형 매표소 제작"],
"GER2-G": [1964, "강변 도서관에 구단 기록실 개관"],
"GER2-H": [1981, "철도 노조 후원 원정 열차 운행"],
"GER2-I": [1954, "직조공들이 숲 문양 목도리 제작"],
"GER2-J": [1971, "운하를 따라 별빛 응원 행진 시작"],
"GER2-K": [1988, "대장간 조합이 철제 골대 기증"],
"GER2-L": [1961, "망루 아래 강변 응원석 조성"],
"GER2-M": [1978, "온천 시설과 부상 선수 회복반 운영"],
"GER2-N": [1951, "포도밭 언덕에서 유소년 합숙 시작"],
"GER2-O": [1968, "인쇄공들이 첫 회원 명부 제작"],
"GER2-P": [1985, "돌다리 양안 유소년 정기전 창설"],
"GER2-Q": [1958, "기계공들이 수동 전광판 설치"],
"GER2-R": [1975, "전나무 숲에 산악 훈련소 개설"],
"ESP1-A": [1978, "강변 학교 교사들이 경기 읽기 교재 발간"],
"ESP1-B": [1951, "대장간 견습생의 고원 리그 창설"],
"ESP1-C": [1968, "해안 소년단 별 모양 배지 도입"],
"ESP1-D": [1985, "성벽 아래 강변 관중석 증축"],
"ESP1-E": [1958, "오렌지 농가 후원 탑 광장 축제 개최"],
"ESP1-F": [1975, "개화기 강변 초청전 시작"],
"ESP1-G": [1992, "도공들이 교량 문양 타일 벽화 제작"],
"ESP1-H": [1965, "석공과 철공이 합동으로 선수 터널 건설"],
"ESP1-I": [1982, "해안 언덕에 별빛 야간 구장 조성"],
"ESP1-J": [1955, "어선 선주들이 안개 경보 장치 기증"],
"ESP1-K": [1972, "대서양 등대길 팬 행진 시작"],
"ESP1-L": [1989, "에브로강 양안 청소년 교류전 개최"],
"ESP1-M": [1962, "해변 꽃 축제에 선수단 참여"],
"ESP1-N": [1979, "요새 광장에서 수비 전술 강습 개최"],
"ESP1-O": [1952, "강둑 돌계단에 회원 이름 각인"],
"ESP1-P": [1969, "황소 문양 깃발을 든 성벽 행진 출범"],
"ESP1-Q": [1986, "대서양 섬마을 합동 캠프 개최"],
"ESP1-R": [1959, "석류 농가와 유소년 급식 협약 체결"],
"ESP1-S": [1976, "붉은 탑에서 출발하는 응원 행렬 시작"],
"ESP1-T": [1993, "산악 마을에 겨울 훈련 장비 보급"],
"ENG3-A": [1970, "주조소가 만든 망치 모양 주장패 수여"],
"ENG3-B": [1987, "황야를 가로지르는 응원 도보 행사 시작"],
"ENG3-C": [1960, "성문 앞 광장에서 시즌 출정식 개최"],
"ENG3-D": [1977, "폐기관차 바퀴를 홈 관중석 입구에 설치"],
"ENG3-E": [1950, "느릅나무 아래 첫 시즌권 창구 개설"],
"ENG3-F": [1967, "시장 인쇄공들이 주말 경기 소식지 창간"],
"ENG3-G": [1984, "귀항 어선을 맞아 부두 친선전 개최"],
"ENG3-H": [1957, "방적공들이 직접 짠 첫 대형 응원기 공개"],
"ENG3-I": [1974, "해안 아치를 잇는 유소년 달리기 대회 개최"],
"ENG3-J": [1991, "폐광 수레를 개조한 이동 매표소 운영"],
"ENG3-K": [1965, "직조공 가족을 위한 언덕 관람석 조성"],
"ENG3-L": [1981, "수확철 마을 대항전 결승 유치"],
"ENG3-M": [1954, "증기선 선원과 수변 자선 경기 개최"],
"ENG3-N": [1971, "국경 양쪽 마을을 잇는 원정단 결성"],
"ENG3-O": [1988, "면직공 조합이 첫 원정 유니폼 제작"],
"ENG3-P": [1961, "수문 관리소에 팬클럽 회관 개설"],
"ENG3-Q": [1978, "채석공들이 관중석 돌계단 축조"],
"ENG3-R": [1951, "강 굽이에 까마귀 깃발을 단 응원대 설치"],
"ESP2-A": [1954, "기계공들이 참나무 선수 벤치 제작"],
"ESP2-B": [1971, "야간 학교와 축구 도서관 개설"],
"ESP2-C": [1988, "파도 피해를 입은 성벽 복구 모금전 개최"],
"ESP2-D": [1961, "직조공들이 방패 문양 깃발 제작"],
"ESP2-E": [1978, "도공과 석공의 합동 기념벽 완공"],
"ESP2-F": [1951, "야자수 길에 어린이 팬 구역 마련"],
"ESP2-G": [1968, "농업 학교와 강변 잔디 실습장 운영"],
"ESP2-H": [1985, "염전 노동자 가족 초청전 개최"],
"ESP2-I": [1958, "등대 관리소까지 달리는 체력 시험 도입"],
"ESP2-J": [1975, "하얀 회랑에 구단 정원 조성"],
"ESP2-K": [1992, "만을 가로지르는 응원 범선단 결성"],
"ESP2-L": [1965, "광산 마을과 강변 학교의 정기전 개최"],
"ESP2-M": [1982, "철강 노동자와 선원들의 자선 경기 개최"],
"ESP2-N": [1955, "암벽 등반가와 하체 강화 훈련 도입"],
"ESP2-O": [1972, "돛 제작소에서 관중석 차양 기증"],
"ESP2-P": [1989, "북문 강변에 원정단 집결지 마련"],
"ESP2-Q": [1962, "돌사자상 앞에서 주장 완장 전달식 시작"],
"ESP2-R": [1979, "석조 회랑에 축구 연감 보관소 개설"],
"ESP2-S": [1952, "포도 수확철 계곡 마을 순회전 시작"],
"ESP2-T": [1969, "대장간 장인들이 계곡 구장 난간 설치"],
"ESP2-U": [1986, "화산 정상 일출 산행을 시즌 개막 행사로 채택"],
"ESP2-V": [1959, "풍차 마을 어린이 대회 출범"]};
function clubChronicle(t,s){
 const items=[...(t.history?.timeline||[])];
 const local=localEvents[t.id];
 if(local){
  items.push({year:local[0],event:local[1]});
  const motif=t.crestPlan?.motifKo;
  if(motif){
   const year=t.foundedYear+Math.min(25,Math.max(4,(t.stadium?.openedYear||t.foundedYear+10)-t.foundedYear+2));
   items.push({year,event:"구단 상징 채택",detail:"회원들이 선정한 문양은 ‘"+motif+"’. 이후 구단기와 선수단 배지에 함께 사용했다."});
  }
 }
 if(!items.length&&t.foundedYear)items.push({year:t.foundedYear,event:t.nameKo+" 창단"});
 if(t.id.startsWith("ENG2-"))for(const line of clubStories[t.id.slice(-1).charCodeAt(0)-65]?.split("|")||[])items.push({year:+line.slice(0,4),event:line.slice(5)});
 for(const ref of t.rivalries||[]){
  const d=derbyArchive.get(ref.rivalryId),other=byClub(ref.opponentTeamId);
  if(d?.sinceYear>=t.foundedYear&&d.sinceYear>=other?.foundedYear&&d.historyKo)items.push({year:d.sinceYear,event:(d.nameKo||d.name)+" · "+other.nameKo,detail:d.historyKo});
 }
 const division=seasonLeagues(s).find(l=>l.teams.some(x=>x.id===t.id));
 const fixtures=(division?window.FIFOSWorldSeason.fixtures(s,division):s.fixtures).filter(f=>f.home===t.id||f.away===t.id).sort((a,b)=>a.round-b.round);
 const played=fixtures.filter(match.played),next=fixtures.find(f=>!match.played(f));
 const opponent=f=>f.home===t.id?f.away:f.home;
 const score=f=>f.home===t.id?[f.homeGoals,f.awayGoals]:[f.awayGoals,f.homeGoals];
 const win=played.find(f=>score(f)[0]>score(f)[1]);
 const mark=win||played[0];
 const row=division?window.FIFOSWorldSeason.table(s,division).find(x=>x.id===t.id):null;
 const stats=!row?[]:[["순위",row.p?row.rank+"위":"—"],["승점",row.points],["경기",row.p],["승",row.w],["무",row.d],["패",row.l],["득실",(row.gd>0?"+":"")+row.gd]];
 const form=played.slice(-5).map(f=>{const [a,b]=score(f);return '<span title="'+esc(byClub(opponent(f))?.nameKo)+'" class="form-'+(a>b?'w':a<b?'l':'d')+'">'+(a>b?'승':a<b?'패':'무')+' '+a+'–'+b+'</span>'}).join("");
 const season=!row?'<div class="cb-line">타 리그 구단 · 리그 성적 미집계</div>':'<div class="cb-stats">'+stats.map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join("")+'</div><div class="cb-line"><strong>최근 5경기</strong><div>'+(form||'시즌 개막 전')+'</div></div><div class="cb-line"><strong>다음 경기</strong>'+(next?'<span>'+next.round+'R · '+(next.home===t.id?'홈':'원정')+'</span>'+clubLabel(opponent(next)):'시즌 종료')+'</div>';
 const history='<p>'+esc(t.history?.summary||"")+'</p><div class="club-history">'+items.sort((a,b)=>a.year-b.year).map(x=>'<div><b>'+esc(x.year)+'</b><span>'+esc(x.event)+(x.detail?'<small>'+esc(x.detail)+'</small>':'')+'</span></div>').join("")+(mark?'<div><b>'+esc(s.season)+'</b><span>'+(win?'시즌 첫 승':'시즌 첫 경기')+' · '+mark.round+'R '+esc(byClub(opponent(mark))?.nameKo)+'전 '+score(mark).join('–')+'</span></div>':'')+'</div>';
 return {season,history};
}
function marketWatchButton(t,p,on){
 return '<button type="button" class="tm-watch" data-market-shortlist="'+esc(p.id)+'" data-market-team="'+esc(t.id)+'" aria-pressed="'+on+'" aria-label="'+esc((p.nameKo||p.name)+" 관심 선수 "+(on?"해제":"등록"))+'">'+(on?"관심 해제":"관심 등록")+'</button>';
}
function toggleMarketShortlist(b){
 const c=state.career,t=marketTeam(b.dataset.marketTeam),id=b.dataset.marketShortlist;
 try{
  const next=window.FIFOSDevelopment.shortlist(c,t,id);
  const panel=saveMarketEdit(c,next);
  const on=window.FIFOSDevelopment.read(next).shortlist.includes(id);
  const dialog=b.closest("dialog");
  if(dialog){b.setAttribute("aria-pressed",String(on));b.textContent=on?"관심 해제":"관심 등록";b.setAttribute("aria-label",(t.players.find(p=>p.id===id)?.nameKo||"선수")+" 관심 선수 "+(on?"해제":"등록"));}
  if(panel){searchPlayers(panel,Number(panel.dataset.page||0));const count=panel.nextElementSibling?.querySelector("[data-watch-count]");if(count)count.textContent=FIFOSDevelopment.read(next).shortlist.length;
   if(!dialog)Array.from(panel.querySelectorAll("[data-market-shortlist]")).find(x=>x.dataset.marketShortlist===id)?.focus({preventScroll:true});
  }
 }catch(err){FIFOSDialogs.notice({title:"관심 선수 등록",kind:"error",copy:err.message});}
}
function openMarketPlayer(team,id){
 const s=state.career,t=marketTeam(team),p=t?.players.find(x=>x.id===id);
 if(!p){FIFOSDialogs.notice({title:"선수 정보를 불러올 수 없습니다",copy:"검색 결과를 갱신한 후 다시 선택해 주세요."});return;}
 const dialog=document.createElement("dialog");dialog.id="market-player-dialog-"+(++playerDialogSerial);dialog.className="squad-dialog tm-market-dialog";dialog.setAttribute("aria-label","선수 상세정보 및 영입");
 dialog.addEventListener("close",()=>dialog.remove(),{once:true});
 try{
  const on=window.FIFOSDevelopment.read(s).shortlist.includes(id),bid=bidView(s,t,p),a=window.FIFOSDevelopment.assessment(s,p);
  const keys=(p.position==="GK"?["diving","handling","kicking","reflexes","positioning"]:["pace","shooting","passing","dribbling","defending","physical"]).filter(k=>Number.isFinite(p.stats?.[k])).sort((a,b)=>p.stats[b]-p.stats[a]).slice(0,3);
  const preview=keys.length?'<section class="tm-ability-preview" aria-label="주요 능력치">'+keys.map(k=>'<div><span>'+esc(PLAYER_STATS[k])+'</span><b>'+esc(p.stats[k])+'</b><i aria-hidden="true" style="--stat:'+Math.max(0,Math.min(100,p.stats[k]))+'%"></i></div>').join("")+'</section>':"";
  dialog.innerHTML='<div class="squad-player-profile tm-quick-profile"><header class="tm-dialog-header"><h2>선수 상세정보</h2><button type="button" data-action="close-player" autofocus>닫기</button></header><div class="tm-player-summary">'+squadPortrait(p)+'<div><h3>'+esc(p.nameKo||p.name)+'</h3><p>'+esc(t.nameKo||t.name)+' · '+esc(p.position)+' · '+p.age+'세</p></div><strong><small>OVR</small>'+p.overall+'</strong></div>'+preview+'<div class="tm-dialog-actions">'+marketWatchButton(t,p,on)+'<button type="button" data-market-scout="1" data-market-team="'+esc(t.id)+'" data-market-scout-id="'+esc(p.id)+'" '+(a.status==="pending"||a.status==="complete"&&!a.refine?'disabled':'')+'>'+(a.status==="pending"?"관찰 중 "+a.progress+"/"+a.goal:a.status==="complete"?(a.refine?"정밀 관찰 의뢰":"정밀 보고서 완료"):"스카우팅 의뢰")+'</button><button type="button" data-market-profile="'+esc(id)+'" data-market-team="'+esc(team)+'">전체 선수 상세정보</button></div>'+(bid||'<p>현재 이적 제안을 할 수 없는 선수입니다.</p>')+'</div>';
  el.appendChild(dialog);dialog.showModal();
 }catch(err){dialog.remove();FIFOSDialogs.notice({title:"선수 정보 로딩 오류",kind:"error",copy:err.message});}
}
function expandMarketProfile(button){
 const dialog=button.closest("dialog.tm-market-dialog");
 if(!dialog?.open)return;
 try{
  const c=state.career,t=marketTeam(button.dataset.marketTeam),p=t?.players.find(x=>x.id===button.dataset.marketProfile);
  if(!p)throw Error("현재 소속팀에서 선수를 찾을 수 없습니다.");
  const league=seasonLeagues(c).find(x=>x.id===c.leagueId);
  // Build off-screen and swap the contents of the already open modal. A
  // failed profile or missing optional data must not dismiss the offer.
  const staging=document.createElement("div");
  // This display only needs membership, not an optimal assignment to 11 slots.
  const ids=t.startingXI;
  const plan={ids,bench:lineup.fillBench(t,ids)};
  staging.innerHTML=squadDetail(c,league,t,p,plan,true);
  window.FORZAPlayerStories?.hydrate(staging);
  const title=staging.querySelector("#squad-player-name");
  title.id=dialog.id+"-name";
  const fee=dialog.querySelector("[data-offer-fee]"),input=staging.querySelector("[data-offer-fee]");
  if(fee&&input){input.value=fee.value;refreshOffer(input.closest(".bid-box"));}
  const years=dialog.querySelector("[data-contract-years]"),wage=dialog.querySelector("[data-contract-wage]");
  if(years&&wage){
   const box=staging.querySelector(".bid-box"),field=box.querySelector("[data-contract-wage]");
   box.querySelector("[data-contract-years]").value=years.value;
   field.value=wage.value;field.dataset.min=wage.dataset.min;
   if(wage.dataset.edited)field.dataset.edited="1";
   refreshOffer(box);
  }
  dialog.classList.replace("tm-market-dialog","record-profile-dialog");
  dialog.removeAttribute("aria-label");dialog.setAttribute("aria-labelledby",title.id);
  dialog.replaceChildren(...staging.childNodes);dialog.scrollTop=0;
  dialog.querySelector('[data-action="close-player"]')?.focus({preventScroll:true});
 }catch(error){
  FIFOSDialogs.notice({title:"선수 상세정보를 열 수 없습니다",kind:"error",copy:error.message});
 }
}
function openRecord(team,id,view=null){
 const s=state.career,l=careerLeague(s),t=byClub(team),p=t?.players.find(x=>x.id===id);
 if(!p)return;
 const dialog=document.createElement("dialog");dialog.id="record-player-dialog-"+(++playerDialogSerial);dialog.className="squad-dialog record-profile-dialog";
 dialog.addEventListener("close",()=>dialog.remove(),{once:true});
 el.appendChild(dialog);showPlayerProfileDialog(dialog,squadDetail(s,l,t,p,team===s.clubId?savedLineup(s,t):lineup.defaultPlan(t),true));
 if(["value","plan","events"].includes(view)){const layout=dialog.querySelector(".profile-layout");layout.dataset.view=view;layout.querySelectorAll("[data-profile-view]").forEach(tab=>tab.setAttribute("aria-pressed",String(tab.dataset.profileView===view)));}
}
function openClubBook(id){
 const s=state.career,t=byClub(id),l=seasonLeagues(s).find(x=>x.teams.some(c=>c.id===id));if(!t||!l)return;
 const dialog=document.createElement("dialog");dialog.className="cb-dialog";dialog.dataset.club=id;dialog.setAttribute("aria-label",t.nameKo+" 구단 정보");
 const own=id===s.clubId,plan=own?savedLineup(s,t):{formation:t.formation||"—"};
 dialog.innerHTML='<form method="dialog"><strong>'+esc(l.nameKo)+' · '+(own?"내 구단":"구단 정보")+'</strong><button autofocus aria-label="구단 정보 닫기">닫기</button></form>'+clubPanel(s,t,l,plan,true);
 dialog.insertAdjacentHTML("beforeend",'<dialog id="club-player-dialog-'+(++playerDialogSerial)+'" class="squad-dialog" data-club-player-detail></dialog>');
 dialog.addEventListener("close",()=>dialog.remove(),{once:true});
 el.appendChild(dialog);dialog.showModal();
}

async function startupJson(url,timeout){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),timeout);
 try{
  const response=await fetch(url,{cache:"no-cache",signal:controller.signal});
  if(!response.ok){
   const header=response.headers.get("Retry-After");
   const retry=header==null?0:/^\d+$/.test(header)?Number(header)*1000:Math.max(0,Date.parse(header)-Date.now())||0;
   throw Object.assign(Error(url.pathname+" HTTP "+response.status),{status:response.status,retry});
  }
  return await response.json();
 }finally{clearTimeout(timer)}
}
async function loadCareerLeagues(){
 // Keep league order stable and share the server's cooldown across workers.
 const result=[],queue={next:0,until:0,failed:false};
 // A second tab can be parsing rosters while the first is presenting
 // live frames. Bound the decoded JSON in flight without blocking login
 // on the lifetime of the other match.
 const nav=window.navigator;
 let parallel=(nav?.deviceMemory>0&&nav.deviceMemory<=4||nav?.hardwareConcurrency>0&&nav.hardwareConcurrency<=4||nav?.maxTouchPoints>0)?2:4;
 try{
  const locks=await nav?.locks?.query?.();
  if(locks?.held.some(lock=>lock.name==="forza.pitch.0"))parallel=1;
 }catch{}
 async function worker(){
  while(!queue.failed&&queue.next<core.FILES.length){
   const i=queue.next++;
   // Enrich on each completed fetch. Keep at most one raw league per
   // loader, instead of holding the entire raw and expanded world at once.
   try{
    const data=await loadCareerLeague(core.FILES[i],queue);
    if(!queue.failed)result[i]=window.FORZAPlayerProfiles.enrichLeague(data);
   }
   catch(e){queue.failed=true;throw e}
  }
 }
 await Promise.all(Array.from({length:parallel},worker));
 return result;
}
async function loadCareerLeague(name,queue){
 const url=new URL("data/"+name+".json?v=ger34live1-nedqa17",base);
 for(let attempt=0;attempt<3;attempt++){
  try{
   while(queue.until>Date.now())await new Promise(resolve=>setTimeout(resolve,queue.until-Date.now()+Math.random()*350));
   if(queue.failed)return;
   const data=await startupJson(url,12000+attempt*4000);
   if(!data?.league?.id||!Array.isArray(data.teams)||!data.teams.length)throw Error("Invalid league: "+name);
   return data;
  }catch(error){
   const status=error.status;
   if(attempt===2||(status>=400&&status<500&&![408,425,429].includes(status)))throw error;
   if(status===429||status===503){
    if(error.retry>30000)throw error;
    queue.until=Math.max(queue.until,Date.now()+Math.max(error.retry,1600*2**attempt));
   }else await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
  }
 }
}
// A second login beside a live pitch only needs club names and crests.
// Keep this optional menu data out of the simulation and save migrations.
async function companionClubs(){
 try{
  const locks=await window.navigator?.locks?.query?.();
  if(!locks?.held.some(lock=>lock.name==="forza.pitch.0"))return null;
  const rows=await startupJson(new URL("game/launch-clubs.json?v=1",base),4000);
  if(!rows?.length)return null;
  return new Map(rows.map(([id,nameKo,primaryPath])=>[id,{id,nameKo,crest:{primaryPath}}]));
 }catch{return null;}
}
async function loadCareerData(){
 const [raw,audit]=await Promise.all([loadCareerLeagues(),Promise.all([startupJson(new URL("data/portrait-clips.json?v=esp-preflight2",base),8000).catch(()=>null),startupJson(new URL("data/portrait-clips-france-lower.json?v=1",base),8000).catch(()=>null),startupJson(new URL("data/portrait-clips-italy-lower.json?v=1",base),8000).catch(()=>null),startupJson(new URL("data/portrait-clips-germany-lower.json?v=1",base),8000).catch(()=>null)]).then(([a,b,c])=>({clips:{...a?.clips,...b?.clips,...c?.clips},offsetY:{...a?.offsetY,...b?.offsetY,...c?.offsetY}}))]);
 if(audit?.clips&&audit?.offsetY)careerPortraitAudit=audit;
 registerDerbies(raw);leagues=core.world(raw);window.FIFOSGrowth?.configureTraits?.(leagues,()=>state.career);window.FIFOSDevelopment?.configure(leagues);
 await loadSpecialPacks();
}
async function prepareCareerData(b){
 const page=state.page,mode=accountMode,uid=accountInfo().uid;
 const valid=()=>b.isConnected&&state.page===page&&accountMode===mode&&(mode!=="cloud"||uid===accountInfo().uid);
 const overlay=document.createElement("dialog");
 overlay.className="match-preparing career-loading";
 overlay.setAttribute("aria-label","구단 데이터 불러오기");
 overlay.innerHTML='<section><header><p role="status">구단과 선수 정보를 불러오는 중…</p></header></section><div aria-hidden="true"></div>';
 overlay.addEventListener("cancel",e=>e.preventDefault());
 careerLoading=true;
 try{
  document.body.append(overlay);
  if(overlay.showModal)overlay.showModal();else overlay.setAttribute("open","");
  await careerPaint();
  if(!valid())return false;
  await loadCareerData();
  menuClubs=null;
  if(!valid())return false;
  // Re-read after the asynchronous gap. The playing tab may have saved a result.
  readSaves();
  if(state.storageError){render();return false;}
  return true;
 }catch(error){
  console.error(error);
  if(valid())FIFOSDialogs.notice({title:"구단 데이터 불러오기",kind:"error",copy:"구단 정보를 불러오지 못했습니다. 다시 시도해 주세요."});
  return false;
 }finally{overlay.remove();careerLoading=false;}
}
async function init(){
 try{
  loadAccountModule().catch(()=>{});
  menuClubs=await companionClubs();
  if(!menuClubs)await loadCareerData();
  readSaves();
  await startAccounts();
 }catch(e){el.innerHTML='<section class="launch"><h1>게임 데이터를 불러오지 못했습니다.</h1><p>연결을 확인한 뒤 다시 시도해 주세요.</p><button type="button" class="button" id="retry-career-load">다시 시도</button><a class="button secondary" href="../">홈으로</a></section>';el.querySelector('#retry-career-load').onclick=()=>location.reload();console.error(e)}}
init();



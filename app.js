"use strict";
const $=id=>document.getElementById(id), app=$("app"), fmt=v=>Number(v).toLocaleString("ko-KR"), esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const color=(v,fallback="#17283d")=>/^#[0-9a-f]{6}$/i.test(v||"")?v:fallback;
const databaseRoot=new URL("./",document.currentScript.src).href;
const asset=p=>typeof p==="string"&&/^public\/assets\/[a-z0-9_./-]+$/i.test(p)&&!p.includes("..")?new URL(p,databaseRoot).href:"";
function stadiumPhoto(t){const record=window.FORZAStadiums?.resolve(t),url=asset(record?.image);return url?'<img class="forza-stadium-photo" src="'+esc(url)+'" alt="'+esc(t?.stadium?.nameKo||t?.stadium?.name||"홈 경기장")+'" loading="lazy" decoding="async" width="1920" height="1280">':""}
const statNames={pace:"속도",shooting:"슈팅",passing:"패스",dribbling:"드리블",defending:"수비",physical:"피지컬",diving:"다이빙",handling:"핸들링",kicking:"킥",reflexes:"반사신경",positioning:"위치선정",stamina:"지구력",leadership:"리더십"};
const tiers={TITLE_CONTENDER:"우승 후보",UPPER_TABLE:"상위권",MID_TABLE:"중위권",RELEGATION_BATTLE:"잔류 경쟁",PROMOTION_CONTENDER:"승격 후보",PLAYOFF_CONTENDER:"플레이오프 경쟁"};
const state={country:"all",league:"all",clubPage:1,rivalPage:1,clubSearch:"",clubSort:"code",playerSearch:"",position:"all",playerClub:"all",playerNationality:"all",playerOVR:"all",playerSort:"overall",playerPage:1,playerView:"cards",rosterView:"cards",rivalPriority:"all",rivalSearch:""};
let teams=[],rivalries=[],leagues=[],players=[],teamById=new Map(),playerById=new Map();
let playerSearchIndex=new Map(),clubSearchIndex=new Map(),rivalSearchIndex=new Map(),dialogReturnHash=null,dialogRouting=false,returnFocus=null;
const normalizeSearch=v=>String(v??"").normalize("NFKD").replace(/\p{M}/gu,"").toLocaleLowerCase("ko").replace(/\s+/g," ").trim();
const matchesSearch=(haystack,query)=>normalizeSearch(query).split(" ").filter(Boolean).every(token=>haystack.includes(token));
const nationalityLabel=p=>window.FORZAPlayerProfiles.nationalityLabel(p.nationality);
const playerNationKey=p=>p.nationality||"__unknown";
const filterSuffix=()=>state.league!=="all"?"/"+state.league:state.country!=="all"?"/"+state.country:"";
function route(){const [view,id]=location.hash.slice(1).split("/");return {view:["clubs","leagues","players","rivals","club","player"].includes(view)?view:"clubs",id};}
function matchesLeague(id){return state.league!=="all"?id===state.league:state.country==="all"||String(id).startsWith(state.country)}
function activeLeague(collection){return collection.filter(t=>matchesLeague(t.leagueId))}
function resetPages(){state.clubPage=1;state.playerPage=1;state.rivalPage=1}
function syncDirectoryURL(){const view=route().view;if(view==='club'||view==='player')return;const filter=state.league!=='all'?state.league:state.country!=='all'?state.country:'';history.replaceState(null,'','#'+view+(filter?'/'+filter:''));lastRouteHash=location.hash}
let lastRouteHash=null;
function normalize(raw){
 const labels={ENG1:["Crown League","크라운 리그"],ENG2:["Crown Championship","크라운 챔피언십"]}, alias=labels[raw.league.id];const l=alias?{...raw.league,name:alias[0],nameKo:alias[1]}:raw.league;
 // The Netherlands roster uses a compact schema; optional editorial fields must not break the directory.
 const ts=raw.teams.map(t=>{
  const foundedYear=t.foundedYear??t.founded;
  const history=t.history??{summary:t.historyKo??"구단 역사 정보 미등록",timeline:[]};
  const crest=t.crest?{...t.crest,motifKo:t.crest.motifKo??t.motifKo}:undefined;
  const startingXI=Array.isArray(t.startingXI)?t.startingXI:[];
  return {...t,foundedYear,history,crest,startingXI,leagueId:l.id,division:Number(l.id.slice(3)),rank:t.strength?.rank??t.strengthPlan?.rank,players:t.players.map(p=>({...window.FORZAPlayerProfiles.enrich(p,l.id,l.ageReferenceDate),teamId:t.id,leagueId:l.id,starter:startingXI.includes(p.id)}))};
 });
 const rivalries=Array.isArray(raw.rivalries)?raw.rivalries:[];
 return {...l,teams:ts,rivalries:rivalries.map(r=>({...r,leagueId:l.id}))};
}
function luminance(hex){const rgb=color(hex).slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]}
// Keep every database crest on white; preserve the brand hue and improve contrast only when necessary.
function crest(t,cls=""){
 const c=t.crest||{},primary=asset(c.primaryPath);
 if(!primary){const size=cls==="mini-crest"?34:cls==="hero-crest"?120:104;return '<span class="crest-placeholder '+esc(cls)+'" role="img" aria-label="엠블럼 제작 예정" style="--placeholder-size:'+size+'px;--placeholder-color:'+color(t.primaryColor)+'">'+esc(t.shortName||t.nameKo||"FC")+'</span>'}
 const light=luminance(c.primaryColor||t.primaryColor),reverse=light>.75&&c.reverseColor&&luminance(c.reverseColor)<.45?asset(c.reversePath):"";
 const contrast=reverse?"":light>.75?" crest-contrast-high":light>.55?" crest-contrast-medium":light>.38?" crest-contrast-low":"";
 return '<img class="database-crest '+esc(cls)+contrast+'" src="'+esc(reverse||primary)+'" alt="'+esc(t.name)+' 엠블럼" loading="lazy" decoding="async">';
}
const playerName=p=>p.nameKo||p.name;
let portraitAudit={clips:{},offsetY:{}};
let portraitAuditReady=false,portraitAuditPromise;
function ensurePortraitAudit(){
 if(!portraitAuditPromise){const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);portraitAuditPromise=Promise.all(["portrait-clips.json?v=esp-preflight2","portrait-clips-france-lower.json?v=1","portrait-clips-italy-lower.json?v=1","portrait-clips-germany-lower.json?v=1"].map(p=>fetch(databaseRoot+"data/"+p,{cache:"no-cache",signal:controller.signal}).then(r=>r.ok?r.json():null).catch(()=>null)))
  .then(([a,b,c])=>{portraitAudit={clips:{...a?.clips,...b?.clips,...c?.clips},offsetY:{...a?.offsetY,...b?.offsetY,...c?.offsetY}};})
  .catch(()=>{/* Base portrait framing remains available. */}).finally(()=>{clearTimeout(timeout);portraitAuditReady=true;});}
 return portraitAuditPromise;
}

function playerCard(p,interactive=true){
 const t=teamById.get(p.teamId),title=playerName(p);
 return (interactive?'<button class="player-card" data-player="'+esc(p.id)+'" type="button" aria-label="'+esc(title+' '+p.position+' '+p.overall+' 선수 정보')+'">':'<div class="player-card">')+window.FIFOSPlayerCards.art(p,t,databaseRoot,{audit:portraitAudit})+'<div class="card-meta"><span>'+esc(p.position)+' · '+p.age+'세</span><span>NO. '+p.shirtNumber+'</span><span class="card-nationality">'+esc(nationalityLabel(p))+'</span><span class="card-club-name">'+esc(t?.nameKo||t?.name||"")+'</span></div>'+(interactive?"</button>":"</div>");
}
function playerCards(ps){return '<div class="player-card-grid">'+ps.map(p=>playerCard(p)).join("")+'</div>'}
function viewControls(scope){const selected=scope==="roster"?state.rosterView:state.playerView;return '<div class="view-controls" role="group" aria-label="선수 보기"><button type="button" data-view-scope="'+scope+'" data-player-view="cards" aria-pressed="'+(selected==="cards")+'">카드</button><button type="button" data-view-scope="'+scope+'" data-player-view="table" aria-pressed="'+(selected==="table")+'">목록</button></div>'}
function rosterContent(ps){return state.rosterView==="cards"?playerCards(ps):playerTable(ps,true)}
function portrait(p){const style=window.FIFOSPlayerCards.portraitCss(p.portrait,p.id,databaseRoot,portraitAudit);return style?'<span class="portrait atlas-guard" aria-hidden="true" style="'+style+'"></span>':'<span class="portrait portrait-placeholder" aria-hidden="true">'+esc((p.nameKo||p.name||"?").slice(0,2))+'</span>'}
function swatches(t){return '<span class="club-colors" aria-label="유니폼 색상"><i class="swatch" style="background:'+color(t.primaryColor)+'"></i>'+(t.secondaryColor?'<i class="swatch" style="background:'+color(t.secondaryColor)+'"></i>':'')+'</span>'}
const leagueNation=id=>({ENG:'잉글랜드',GER:'독일',FRA:'프랑스',ITA:'이탈리아',NED:'네덜란드',ESP:'스페인'}[String(id).slice(0,3)]||'유럽');
function leagueTabs(){
 const countries=[["all","전체"],["ENG","잉글랜드"],["GER","독일"],["FRA","프랑스"],["ITA","이탈리아"],["NED","네덜란드"],["ESP","스페인"]];
 const shown=state.country==="all"?[]:leagues.filter(l=>l.id.startsWith(state.country));
 return '<div class="directory-filter"><div class="country-tabs" role="group" aria-label="국가 선택">'+countries.map(([id,label])=>'<button type="button" data-country="'+id+'" aria-pressed="'+(state.country===id)+'">'+label+'</button>').join("")+ '</div>'+(shown.length?'<div class="division-tabs" role="group" aria-label="리그 선택"><button type="button" data-league="all" aria-pressed="'+(state.league==="all")+'">전체 리그</button>'+shown.map(l=>'<button type="button" data-league="'+esc(l.id)+'" aria-pressed="'+(state.league===l.id)+'">'+esc(state.country==="all"?leagueNation(l.id)+" "+Number(l.id.slice(3))+"부":Number(l.id.slice(3))+"부")+' <span>'+l.teams.length+'</span></button>').join("")+'</div>':'')+'</div>';
}
function pager(id,page,max,attribute){
 const box=$(id);if(!box)return;
 box.innerHTML=max<=1?'':'<button class="plain-button" '+attribute+'="-1" '+(page<=1?'disabled':'')+'>이전</button><span class="num" aria-live="polite">'+page+' / '+max+'</span><button class="plain-button" '+attribute+'="1" '+(page>=max?'disabled':'')+'>다음</button>';
}

function pageTop(title,sub){return '<div class="page-top"><div><h1>'+esc(title)+'</h1><p>'+esc(sub)+'</p></div></div>'}
function metrics(ts){const ids=new Set(ts.map(t=>t.id));return '<div class="metrics">'+[["구단",ts.length],["등록 선수",ts.reduce((n,t)=>n+t.players.length,0)],["경기장",ts.filter(t=>t.stadium).length],["라이벌 관계",rivalries.filter(r=>r.teamIds.every(id=>ids.has(id))).length]].map(([k,v])=>'<div class="metric"><small>'+k+'</small><b>'+fmt(v)+'</b></div>').join("")+'</div>'}
function emptyResults(message,scope){return '<div class="directory-empty"><strong>'+esc(message)+'</strong><p>검색어와 필터를 변경하여 다시 찾아보세요.</p><button type="button" class="plain-button" data-reset-directory="'+scope+'">검색·필터 초기화</button></div>';}
function fieldLabel(id,label,control){return '<label class="directory-field" for="'+id+'"><span>'+esc(label)+'</span>'+control+'</label>';}
function opt(value,label,current){return '<option value="'+esc(value)+'"'+(value===current?' selected':'')+'>'+esc(label)+'</option>'}
function clubResults(){
 const ts=activeLeague(teams).filter(t=>matchesSearch(clubSearchIndex.get(t.id)||"",state.clubSearch));
 ts.sort((a,b)=>state.clubSort==="power"?(b.strength?.rating??-1)-(a.strength?.rating??-1):state.clubSort==="year"?a.foundedYear-b.foundedYear:state.clubSort==="capacity"?b.stadium.capacity-a.stadium.capacity:a.id.localeCompare(b.id));
 const max=Math.max(1,Math.ceil(ts.length/36));state.clubPage=Math.max(1,Math.min(max,state.clubPage));
 $("club-count").textContent=fmt(ts.length)+"개 구단";
 $("club-grid").innerHTML=ts.slice((state.clubPage-1)*36,state.clubPage*36).map(t=>'<a class="club-card" href="#club/'+esc(t.id)+'" style="--club-accent:'+color(t.primaryColor)+'"><div class="crest-stage"><span class="division-tag">'+esc(leagueNation(t.leagueId))+' '+t.division+'부</span>'+crest(t)+'</div><div class="club-body"><div class="club-name">'+esc(t.nameKo||t.name)+'</div><div class="club-ko">'+esc(t.name)+'</div><div class="club-bottom"><span>'+esc(t.city)+' · '+esc(t.foundedYear)+'</span><span class="club-power"><small>전력</small><b class="num">'+(t.strength?.rating!=null?t.strength.rating.toFixed(1):'미정')+'</b></span></div></div></a>').join("")||emptyResults('일치하는 구단이 없습니다.','clubs');
 pager("club-pagination",state.clubPage,max,"data-club-page");
}
let lastClubScope;
function renderClubs(){
 // Returning from a club keeps the search. A different league or country
 // must not start with the previous directory's club name as a filter.
 const scope=filterSuffix();
 if(lastClubScope!==scope){state.clubSearch="";state.clubPage=1;lastClubScope=scope;}
 app.innerHTML=pageTop("구단 도감",fmt(teams.length)+"개 구단을 구단명, 연고지, 경기장 이름으로 찾을 수 있습니다. 첫 커리어를 준비한다면 잉글랜드 3부를 선택하고 전력 높은 순으로 비교해 보세요.")+leagueTabs()+metrics(activeLeague(teams))+'<div class="directory-workspace"><div class="directory-controls club-controls">'+fieldLabel("club-search","구단 검색",'<input class="field" type="search" id="club-search" placeholder="구단명 · 연고지 · 경기장" value="'+esc(state.clubSearch)+'">')+fieldLabel("club-sort","정렬",'<select class="field" id="club-sort">'+[["code","구단 순서"],["power","전력 높은 순"],["year","창단연도 순"],["capacity","경기장 규모 순"]].map(x=>opt(...x,state.clubSort)).join("")+'</select>')+'<button class="plain-button directory-reset" type="button" data-reset-directory="clubs">초기화</button></div><div class="directory-results-head"><div class="result">검색 결과 <strong id="club-count" aria-live="polite"></strong></div></div><div class="grid" id="club-grid"></div><div id="club-pagination" class="pagination"></div></div><p class="caption">전력은 초기 선수 능력치를 바탕으로 한 평가이며 실제 리그 순위가 아닙니다.</p>';
 $("club-search").addEventListener("input",e=>{state.clubSearch=e.target.value;state.clubPage=1;clubResults()});
 $("club-sort").addEventListener("change",e=>{state.clubSort=e.target.value;state.clubPage=1;clubResults()});clubResults();
}
function leagueRules(l){
 // Published league files still contain the original draft promotion plans.
 const rules=window.FIFOSCompetitions?.leagueRules(l.id);
 if(!rules)return "승강 규정을 불러오지 못했습니다.";
 const parts=[],groups=[],{automatic,playoff,relegation}=rules;
 if(automatic)parts.push("1–"+automatic+"위 자동 승격");
 if(playoff.length)parts.push(playoff[0]+"–"+playoff.at(-1)+"위 승격 플레이오프");
 if(parts.length)groups.push(parts.join(" · "));
 if(relegation){
  const last=l.teams.length,cut=last-relegation;
  groups.push((cut-1)+"–"+cut+"위 잔류 플레이오프 · "+(cut+1)+"–"+last+"위 자동 강등");
 }
 // Wrap between the promotion and relegation groups on narrow screens.
 if(!groups.length)return "승강제 없음";
 return groups.map(group=>'<span style="display:inline-block">'+esc(group)+'</span>').join('&emsp;');
}
function leaguePanel(l){
 const ts=[...l.teams].sort((a,b)=>(b.strength?.rating??-1)-(a.strength?.rating??-1));
 const count=ts.length,rounds=l.competitionPlan?.rounds??(count-1)*2,fixtures=l.competitionPlan?.fixturesPerSeason??count*(count-1);
 const body=ts.map((t,i)=>!t.strength?'<tr><td class="rank">—</td><td><a class="club-link" href="#club/'+esc(t.id)+'">'+crest(t,"mini-crest",true)+'<span>'+esc(t.nameKo)+'<br><small class="muted">'+esc(t.name)+'</small></span></a></td><td colspan="6" class="muted">선수단·전력 미확정</td></tr>':'<tr><td class="rank">'+(t.rank??i+1)+'</td><td><a class="club-link" href="#club/'+esc(t.id)+'">'+crest(t,"mini-crest",true)+'<span>'+esc(t.nameKo)+'<br><small class="muted">'+esc(t.name)+'</small></span></a></td><td class="power">'+t.strength.rating.toFixed(1)+'</td><td class="tier '+(["TITLE_CONTENDER","PROMOTION_CONTENDER"].includes(t.strength.tier)?"top":t.strength.tier==="RELEGATION_BATTLE"?"low":"")+'">'+esc(tiers[t.strength.tier]||t.strength.tier||"—")+'</td><td>'+(t.strength.attack??"—")+'</td><td>'+(t.strength.midfield??"—")+'</td><td>'+(t.strength.defence??"—")+'</td><td>'+(t.strength.goalkeeper??"—")+'</td></tr>').join("");
 return '<section class="league-panel"><div class="panel"><h2>'+esc(l.name)+'</h2><p class="muted small">'+esc(l.nameKo)+' · '+esc(l.season)+'</p><div class="panel-info"><div><b>'+count+'</b><span>구단</span></div><div><b>'+ts.reduce((total,t)=>total+t.players.length,0)+'</b><span>선수</span></div><div><b>'+rounds+'</b><span>예정 라운드</span></div><div><b>'+fmt(fixtures)+'</b><span>예정 경기</span></div></div><span class="small muted">초기 전력 순위 · 경기 결과 미반영</span></div><div class="table-wrap league-table" tabindex="0" role="region" aria-label="리그 초기 전력 표"><table><thead><tr><th>순위</th><th>구단</th><th>전력</th><th>전력 분류</th><th>공격</th><th>중원</th><th>수비</th><th>GK</th></tr></thead><tbody>'+body+'</tbody></table></div><div class="rules">'+leagueRules(l)+'</div></section>';
}
function renderLeagues(){app.innerHTML=pageTop("유럽 리그","2026/27 · "+[...new Set(leagues.map(l=>l.id.slice(0,3)))].map(prefix=>{
  const divisions=Math.max(...leagues.filter(l=>l.id.startsWith(prefix)).map(l=>Number(l.id.slice(3))));
  return leagueNation(prefix)+(divisions===1?" 1부":" 1~"+divisions+"부");
 }).join(" · "))+leagueTabs()+metrics(activeLeague(teams))+'<div class="league-grid">'+leagues.filter(l=>matchesLeague(l.id)).map(leaguePanel).join("")+'</div><p class="caption">시즌 시뮬레이션이 시작되기 전의 전력 데이터입니다. 승점 및 실제 경기 결과는 생성하지 않았습니다.</p>'}
function playerRows(list,clubContext=false){return list.map(p=>{const t=teamById.get(p.teamId);return '<tr><td class="num">'+p.shirtNumber+'</td><td><button type="button" class="player-link" data-player="'+esc(p.id)+'">'+portrait(p)+'<span>'+esc(playerName(p))+'</span></button></td>'+(clubContext?'':'<td><a class="club-link" href="#club/'+esc(t.id)+'">'+crest(t,"mini-crest",true)+'<span>'+esc(t.nameKo)+'</span></a></td>')+'<td><b>'+esc(p.position)+'</b>'+(p.secondaryPositions?.length?'<br><small class="muted">'+esc(p.secondaryPositions.join(" / "))+'</small>':'')+'</td><td>'+p.age+'</td><td>'+esc(nationalityLabel(p))+'</td><td class="power">'+p.overall+'</td><td class="'+(p.starter?"starter":"bench")+'">'+(p.starter?"선발":"후보")+'</td>'+(clubContext?'<td class="stats-text">'+Object.entries(p.stats).map(([k,v])=>esc(statNames[k]||k)+' '+v).join(" · ")+'</td>':'')+'</tr>'}).join("")}
function playerTable(rows,clubContext=false){return '<div class="table-wrap '+(clubContext?"roster":"player-index")+'" tabindex="0" role="region" aria-label="선수 목록"><table><thead><tr><th>번호</th><th>선수명</th>'+(clubContext?"":"<th>구단</th>")+'<th>포지션</th><th>나이</th><th>국적</th><th>OVR</th><th>구분</th>'+(clubContext?"<th>세부 능력치</th>":"")+'</tr></thead><tbody>'+playerRows(rows,clubContext)+'</tbody></table></div>'}
function sanitizePlayerFilters(){
 const available=activeLeague(teams);
 if(state.playerClub!=="all"&&!available.some(t=>t.id===state.playerClub))state.playerClub="all";
 const valid=new Set(activeLeague(players).filter(p=>state.playerClub==="all"||p.teamId===state.playerClub).map(playerNationKey));
 if(state.playerNationality!=="all"&&!valid.has(state.playerNationality))state.playerNationality="all";
}
// Match the responsive card grid. Keep the first visible player in
// the new page when switching views or rotating the device.
function directoryPageSize(){
 if(state.playerView!=="cards")return 10;
 const columns=matchMedia("(min-width:1280px)").matches?10:matchMedia("(min-width:1200px)").matches?8:
  matchMedia("(max-width:620px)").matches?2:matchMedia("(max-width:850px)").matches?4:
  matchMedia("(max-width:1150px)").matches?5:6;
 return columns*4;
}
let lastPlayerPageSize=0;
window.addEventListener("resize",()=>{
 if($("player-results")&&lastPlayerPageSize!==directoryPageSize())playerResults();
});
function playerResults(){
 const ps=activeLeague(players).filter(p=>matchesSearch(playerSearchIndex.get(p.id)||"",state.playerSearch)
   &&(state.position==="all"||p.position===state.position)
   &&(state.playerClub==="all"||p.teamId===state.playerClub)
   &&(state.playerNationality==="all"||playerNationKey(p)===state.playerNationality)
   &&(state.playerOVR==="all"||(p.overall>=Number(state.playerOVR)&&p.overall<Number(state.playerOVR)+10)));
 ps.sort((a,b)=>state.playerSort==="age"?a.age-b.age||b.overall-a.overall:state.playerSort==="name"?playerName(a).localeCompare(playerName(b),"ko"):b.overall-a.overall||playerName(a).localeCompare(playerName(b),"ko"));
 const pageSize=directoryPageSize();
 if(lastPlayerPageSize&&pageSize!==lastPlayerPageSize)state.playerPage=1+Math.floor((state.playerPage-1)*lastPlayerPageSize/pageSize);
 lastPlayerPageSize=pageSize;
 const max=Math.max(1,Math.ceil(ps.length/pageSize));state.playerPage=Math.max(1,Math.min(max,state.playerPage));
 $("player-count").textContent=fmt(ps.length)+"명";$("player-results").innerHTML=ps.length?(state.playerView==="cards"?playerCards(ps.slice((state.playerPage-1)*pageSize,state.playerPage*pageSize)):playerTable(ps.slice((state.playerPage-1)*pageSize,state.playerPage*pageSize))):emptyResults("검색 결과가 없습니다.","players");
 pager("pagination",state.playerPage,max,"data-page");
}
function renderPlayers(){
 sanitizePlayerFilters();
 const positions=["GK","CB","LB","RB","CDM","CM","CAM","LM","RM","LW","RW","ST"];
 const clubs=activeLeague(teams).slice().sort((a,b)=>(a.nameKo||a.name).localeCompare(b.nameKo||b.name,"ko"));
 const countries=new Map(activeLeague(players).filter(p=>state.playerClub==="all"||p.teamId===state.playerClub).map(p=>[playerNationKey(p),nationalityLabel(p)]));
 const countryOpts=[...countries].sort((a,b)=>a[1].localeCompare(b[1],"ko"));
 app.innerHTML=pageTop("선수 도감","선수 "+fmt(players.length)+"명의 시즌 시작 기록입니다. 이름, 구단, 국적으로 검색하세요. 이적과 훈련이 반영된 현재 능력치는 게임의 선수단에서 확인할 수 있습니다.")+leagueTabs()+'<div class="directory-workspace"><div class="directory-controls player-controls">'
 +fieldLabel("player-search","선수 검색",'<input class="field" id="player-search" type="search" placeholder="선수명 · 구단명 · 국적" value="'+esc(state.playerSearch)+'">')
 +fieldLabel("player-club","구단",'<select class="field" id="player-club">'+opt("all","전체 구단",state.playerClub)+clubs.map(t=>opt(t.id,t.nameKo||t.name,state.playerClub)).join("")+'</select>')
 +fieldLabel("position","주 포지션",'<select class="field" id="position">'+opt("all","전체 포지션",state.position)+positions.map(p=>opt(p,p,state.position)).join("")+'</select>')
 +fieldLabel("player-nationality","국적",'<select class="field" id="player-nationality">'+opt("all","전체 국적",state.playerNationality)+countryOpts.map(x=>opt(...x,state.playerNationality)).join("")+'</select>')
 +fieldLabel("player-ovr","종합 능력치",'<select class="field" id="player-ovr">'+[["all","전체 OVR"],["50","50–59"],["60","60–69"],["70","70–79"],["80","80–89"],["90","90–99"]].map(x=>opt(...x,state.playerOVR)).join("")+'</select>')
 +fieldLabel("player-sort","정렬",'<select class="field" id="player-sort">'+[["overall","OVR 높은 순"],["age","나이 낮은 순"],["name","이름 순"]].map(x=>opt(...x,state.playerSort)).join("")+'</select>')
 +'<button class="plain-button directory-reset" type="button" data-reset-directory="players">초기화</button></div><div class="directory-results-head"><div class="result">검색 결과 <strong id="player-count" aria-live="polite"></strong></div>'+viewControls("players")+'</div><div id="player-results"></div><div id="pagination" class="pagination"></div></div><p class="caption">선수의 소속·능력치는 커리어 시작 시점의 가상 리그 데이터입니다.</p>';
 for(const [id,key] of [["player-search","playerSearch"],["position","position"],["player-sort","playerSort"],["player-club","playerClub"],["player-nationality","playerNationality"],["player-ovr","playerOVR"]])$(id).addEventListener(id==="player-search"?"input":"change",e=>{state[key]=e.target.value;state.playerPage=1;if(id==="player-club"){renderPlayers();$("player-club")?.focus({preventScroll:true});}else playerResults()});playerResults();
}
function rivalResults(){
 const rs=rivalries.filter(r=>r.teamIds.some(id=>matchesLeague(teamById.get(id)?.leagueId))).filter(r=>(state.rivalPriority==="all"||r.priority===state.rivalPriority)&&matchesSearch(rivalSearchIndex.get(r)||"",state.rivalSearch)).sort((a,b)=>(b.intensity??0)-(a.intensity??0));
 const max=Math.max(1,Math.ceil(rs.length/24));state.rivalPage=Math.max(1,Math.min(max,state.rivalPage));
 $("rival-count").textContent=fmt(rs.length)+"개 관계";
 $("rival-results").innerHTML=(rs.length?rs.slice((state.rivalPage-1)*24,state.rivalPage*24).map(r=>'<article class="rival-card"><div class="rival-meta"><span>'+([...new Set(r.teamIds.map(id=>teamById.get(id)?.division))].sort().map(n=>n+"부").join(" / "))+' · '+leagueNation(r.leagueId)+' · '+(r.priority==="PRIMARY"?"주요 라이벌":"기타 라이벌")+'</span><span>'+(r.intensity!=null?'강도 '+r.intensity+'/100':"기본 설정")+'</span></div><div class="duel">'+r.teamIds.map(id=>{const t=teamById.get(id);return '<a href="#club/'+esc(id)+'">'+crest(t,"",true)+esc(t.nameKo)+'</a>'}).join('<span class="versus">VS</span>')+'</div><div><div class="rival-title">'+esc(r.nameKo||r.name)+'</div>'+(r.nameKo?'<p>'+esc(r.name)+'</p>':'')+(r.historyKo?'<p>'+esc(r.historyKo)+'</p>':'')+(r.sinceYear?'<p>'+esc(r.sinceYear)+'년부터</p>':'')+'</div></article>').join(""):emptyResults("일치하는 라이벌 관계가 없습니다.","rivals"));
 pager("rival-pagination",state.rivalPage,max,"data-rival-page");
}
function renderRivals(){
 app.innerHTML=pageTop("라이벌 관계","더비 이름이나 구단명으로 "+fmt(rivalries.length)+"개의 라이벌 관계를 찾아보세요. 두 구단의 연고지와 소속 리그를 비교하고 라이벌전의 배경을 읽을 수 있습니다.")+leagueTabs()+'<div class="directory-workspace"><div class="directory-controls rival-controls">'+fieldLabel("rival-search","라이벌 검색",'<input class="field" type="search" id="rival-search" placeholder="더비명 · 구단명" value="'+esc(state.rivalSearch)+'">')+fieldLabel("rival-priority","라이벌 구분",'<select class="field" id="rival-priority">'+[["all","전체"],["PRIMARY","주요 라이벌"],["SECONDARY","기타 라이벌"]].map(x=>opt(...x,state.rivalPriority)).join("")+'</select>')+'<button class="plain-button directory-reset" type="button" data-reset-directory="rivals">초기화</button></div><div class="directory-results-head"><div class="result">검색 결과 <strong id="rival-count" aria-live="polite"></strong></div></div><div class="rival-grid" id="rival-results"></div><div id="rival-pagination" class="pagination"></div></div><p class="caption">라이벌 강도는 가상 세계관의 서사 설정이며 경기 능력치에 영향을 주지 않습니다.</p>';
 $("rival-priority").addEventListener("change",e=>{state.rivalPriority=e.target.value;state.rivalPage=1;rivalResults()});
 $("rival-search").addEventListener("input",e=>{state.rivalSearch=e.target.value;state.rivalPage=1;rivalResults()});rivalResults();
}
function pitch(t){const coords=[[50,86],[17,69],[40,69],[60,69],[83,69],[50,50],[28,36],[72,36],[17,16],[50,12],[83,16]];return '<div class="pitch-panel"><div class="pitch-title"><h3>선발 라인업</h3><b>'+esc(t.formation)+'</b></div><div class="pitch"><div class="pitch-circle"></div>'+t.startingXI.map((id,i)=>{const p=playerById.get(id),[x,y]=coords[i]||[50,50];return '<button type="button" class="pitch-node" data-player="'+esc(id)+'" aria-label="'+esc(playerName(p))+' · '+esc(p.position)+' · '+p.overall+'" style="left:'+x+'%;top:'+y+'%">'+portrait(p)+'<span class="node-label"><b>'+esc(p.position)+' '+p.overall+'</b><span>'+esc(playerName(p))+'</span></span></button>'}).join("")+'</div></div>'}
function renderPlannedClub(t,related){
 app.innerHTML='<a class="detail-back" href="#clubs'+filterSuffix()+'">구단 도감으로 돌아가기</a><div class="detail-hero" style="--club-color:'+color(t.primaryColor)+'">'+crest(t,"hero-crest",true)+'<div><span class="small muted">'+leagueNation(t.leagueId)+' '+t.division+'부 리그 · '+esc(t.city)+'</span><h1>'+esc(t.nameKo)+'</h1><div class="en">'+esc(t.name)+'</div><div class="hero-meta"><span>창단 '+t.foundedYear+'년</span>'+swatches(t)+'<span>엠블럼 제작 예정 · '+esc(t.crestPlan?.motifKo)+'</span></div></div><div class="hero-power"><span class="small muted">선수단 제작 예정</span><strong class="num">'+t.players.length+' / 27</strong></div></div><div class="detail-layout"><section class="panel history" id="club-history"><h2>구단 역사</h2><p>'+esc(t.history.summary)+'</p><ul class="timeline">'+t.history.timeline.map(x=>'<li><b>'+x.year+'</b><span>'+esc(x.event)+'</span></li>').join("")+'</ul></section><section class="panel" id="club-stadium"><h2>홈 경기장</h2>'+stadiumPhoto(t)+'<div class="stadium-name">'+esc(t.stadium.name)+'</div><p class="muted">'+esc(t.stadium.nameKo)+'</p><div class="facts"><div><b>'+fmt(t.stadium.capacity)+'석</b><span>수용 인원</span></div><div><b>'+esc(t.city)+'</b><span>연고지</span></div><div><b>'+t.stadium.openedYear+'</b><span>개장</span></div></div><div class="rival-list"><h3>라이벌</h3>'+related.map(r=>{const other=teamById.get(r.teamIds.find(x=>x!==t.id));return '<a href="#club/'+esc(other.id)+'">'+crest(other,"mini-crest",true)+'<strong>'+esc(other.nameKo)+'</strong><span>'+esc(r.nameKo||r.name)+'</span></a><p class="small">'+r.sinceYear+'년 · 강도 '+r.intensity+'/100 · '+esc(r.historyKo)+'</p>'}).join("")+'</div></section></div><section class="panel"><h2>선수단</h2><p>27인 선수단 및 선수 이미지 제작 예정 · 전력 미확정</p></section><p class="caption">구단의 역사, 경기장 및 라이벌 관계는 FORZA ELEVEN의 가상 세계관 설정입니다.</p>';
}
function renderClub(id){
 const t=teamById.get(id);if(!t){app.innerHTML='<p class="message">구단을 찾을 수 없습니다. <a href="#clubs">구단 도감으로 돌아가기</a></p>';return}
 const related=rivalries.filter(r=>r.teamIds.includes(id));
 if(!t.strength||!t.players.length){renderPlannedClub(t,related);return}
 const ordered=[...t.startingXI.map(p=>playerById.get(p)),...t.players.filter(p=>!p.starter)];
 app.innerHTML='<a class="detail-back" href="#clubs'+filterSuffix()+'">구단 도감으로 돌아가기</a><div class="detail-hero" style="--club-color:'+color(t.primaryColor)+'">'+crest(t,"hero-crest",true)+'<div><span class="small muted">'+leagueNation(t.leagueId)+' '+t.division+'부 리그 · '+esc(t.city)+'</span><h1>'+esc(t.nameKo)+'</h1><div class="en">'+esc(t.name)+'</div><div class="hero-meta"><span>창단 '+t.foundedYear+'년</span>'+swatches(t)+'<span>'+esc(t.crest?.motifKo||"")+'</span></div></div><div class="hero-power"><span class="small muted">초기 전력</span><strong class="num">'+t.strength.rating.toFixed(1)+'</strong><span class="small">'+esc(tiers[t.strength.tier]||"전력 분류 미등록")+' · '+t.division+'부 '+(t.rank??"—")+'위</span></div></div><div class="club-detail-jumps" role="group" aria-label="구단 상세 이동"><button type="button" data-directory-jump="club-roster">선수단</button><button type="button" data-directory-jump="club-history">구단 역사</button><button type="button" data-directory-jump="club-stadium">홈 경기장 · 라이벌</button></div><div class="power-grid">'+[["공격",t.strength.attack],["미드필드",t.strength.midfield],["수비",t.strength.defence],["골키퍼",t.strength.goalkeeper],["선발 평균",t.strength.startingXI],["후보 평균",t.strength.bench]].map(([k,v])=>'<div class="metric"><small>'+k+'</small><b>'+(v??"—")+'</b></div>').join("")+'</div><div class="detail-layout"><section class="panel history" id="club-history"><h2>구단 역사</h2><p>'+esc(t.history.summary)+'</p><ul class="timeline">'+(t.history.timeline?.length?t.history.timeline:t.foundedYear?[{year:t.foundedYear,event:"구단 창단"}]:[]).map(x=>'<li><b>'+x.year+'</b><span>'+esc(x.event)+'</span></li>').join("")+'</ul>'+(t.history.status==="DRAFT"?'<p class="draft">세부 연혁은 초안 상태입니다.</p>':'')+'</section><section class="panel" id="club-stadium"><h2>홈 경기장</h2>'+stadiumPhoto(t)+'<div class="stadium-name">'+esc(t.stadium.name)+'</div>'+(t.stadium.nameKo?'<p class="muted">'+esc(t.stadium.nameKo)+'</p>':'')+'<div class="facts"><div><b>'+fmt(t.stadium.capacity)+'석</b><span>수용 인원</span></div><div><b>'+esc(t.stadium.city)+'</b><span>연고지</span></div>'+(t.stadium.openedYear?'<div><b>'+t.stadium.openedYear+'</b><span>개장</span></div>':'')+'</div><div class="rival-list"><h3>라이벌</h3>'+related.map(r=>{const other=teamById.get(r.teamIds.find(x=>x!==id));return '<a href="#club/'+esc(other.id)+'">'+crest(other,"mini-crest",true)+'<strong>'+esc(other.nameKo)+'</strong><span>'+esc(r.nameKo||r.name)+'</span></a>'}).join("")+'</div></section></div><section id="club-roster"><div class="section-head"><h2>선수단 · '+t.players.length+'명</h2><span class="small muted">선발 11 · 후보 '+(t.players.length-11)+'</span>'+viewControls("roster")+'</div><div class="squad-layout card-squad">'+pitch(t)+'<div id="roster-results">'+rosterContent(ordered)+'</div></div><p class="caption">OVR 및 세부 능력치는 1–99 기준의 가상 선수 초기 능력치입니다.</p></section>';
}
function playerProfileFacts(p){const entries=window.FORZAPlayerProfiles.facts(p,leagues.find(l=>l.id===p.leagueId)?.ageReferenceDate);return '<dl class="player-profile-facts">'+entries.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>').join("")+'</dl>';}
function openPlayer(id,updateHash=true){
 const p=playerById.get(id);if(!p)return;const t=teamById.get(p.teamId);
 if(updateHash){dialogReturnHash=location.hash||"#players";returnFocus=document.activeElement;history.replaceState(null,"","#player/"+encodeURIComponent(id));lastRouteHash=location.hash}
 $("player-content").innerHTML='<div class="player-detail"><div class="player-detail-top"><div class="detail-player-card">'+playerCard(p,false)+'</div><div class="player-identity"><h2 id="player-detail-name">'+esc(playerName(p))+'</h2><p class="muted player-english">'+esc(p.name)+'</p><p>'+esc(t.nameKo)+' · '+p.shirtNumber+'번</p>'+playerProfileFacts(p)+'<div class="big-ovr">'+p.overall+' <span class="small muted">OVR</span></div></div></div>'+(window.FORZAPlayerStories?.render(p)||"")+'<h3 class="detail-stat-heading">세부 능력치</h3><div class="stat-rows">'+Object.entries(p.stats).map(([k,v])=>'<div class="stat-row"><span>'+esc(statNames[k]||k)+'</span><div class="stat-track"><div class="stat-fill" style="width:'+v+'%"></div></div><b>'+v+'</b></div>').join("")+'</div><div class="player-detail-actions"><a class="club-link" href="#club/'+esc(t.id)+'" data-close-dialog>'+crest(t,"mini-crest",true)+'<span>구단 상세 보기</span></a><button type="button" class="plain-button" data-copy-player>선수 링크 복사</button><span id="player-copy-status" aria-live="polite"></span></div></div>';
 if(!$("player-dialog").open)$("player-dialog").showModal();
 window.FORZAPlayerStories?.hydrate($("player-content"));
}
function render(scroll=false){
 const r=route();
 if(!portraitAuditReady&&["player","players","club"].includes(r.view)){
  const hash=location.hash;
  app.innerHTML='<p class="message boot" role="status">선수 이미지를 준비하는 중…</p>';
  ensurePortraitAudit().then(()=>{if(location.hash===hash)render(scroll);});
  return;
 }
 if(r.view==="player"){
  const p=playerById.get(r.id);
  if(!p){history.replaceState(null,"","#players");lastRouteHash=null;render(scroll);return;}
  if(!$("player-dialog").open){state.country=p.leagueId.slice(0,3);state.league=p.leagueId;dialogReturnHash="#players/"+p.leagueId;renderPlayers();}
  lastRouteHash=location.hash;
  document.querySelectorAll("[data-nav]").forEach(a=>{const current=a.dataset.nav==="players";a.classList.toggle("active",current);if(current)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
  openPlayer(r.id,false);return;
 }
 if($("player-dialog").open){dialogRouting=true;$("player-dialog").close();}
 if(lastRouteHash!==location.hash){
  lastRouteHash=location.hash;
  if(r.view!=="club"){
   if(leagues.some(l=>l.id===r.id)){state.country=r.id.slice(0,3);state.league=r.id;}
   else if(leagues.some(l=>l.id.slice(0,3)===r.id)){state.country=r.id;state.league="all";}
   else{state.country="all";state.league="all";}
   resetPages();
  }
 }
 document.querySelectorAll("[data-nav]").forEach(a=>{const current=a.dataset.nav===(r.view==="club"?"clubs":r.view);a.classList.toggle("active",current);if(current)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
 if(r.view==="club")renderClub(r.id);else if(r.view==="players")renderPlayers();else if(r.view==="leagues")renderLeagues();else if(r.view==="rivals")renderRivals();else renderClubs();if(scroll)window.scrollTo(0,0);
}
app.addEventListener("click",e=>{
 const reset=e.target.closest("[data-reset-directory]");
 if(reset){const scope=reset.dataset.resetDirectory;state.country="all";state.league="all";resetPages();if(scope==="clubs"){state.clubSearch="";state.clubSort="code"}else if(scope==="players"){state.playerSearch="";state.position="all";state.playerClub="all";state.playerNationality="all";state.playerOVR="all";state.playerSort="overall"}else{state.rivalSearch="";state.rivalPriority="all"}syncDirectoryURL();render();app.querySelector("#"+(scope==="clubs"?"club":scope==="players"?"player":"rival")+"-search")?.focus({preventScroll:true});return}
 const v=e.target.closest("[data-player-view]");if(v){if(v.dataset.viewScope==="roster"){state.rosterView=v.dataset.playerView;const t=teamById.get(route().id);const ordered=[...t.startingXI.map(id=>playerById.get(id)),...t.players.filter(p=>!p.starter)];$("roster-results").innerHTML=rosterContent(ordered);v.parentElement.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b===v)));}else{state.playerView=v.dataset.playerView;playerResults();v.parentElement.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b===v)));}return}const country=e.target.closest("[data-country]"),l=e.target.closest("[data-league]"),p=e.target.closest("[data-player]"),page=e.target.closest("[data-page]"),clubPage=e.target.closest("[data-club-page]"),rivalPage=e.target.closest("[data-rival-page]"),jump=e.target.closest("[data-directory-jump]");if(jump){document.getElementById(jump.dataset.directoryJump)?.scrollIntoView({block:"start"});return}if(country){state.country=country.dataset.country;state.league="all";resetPages();syncDirectoryURL();render();app.querySelector("[data-country="+state.country+"]")?.focus({preventScroll:true});return}if(l){state.league=l.dataset.league;if(state.league!=="all")state.country=state.league.slice(0,3);resetPages();syncDirectoryURL();render();app.querySelector("[data-league="+state.league+"]")?.focus({preventScroll:true});return}if(rivalPage&&!rivalPage.disabled){state.rivalPage+=Number(rivalPage.dataset.rivalPage);rivalResults();app.querySelector(".rival-grid")?.scrollIntoView({block:"start"});return}if(clubPage&&!clubPage.disabled){state.clubPage+=Number(clubPage.dataset.clubPage);clubResults();$("club-grid").scrollIntoView({block:"start"});return}if(p)openPlayer(p.dataset.player);if(page&&!page.disabled){state.playerPage+=Number(page.dataset.page);playerResults();$("player-results").scrollIntoView({block:"start"})}});
$("close-player").addEventListener("click",()=>$("player-dialog").close());
$("player-dialog").addEventListener("click",async e=>{
 if(e.target.closest("[data-copy-player]")){const status=$("player-copy-status");try{await navigator.clipboard.writeText(location.href);status.textContent="선수 링크를 복사했습니다."}catch{status.textContent="주소창의 선수 링크를 복사해 주세요."}return;}
 if(e.target.closest("[data-close-dialog]")){dialogRouting=true;$("player-dialog").close();return}
 if(e.target===$("player-dialog"))$("player-dialog").close();
});
$("player-dialog").addEventListener("close",()=>{
 if(!dialogRouting&&route().view==="player"){
  history.replaceState(null,"",dialogReturnHash||"#players");lastRouteHash=location.hash;
  returnFocus?.isConnected&&returnFocus.focus({preventScroll:true});
 }
 dialogRouting=false;dialogReturnHash=null;returnFocus=null;
});
window.addEventListener("hashchange",()=>{if(teams.length)render(true)});
async function init(){try{if(["player","players","club"].includes(route().view))ensurePortraitAudit();const leagueFiles=["england-division-1","england-division-2","england-division-3","england-division-4","germany-division-1","germany-division-2","germany-division-3","germany-division-4","france-division-1","france-division-2","france-division-3","france-division-4","italy-division-1","italy-division-2","italy-division-3","italy-division-4","netherlands-division-1","spain-division-1","spain-division-2"];const raw=[];let cursor=0;async function worker(){while(cursor<leagueFiles.length){const i=cursor++,n=leagueFiles[i];for(let attempt=0;attempt<3;attempt++){try{const res=await fetch(databaseRoot+"data/"+n+".json?v=ger34live1-nedqa17",{cache:"no-cache"});if(!res.ok)throw Error(n+": HTTP "+res.status);raw[i]=await res.json();break;}catch(e){if(attempt===2)throw e;await new Promise(r=>setTimeout(r,600*(attempt+1)));}}}}await Promise.all(Array.from({length:4},worker));leagues=raw.map(normalize);teams=leagues.flatMap(l=>l.teams);rivalries=leagues.flatMap(l=>l.rivalries);players=teams.flatMap(t=>t.players);teamById=new Map(teams.map(t=>[t.id,t]));playerById=new Map(players.map(p=>[p.id,p]));
 clubSearchIndex=new Map(teams.map(t=>[t.id,normalizeSearch([t.id,t.code,t.name,t.nameKo,t.shortName,t.city,t.cityKo,t.stadium?.name,t.stadium?.nameKo].join(" "))]));
 playerSearchIndex=new Map(players.map(p=>{const t=teamById.get(p.teamId);return [p.id,normalizeSearch([p.id,p.name,p.nameKo,t.name,t.nameKo,p.position,p.nationality,nationalityLabel(p),p.shirtNumber].join(" "))]}));
 rivalSearchIndex=new Map(rivalries.map(r=>[r,normalizeSearch([r.name,r.nameKo,...r.teamIds.flatMap(id=>{const t=teamById.get(id);return [t?.name,t?.nameKo]})].join(" "))]));
 render()}catch(e){console.error(e);app.innerHTML='<p class="message">구단 데이터를 불러올 수 없습니다. 새로고침 후 다시 시도해 주세요.</p>'}}
init();



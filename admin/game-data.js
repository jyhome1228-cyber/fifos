import "../game/engine.js";
import "../game/player-packs.js";

const core = globalThis.FIFOSCore;
const packs = globalThis.FIFOSPlayerPacks;
const PAGE = 50;
const e = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const label = (...values) => values.find(v => v !== undefined && v !== null && v !== "") ?? "—";
const n = value => Number.isFinite(value) ? value.toLocaleString("ko-KR") : "—";
const country = id => core.COUNTRIES[id.slice(0,3)] || id;
const statNames = {pace:"스피드",shooting:"슛",passing:"패스",dribbling:"드리블",defending:"수비",physical:"피지컬",diving:"다이빙",handling:"볼 처리",kicking:"킥",reflexes:"반사 신경",positioning:"위치 선정",stamina:"지구력",leadership:"리더십"};
const collectionNames = {red:"레드 엘리트",legend:"레전드 엘리트","lost-nations":"Lost Nations",moment:"One Moment",pioneers:"The Pioneers",ballon:"Ballon d’Or"};
const fileUrl = file => new URL("../data/" + file + ".json", import.meta.url);

async function readJSON(file) {
  const res = await fetch(fileUrl(file), {cache:"no-store"});
  if (!res.ok) throw new Error("HTTP " + res.status + " · " + file + ".json");
  return res.json();
}
export function buildCatalog(raw, special) {
  if (!Array.isArray(raw) || raw.some(d => !d.league?.id || !Array.isArray(d.teams))) throw new Error("리그 데이터 형식 오류");
  const leagues = core.world(raw);
  if (leagues.length !== core.FILES.length || new Set(leagues.map(l => l.id)).size !== leagues.length) throw new Error("활성 리그 데이터 누락 또는 중복");
  const clubs = leagues.flatMap(l => l.teams.map(t => ({...t, leagueId:l.id, leagueName:l.nameKo, countryName:country(l.id)})));
  const players = clubs.flatMap(t => t.players.map(p => ({...p, clubId:t.id, clubName:label(t.nameKo,t.name), leagueId:t.leagueId, leagueName:t.leagueName, countryName:t.countryName})));
  const legends = packs.validate(special);
  const cardCatalog = packs.catalog(legends, leagues);
  const products = [...packs.PACKS,...packs.EP_PACKS].map(p => ({
    ...p,
    probabilities:p.box ? packs.BOX_ODDS.map((probability,i)=>({name:(i+1)+"장",probability})) : packs.odds(cardCatalog,[],p.id).filter(t=>t.probability>0)
  }));
  return {leagues,clubs,players,legends,products,cardCount:cardCatalog.length,countryCount:new Set(leagues.map(l=>country(l.id))).size};
}
export async function loadCatalog() {
  const [leagues,special] = await Promise.all([Promise.all(core.FILES.map(readJSON)),readJSON("special-players")]);
  return buildCatalog(leagues,special);
}
const tabs = [["leagues","리그"],["clubs","구단"],["players","선수"],["legends","특별 선수"],["products","선수팩"]];
const fields = {
  leagues:["리그명","국가","구단 수","선수 수","시즌","구성 상태","구단 조회"],
  clubs:["구단명","리그","연고지","경기장","수용 인원","선수 수","팀 전력","선수 조회"],
  players:["선수명","ID","구단","리그","포지션","나이","OVR","세부 능력치"],
  legends:["선수명","ID","컬렉션","국적","포지션","OVR","세부 능력치"],
  products:["상품명","구매 비용","등급 범위","등급·수량별 확률"]
};
const td = value => '<td>' + e(label(value)) + '</td>';
const mono = value => '<td class="mono-cell">' + e(label(value)) + '</td>';
const named = (name,sub) => '<td><strong>'+e(label(name))+'</strong>'+(sub?'<small>'+e(sub)+'</small>':'')+'</td>';
const button = (text,attr,id) => '<td><button type="button" class="table-button row-button" '+attr+'="'+e(id)+'">'+e(text)+'</button></td>';
const stats = p => '<td><details class="data-stats"><summary>능력치 보기</summary><div class="stat-list">'+Object.entries(p.stats||{}).map(([k,v])=>'<span>'+e(statNames[k]||k)+' <b>'+e(v)+'</b></span>').join("")+'</div></details></td>';
const probability = v => (Number.isFinite(v)?Number(v.toFixed(4))+"%":"—");
function rowHTML(tab,r) {
  if(tab==="leagues") return '<tr>'+named(r.nameKo,r.id)+td(country(r.id))+td(n(r.teams.length))+td(n(r.teams.reduce((a,t)=>a+t.players.length,0)))+td(r.season)+td(r.ready?"구성 완료":"확인 필요")+button("구단 보기","data-league",r.id)+'</tr>';
  if(tab==="clubs") return '<tr>'+named(label(r.nameKo,r.name),r.id)+td(r.leagueName)+td(r.city)+td(label(r.stadium?.nameKo,r.stadium?.name))+td(n(r.stadium?.capacity))+td(n(r.players.length))+td(r.strength?.rating)+button("선수 보기","data-club",r.id)+'</tr>';
  if(tab==="players") return '<tr>'+named(label(r.nameKo,r.name),r.nameKo?r.name:"")+mono(r.id)+td(r.clubName)+td(r.leagueName)+td(r.position)+td(r.age)+td(r.overall)+stats(r)+'</tr>';
  if(tab==="legends") return '<tr>'+named(label(r.nameKo,r.name),r.nameKo?r.name:"")+mono(r.id)+td(label(collectionNames[r.collection],r.collectionName,r.collection))+td(r.nationality)+td(r.position)+td(r.overall)+stats(r)+'</tr>';
  return '<tr>'+named(label(r.label,r.name),r.id)+td(r.ep?n(r.ep)+" EP":n(r.cost)+" 티켓")+td(r.range)+'<td><div class="odds-chips">'+r.probabilities.map(v=>'<span>'+e(v.name)+' <b>'+e(probability(v.probability))+'</b></span>').join("")+'</div></td></tr>';
}
const searchable = r => [r.id,r.name,r.nameKo,r.label,r.countryName,r.country,r.city,r.leagueName,r.clubName,r.nationality,r.position,r.overall,r.collection,collectionNames[r.collection],r.stadium?.name,r.stadium?.nameKo,r.season].filter(v=>v!==undefined&&v!==null).join(" ").toLowerCase();
const options = (items,all,value) => '<option value="">'+e(all)+'</option>'+items.map(([id,text])=>'<option value="'+e(id)+'"'+(id===value?' selected':'')+'>'+e(text)+'</option>').join("");
function metrics(data) {
  return [["운영 국가",data.countryCount],["리그",data.leagues.length],["구단",data.clubs.length],["일반 선수",data.players.length],["특별 선수",data.legends.length]].map(([title,num])=>'<article class="metric-card"><span>'+e(title)+'</span><strong>'+n(num)+'</strong></article>').join("");
}
export function filteredRows(data,state) {
  const {tab,league,club,term}=state;
  return data[tab].filter(row=>(!league||!["leagues","clubs","players"].includes(tab)||(tab==="leagues"?row.id:row.leagueId)===league)
    && (!club||tab!=="players"||row.clubId===club)
    &&(!term||searchable(row).includes(term.trim().toLowerCase())));
}
function renderData(container,data,isCurrent,reload) {
  const state={tab:"leagues",league:"",club:"",term:"",page:0};
  container.innerHTML='<div class="metric-grid game-data-metrics">'+metrics(data)+'</div><section class="panel data-panel"><div class="panel-heading"><div><h3>게임 원본 데이터</h3><p class="list-caption">현재 배포된 게임 파일 기준 · 조회 전용</p></div><button type="button" class="table-button" data-data-refresh>새로고침</button></div><div class="data-tabs" role="group" aria-label="데이터 유형">'+tabs.map(([key,name])=>'<button type="button" class="table-button data-tab" data-tab="'+key+'">'+name+' <span>'+n(data[key].length)+'</span></button>').join("")+'</div><div class="data-filters"><label><span class="sr-only">검색</span><input type="search" data-data-search placeholder="이름, ID, 리그, 구단 검색"></label><label id="data-league-wrap"><span class="sr-only">리그</span><select data-data-league></select></label><label id="data-club-wrap"><span class="sr-only">구단</span><select data-data-club></select></label></div><div class="table-scroll"><table class="admin-table game-data-table"><thead></thead><tbody></tbody></table></div><div class="list-footer"><span class="list-caption" data-data-count aria-live="polite"></span><div class="data-pages"><button class="table-button" type="button" data-prev>이전</button><button class="table-button" type="button" data-next>다음</button></div></div><p class="list-caption" data-data-note></p></section>';
  const q=s=>container.querySelector(s);
  const search=q("[data-data-search]"),league=q("[data-data-league]"),club=q("[data-data-club]");
  function draw(){
    if(!isCurrent())return;
    const validLeague=["leagues","clubs","players"].includes(state.tab), showClub=state.tab==="players";
    q("#data-league-wrap").hidden=!validLeague;q("#data-club-wrap").hidden=!showClub;
    league.innerHTML=options(data.leagues.map(l=>[l.id,l.nameKo]),"전체 리그",state.league);
    club.innerHTML=options(data.clubs.filter(t=>!state.league||t.leagueId===state.league).map(t=>[t.id,label(t.nameKo,t.name)]),"전체 구단",state.club);
    container.querySelectorAll("[data-tab]").forEach(b=>{const active=b.dataset.tab===state.tab;b.classList.toggle("selected",active);b.setAttribute("aria-pressed",String(active));});
    const rows=filteredRows(data,state);
    const pages=Math.max(1,Math.ceil(rows.length/PAGE));state.page=Math.max(0,Math.min(state.page,pages-1));
    const start=state.page*PAGE, subset=rows.slice(start,start+PAGE);
    q("thead").innerHTML="<tr>"+fields[state.tab].map(f=>'<th scope="col">'+e(f)+'</th>').join("")+"</tr>";
    q("tbody").innerHTML=subset.map(r=>rowHTML(state.tab,r)).join("")||'<tr><td class="empty-row" colspan="'+fields[state.tab].length+'">조건에 해당하는 데이터가 없습니다.</td></tr>';
    q("[data-data-count]").textContent=rows.length?n(start+1)+"–"+n(start+subset.length)+" / "+n(rows.length)+" · "+(state.page+1)+"/"+pages+" 페이지":"0개";
    q("[data-prev]").disabled=state.page===0;q("[data-next]").disabled=state.page>=pages-1;
    q("[data-data-note]").textContent=state.tab==="products"?"게임의 계산 함수가 제공하는 등급별 합산 확률이며, 선수별 확률은 해당 등급 내 후보 수에 따라 달라집니다. 현재 카드 후보 "+n(data.cardCount)+"명.":"";
  }
  function switchTab(tab,keepFilter=false){
    state.tab=tab;state.page=0;state.term="";search.value="";
    if(!keepFilter){state.league="";state.club="";}
    draw();
  }
  container.addEventListener("click",event=>{
    if(!isCurrent())return;
    const b=event.target.closest("button");if(!b)return;
    if(b.hasAttribute("data-data-refresh")){reload();return;}
    if(b.dataset.tab){switchTab(b.dataset.tab);return;}
    if(b.dataset.league){state.league=b.dataset.league;state.club="";switchTab("clubs",true);return;}
    if(b.dataset.club){const c=data.clubs.find(t=>t.id===b.dataset.club);if(c){state.league=c.leagueId;state.club=c.id;switchTab("players",true);}return;}
    if(b.hasAttribute("data-prev")){state.page--;draw();}
    if(b.hasAttribute("data-next")){state.page++;draw();}
  },{signal:container.dataAbort.signal});
  search.addEventListener("input",()=>{state.term=search.value;state.page=0;draw();});
  league.addEventListener("change",()=>{state.league=league.value;state.club="";state.page=0;draw();});
  club.addEventListener("change",()=>{state.club=club.value;state.page=0;draw();});
  draw();
}
export async function mountGameData(container,isCurrent) {
  container.dataAbort?.abort();
  const controller=new AbortController();container.dataAbort=controller;
  const current=()=>!controller.signal.aborted&&isCurrent();
  container.innerHTML='<section class="panel" role="status">실제 게임 데이터 불러오는 중…</section>';
  try {
    const data=await loadCatalog();
    if(current())renderData(container,data,current,()=>mountGameData(container,isCurrent));
  } catch(error) {
    if(!current())return;
    container.innerHTML='<section class="panel"><p role="alert">게임 원본 데이터 조회 실패: '+e(error.message||"알 수 없는 오류")+'</p><button class="table-button" type="button">다시 시도</button></section>';
    container.querySelector("button").addEventListener("click",()=>mountGameData(container,isCurrent));
  }
}

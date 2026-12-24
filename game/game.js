"use strict";
const core=window.FIFOSCore, el=document.getElementById("game-app"), base=new URL("../",document.currentScript.src);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=v=>Number(v).toLocaleString("ko-KR"), state={page:"launch",step:1,manager:"",country:"",league:"",club:"",career:null,tab:"overview",error:"",storageError:""};
let leagues=[],saves=[];
const currentLeague=()=>leagues.find(l=>l.id===state.league), byClub=id=>leagues.flatMap(l=>l.teams).find(t=>t.id===id);
function logo(t,cls="club-mark"){const p=t?.crest?.primaryPath;return p&&/^public\/assets\/[a-z0-9_./-]+$/i.test(p)&&!p.includes("..")?'<img class="'+cls+'" src="'+esc(new URL(p,base).href)+'" alt="">':'<span class="'+cls+' club-initial">'+esc(t?.shortName||"FC")+'</span>';}
const button=(label,action,classes="button",disabled=false)=>'<button type="button" class="'+classes+'" data-action="'+action+'" '+(disabled?"disabled":"")+'>'+esc(label)+'</button>';
function readSaves(){try{saves=core.read(localStorage);state.storageError=""}catch(e){saves=[];state.storageError="저장소를 읽을 수 없습니다. 기존 데이터 보호를 위해 새로 저장하지 않습니다. "+e.message}}
function launch(){el.innerHTML='<section class="launch"><div class="launch-inner"><div class="hero-kicker">FIFOS CAREER</div><h1>감독 커리어</h1><p>새 감독으로 부임하거나 저장된 커리어를 이어가세요.</p><div class="launch-actions">'+button("새로운 커리어","new","button primary")+button("이어하기","saves","button secondary",!saves.length)+'</div><p class="small-note">현재 선수단이 등록된 잉글랜드 1·2부에서 시작할 수 있습니다. 다른 리그는 구단 도감에서 확인할 수 있습니다.</p>'+(state.storageError?'<p role="alert" class="error">'+esc(state.storageError)+'</p>':'')+'</div></section>';}
function saveList(){el.innerHTML='<section class="workspace"><div class="workspace-head"><h1>저장된 커리어</h1>'+button("돌아가기","launch","button secondary")+'</div><div class="save-list">'+(saves.length?saves.map(s=>{const t=byClub(s.clubId);return '<button type="button" class="save-card" data-save="'+esc(s.id)+'">'+logo(t)+'<span><strong>'+esc(s.manager)+'</strong><small>'+esc(t?.nameKo||s.clubId)+' · '+esc(s.season)+' · '+s.round+'라운드</small></span><span>이어하기</span></button>'}).join(""):'<p>저장된 커리어가 없습니다.</p>')+'</div>'+(state.error?'<p class="error" role="alert">'+esc(state.error)+'</p>':'')+'</section>';}
function wizard(){
 const step=state.step, league=currentLeague(), club=byClub(state.club), names=["감독 정보","국가","리그","구단","부임 확인"];let content="";
 if(step===1)content='<label class="field-label" for="manager">감독 이름</label><input id="manager" class="game-input" type="text" maxlength="24" autocomplete="off" placeholder="감독 이름을 입력하세요" value="'+esc(state.manager)+'"><p class="small-note">이 이름으로 커리어가 저장됩니다.</p>';
 if(step===2)content='<div class="choices">'+Object.entries(core.COUNTRIES).map(([code,name])=>{const ls=leagues.filter(l=>l.id.startsWith(code)),ready=ls.some(l=>l.ready);return '<button class="choice '+(state.country===code?"selected":"")+'" data-country="'+code+'" type="button"><strong>'+esc(name)+'</strong><span>'+ls.length+'개 디비전 · '+ls.reduce((n,l)=>n+l.teams.length,0)+'구단</span><small>'+ (ready?"커리어 가능":"선수단 제작 중")+'</small></button>'}).join("")+'</div>';
 if(step===3)content='<div class="choices">'+leagues.filter(l=>l.id.startsWith(state.country)).map(l=>'<button class="choice '+(state.league===l.id?"selected":"")+'" data-league="'+esc(l.id)+'" type="button" '+(!l.ready?"disabled":"")+'><strong>'+esc(l.nameKo)+'</strong><span>'+l.teams.length+'개 구단</span><small>'+(l.ready?"선택 가능":"선수단 제작 중 · 시작 불가")+'</small></button>').join("")+'</div>';
 if(step===4)content='<div class="choices club-choices">'+(league?.teams||[]).map(t=>'<button class="choice club-choice '+(state.club===t.id?"selected":"")+'" data-club="'+esc(t.id)+'" type="button">'+logo(t)+'<span><strong>'+esc(t.nameKo)+'</strong><small>'+esc(t.city)+' · '+t.players.length+'명</small></span><b>'+esc(t.strength?.rating?.toFixed(1)||"미정")+'</b></button>').join("")+'</div>';
 if(step===5&&club)content='<div class="appointment">'+logo(club,"appointment-logo")+'<div><h2>'+esc(club.nameKo)+'</h2><p>'+esc(league.nameKo)+' · 2026/27</p><p><strong>'+esc(state.manager)+'</strong> 감독</p><p>'+esc(club.stadium.nameKo||club.stadium.name)+' · '+num(club.stadium.capacity)+'석</p></div></div><p class="small-note">첫 시즌 홈·원정 일정이 생성됩니다. 이 빌드에서는 경기 결과를 진행하지 않습니다.</p>';
 const blocked=step===1?!state.manager.trim():step===2?!state.country:step===3?!league?.ready:step===4?!club:false;
 el.innerHTML='<section class="workspace wizard"><div class="workspace-head"><h1>새로운 커리어</h1>'+button("종료","launch","button secondary")+'</div><ol class="steps">'+names.map((name,i)=>'<li class="'+(step===i+1?"current":step>i+1?"complete":"")+'">'+esc(name)+'</li>').join("")+'</ol><div class="wizard-body"><h2>'+esc(names[step-1])+'</h2>'+content+(state.error?'<p role="alert" class="error">'+esc(state.error)+'</p>':'')+'<div class="wizard-actions">'+button("이전",step===1?"launch":"back","button secondary")+button(step===5?"감독 부임":"다음",step===5?"start":"next","button primary",blocked)+'</div></div></section>';
}
function dashboard(){
 const s=state.career,l=leagues.find(x=>x.id===s.leagueId),t=l?.teams.find(x=>x.id===s.clubId);if(!t){state.error="현재 데이터에서 구단을 찾을 수 없습니다.";state.page="saves";return saveList()}
 const fixtures=s.fixtures.filter(f=>f.home===t.id||f.away===t.id), next=fixtures.find(f=>f.round>=s.round);
 const matchRows=fixtures.map(f=>{const home=f.home===t.id,op=byClub(home?f.away:f.home);return '<tr><td>'+f.round+'</td><td>'+(home?"홈":"원정")+'</td><td>'+esc(op?.nameKo||"미정")+'</td><td>예정</td></tr>'}).join("");
 let body="";
 if(state.tab==="overview")body='<div class="dash-grid"><article class="dash-card"><h2>다음 경기</h2>'+(next?'<div class="matchup">'+logo(byClub(next.home))+'<strong>'+esc(byClub(next.home)?.nameKo)+'</strong><span>VS</span><strong>'+esc(byClub(next.away)?.nameKo)+'</strong>'+logo(byClub(next.away))+'</div><p>'+next.round+'라운드 · 경기 예정</p>':'<p>일정 없음</p>')+'</article><article class="dash-card"><h2>구단 정보</h2><dl><div><dt>감독</dt><dd>'+esc(s.manager)+'</dd></div><div><dt>선수단</dt><dd>'+t.players.length+'명</dd></div><div><dt>홈구장</dt><dd>'+esc(t.stadium.nameKo||t.stadium.name)+'</dd></div><div><dt>경기장 수용 인원</dt><dd>'+num(t.stadium.capacity)+'석</dd></div></dl></article><article class="dash-card wide"><h2>시즌 준비</h2><p>감독 부임과 홈·원정 대진 생성을 완료했습니다. 전술 설정, 경기 시뮬레이션 및 실제 결과 반영은 이후 개발 단계입니다.</p></article></div>';
 if(state.tab==="squad")body='<section class="dash-card"><h2>선수단 · '+t.players.length+'명</h2><div class="table-scroll"><table><thead><tr><th>번호</th><th>이름</th><th>포지션</th><th>나이</th><th>OVR</th><th>구분</th></tr></thead><tbody>'+t.players.map(p=>'<tr><td>'+p.shirtNumber+'</td><td>'+esc(p.nameKo||p.name)+'</td><td>'+esc(p.position)+'</td><td>'+p.age+'</td><td>'+p.overall+'</td><td>'+(t.startingXI.includes(p.id)?"선발":"후보")+'</td></tr>').join("")+'</tbody></table></div></section>';
 if(state.tab==="schedule")body='<section class="dash-card"><h2>정규 리그 일정 · '+fixtures.length+'경기</h2><div class="table-scroll"><table><thead><tr><th>라운드</th><th>홈/원정</th><th>상대</th><th>상태</th></tr></thead><tbody>'+matchRows+'</tbody></table></div></section>';
 el.innerHTML='<section class="workspace dashboard"><div class="workspace-head club-head">'+logo(t,"appointment-logo")+'<div><h1>'+esc(t.nameKo)+'</h1><p>'+esc(l.nameKo)+' · '+esc(s.season)+' · '+esc(s.manager)+' 감독</p></div>'+button("시작 화면","launch","button secondary")+'</div><div class="game-nav" role="group" aria-label="커리어 메뉴">'+[["overview","개요"],["squad","선수단"],["schedule","경기 일정"]].map(([v,n])=>'<button type="button" data-tab="'+v+'" class="'+(state.tab===v?"active":"")+'">'+n+'</button>').join("")+'</div>'+body+'</section>';
}
function render(){if(state.page==="wizard")wizard();else if(state.page==="saves")saveList();else if(state.page==="dashboard")dashboard();else launch();}
el.addEventListener("input",e=>{if(e.target.id==="manager"){state.manager=e.target.value;const b=el.querySelector('[data-action="next"]');if(b)b.disabled=!state.manager.trim()}});
el.addEventListener("click",e=>{const b=e.target.closest("button");if(!b||b.disabled)return;state.error="";
 if(b.dataset.country){state.country=b.dataset.country;state.league="";state.club="";return render()}
 if(b.dataset.league){state.league=b.dataset.league;state.club="";return render()}
 if(b.dataset.club){state.club=b.dataset.club;return render()}
 if(b.dataset.tab){state.tab=b.dataset.tab;return render()}
 if(b.dataset.save){const saved=saves.find(s=>s.id===b.dataset.save),l=leagues.find(x=>x.id===saved?.leagueId);if(!saved||!l?.ready||!l.teams.some(t=>t.id===saved.clubId)){state.error="현재 구단 데이터로 불러올 수 없습니다.";return render()}state.career=saved;state.page="dashboard";state.tab="overview";return render()}
 switch(b.dataset.action){
 case "launch":state.page="launch";readSaves();break;
 case "new":state.page="wizard";state.step=1;state.manager="";state.country="";state.league="";state.club="";break;
 case "saves":readSaves();state.page="saves";break;
 case "back":state.step=Math.max(1,state.step-1);break;
 case "next":if(state.step===1&&!state.manager.trim()||state.step===2&&!state.country||state.step===3&&!currentLeague()?.ready||state.step===4&&!byClub(state.club))return;state.step=Math.min(5,state.step+1);break;
 case "start":try{const id=globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2),s=core.createCareer(state.manager,currentLeague(),state.club,id);core.write(localStorage,s);state.career=s;state.page="dashboard";state.tab="overview";readSaves()}catch(err){state.error=err.message||"저장 실패"}break;
 default:return;
 }render();
});
async function init(){try{const raw=await Promise.all(core.FILES.map(n=>fetch(new URL("data/"+n+".json?v=career-v1",base)).then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.json()})));leagues=core.world(raw);readSaves();render()}catch(e){el.innerHTML='<section class="launch"><h1>게임 데이터를 불러오지 못했습니다.</h1><p>새로고침 후 다시 시도하세요.</p><a class="button secondary" href="../">홈으로</a></section>';console.error(e)}}
init();

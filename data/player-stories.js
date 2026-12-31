"use strict";
(function(root){
 const catalog=[{"id":"finisher","name":"골 결정력","description":"골문 앞 찬스를 마무리하는 능력이 뛰어납니다.","group":"attack","color":"#ac5148"},{"id":"distance-shot","name":"중거리 슈팅","description":"박스 밖에서도 위협적인 슈팅을 시도합니다.","group":"attack","color":"#ac5148"},{"id":"curl-shot","name":"감아차기","description":"수비 바깥으로 휘어 들어가는 슈팅에 강합니다.","group":"attack","color":"#ac5148"},{"id":"volley","name":"발리 슈팅","description":"공중에서 들어오는 공을 빠르게 처리합니다.","group":"attack","color":"#ac5148"},{"id":"aerial","name":"공중 지배","description":"헤딩 타점과 제공권 경합에 강합니다.","group":"attack","color":"#ac5148"},{"id":"off-ball","name":"침투 본능","description":"수비 뒷공간을 읽고 적절한 시점에 움직입니다.","group":"attack","color":"#ac5148"},{"id":"dribbler","name":"드리블 마스터","description":"좁은 공간에서 볼을 유지하며 돌파합니다.","group":"attack","color":"#ac5148"},{"id":"trickster","name":"개인기 천재","description":"예측하기 어려운 방향 전환과 볼 컨트롤에 능합니다.","group":"attack","color":"#ac5148"},{"id":"first-step","name":"폭발적인 가속","description":"정지 상태에서 상대보다 빨리 가속합니다.","group":"attack","color":"#ac5148"},{"id":"composure","name":"골문 앞 침착함","description":"압박받는 득점 기회에도 균형을 유지합니다.","group":"attack","color":"#ac5148"},{"id":"vision","name":"넓은 시야","description":"멀리 있는 동료와 패스 공간을 빠르게 발견합니다.","group":"tactics","color":"#3a70a4"},{"id":"creative-pass","name":"창의적인 패스","description":"예상하기 어려운 패스 선택으로 수비를 흔듭니다.","group":"tactics","color":"#3a70a4"},{"id":"lob-pass","name":"로빙 패스","description":"수비 머리 위로 넘기는 패스에 능합니다.","group":"tactics","color":"#3a70a4"},{"id":"crossing","name":"정교한 크로스","description":"측면에서 공격수가 받기 좋은 공을 보냅니다.","group":"tactics","color":"#3a70a4"},{"id":"link-play","name":"빠른 연계","description":"짧은 패스를 빠르게 주고받는 플레이에 강합니다.","group":"tactics","color":"#3a70a4"},{"id":"space","name":"공간 이해","description":"공이 없는 순간의 움직임과 공간 선택이 좋습니다.","group":"tactics","color":"#3a70a4"},{"id":"tempo","name":"경기 조율","description":"경기 템포를 늦추거나 높이는 판단에 능합니다.","group":"tactics","color":"#3a70a4"},{"id":"hold-ball","name":"볼 키핑","description":"몸싸움과 압박 속에서 소유권을 지킵니다.","group":"tactics","color":"#3a70a4"},{"id":"two-footed","name":"양발 활용","description":"양쪽 발을 활용하는 숙련도가 높습니다.","group":"tactics","color":"#3a70a4"},{"id":"adaptable","name":"전술 적응력","description":"여러 역할에서 전술 지시를 빠르게 이해합니다.","group":"tactics","color":"#3a70a4"},{"id":"anticipation","name":"수비 본능","description":"공격 전개를 예측해 위험 지역을 미리 막습니다.","group":"defence","color":"#407b73"},{"id":"tackle","name":"강력한 태클","description":"볼을 향한 경합과 태클 타이밍에 강합니다.","group":"defence","color":"#407b73"},{"id":"marking","name":"대인 방어","description":"상대 선수의 움직임을 따라가는 데 능합니다.","group":"defence","color":"#407b73"},{"id":"shot-stopper","name":"선방 본능","description":"골키퍼의 위기 선방이 강점입니다.","group":"defence","color":"#407b73"},{"id":"reflex","name":"빠른 반사신경","description":"짧은 거리의 슈팅에 민첩하게 반응합니다.","group":"defence","color":"#407b73"},{"id":"strength","name":"강한 피지컬","description":"접촉 상황에서 버티는 힘이 뛰어납니다.","group":"defence","color":"#407b73"},{"id":"endurance","name":"뛰어난 지구력","description":"긴 경기에서도 활동량을 유지하는 편입니다.","group":"defence","color":"#407b73"},{"id":"sprinter","name":"스프린터","description":"직선 주행에서 최고 속도가 강점입니다.","group":"defence","color":"#407b73"},{"id":"durable","name":"강한 내구성","description":"신체 회복 및 지속적인 경기 참여에 강점을 보입니다.","group":"defence","color":"#407b73"},{"id":"balance","name":"균형 감각","description":"방향 전환과 접촉 후 중심 유지가 좋습니다.","group":"defence","color":"#407b73"},{"id":"consistent","name":"꾸준함","description":"경기마다 일정한 경기력을 유지하는 성향입니다.","group":"mentality","color":"#a0803e"},{"id":"leader","name":"타고난 리더","description":"동료를 독려하고 경기 흐름을 정리하는 성향입니다.","group":"mentality","color":"#a0803e"},{"id":"big-game","name":"큰 경기의 강자","description":"중요한 경기에서 집중력을 발휘합니다.","group":"mentality","color":"#a0803e"},{"id":"hard-worker","name":"성실한 훈련","description":"반복 훈련과 부족한 점 개선에 적극적입니다.","group":"mentality","color":"#a0803e"},{"id":"late-bloomer","name":"대기만성","description":"장기적인 경험 축적을 통한 성장이 기대됩니다.","group":"mentality","color":"#a0803e"},{"id":"gifted","name":"천부적 재능","description":"새로운 기술을 빠르게 익힐 잠재력을 보입니다.","group":"mentality","color":"#a0803e"},{"id":"loyal","name":"구단 충성심","description":"장기적인 소속감과 팀에 대한 애착이 강합니다.","group":"mentality","color":"#a0803e"},{"id":"football-iq","name":"높은 축구 지능","description":"경기 상황을 해석하고 올바른 위치를 고릅니다.","group":"mentality","color":"#a0803e"},{"id":"competitive","name":"승부욕","description":"경합과 경기 결과에 대한 동기부여가 강합니다.","group":"mentality","color":"#a0803e"},{"id":"team-player","name":"팀 플레이어","description":"개인 성과보다 팀의 전개와 협력을 우선합니다.","group":"mentality","color":"#a0803e"},{"id":"injury-prone","name":"잦은 부상","description":"부상 이력이 있어 회복과 출전 관리가 필요합니다.","group":"risk","color":"#aa5358"},{"id":"low-stamina","name":"체력 부족","description":"경기 후반 활동량 관리가 필요합니다.","group":"risk","color":"#aa5358"},{"id":"volatile","name":"기복 심함","description":"경기마다 집중력과 경기력 편차가 나타납니다.","group":"risk","color":"#aa5358"},{"id":"fragile-mentality","name":"약한 멘탈","description":"실수나 압박이 이어질 때 자신감 회복이 필요합니다.","group":"risk","color":"#aa5358"},{"id":"hothead","name":"다혈질","description":"격한 상황에서 감정 조절이 과제로 남습니다.","group":"risk","color":"#aa5358"},{"id":"individualist","name":"개인주의","description":"개인 플레이와 팀의 연계 균형이 필요합니다.","group":"risk","color":"#aa5358"},{"id":"lazy-training","name":"훈련 태만","description":"훈련 집중력과 일관된 루틴을 개선할 필요가 있습니다.","group":"risk","color":"#aa5358"},{"id":"transfer-ambition","name":"이적 야망","description":"상위 수준의 도전에 대한 열망이 강한 편입니다.","group":"risk","color":"#aa5358"},{"id":"early-decline","name":"빠른 노쇠화","description":"강도 높은 일정에서 장기적인 체력 관리가 필요합니다.","group":"risk","color":"#aa5358"},{"id":"low-defence","name":"수비 가담 부족","description":"수비 전환 시 위치와 활동량을 보완할 필요가 있습니다.","group":"risk","color":"#aa5358"},{"id":"legacy-local","name":"로컬보이","description":"기존 커리어 성장 특성 · 레벨업 추가 성장 포인트 보너스가 유지됩니다.","group":"legacy","color":"#4686b2"},{"id":"legacy-prospect","name":"유망주","description":"기존 커리어 성장 특성 · 레벨업 추가 성장 포인트 보너스가 유지됩니다.","group":"legacy","color":"#55a37e"},{"id":"legacy-hidden","name":"히든스타플레이어","description":"기존 커리어 성장 특성 · 레벨업 추가 성장 포인트 보너스가 유지됩니다.","group":"legacy","color":"#cda356"}];
 const traits=new Map(catalog.map(t=>[t.id,Object.freeze(t)]));
 const doc=root.document;
 const base=doc?.currentScript?.src?new URL("../",doc.currentScript.src):null;
 const cache=new Map(),pending=new Map();
 const gradeNames={bronze:"브론즈",silver:"실버",gold:"골드",legacy:"성장 특성",high:"높은 주의",moderate:"주의"};
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const sourceId=p=>String(typeof p==="string"?p:p?.id??"").replace(/^PACK-/,"");
 const clubKey=id=>/^(?:ENG1-[A-T]|ENG2-[A-X]|ENG3-[A-R]|ENG4-[A-R]|GER1-[A-R]|GER2-[A-R]|GER3-[A-P]|GER4-[A-P]|FRA1-[A-R]|FRA2-[A-R]|FRA3-[A-P]|FRA4-[A-P]|ITA1-[A-T]|ITA2-[A-P]|ITA3-[A-P]|ITA4-[A-P]|NED1-[A-P]|ESP1-[A-T]|ESP2-[A-R])-\d{2}$/.test(id)?id.slice(0,6).toLowerCase():null;
 const asset=id=>base?new URL("public/assets/traits/"+id+".svg",base).href:"";
 const legacyKey=(p,c)=>c?root.FIFOSGrowth?.trait?.(c,p?.id):null;
 function badge(id,grade){
  const t=traits.get(id);if(!t)return "";
  const effect=root.FIFOSPlayerTraits?.describe(id);const detail=effect?(t.description+" "+effect+"."):t.description;
  return '<div class="fe-story-trait fe-story-grade-'+esc(grade)+'"><span class="fe-story-icon"><img src="'+esc(asset(id))+'" width="42" height="42" alt="" loading="lazy"></span><div><div class="fe-story-trait-title"><b>'+esc(t.name)+'</b><small>'+esc(gradeNames[grade]||"")+'</small></div><p>'+esc(detail)+'</p></div></div>';
 }
 function legacyView(key){return ["local","prospect","hidden"].includes(key)?'<div class="fe-story-sub"><h4>커리어 성장 특성</h4>'+badge("legacy-"+key,"legacy")+'</div>':"";}
 // The public catalog keeps its historical estimate. A career dossier only
 // shows its own training target or an observed scout range, never the hidden
 // target and legacy talent of another club's player.
 function potentialContext(p,career,own){
  const D=root.FIFOSDevelopment;
  if(!career||typeof own!=="boolean")return {kind:career?"collection":"catalog",value:"",detail:""};
  if(own&&D){const goal=D.potential(p);return {kind:"own",value:Number.isFinite(goal)?String(goal):"—",detail:"강화 제외 · 집중 성장 목표"};}
  const a=D?.assessment(career,p),known=Number.isFinite(a?.low)&&Number.isFinite(a?.high);
  if(known)return {kind:"observed",value:a.low+"–"+a.high,detail:a.status==="pending"?"정밀 관찰 중 · 1차 범위":a.stage===2?"정밀 관찰 완료":"1차 관찰 완료"};
  return {kind:"unknown",value:"미확인",detail:a?.status==="pending"?"1차 관찰 중":"스카우트 보고서에서 확인"};
 }
 function potentialView(r,ctx){
  const p=r.potential,publicView=ctx.kind==="catalog"||ctx.kind==="collection";
  const label=publicView?"초기 예상 잠재력":ctx.kind==="own"?"커리어 육성 목표":"관찰 잠재력";
  const value=publicView?p.low+"–"+p.high:ctx.value;
  const note=publicView?p.curve:ctx.detail;
  return '<div class="fe-story-potential" data-potential-kind="'+esc(ctx.kind)+'"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong><span>'+esc(note)+'</span></div>';
 }
 function body(r,key,ctx){
  if(!r)return '<h3>선수 이야기 · 고유 특성</h3>'+legacyView(key)+'<p class="fe-story-status">해당 리그의 고유 서사는 순차 적용됩니다.</p>';
  return '<header class="fe-story-header"><div><h3>선수 이야기 · 고유 특성</h3><p>'+esc(r.originClub)+' · 2026/27 스카우팅 기록</p></div>' +potentialView(r,ctx)+'</header>'+
   '<div class="fe-story-sub"><h4>강점 · 고유 재능</h4><div class="fe-story-grid">'+r.positive.map(t=>badge(t.id,t.grade)).join("")+'</div></div>'+
   '<div class="fe-story-sub"><h4>약점 · 관리가 필요한 부분</h4><div class="fe-story-grid">'+r.negative.map(t=>badge(t.id,t.risk)).join("")+'</div></div>'+
   legacyView(key)+'<div class="fe-story-focus"><b>육성 포인트</b><p>'+esc(r.developmentFocus)+'</p></div>'+
   '<details class="fe-story-history" open><summary>유소년 시절과 커리어</summary><div class="fe-story-copy"><h4>성장 배경</h4><p>'+esc(r.background)+'</p><h4>유소년 시절</h4><p>'+esc(r.youth)+'</p><h4>선수 경력 · 이적 이야기</h4><p>'+esc(r.career)+'</p><h4>선수의 목표</h4><p>'+esc(r.goal)+'</p></div><ol class="fe-story-timeline">'+r.timeline.map(t=>'<li><time>'+esc(t.year)+'</time><div><b>'+esc(t.label)+'</b><p>'+esc(t.detail)+'</p></div></li>').join("")+'</ol></details>'+
   '<p class="fe-story-note">도감의 초기 예상 잠재력은 2026/27 기준 참고값입니다. 커리어에서는 내 선수의 육성 목표 또는 관찰이 끝난 잠재력만 표시합니다. 기존 성장 PT와 육성 기준은 유지됩니다. 고유 특성은 경기·체력·부상·훈련·선수 심리에 적용됩니다. 기본 OVR과 카드 능력치는 유지되며, 특성 중복 효과는 제한됩니다.</p>';
 }
 function get(p){
  const id=sourceId(p),key=clubKey(id);if(!key)return Promise.resolve(null);
  if(cache.has(key))return Promise.resolve(cache.get(key)[id]||null);
  if(!base)return Promise.resolve(null);
  if(!pending.has(key)){
   const request=root.fetch(new URL("data/player-stories/"+key+".json?v="+(/^ned1-/.test(key)?"nedreserve11":/^ita[34]-/.test(key)?"25-copy2":"15"),base)).then(r=>{if(!r.ok)throw Error("선수 이야기 로드 실패");return r.json();}).then(data=>{if(data.schemaVersion!==1||!data.players||typeof data.players!=="object")throw Error("지원하지 않는 선수 이야기 데이터");cache.set(key,data.players);return data.players;}).finally(()=>pending.delete(key));
   pending.set(key,request);
  }
  return pending.get(key).then(players=>players[id]||null);
 }
 function update(section){
  const id=section.dataset.feStoryId,key=section.dataset.feStoryLegacy,ctx={kind:section.dataset.potentialKind||"catalog",value:section.dataset.potentialValue||"",detail:section.dataset.potentialDetail||""};
  if(section.dataset.storyStatus!=="loading")return Promise.resolve();
  section.dataset.storyStatus="pending";
  return get(id).then(r=>{if(section.isConnected&&section.dataset.feStoryId===id){section.innerHTML=body(r,key,ctx);section.dataset.storyStatus="ready";}}).catch(()=>{if(section.isConnected&&section.dataset.feStoryId===id){section.innerHTML='<h3>선수 이야기 · 고유 특성</h3>'+legacyView(key)+'<p class="fe-story-status">정보를 불러오지 못했습니다. 상세창을 다시 열어 주세요.</p>';section.dataset.storyStatus="error";}});
 }
 function hydrate(container=doc){
  if(!container)return Promise.resolve([]);
  return Promise.all(Array.from(container.querySelectorAll('.fe-story-dossier[data-story-status="loading"]')).map(update));
 }
 function render(p,career,own){
  const ctx=potentialContext(p,career,own),id=sourceId(p),key=own===false?"":legacyKey(p,career)||"",club=clubKey(id),loaded=club&&cache.has(club),wait=!!(club&&!loaded&&base);
  const r=loaded?cache.get(club)[id]:null;
  if(wait&&doc)Promise.resolve().then(()=>hydrate(doc));
  return '<section class="fe-story-dossier" data-fe-story-id="'+esc(id)+'" data-fe-story-legacy="'+esc(key)+'" data-potential-kind="'+esc(ctx.kind)+'" data-potential-value="'+esc(ctx.value)+'" data-potential-detail="'+esc(ctx.detail)+'" data-story-status="'+(wait?"loading":"ready")+'">'+(wait?'<h3>선수 이야기 · 고유 특성</h3>'+legacyView(key)+'<p class="fe-story-status" role="status">스카우팅 정보를 불러오는 중…</p>':body(r,key,ctx))+'</section>';
 }
 root.FORZAPlayerStories=Object.freeze({catalog:Object.freeze(catalog.map(Object.freeze)),sourceId,get,render,hydrate,potentialContext});
})(typeof window!=="undefined"?window:globalThis);

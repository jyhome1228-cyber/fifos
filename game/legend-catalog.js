"use strict";
(function(root){
 const SERIES=Object.freeze([
  {id:"star-challenger",name:"스타 챌린저"},
  {id:"ballon",name:"발롱도르"},
  {id:"moment",name:"원 모먼트"},
  {id:"pioneers",name:"파이오니어"},
  {id:"legend",name:"레전드 엘리트"},
  {id:"red",name:"레드 엘리트"},
  {id:"lost-nations",name:"로스트 네이션스"}
 ]);
 const PAGE_SIZE=24;
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const canon=id=>String(id??"").replace(/^PACK-/,"");
 const normalize=text=>String(text??"").normalize("NFKC").toLocaleLowerCase("ko-KR").trim();
 const seriesName=id=>SERIES.find(s=>s.id===id)?.name||"레전드";
 const STAT_NAMES={pace:"스피드",shooting:"슈팅",passing:"패스",dribbling:"드리블",defending:"수비",physical:"피지컬",diving:"다이빙",handling:"볼 처리",kicking:"킥",reflexes:"반사 신경",positioning:"위치 선정",stamina:"지구력",leadership:"리더십"};
 function ownership(copies=[],squad=[],archive=[]){
  const status=new Map();
  for(const p of archive)if(p?.id)status.set(canon(p.id),"storage");
  for(const c of copies)if(c?.playerId&&["storage","registered"].includes(c.state))status.set(canon(c.playerId),"storage");
  for(const p of squad)if(p?.id)status.set(canon(p.id),"squad");
  return status;
 }
 function model(players,status,ui={}){
  // Only stable collectible IDs are indexed. AI match instances never become cards.
  const legends=[...new Map(players.filter(p=>p?.id&&!p.aiOnly&&!/^AI-/.test(p.id)&&SERIES.some(s=>s.id===p.collection)).map(p=>[canon(p.id),p])).values()];
  const clubs=[...new Map(legends.filter(p=>p.collection==="star-challenger"&&p.sourceClubId).map(p=>[p.sourceClubId,p.sourceClubName||p.sourceClubId])).entries()].sort((a,b)=>a[1].localeCompare(b[1],"ko"));
  const counts=Object.fromEntries(SERIES.filter(s=>legends.some(p=>p.collection===s.id)).map(s=>[s.id,0]));
  for(const p of legends)counts[p.collection]++;
  const category=SERIES.some(s=>s.id===ui.series)?ui.series:"all",query=normalize(ui.query),club=category==="star-challenger"&&clubs.some(([id])=>id===ui.club)?ui.club:"all";
  const results=legends.filter(p=>(category==="all"||p.collection===category)&&(club==="all"||p.sourceClubId===club)&&(!ui.ownedOnly||status.has(canon(p.id)))&&(!query||[p.nameKo,p.name,p.nationality,p.position,p.overall,p.sourceClubName,seriesName(p.collection)].some(x=>normalize(x).includes(query))))
   .sort((a,b)=>b.overall-a.overall||String(a.nameKo||a.name).localeCompare(String(b.nameKo||b.name),"ko")||a.id.localeCompare(b.id));
  const pages=Math.max(1,Math.ceil(results.length/PAGE_SIZE)),page=Math.min(pages-1,Math.max(0,Math.floor(Number(ui.page)||0)));
  return {total:legends.length,owned:legends.filter(p=>status.has(canon(p.id))).length,counts,category,club,clubs,totalResults:results.length,pages,page,players:results.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE)};
 }
 const statusText=status=>status==="squad"?"선수단 등록":status==="storage"?"보유 중":"미보유";
 function card(p,base,owned){
  const art=root.FIFOSPlayerCards.art(p,null,base,{portraitHtml:root.FIFOSPlayerPacks.face(p,base,false),caption:p.collectionName});
  return '<button type="button" class="legend-catalog-card" data-legend-profile="'+esc(p.id)+'" data-collection="'+esc(p.collection)+'" aria-label="'+esc(p.nameKo||p.name)+' · OVR '+esc(p.overall)+' · '+statusText(owned)+' 상세정보"><span class="pack-player-card unified-pack-card" data-grade="'+esc(root.FIFOSPlayerPacks.grade(p).id)+'" style="--rarity:'+root.FIFOSPlayerPacks.grade(p).color+'">'+art+'</span><span class="legend-card-status" data-owned="'+Boolean(owned)+'">'+statusText(owned)+'</span></button>';
 }
 function resultMarkup(m,status,base){
  return '<div class="legend-catalog-result"><span role="status" aria-live="polite">'+m.totalResults+'명</span><span>OVR 높은 순</span></div>'+
   (m.players.length?'<div class="legend-catalog-grid">'+m.players.map(p=>card(p,base,status.get(canon(p.id)))).join("")+'</div>':'<div class="legend-catalog-empty">조건에 맞는 선수가 없습니다.</div>')+
   (m.pages>1?'<nav class="legend-catalog-pages" aria-label="도감 페이지"><button type="button" data-legend-page="'+(m.page-1)+'" '+(m.page===0?"disabled":"")+' aria-label="이전 페이지">이전</button><span>'+ (m.page+1)+' / '+m.pages+'</span><button type="button" data-legend-page="'+(m.page+1)+'" '+(m.page>=m.pages-1?"disabled":"")+' aria-label="다음 페이지">다음</button></nav>':"");
 }
 function view(players,status,base,ui={}){
  const m=model(players,status,ui);
  return '<section class="legend-catalog"><header class="legend-catalog-head"><h2>선수 도감</h2><div>보유 <strong>'+m.owned+' / '+m.total+'</strong>명</div></header>'+
   (m.counts["star-challenger"]?'<div class="legend-catalog-summary"><div class="legend-count-gold"><span>레전드</span><strong>'+(m.total-m.counts["star-challenger"])+'명</strong></div><div class="legend-count-blue"><span>스타 챌린저</span><strong>'+m.counts["star-challenger"]+'명</strong></div></div>':"")+
   '<div class="legend-catalog-tools"><div class="legend-catalog-series" role="group" aria-label="선수 카드 시리즈">'+[{id:"all",name:"전체"},...SERIES.filter(s=>m.counts[s.id])].map(s=>'<button type="button" data-legend-series="'+s.id+'" aria-pressed="'+(m.category===s.id)+'">'+s.name+' <span>'+(s.id==="all"?m.total:m.counts[s.id])+'</span></button>').join("")+'</div>'+
   '<div class="legend-catalog-filters"><input type="search" class="legend-catalog-search" data-legend-query aria-label="선수 검색" placeholder="선수명, 구단, 국적, OVR 검색" value="'+esc(ui.query||"")+'"><label><input type="checkbox" data-legend-owned '+(ui.ownedOnly?"checked":"")+'> 보유 선수만</label><label class="legend-club-filter" '+(m.category==="star-challenger"&&m.clubs.length?"":"hidden")+'><span>소속 구단</span><select data-legend-club aria-label="스타 챌린저 소속 구단"><option value="all">전체 구단</option>'+m.clubs.map(([id,name])=>'<option value="'+esc(id)+'" '+(m.club===id?"selected":"")+'>'+esc(name)+'</option>').join("")+'</select></label></div></div>'+
   '<div class="legend-catalog-results">'+resultMarkup(m,status,base)+'</div></section>';
 }
 function careerLine(p,stats){
  const year=p.profileEra?.primeYear;
  if(!year||!stats.length||!p.title)return "";
  const strengths={pace:"폭발적인 가속으로 뒷공간을 파고들었다",shooting:"짧은 슈팅 기회도 골로 연결했다",passing:"수비 사이로 찔러 넣는 패스로 공격의 길을 열었다",dribbling:"좁은 공간에서 첫 터치로 압박을 벗겨냈다",defending:"상대의 다음 패스를 읽고 한발 먼저 길목을 막았다",physical:"몸싸움에서도 중심을 지키며 공을 지켜냈다",stamina:"경기 막판까지 쉬지 않고 빈 공간을 메웠다",leadership:"동료들의 위치를 조율하며 경기 흐름을 바꿨다",diving:"몸을 길게 뻗어 골문 구석으로 향하는 슛을 걷어냈다",handling:"혼전에서도 공을 잡아내며 두 번째 슛을 허용하지 않았다",kicking:"정확한 킥으로 자기 진영에서 역습을 시작했다",reflexes:"눈앞에서 방향이 바뀐 슛까지 쳐냈다",positioning:"한발 앞선 위치 선정으로 상대의 선택지를 좁혔다"};
  const best=stats.reduce((a,b)=>b[1]>a[1]?b:a)[0];
  return year+"년, "+p.nameKo+"의 전성기. "+strengths[best]+".";
 }
 function profile(p,status,base){
  const stats=Object.entries(p.stats||{}).filter(([k,v])=>STAT_NAMES[k]&&Number.isFinite(v));
  const rows=[["소속 구단",p.sourceClubName],["국적",p.nationality],["포지션",p.position],["신장",p.heightCm&&p.heightCm+" cm"],["체중",p.weightKg&&p.weightKg+" kg"],["주발",({R:"오른발",L:"왼발",B:"양발"})[p.preferredFoot]],["전성기",p.profileEra?.primeYear&&p.profileEra.primeYear+"년"]].filter(([,v])=>v);
  return '<header class="legend-profile-header"><h2 id="legend-profile-title">선수 상세정보</h2><button type="button" data-legend-close aria-label="닫기" autofocus>×</button></header>'+
   '<div class="legend-profile-body"><div class="legend-profile-card">'+root.FIFOSPlayerPacks.playerCard(p,base,false,true)+'<span class="legend-card-status" data-owned="'+Boolean(status)+'">'+statusText(status)+'</span></div>'+
   '<div class="legend-profile-data"><span class="legend-profile-series">'+esc(seriesName(p.collection))+(p.collection==='star-challenger'?'':' · 레전드')+'</span><div class="legend-profile-name"><div><h3>'+esc(p.nameKo||p.name)+'</h3><p>'+esc(p.name)+'</p></div><div><small>OVR</small><strong>'+esc(p.overall)+'</strong></div></div>'+
   (p.title?'<p class="legend-profile-title">'+esc(p.title)+'</p><p style="font-size:13px;line-height:1.55;margin:5px 0 12px">'+esc(careerLine(p,stats))+'</p>':"")+'<dl class="legend-profile-meta">'+rows.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+esc(v)+'</dd></div>').join("")+'</dl>'+
   '<h4>기본 능력치</h4><div class="legend-profile-stats">'+stats.map(([k,v])=>'<div><span>'+STAT_NAMES[k]+'</span><b>'+v+'</b><i aria-hidden="true" style="--stat:'+Math.max(0,Math.min(v,100))+'%"></i></div>').join("")+'</div></div></div>';
 }
 function mount(panel,players,status,base,ui){
  if(!panel||panel.dataset.catalogMounted)return;
  panel.dataset.catalogMounted="1";
  const results=panel.querySelector(".legend-catalog-results");
  function update(scroll=false){
   const m=model(players,status,ui);ui.page=m.page;ui.club=m.club;const clubFilter=panel.querySelector(".legend-club-filter");if(clubFilter){clubFilter.hidden=m.category!=="star-challenger"||!m.clubs.length;clubFilter.querySelector("select").value=m.club;}
   panel.querySelectorAll("[data-legend-series]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.legendSeries===m.category)));
   results.innerHTML=resultMarkup(m,status,base);
   if(scroll)results.scrollIntoView({block:"start",behavior:"instant"});
  }
  panel.addEventListener("input",e=>{if(e.target.matches("[data-legend-query]")){ui.query=e.target.value;ui.page=0;update();}});
  panel.addEventListener("change",e=>{if(e.target.matches("[data-legend-owned]")){ui.ownedOnly=e.target.checked;ui.page=0;update();}else if(e.target.matches("[data-legend-club]")){ui.club=e.target.value;ui.page=0;update();}});
  panel.addEventListener("click",e=>{
   const b=e.target.closest("button");if(!b||b.disabled)return;
   if(b.dataset.legendSeries!==undefined){e.stopPropagation();ui.series=b.dataset.legendSeries;ui.club="all";ui.page=0;update();}
   else if(b.dataset.legendPage!==undefined){e.stopPropagation();ui.page=Number(b.dataset.legendPage);update(true);results.querySelector(".legend-catalog-card")?.focus({preventScroll:true});}
   else if(b.dataset.legendProfile!==undefined){
    e.stopPropagation();const p=players.find(p=>p.id===b.dataset.legendProfile&&SERIES.some(s=>s.id===p.collection));if(!p||panel.querySelector("dialog[open]"))return;
    const dialog=document.createElement("dialog");dialog.className="legend-profile-dialog";dialog.setAttribute("aria-labelledby","legend-profile-title");dialog.innerHTML=profile(p,status.get(canon(p.id)),base);
    dialog.addEventListener("click",e=>{if(e.target.closest("[data-legend-close]")||e.target===dialog){e.stopPropagation();dialog.close();}});
    dialog.addEventListener("close",()=>{dialog.remove();if(b.isConnected)b.focus({preventScroll:true});},{once:true});
    panel.append(dialog);dialog.showModal();
   }
  });
 }
 root.FIFOSLegendCatalog={SERIES,PAGE_SIZE,ownership,model,view,profile,mount};
})(globalThis);


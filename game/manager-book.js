"use strict";
(function(root){
 // The career book is a read-only projection of completed fixture/season and growth ledgers.
 // It deliberately does not create a second reward ledger or alter any existing saved career.
 const n=v=>Number.isFinite(v)&&v>=0?Math.trunc(v):0;
 const esc=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
 const fmt=v=>n(v).toLocaleString("ko-KR"),label=id=>root.FIFOSCore?.NAMES?.[id]||id||"미확인";
 const empty=()=>({w:0,d:0,l:0,gf:0,ga:0});
 const add=(a,b)=>{for(const k of Object.keys(a))a[k]+=n(b?.[k]);return a;};
 const valid=f=>Number.isInteger(f?.homeGoals)&&f.homeGoals>=0&&Number.isInteger(f?.awayGoals)&&f.awayGoals>=0;
 function matchStats(fixtures,id){
  const out=empty(),seen=new Set();
  for(const f of fixtures||[]){
   if(!valid(f)||![f.home,f.away].includes(id))continue;
   const key=[f.id||f.round||"",f.home,f.away,f.leg||""].join("|");if(seen.has(key))continue;seen.add(key);
   const home=f.home===id,forGoals=home?f.homeGoals:f.awayGoals,against=home?f.awayGoals:f.homeGoals;
   out.gf+=forGoals;out.ga+=against;
   // Shoot-outs settle a drawn score; aggregate wins do not turn a lost leg into a win.
   const pk=f.penaltyWinner||((f.homeGoals===f.awayGoals&&f.leg!==2)?f.tieWinner:null);
   if(forGoals>against||forGoals===against&&pk===id)out.w++;
   else if(forGoals<against||forGoals===against&&pk&&pk!==id)out.l++;
   else out.d++;
  }
  return out;
 }
 const roundFixtures=t=>(t||[]).flatMap(r=>r.fixtures||[]);
 function archivedCup(h,id){
  const total=matchStats(roundFixtures(h.domestic),id);
  for(const f of Object.values(h.playoffs||{}))add(total,matchStats(f,id));
  for(const t of Object.values(h.continental||{}))add(total,matchStats([...roundFixtures(t.groups),...roundFixtures(t.rounds)],id));
  return total;
 }
 function currentCup(c){
  const total=matchStats(roundFixtures(c.crownCup?.rounds),c.clubId);
  // Current European and promotion matches are committed to extraMatches.
  add(total,matchStats(Object.values(c.extraMatches||{}),c.clubId));return total;
 }
 function history(c){
  const map=new Map();
  for(const h of c.seasonHistory||[]){
   if(!h?.season||!h.ownLeague||h.season===c.season||map.has(h.season))continue;
   const club=h.clubId||c.seasonChallenges?.records?.[h.season]?.clubId||c.clubId;const row=h.tables?.[h.ownLeague]?.find(x=>x.id===club);if(!row)continue;
   const next=h.newLeague||h.ownLeague,same=next.slice(0,3)===h.ownLeague.slice(0,3);
   const up=same&&Number(next.slice(3))<Number(h.ownLeague.slice(3)),down=same&&Number(next.slice(3))>Number(h.ownLeague.slice(3));
   map.set(h.season,{season:h.season,league:h.ownLeague,next,up,down,rank:n(row.rank),stats:add(empty(),h.managedStats||row),cup:archivedCup(h,club),source:h});
  }
  return [...map.values()].sort((a,b)=>a.season.localeCompare(b.season));
 }
 function ladder(rows){
  let second=null,first=null;
  for(const r of rows){
   if(r.league==="ENG3"&&r.next==="ENG2"&&r.up&&!second)second=r.season;
   if(second&&r.league==="ENG2"&&r.next==="ENG1"&&r.up&&!first)first=r.season;
  }
  return {second,first,done:!!first};
 }
 function development(c,players=[],includeCounts=true){
  const names=new Map(),ages=new Map(),alloc=c.growth?.allocations||{};
  const remember=p=>{if(p?.id){if(p.nameKo||p.name)names.set(p.id,p.nameKo||p.name);if(Number.isFinite(p.age))ages.set(p.id,p.age);}};
  for(const h of c.seasonHistory||[])for(const p of h.clubStats?.players||[])remember(p);
  for(const group of [c.sales,c.signings,c.leagueDeals,c.specialPacks?.history])for(const x of group||[])if(x?.player)remember(x.player);
  for(const p of players)remember(p);
  let counts={};if(includeCounts&&Object.keys(alloc).length)try{counts=root.FIFOSGrowth?.appearances(c)||{}}catch{}
  const rows=Object.entries(alloc).map(([id,stats])=>{const pt=Object.values(stats||{}).reduce((sum,v)=>sum+n(v),0);return {id,name:names.get(id)||id,age:ages.get(id)??null,pt,matches:n(counts[id]),stats};}).filter(p=>p.pt>0).sort((a,b)=>b.pt-a.pt||b.matches-a.matches||String(a.name).localeCompare(String(b.name)));
  return {rows,trained:rows.length,points:rows.reduce((sum,p)=>sum+p.pt,0)};
 }
 function summarize(c,players=[],details=true){
  const records=history(c),league=empty(),cup=empty(),champions=new Map(),leagues=new Set();
  for(const r of records){add(league,r.stats);add(cup,r.cup);leagues.add(r.league);leagues.add(r.next);if(r.rank===1){if(!champions.has(r.league))champions.set(r.league,[]);champions.get(r.league).push(r.season);}}
  const managed=root.FIFOSJourney?.managed(c);const current=managed?managed.reduce((sum,{f,club})=>add(sum,matchStats([f],club)),empty()):matchStats(c.fixtures,c.clubId);add(league,current);add(cup,currentCup(c));leagues.add(c.leagueId);
  let final=null;try{final=root.FIFOSWorldSeason?.leagueRewardResult?.(c)||null}catch{}
  if(final?.rank===1){if(!champions.has(c.leagueId))champions.set(c.leagueId,[]);champions.get(c.leagueId).push(c.season);}
  const dev=development(c,players,details),path=ladder(records),promotions=records.filter(r=>r.up),total=add(add(empty(),league),cup),titles=[...champions.values()].reduce((a,x)=>a+x.length,0);
  const medals=[
   ["first-win","첫 승리",total.w,1,"정규 리그·컵·승강전 1승"],
   ["wins10","승리의 시작",total.w,10,"통산 10승"],
   ["wins50","승리의 명장",total.w,50,"통산 50승"],
   ["wins100","백전의 감독",total.w,100,"통산 100승"],
   ["promotion","승격의 기쁨",promotions.length,1,"첫 승격 확정"],
   ["eng1","3부에서 정상으로",Number(!!path.second)+Number(!!path.first),2,"3부 → 2부 → 1부 승격"],
   ["champion","리그 챔피언",titles,1,"정규 리그 첫 우승"],
   ["train5","선수 육성 전문가",dev.trained,5,"선수 5명에게 성장 PT 배분"],
   ["points20","성장의 설계자",dev.points,20,"통산 20 PT 배분"]
  ].map(([id,title,value,target,detail])=>({id,title,value:Math.min(value,target),target,detail,done:value>=target}));
  return {records,league,cup,total,champions,leagues,dev,path,promotions,titles,medals,current,final};
 }
 function mini(c){
  const x=summarize(c,[],false),done=x.medals.filter(m=>m.done).length;
  return '<section class="hub-panel manager-book-mini" aria-label="감독 커리어 업적"><div><h2>감독 커리어</h2><p>업적 '+done+' / '+x.medals.length+' · 통산 '+fmt(x.total.w)+'승 · 우승 '+fmt(x.titles)+'회 · 승격 '+fmt(x.promotions.length)+'회</p></div><button type="button" data-tab="achievements">커리어 기록 보기</button></section>';
 }
 function view(c,players=[],opts={}){
  const x=summarize(c,players),p=x.path,done=x.medals.filter(m=>m.done).length,crest=opts.leagueLogo||(()=>""),played=x.total.w+x.total.d+x.total.l;
  const stat=(k,v,unit="")=>'<div><span>'+k+'</span><strong>'+fmt(v)+'<small>'+unit+'</small></strong></div>';
  const pending=x.medals.filter(m=>!m.done).sort((a,b)=>b.value/b.target-a.value/a.target);
  const next=pending[0];
  const progress='<div class="mb-progress"><b>업적 달성 <em>'+done+' / '+x.medals.length+'</em></b><div aria-hidden="true">'+x.medals.map((_,i)=>i<done?'<i class="filled"></i>':'<i></i>').join("")+'</div></div>';
  const goal=next?'<div class="mb-goal"><small>다음 목표</small><strong>'+next.title+'</strong><span>'+next.detail+' · '+next.value+' / '+next.target+'</span></div>':'<div class="mb-goal"><strong>모든 업적 달성</strong></div>';
  const cards=[...pending,...x.medals.filter(m=>m.done)].map(m=>'<article class="mb-medal '+(m.done?'earned':'')+'"><span class="mb-medal-mark" aria-hidden="true">'+(m.done?'✓':Math.floor(m.value/m.target*100)+'%')+'</span><div><strong>'+m.title+'</strong><small>'+m.detail+'</small><div class="mb-bar" role="progressbar" aria-label="'+m.title+'" aria-valuemin="0" aria-valuemax="'+m.target+'" aria-valuenow="'+m.value+'"><i style="width:'+m.value/m.target*100+'%"></i></div></div><b>'+ (m.done?'달성':fmt(m.value)+' / '+fmt(m.target))+'</b></article>').join("");
  const route=[["ENG3","3부",p.second?"출발 기록":c.leagueId==="ENG3"||x.leagues.has("ENG3")?"진행 중":"미경험",x.leagues.has("ENG3")],["ENG2","2부",p.second?p.second+" 승격":"승격 대기",!!p.second],["ENG1","1부",p.first?p.first+" 승격":"승격 대기",!!p.first]].map(([id,name,desc,active])=>'<div class="mb-route-step '+(active?'visited':'')+(c.leagueId===id?' current':'')+'">'+crest(id)+'<div><strong>'+name+'</strong><span>'+esc(label(id))+'</span></div><small>'+(c.leagueId===id?'<b>현재 리그</b>':'')+esc(desc)+'</small></div>').join("");
  const seasons=x.records.slice().reverse().map(r=>'<tr><td>'+esc(r.season)+'</td><td>'+esc(label(r.league))+'</td><td>'+fmt(r.rank)+'위</td><td>'+fmt(r.stats.w)+'승 '+fmt(r.stats.d)+'무 '+fmt(r.stats.l)+'패</td><td>'+(r.rank===1?'<strong>우승</strong> ':'')+(r.up?'<strong>승격 · '+esc(label(r.next))+'</strong>':r.down?'강등 · '+esc(label(r.next)):'잔류')+'</td></tr>').join("");
  const ids=Object.keys(root.FIFOSCore?.NAMES||{}).filter(id=>x.leagues.has(id)||x.champions.has(id));
  const other=Object.keys(root.FIFOSCore?.NAMES||{}).filter(id=>!ids.includes(id));
  const trophy=id=>'<article>'+crest(id)+'<div><strong>'+esc(label(id))+'</strong><small>'+esc((x.champions.get(id)||[]).join(' · ')||"아직 우승 기록 없음")+'</small></div><b>'+fmt(x.champions.get(id)?.length)+'회</b></article>';
  const trained=x.dev.rows.map(p=>'<tr><td>'+esc(p.name)+'</td><td>'+fmt(p.pt)+' PT</td><td>'+fmt(p.matches)+'경기</td><td>'+esc(Object.entries(p.stats||{}).map(([k,v])=>({pace:"속도",shooting:"슈팅",passing:"패스",dribbling:"드리블",defending:"수비",physical:"피지컬",diving:"다이빙",handling:"핸들링",kicking:"킥",reflexes:"반사신경",positioning:"위치선정"}[k]||k)+" +"+n(v)).join(" · "))+'</td></tr>').join("");
  return '<section class="manager-book" aria-label="감독 커리어 업적"><header class="mb-head"><div><small>'+esc(c.season)+' 시즌 · '+esc(label(c.leagueId))+'</small><h1>감독 커리어 업적</h1><p>'+esc(c.manager)+' 감독의 통산 기록</p></div>'+goal+progress+'</header><section class="mb-stats" aria-label="통산 감독 성적">'+stat("통산 승리",x.total.w,"승")+stat("전체 경기",played,"경기")+stat("리그 우승",x.titles,"회")+stat("승격",x.promotions.length,"회")+stat("육성 선수",x.dev.trained,"명")+stat("배분한 성장 포인트",x.dev.points," PT")+'</section><p class="mb-note">정규 리그·국내 컵·유럽 대회·승강전 저장 기록 기준. 특별 대회는 별도 기록으로 관리됩니다. 리그 '+fmt(x.league.w)+'승 · 컵/승강전 '+fmt(x.cup.w)+'승 · '+fmt(x.total.d)+'무 · '+fmt(x.total.l)+'패</p><section class="mb-panel"><header><h2>3부에서 1부까지</h2><span>'+(p.done?'승격 여정 완료':p.second?'2부 승격 완료':'잉글랜드 승격 여정')+'</span></header><div class="mb-route">'+route+'</div></section><section class="mb-panel"><header><h2>감독 업적</h2><span>진행 중 '+pending.length+' · 달성 '+done+'</span></header><div class="mb-medals">'+cards+'</div></section><section class="mb-panel"><header><h2>리그별 우승 기록</h2><span>총 '+fmt(x.titles)+'회</span></header><div class="mb-trophies">'+ids.map(trophy).join("")+'</div>'+(other.length?'<details><summary>아직 도전하지 않은 리그 '+other.length+'개</summary><div class="mb-trophies">'+other.map(trophy).join("")+'</div></details>':'')+'</section><section class="mb-panel"><header><h2>시즌 및 승격 이력</h2><span>'+x.records.length+'시즌 완료</span></header><div class="mb-table-wrap"><table><thead><tr><th>시즌</th><th>리그</th><th>순위</th><th>승무패</th><th>결과</th></tr></thead><tbody><tr class="mb-live"><td>'+esc(c.season)+'</td><td>'+esc(label(c.leagueId))+'</td><td>'+(x.final?.rank?fmt(x.final.rank)+'위':'진행 중')+'</td><td>'+fmt(x.current.w)+'승 '+fmt(x.current.d)+'무 '+fmt(x.current.l)+'패</td><td>'+(x.final?.rank===1?'우승 확정 · 결산 대기':c.completedSeason?'결산 대기':'진행 중')+'</td></tr>'+seasons+'</tbody></table></div></section><section class="mb-panel"><header><h2>선수 육성 기록</h2><span>'+fmt(x.dev.trained)+'명 · '+fmt(x.dev.points)+' PT</span></header><p class="mb-note">실제로 배분한 성장 포인트 누적. 성장 인정 경기에는 기존 성장 규칙에 따른 후보 선수 인정이 포함될 수 있습니다.</p>'+(trained?'<div class="mb-table-wrap"><table><thead><tr><th>선수</th><th>배분 PT</th><th>성장 인정 경기</th><th>세부 능력치</th></tr></thead><tbody>'+trained+'</tbody></table></div>':'<p class="mb-empty">아직 배분한 성장 포인트가 없습니다. 선수들을 훈련해 첫 육성 기록을 남기세요.</p><button type="button" data-tab="training" class="mb-action">선수 성장</button>')+'</section></section>';
 }
 root.FIFOSManagerBook={summarize,history,ladder,development,matchStats,mini,view};
})(globalThis);

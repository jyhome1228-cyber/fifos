"use strict";
(function(root){
 const core=root.FIFOSCore,comp=root.FIFOSCompetitions;
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
 const tier=l=>Number(l.id.slice(3));
 const range=(a,b)=>a===b?a+"위":a+"–"+b+"위";
 // Presentation only: the existing season engine remains authoritative.
 function rankBands(l,upper,lower){
  const n=l.teams.length,r=comp.leagueRules(l.id),bands=[];
  const add=(from,to,kind,label)=>{if(to>=from)bands.push({from,to,kind,label});};
  let start=1;
  if(tier(l)===1){add(1,4,"cec","챔피언 유러피언 컵");add(5,8,"conf","컨퍼런스 유러피언 컵");start=9;}
  else if(upper&&r.automatic){add(1,r.automatic,"up","자동 승격");add(r.playoff[0],r.playoff.at(-1),"po","승격 플레이오프");start=r.playoff.at(-1)+1;}
  const down=lower?r.relegation:0;
  add(start,down?n-down-2:n,"safe","리그 잔류");
  if(down){add(n-down-1,n-down,"retention","잔류 플레이오프");add(n-down+1,n,"down","자동 강등");}
  return bands;
 }
 function model(world,requested,career){
  const active=world.filter(l=>l.ready!==false&&l.teams?.length>1&&Object.hasOwn(core.COUNTRIES,l.id.slice(0,3)));
  const countries=Object.entries(core.COUNTRIES).map(([code,name])=>({code,name,divisions:active.filter(l=>l.id.startsWith(code)).sort((a,b)=>tier(a)-tier(b))})).filter(c=>c.divisions.length);
  const country=countries.find(c=>c.code===requested)||countries.find(c=>c.code===career?.leagueId?.slice(0,3))||countries[0];
  if(!country)return null;
  const divisions=country.divisions.map((l,i,a)=>({id:l.id,name:l.nameKo||core.NAMES[l.id],level:tier(l),count:l.teams.length,games:(l.teams.length-1)*2,own:l.id===career?.leagueId,bands:rankBands(l,a.find(q=>tier(q)===tier(l)-1),a.find(q=>tier(q)===tier(l)+1))}));
  const pairs=divisions.flatMap(upper=>{const lower=divisions.find(d=>d.level===upper.level+1);return lower?[{upper,lower,matches:[{upperRank:upper.count-3,lowerRank:3},{upperRank:upper.count-2,lowerRank:4}]}]:[];});
  const entrants=divisions.reduce((sum,l)=>sum+l.count,0),power=2**Math.floor(Math.log2(entrants));
  const cupStages=[];
  if(entrants>power)cupStages.push({name:"예선",count:entrants,legs:1,byes:2*power-entrants,matches:entrants-power});
  for(let size=power;size>=2;size/=2)cupStages.push({name:size===2?"결승":size+"강",count:size,legs:size===8||size===4?2:1});
  const currentCountry=career?.leagueId?.startsWith(country.code),top=divisions.find(d=>d.level===1);
  const euCountries=countries.filter(c=>c.divisions.some(l=>tier(l)===1)).length;
  const previous=career?.seasonHistory?.at(-1)?.europe;
  return {country,countries,divisions,pairs,entrants,cup:comp.NATIONS[country.code],cupStages,top,
   europe:{countries:euCountries,teams:euCountries*4,groups:4,groupSize:euCountries,games:euCountries-1,qualified:4},
   currentCountry,careerLeague:career?.leagueId,clubEntry:previous?(["CEC","CONF"].find(id=>previous[id]?.includes(career.clubId))||"none"):null};
 }
 function button(label="리그·대회 안내",section="league",cls="league-guide-link"){
  return '<button type="button" class="'+cls+'" data-league-guide="'+section+'" aria-haspopup="dialog">'+esc(label)+'</button>';
 }
 const strip=bands=>'<div class="lg-strip" aria-hidden="true">'+bands.map(b=>'<span class="lg-'+b.kind+'" style="flex:'+(b.to-b.from+1)+'"></span>').join("")+'</div>';
 const bandList=bands=>'<div class="lg-rank-list">'+bands.map(b=>'<div><i class="lg-'+b.kind+'" aria-hidden="true"></i><b>'+range(b.from,b.to)+'</b><span>'+esc(b.label)+'</span></div>').join("")+'</div>';
 const head=(n,desc)=>'<div class="lg-section-head"><h3>'+esc(n)+'</h3><p>'+esc(desc)+'</p></div>';
 const logo=(fn,id)=>fn?.(id,"lg-mark")||"";
 function leagueView(m,assets){
  const own=m.divisions.find(d=>d.own);
  return head("리그 구조와 순위별 결과","홈·원정 2회씩 경기합니다. 승리 3점, 무승부 1점, 패배 0점.")+
   (own?'<p class="lg-own-summary"><b>내 리그 · '+own.level+'부 '+esc(own.name)+'</b><span>'+own.bands.filter(b=>["up","po","cec","conf"].includes(b.kind)).map(b=>range(b.from,b.to)+' '+esc(b.label)).join(' / ')+'</span></p>':"")+
   '<div class="lg-divisions">'+m.divisions.map((d,i)=>'<article class="lg-division'+(d.own?" lg-own":"")+'"><header>'+logo(assets.leagueLogo,d.id)+'<div><small>'+d.level+'부 · '+d.count+'팀 · 팀당 '+d.games+'경기</small><h4>'+esc(d.name)+'</h4></div>'+(d.own?'<span class="lg-own-label">내 리그</span>':"")+'</header>'+strip(d.bands)+bandList(d.bands)+'</article>'+(m.pairs.some(p=>p.upper.id===d.id)?'<div class="lg-connector"><span>↑ 승격</span><span>↓ 강등</span></div>':"")).join("")+'</div>';
 }
 function playoffView(m){
  return m.pairs.length?head("승강 플레이오프","인접한 두 리그 사이의 시즌 종료 단판 결정전. 상위 리그 구단이 홈입니다.")+'<div class="lg-pairs">'+m.pairs.map(p=>'<article class="lg-pair"><h4>'+p.upper.level+'부 ↔ '+p.lower.level+'부</h4><div class="lg-auto"><span>↑ '+p.lower.level+'부 1–2위 자동 승격</span><span>↓ '+p.upper.level+'부 '+range(p.upper.count-1,p.upper.count)+' 자동 강등</span></div><div class="lg-vs-label"><span>상위 '+p.upper.level+'부</span><span>하위 '+p.lower.level+'부</span></div>'+p.matches.map(f=>'<div class="lg-vs"><b>'+f.upperRank+'위</b><span>vs</span><b>'+f.lowerRank+'위</b></div>').join("")+'<p class="lg-outcome"><b>승자 → '+p.upper.level+'부</b><span>패자 → '+p.lower.level+'부</span></p></article>').join("")+'</div><p class="lg-note">동점은 승부차기로 결정합니다. 최하위 활성 리그 아래로는 강등되지 않습니다.</p>':'<p class="lg-note">현재 '+esc(m.country.name)+'은 1부만 운영하므로 승격·강등 및 승강 플레이오프가 없습니다.</p>';
 }
 function cupView(m,assets){
  if(!m.cup)return '<p class="lg-note">현재 국내 컵대회가 없습니다.</p>';
  return '<div class="lg-comp-title">'+logo(assets.cupLogo,m.cup.id)+'<div><h3>'+esc(m.cup.nameKo)+'</h3><p>'+m.entrants+'팀 · '+m.divisions.length+'개 리그 전체 참가</p></div></div>'+
   '<div class="lg-entry-list">'+m.divisions.map(d=>'<span><b>'+d.level+'부</b> '+d.count+'팀</span>').join("")+'</div>'+
   head("우승까지의 여정","리그 순위나 소속 부에 관계없이 국내 컵에 참가합니다.")+
   '<ol class="lg-stages">'+m.cupStages.map(s=>'<li><div><b>'+s.name+'</b><small>'+s.count+'팀'+(s.byes?' · '+s.matches+'경기 / '+s.byes+'팀 부전승':'')+'</small></div><span class="lg-legs">'+(s.legs===2?"홈·원정 2경기":"단판")+'</span></li>').join("")+'</ol>'+
   '<p class="lg-note">라운드별 추첨으로 대진을 정합니다. 홈·원정은 합산 점수, 단판은 해당 경기 점수로 승자를 결정합니다. 동점은 승부차기입니다. 이전 시즌에 이미 확정된 대진은 기존 규칙을 유지할 수 있습니다.</p>';
 }
 function europeView(m,assets){
  const e=m.europe;
  return head("1부 리그 최종 순위로 출전권 획득","정규 시즌이 끝난 뒤 각 국가 1부 상위 8팀이 다음 시즌 유럽대항전에 참가합니다.")+
   '<div class="lg-euro-source">'+logo(assets.leagueLogo,m.top?.id)+'<div><b>'+esc(m.top?.name||m.country.name+" 1부")+'</b><small>현재 시즌 최종 순위 → 다음 시즌</small></div></div>'+
   '<div class="lg-euro-cards">'+["CEC","CONF"].map((k,i)=>'<article class="lg-euro-card"><span class="lg-euro-rank lg-'+k.toLowerCase()+'">'+(i?"5–8위":"1–4위")+'</span>'+logo(assets.cupLogo,k)+'<h4>'+esc(comp.EU[k].nameKo)+'</h4><p>국가당 4팀 · 총 '+e.teams+'팀</p></article>').join("")+'</div>'+
   (m.currentCountry&&m.careerLeague&&!m.careerLeague.endsWith("1")?'<p class="lg-note">수석 코치: 감독님은 먼저 1부로 승격해야 합니다. 1부에서 8위 이내를 목표로 하세요.</p>':m.currentCountry&&m.clubEntry?'<p class="lg-note">이번 시즌 내 구단: '+(m.clubEntry==="none"?"출전권 없음":esc(comp.EU[m.clubEntry].nameKo)+" 출전")+'</p>':"")+
   head("두 대회 공통 진행 방식",e.countries+"개 국가 기준")+
   '<div class="lg-euro-flow"><div><strong>4개 조</strong><span>조당 '+e.groupSize+'팀 · 팀당 '+e.games+'경기</span><b>조별 상위 '+e.qualified+'팀 진출</b></div><div class="lg-flow-arrow" aria-hidden="true">↓</div><div><strong>16강 → 8강 → 4강</strong><span>홈·원정 합산</span></div><div class="lg-flow-arrow" aria-hidden="true">↓</div><div><strong>결승</strong><span>단판 · 동점 시 승부차기</span></div></div>'+
   '<p class="lg-note">컵대회 우승만으로 유럽대항전 출전권을 얻지는 않습니다. 첫 시즌에는 유럽대항전 출전권이 없으며, 이전 시즌 최종 결과에 따라 다음 시즌에 출전합니다.</p>';
 }
 function open({world,career,code,section="league",leagueLogo,cupLogo,countryFlag,onContinue}){
  if(document.querySelector("dialog[open]"))return;
  let m=model(world,code,career);if(!m)return;
  const sections={league:"리그 구조",playoff:"승강제",cup:"컵대회",europe:"유럽대항전"};
  let selected=Object.hasOwn(sections,section)?section:"league";
  const assets={leagueLogo,cupLogo},prior=document.activeElement,d=document.createElement("dialog");
  d.className="league-guide-dialog";d.setAttribute("aria-labelledby","lg-title");
  d.innerHTML='<header class="lg-header"><div><small>수석 코치 · 대회 안내</small><h2 id="lg-title">리그와 대회 이해하기</h2></div><button type="button" class="lg-close" data-lg-close aria-label="리그 안내 닫기" autofocus>×</button></header><div class="lg-controls"><nav class="lg-countries" aria-label="국가 선택"></nav><nav class="lg-tabs" aria-label="대회 안내 분류"></nav></div><div class="lg-content" tabindex="0" role="region" aria-label="선택한 대회 안내"></div><footer class="lg-footer"><span>'+m.countries.length+'개 국가 · '+m.countries.reduce((sum,c)=>sum+c.divisions.length,0)+'개 리그</span><button type="button" class="lg-done" data-lg-close'+(onContinue?' data-lg-continue':'')+'>'+(onContinue?"구단 정보 확인":"확인")+'</button></footer>';
  function render(){
   d.querySelector(".lg-countries").innerHTML=m.countries.map(c=>'<button type="button" data-lg-country="'+c.code+'" aria-pressed="'+(c===m.country||c.code===m.country.code)+'">'+'<span class="lg-flag lg-flag-'+c.code.toLowerCase()+'" aria-hidden="true"></span>'+esc(c.name)+'</button>').join("");
   d.querySelector(".lg-tabs").innerHTML=Object.entries(sections).map(([key,label])=>'<button type="button" data-lg-section="'+key+'" aria-pressed="'+(key===selected)+'">'+label+'</button>').join("");
   const content=d.querySelector(".lg-content");
   content.innerHTML=({league:leagueView,playoff:playoffView,cup:cupView,europe:europeView})[selected](m,assets);content.scrollTop=0;
  }
  d.addEventListener("click",e=>{
   const b=e.target.closest("button");
   if(b?.dataset.lgCountry){const k=b.dataset.lgCountry;m=model(world,k,career);render();d.querySelector('[data-lg-country="'+k+'"]').focus();}
   else if(b?.dataset.lgSection){selected=b.dataset.lgSection;render();d.querySelector('[data-lg-section="'+selected+'"]').focus();}
   else if(b?.hasAttribute("data-lg-close")){const proceed=b.hasAttribute("data-lg-continue");d.close();if(proceed)onContinue?.();}
   else if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}
  });
  d.addEventListener("close",()=>{d.remove();if(prior?.isConnected)prior.focus({preventScroll:true});},{once:true});
  document.body.append(d);render();d.showModal();
 }
 root.FIFOSLeagueGuide={model,rankBands,button,open};
})(globalThis);

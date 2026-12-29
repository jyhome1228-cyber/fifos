"use strict";
(function(root){
 const esc=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
 const fmt=n=>Number(n||0).toLocaleString("ko-KR");
 const tier=id=>Number(String(id||"").slice(3));
 // No additional rewards, fixtures, or user data: this is a projection of the
 // season mission ledger, standings and career book already saved by the game.
 function visible(c){
  if(!c||root.FIFOSOperationsGuide?.step(c)!=null||root.FIFOSOnboardingMissions?.tourStep(c)!=null)return false;
  return (root.FIFOSOnboardingMissions?.metrics(c)?.matches||0)>=2;
 }
 function road(c,world,records){
  const code=c.leagueId.slice(0,3),actual=records.filter(r=>r.up&&r.league.startsWith(code)&&r.next.startsWith(code));
  const start=Math.max(tier(c.leagueId),...actual.map(r=>tier(r.league)));
  return world.filter(l=>l.ready&&l.id.startsWith(code)&&tier(l.id)<=start).sort((a,b)=>tier(b.id)-tier(a.id)).map(l=>{
   const achieved=actual.find(r=>r.next===l.id);
   return {id:l.id,name:l.nameKo||l.name||l.id,tier:tier(l.id),current:l.id===c.leagueId,season:achieved?.season||null};
  });
 }
 function model(c,league,team,world,rows){
  const M=root.FIFOSOnboardingMissions,B=root.FIFOSManagerBook;
  const book=B.summarize(c,team.players||[],false);
  const missions=M.seasonRows(c),archived=Object.keys(c.seasonChallenges?.records||{}).filter(s=>s!==c.season).flatMap(s=>M.seasonRows(c,s)),ready=[...missions,...archived].filter(m=>m.done&&!m.claimed).length,done=missions.filter(m=>m.done).length;
  const youth=missions.find(m=>m.id==="youth"),best=youth?.best&&team.players?.find(p=>p.id===youth.best.id)?youth.best:null;
  let available=0;if(best&&root.FIFOSGrowth)try{available=root.FIFOSGrowth.info(c,best.id).points||0}catch{}
  const own=rows.find(r=>r.id===c.clubId),rules=root.FIFOSCompetitions.leagueRules(c.leagueId),goal=c.seasonGoal?.season===c.season&&c.seasonGoal.league===c.leagueId?c.seasonGoal.target:null;
  const target=rules.automatic||1,cut=rows[target-1]||null;
  const gap=own&&cut?Math.max(0,cut.points-own.points):null;
  const recent=missions.filter(m=>["streak3","streak5","wins10"].includes(m.id));
  const next=recent.find(m=>!m.done)||missions.find(m=>!m.done);
  const route=road(c,world,book.records);
  return {own,goal,target,gap,rules,missions,done,ready,youth,best,available,next,route,book};
 }
 function meter(value,total,label){
  const v=Math.max(0,Math.min(total,Number(value)||0));
  return '<div class="sp-meter" role="progressbar" aria-label="'+esc(label)+'" aria-valuemin="0" aria-valuemax="'+total+'" aria-valuenow="'+v+'"><i style="width:'+(v/total*100)+'%"></i></div>';
 }
 function view(c,league,team,world,rows){
  if(!visible(c))return "";
  const x=model(c,league,team,world,rows),{own,goal,rules,gap,ready,done,missions,youth,best,available,route,book,next}=x;
  const pending=ready?'받을 수 있는 시즌 보상 '+ready+'개가 있습니다.':next?'다음 목표는 '+next.detail+'입니다.':"시즌 목표를 확인하고 다음 도전을 이어가세요.";
  const status=c.completedSeason?"시즌 정규 일정 종료 · 결산 확인":own?.p?"현재 "+own.rank+"위 · 승점 "+own.points:"리그 첫 경기 전";
  const target=rules.automatic?rules.automatic+"위 이내 자동 승격 · 3~4위 플레이오프":"리그 우승 및 상위권 도전";
  const boundary=own?.p&&gap!==null&&!c.completedSeason?(own.rank<=x.target?"현재 "+(rules.automatic?"자동 승격권":"선두")+" · 시즌 종료까지 유지":(gap===0?"현재 "+x.target+"위와 승점 동률":"현재 "+x.target+"위와 승점 "+gap+"점 차")):"최종 성적과 승강전 결과로 확정";
  const path=route.length?'<ol class="sp-route" aria-label="국가별 리그 승격 경로">'+route.map(l=>'<li class="'+(l.current?"is-current":l.season?"is-achieved":"")+'"><b>'+l.tier+'부'+(l.current?' <span>현재</span>':"")+'</b><small>'+esc(l.season?l.season+" 승격":l.name)+'</small></li>').join("")+'</ol>':"";
  const progress=missions.length?done+" / "+missions.length+" 완료":"시즌 기록 준비 중";
  const challenge=next?'<p>'+esc(next.detail)+'</p>'+meter(next.progress,next.target,next.title)+'<small>'+next.progress+' / '+next.target+' · '+esc(root.FIFOSOnboardingMissions.label(next))+'</small>':'<p>이번 시즌 도전 현황을 확인하세요.</p>';
  const youthcopy=youth?.done?'<p>유망주 육성 미션 달성</p>':best?'<p><strong>'+esc(best.name)+'</strong> · 배분 가능 '+fmt(available)+' PT</p><div class="sp-youth"><div><small>리그 출전 '+Math.min(5,best.played)+' / 5</small>'+meter(best.played,5,"리그 출전")+'</div><div><small>성장 배분 '+Math.min(2,best.pt)+' / 2 PT</small>'+meter(best.pt,2,"성장 배분")+'</div></div>':'<p>23세 이하 선수의 출전과 성장 PT 배분을 준비하세요.</p>';
  const count=book.medals.filter(m=>m.done).length;
  // Route buttons use existing game navigation; mission claims remain in the
  // original mission overlay and never create a new receipt.
  return '<section class="hub-panel season-plan" aria-label="수석 코치 시즌 운영 계획"><header class="sp-header"><div><span>수석 코치 · '+esc(c.season)+'</span><h2>이번 시즌 운영 계획</h2><p>'+esc(pending)+'</p></div><button type="button" class="sp-action sp-primary" data-season-plan="missions">'+(ready?"시즌 보상 확인":"시즌 도전 보기")+'</button></header><div class="sp-grid"><article class="sp-card sp-league"><h3>시즌 목표</h3><strong class="sp-value">'+esc(status)+'</strong><p>'+esc(goal!==null?"설정 목표: "+(goal===1?"리그 우승":goal+"위 이내"):target)+'</p><small>'+esc(boundary)+'</small>'+path+'<button type="button" class="sp-action" data-tab="'+(c.completedSeason?"world":"standings")+'">'+(c.completedSeason?"시즌 결산":"리그 순위 확인")+'</button></article><article class="sp-card"><h3>시즌 도전</h3><strong class="sp-value">'+progress+'</strong>'+challenge+'<button type="button" class="sp-action" '+(next?.tab==="training"?'data-season-plan="growth"':'data-tab="'+esc(next?.tab||"match")+'"')+'>'+esc(next?.action||"경기 준비")+'</button></article><article class="sp-card"><h3>유망주 육성</h3>'+youthcopy+'<button type="button" class="sp-action" '+(best?'data-growth-go="'+esc(best.id)+'"':'data-season-plan="growth"')+'>선수 성장 확인</button></article><article class="sp-card"><h3>감독 커리어</h3><strong class="sp-value">통산 '+fmt(book.total.w)+'승</strong><p>우승 '+fmt(book.titles)+'회 · 승격 '+fmt(book.promotions.length)+'회</p>'+meter(count,book.medals.length,"감독 커리어 업적")+'<small>업적 '+count+' / '+book.medals.length+'</small><button type="button" class="sp-action" data-tab="achievements">커리어 업적 확인</button></article></div></section>';
 }
 root.FIFOSSeasonPlan={visible,road,model,view};
})(globalThis);

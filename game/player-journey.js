"use strict";
(function(root){
 const esc=v=>String(v??"—").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[x]);
 const list=v=>Array.isArray(v)?v:[], valid=n=>Number.isFinite(n)&&n>=0, played=f=>Number.isInteger(f?.homeGoals)&&f.homeGoals>=0&&Number.isInteger(f.awayGoals)&&f.awayGoals>=0;
 const names={PO:"승강 플레이오프","STAR-CHALLENGER":"스타 챌린저 리그",LEGENDARY:"레전더리 리그",UCL:"유럽 챔피언스",UEL:"유럽 리그"};
 function groups(c){
  const own=f=>played(f)&&(f.home===c.clubId||f.away===c.clubId);
  const cup=c.crownCup?.season===c.season?list(c.crownCup.rounds).flatMap(r=>list(r.fixtures)):[], extra=Object.values(c.extraMatches||{});
  const star=c.starChallengerLeague?.season===c.season&&c.starChallengerLeague.clubId===c.clubId?list(c.starChallengerLeague.fixtures):[];
  const legend=c.legendaryLeague?.season===c.season&&c.legendaryLeague.clubId===c.clubId?list(c.legendaryLeague.rounds).flatMap(r=>list(r.fixtures)):[];
  const uniq=fs=>{const m=new Map();for(const f of fs.filter(own)){const k=[f.id??f.round,f.home,f.away].join("|");if(!m.has(k)||f.report&&!m.get(k).report)m.set(k,f);}return [...m.values()].sort((a,b)=>(Number(b.round)||0)-(Number(a.round)||0));};
  return [{label:"리그",fixtures:uniq(list(c.fixtures))},{label:"국내 컵",fixtures:uniq(cup)},{label:"유럽·플레이오프",fixtures:uniq(extra)},{label:"스타 챌린저",fixtures:uniq(star)},{label:"레전더리",fixtures:uniq(legend)}];
 }
 function read(c,p){
  if(!c?.clubId||!p?.id)return null;
  const sections=groups(c).map(g=>{
   const total={played:g.fixtures.length,covered:0,statCovered:0,injuryCovered:0,appearances:0,minutes:0,rated:0,ratingSum:0,goals:0,assists:0,saves:0,cleanSheets:0},matches=[],injuries=[];
   for(const f of g.fixtures){
    const side=f.home===c.clubId?"home":"away",other=side==="home"?"away":"home",r=f.report||{};
    const rated=r.ratings?.version===1&&list(r.ratings[side]).length>0;
    const fitness=list(r.fitness?.[side]),fit=fitness.find(x=>x?.id===p.id),row=rated?r.ratings[side].find(x=>Array.isArray(x)&&x[0]===p.id):null;
    const minutes=valid(row?.[2])?row[2]:valid(fit?.minutes)?fit.minutes:null;
    const label=f.cup||names[f.competition]||(g.label==="리그"?f.round+"R":f.competition||g.label);
    const item={label,opponent:f[other],home:side==="home",score:f[side+"Goals"]+"–"+f[other+"Goals"],minutes,rating:valid(row?.[3])?row[3]:null};
    if(rated||fitness.length)total.covered++;
    if(rated)total.statCovered++;
    if(minutes>0){
     total.appearances++;total.minutes+=minutes;
     if(item.rating!==null){total.rated++;total.ratingSum+=item.rating;}
     if(row){for(const [key,i] of [["goals",4],["assists",5],["saves",8]])if(valid(row[i]))total[key]+=row[i];
      if(row[1]==="GK"&&minutes>=60&&f[other+"Goals"]===0)total.cleanSheets++;
     }
     matches.push(item);
    }
    if(Array.isArray(r.incidents)){total.injuryCovered++;for(const e of r.incidents)if(e?.type==="injury"&&e.playerId===p.id&&(!e.side||e.side===side))injuries.push({...item,minute:valid(e.minute)?e.minute:null,games:valid(e.games)?e.games:null,diagnosis:typeof e.diagnosis==="string"?e.diagnosis:null});}
   }
   return {label:g.label,...total,matches:matches.slice(0,5),injuries};
  });
  const archive=list(c.seasonHistory).slice().reverse().flatMap(h=>{
   const r=list(h.clubStats?.players).find(x=>x.id===p.id);return r?[{...r,season:h.season,league:h.ownLeague,partial:h.clubStats.rated<h.clubStats.played}]:[];
  });
  const training=list(c.development?.history?.[p.id]).slice(-8).reverse();
  return {sections,archive,training,missingArchives:list(c.seasonHistory).filter(h=>!Array.isArray(h.clubStats?.players)).length,state:c.discipline?.[p.id]||{}};
 }
 function render(c,p,clubName,statName){
  const d=read(c,p);if(!d)return "";
  const club=id=>clubName?.(id)||id, stat=id=>statName?.(id)||id;
  const cell=(label,value)=>'<div><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>';
  const n=(value,suffix="")=>valid(value)?value+suffix:"—";
  const active=d.sections.filter((s,i)=>i===0||s.played);
  const summary=active.map(s=>{
   const partial=s.covered<s.played, statPartial=s.statCovered<s.played, known=(v,missing)=>missing&&!v?"—":String(v)+(missing?"*":"");
   return '<div class="journey-competition"><h4>'+esc(s.label)+' <small>'+s.covered+' / '+s.played+' 경기 출전 기록</small></h4><div class="journey-metrics">'+cell("출전",known(s.appearances,partial))+cell("출전 시간",known(s.minutes,partial)+(partial&&!s.minutes?"":"분"))+cell(p.position==="GK"?"선방":"득점",known(p.position==="GK"?s.saves:s.goals,statPartial))+cell(p.position==="GK"?"무실점":"도움",known(p.position==="GK"?s.cleanSheets:s.assists,statPartial))+cell("평균 평점",s.rated?(s.ratingSum/s.rated).toFixed(2)+(s.rated<s.appearances||partial?"*":""):"—")+'</div>'+(s.matches.length?'<div class="journey-rows">'+s.matches.map(m=>'<div class="journey-row"><span>'+esc(m.label)+' · '+esc(m.home?"홈":"원정")+'<b>'+esc(club(m.opponent))+'</b></span><span>'+esc(m.score)+'<small>우리 팀 기준</small></span><span>'+n(m.minutes,"분")+'<small>평점 '+(m.rating===null?"—":m.rating.toFixed(1))+'</small></span></div>').join("")+'</div>': '<p class="journey-empty">'+(s.played?"확인 가능한 출전 기록이 없습니다.":"아직 완료한 경기가 없습니다.")+'</p>')+'</div>';
  }).join("");
  const injuries=active.flatMap(s=>s.injuries.map(i=>'<div class="journey-row"><span>'+esc(s.label)+' · '+esc(i.label)+'<b>'+esc(club(i.opponent))+'</b></span><span>'+esc(i.diagnosis||"경기 중 부상")+'<small>'+n(i.minute,"분")+'</small></span><span>'+n(i.games,"경기 예상 결장")+'</span></div>')).join("");
  const injuryKnown=active.reduce((n,s)=>n+s.injuryCovered,0),playedTotal=active.reduce((n,s)=>n+s.played,0),medical=root.FIFOSDiscipline?.medical(d.state)||(!d.state.injury?"현재 부상 없음":d.state.injury+"경기 결장");
  const training=d.training.map(t=>'<div class="journey-row journey-training"><span>'+esc(t.season)+' · '+esc(t.competition==="league"?t.round+"R":"컵·추가 경기")+'<b>'+esc(t.trained?"집중 훈련 참여":"출전·성장 기록")+'</b></span><span>경기 '+n(t.matchPT," PT")+'<small>훈련 '+n(t.trainingPT," PT")+'</small></span><span>'+esc(valid(t.ovr)?"OVR "+t.ovr:"OVR —")+'<small>'+esc(t.auto>0?"자동 배분 "+t.auto+" PT · "+stat(t.target):"자동 배분 없음")+'</small></span></div>').join("");
  const archive=d.archive.map(a=>'<div class="journey-row"><span>'+esc(a.season)+'<b>'+esc(a.league)+'</b></span><span>'+n(a.appearances,"경기")+'<small>'+n(a.minutes,"분")+'</small></span><span>'+esc(p.position==="GK"?"무실점 "+n(a.cleanSheets):n(a.goals,"골")+" · "+n(a.assists,"도움"))+'<small>'+esc(a.partial?"부분 집계":"평점 "+(a.appearances>0&&valid(a.ratingTotal)?(a.ratingTotal/10/a.appearances).toFixed(2):"—"))+'</small></span></div>').join("");
  return '<section class="fe-player-journey" aria-label="선수 성장 이력"><header><h3>'+esc(c.season)+' 선수 성장 이력</h3><p>내 커리어에서 실제 저장된 기록만 표시합니다.</p></header><section><h4>경기 성적 및 최근 출전</h4>'+summary+'<p class="journey-note">* 일부 경기 기록만 집계된 값입니다. 평점·득점 등은 평점 보고서가 있는 경기만 집계합니다.</p></section><section><h4>훈련 및 성장 기록</h4>'+ (training?'<div class="journey-rows">'+training+'</div>':'<p class="journey-empty">아직 저장된 성장 기록이 없습니다.</p>')+'<p class="journey-note">최근 최대 8건의 성장 정산 · 강화와 별도인 훈련 OVR</p></section><section><h4>부상 이력</h4><p class="journey-medical">'+esc(medical)+'</p>'+(injuries?'<div class="journey-rows">'+injuries+'</div>':'<p class="journey-empty">확인 가능한 이번 시즌 부상 기록이 없습니다.</p>')+'<p class="journey-note">이번 시즌 경기 부상 보고서 '+injuryKnown+' / '+playedTotal+'건 · 과거 시즌 개별 부상 기록은 보관되지 않습니다.</p></section><section><h4>지난 시즌 리그 기록</h4>'+(archive?'<div class="journey-rows">'+archive+'</div>':'<p class="journey-empty">보관된 이전 시즌 출전 기록이 없습니다.</p>')+(d.missingArchives?'<p class="journey-note">개별 기록을 보관하지 않은 시즌 '+d.missingArchives+'개 제외</p>':'')+'</section></section>';
 }
 const api={read,render};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.FORZAPlayerJourney=Object.freeze(api);
})(globalThis);

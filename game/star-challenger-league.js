"use strict";
(function(root){
 const ID="STAR-CHALLENGER",SIZE=16,ROUNDS=30,copy=x=>JSON.parse(JSON.stringify(x));
 const scored=f=>Number.isInteger(f?.homeGoals)&&f.homeGoals>=0&&Number.isInteger(f?.awayGoals)&&f.awayGoals>=0;
 const own=(c,f)=>f.home===c.clubId||f.away===c.clubId;
 const current=c=>c?.starChallengerLeague&&c.starChallengerLeague.season===c.season&&c.starChallengerLeague.clubId===c.clubId?c.starChallengerLeague:null;
 function rng(seed){let h=2166136261;for(const c of String(seed)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}let x=h>>>0||1;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};}
 function shuffled(ids,seed){const a=ids.slice().sort(),r=rng(seed);for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
 function schedule(entrants){return root.FIFOSCore.schedule(entrants).map((f,i)=>({...f,id:"SCL-"+String(i+1).padStart(3,"0"),competition:ID,cup:f.round+"라운드",knockout:false}));}
 function validate(t){
  if(!t||t.version!==1||typeof t.id!=="string"||!Array.isArray(t.entrants)||t.entrants.length!==SIZE||new Set(t.entrants).size!==SIZE||!t.entrants.includes(t.clubId)||t.entrants.filter(id=>id!==t.clubId).some(id=>!/^SC-(0[1-9]|1[0-5])$/.test(id))||!Array.isArray(t.fixtures)||t.fixtures.length!==240||!Number.isInteger(t.played)||t.played<0||t.played>ROUNDS||(t.played===ROUNDS?t.status!=="completed":!["active","withdrawn"].includes(t.status)))throw Error("스타 챌린저 리그 저장 정보 오류");
  const expected=schedule(t.entrants);
  t.fixtures.forEach((f,i)=>{
   const e=expected[i],done=e.round<=t.played;
   if(["id","round","competition","cup","home","away","knockout"].some(k=>f[k]!==e[k])||done&&!scored(f)||!done&&(f.homeGoals!=null||f.awayGoals!=null))throw Error("스타 챌린저 경기 진행 정보 오류");
  });
  if(t.status==="completed"&&(t.rank!==table(t).find(x=>x.id===t.clubId)?.rank||t.champion!==table(t)[0].id))throw Error("스타 챌린저 최종 순위 오류");
  return t;
 }
 function table(t){
  const rows=new Map((t?.entrants||[]).map(id=>[id,{id,played:0,w:0,d:0,l:0,gf:0,ga:0,gd:0,points:0}]));
  for(const f of t?.fixtures||[]){if(!scored(f))continue;const h=rows.get(f.home),a=rows.get(f.away);if(!h||!a)throw Error("참가 구단 오류");
   for(const [x,y,z] of [[h,f.homeGoals,f.awayGoals],[a,f.awayGoals,f.homeGoals]]){x.played++;x.gf+=y;x.ga+=z;x.gd+=y-z;if(y>z){x.w++;x.points+=3;}else if(y===z){x.d++;x.points++;}else x.l++;}
  }
  return [...rows.values()].sort((a,b)=>b.points-a.points||b.gd-a.gd||b.gf-a.gf||a.id.localeCompare(b.id)).map((r,i)=>({...r,rank:i+1}));
 }
 function eligibility(c){return root.FIFOSWorldSeason.specialEligibility(c,c?.starChallengerLeague,c?.starChallengerHistory,4);}
 function start(c,teams){
  if(!c?.id||!c.clubId||!c.season)throw Error("유효한 커리어가 필요합니다.");
  const entry=eligibility(c);if(!entry.canEnter)throw Error(entry.requirement+" · "+entry.reason);
  const ai=teams.filter(t=>t.id!==c.clubId);
  if(ai.length!==15||new Set(ai.map(x=>x.id)).size!==15||ai.some(t=>!/^SC-(0[1-9]|1[0-5])$/.test(t.id)||t.players?.length!==18))throw Error("스타 챌린저 선수단을 불러올 수 없습니다.");
  const id=c.id+"|"+c.season+"|"+ID,entrants=shuffled([c.clubId,...ai.map(t=>t.id)],id);
  return {...c,starChallengerLeague:validate({version:1,qualificationSeason:entry.qualificationSeason,qualificationRank:entry.rank,qualificationLeague:entry.qualificationLeague,id,season:c.season,clubId:c.clubId,entrants,fixtures:schedule(entrants),played:0,status:"active",fitness:{},discipline:{}})};
 }
 function withdraw(c,reason="manual"){
  const t=current(c);if(!t||t.status!=="active"||(c.starChallengerHistory||[]).some(h=>h.season===c.season))throw Error("진행 중인 스타 챌린저 리그만 포기할 수 있습니다.");
  const next=validate({...t,status:"withdrawn",withdrawalReason:reason});
  const history={season:c.season,qualificationSeason:t.qualificationSeason||t.season,qualificationRank:t.qualificationRank,qualificationLeague:t.qualificationLeague,clubId:c.clubId,id:t.id,status:"withdrawn",reason,played:t.played,champion:null,table:table(t)};
  return {...c,starChallengerLeague:next,starChallengerHistory:[...(c.starChallengerHistory||[]),history]};
 }
 function due(c){const t=current(c);if(!t||t.status!=="active")return null;validate(t);return t.fixtures.find(f=>f.round===t.played+1&&own(c,f))||null;}
 function aiScore(f,t,teams){
  const rating=id=>teams.find(x=>x.id===id)?.strength?.startingXI??95,r=rng(t.id+"|"+f.id);
  const pois=m=>{let p=1,k=0,n=Math.exp(-m);do{p*=r();k++;}while(p>n&&k<10);return k-1;};
  const d=(rating(f.home)-rating(f.away))*.05,clamp=v=>Math.max(.6,Math.min(2.5,v));
  return {...f,homeGoals:pois(clamp(1.48+d)),awayGoals:pois(clamp(1.25-d))};
 }
 function settle(c,played,teams,condition={}){
  const f=due(c),prev=current(c);if(!f||!scored(played)||["id","round","home","away","competition"].some(k=>f[k]!==played[k]))throw Error("현재 스타 챌린저 경기와 일치하지 않습니다.");
  const full={...f,homeGoals:played.homeGoals,awayGoals:played.awayGoals,report:played.report,referees:played.referees};
  const compact={...f,homeGoals:full.homeGoals,awayGoals:full.awayGoals};
  const t=copy(prev);t.fitness=copy(condition.fitness||prev.fitness||{});t.discipline=copy(condition.discipline||prev.discipline||{});
  t.fixtures=t.fixtures.map(g=>g.round!==f.round?g:g.id===f.id?compact:aiScore(g,t,teams));t.played++;
  let next={...c,starChallengerLeague:t};
  if(t.played===ROUNDS){t.status="completed";const rows=table(t);t.rank=rows.find(r=>r.id===c.clubId).rank;t.champion=rows[0].id;
   if((c.starChallengerHistory||[]).some(h=>h.id===t.id||h.season===t.season))throw Error("이미 완료된 대회입니다.");
   next.starChallengerHistory=[...(c.starChallengerHistory||[]),{season:t.season,qualificationSeason:t.qualificationSeason||t.season,qualificationRank:t.qualificationRank,qualificationLeague:t.qualificationLeague,id:t.id,clubId:t.clubId,rank:t.rank,champion:t.champion,table:rows}];
  }
  validate(t);return {next,fixture:full};
 }
 function render(c,teams,{esc,logo,asset}){
  const t=current(c),f=t&&due(c),by=new Map(teams.map(x=>[x.id,x])),name=id=>esc(by.get(id)?.nameKo||id),mark=(id,cls)=>logo(by.get(id),cls,true),reward=root.FIFOSSpecialCompetitionRewards,rows=t?table(validate(t)):teams.map((x,i)=>({id:x.id,rank:i+1,played:0,w:0,d:0,l:0,gf:0,ga:0,gd:0,points:0}));
  const progress=t?.played||0,my=rows.find(r=>r.id===c.clubId),fmt=n=>Number(n).toLocaleString("ko-KR"),pack=n=>n?" · 전용팩 "+n+"개":"",future=reward.challenger.milestones.find(x=>x[0]>progress);
  const entry=eligibility(c),action=!t?(entry.canEnter?'<button class="button primary sp-cta" data-challenger="enter">리그 참가 · 일정 생성</button>':'<span class="sp-entry-locked" role="status">'+esc(entry.reason)+'</span>'):f?'<button class="button primary sp-cta" data-challenger="play">'+f.round+'라운드 경기 시작</button>':t.status==="withdrawn"?'<span class="sp-entry-locked">중도 포기 · 재참가 불가</span>':'<button class="button secondary" data-tab="cards">보상 카드팩 열기</button>';
  const stats='<div class="sc-stats"><div><span>진행 경기</span><strong>'+progress+' / 30</strong></div><div><span>'+(t?.status==="withdrawn"?"포기 시 순위":"현재 순위")+'</span><strong>'+(progress?my.rank+"위":"–")+'</strong></div><div><span>승점</span><strong>'+my.points+'</strong></div><div><span>다음 누적 보상</span><strong>'+(t?.status==="withdrawn"?"중도 포기":future?future[0]+"경기":"완료")+'</strong></div></div>';
  const row=r=>'<tr class="'+(r.id===c.clubId?"sc-own":"")+'"><td>'+(progress?r.rank:'–')+'</td><td><span class="sc-team">'+mark(r.id,"sc-crest")+'<b>'+name(r.id)+(r.id===c.clubId?' <small>MY</small>':'')+'</b></span></td>'+[r.played,r.w,r.d,r.l,r.gf,r.ga,r.gd,r.points].map(n=>'<td>'+n+'</td>').join("")+'</tr>';
  const fixtures=t?.fixtures.filter(g=>own(c,g))||[],scheduleRows=fixtures.map(g=>'<div class="sc-fixture'+(g.id===f?.id?" sc-due":"")+'"><span>'+g.round+'R</span><span>'+mark(g.home,"sc-crest")+name(g.home)+'</span><b>'+(scored(g)?g.homeGoals+" : "+g.awayGoals:t?.status==="withdrawn"?"취소":"VS")+'</b><span>'+mark(g.away,"sc-crest")+name(g.away)+'</span></div>').join("");
  const items=reward.challenger, milestones=items.milestones.map(([n,ticket,ep,packs])=>'<div class="sc-reward '+(progress>=n?"sc-claimed":"")+'"><b>'+n+'경기 달성'+(progress>=n?" ✓":"")+'</b><span>'+(ticket?'티켓 '+ticket+'장 · '+fmt(ep)+' EP'+pack(packs):'전용팩 '+packs+'개')+'</span></div>').join("");
  const placements=items.placement.map(([rank,ticket,ep,packs],i)=>'<div class="sc-reward"><b>'+(!i?"우승":(items.placement[i-1][0]+1)+"–"+rank+"위")+'</b><span>'+(ticket?'티켓 '+ticket+'장 · '+fmt(ep)+' EP'+pack(packs):'전용팩 '+packs+'개')+'</span></div>').join("");
  const history=(c.starChallengerHistory||[]).slice().reverse().map(h=>'<div class="sc-reward"><b>'+esc(h.season)+' 시즌 · '+(h.status==="withdrawn"?(h.reason==="season-ended"?"시즌 종료 · 포기":"중도 포기"):h.rank+"위")+'</b><span>'+(h.status==="withdrawn"?(h.played??0)+" / 30경기":'우승 '+name(h.champion))+'</span></div>').join("")||'<p>완료한 시즌이 없습니다.</p>';
  const standings='<section class="sc-panel"><header><h2>리그 순위표</h2><span>'+(t?.status==="withdrawn"?"포기 시점 순위 · 최종 순위 미확정":progress?"승점 · 골득실 · 다득점 순":"참가 팀 목록 · 순위는 경기 후 확정")+'</span></header><p class="sp-table-hint">좌우로 밀어 상세 기록 보기 · 승점은 오른쪽에 고정</p><div class="sc-table-scroll" tabindex="0" role="region" aria-label="스타 챌린저 리그 순위표, 가로 스크롤 가능"><table><thead><tr>'+["순위","구단","경기","승","무","패","득점","실점","득실","승점"].map(x=>'<th>'+x+'</th>').join("")+'</tr></thead><tbody>'+rows.map(row).join("")+'</tbody></table></div></section>';
  const rewardPanel='<section class="sc-panel"><header><h2>참여 및 시즌 보상</h2><span>경기 종료 후 자동 지급 · 중복 지급 없음</span></header><div class="sc-reward-grid"><div><h3>매 경기 (기본 포함)</h3><div class="sc-reward"><b>패배</b><span>티켓 3장 · 800 EP</span></div><div class="sc-reward"><b>무승부</b><span>티켓 3장 · 900 EP</span></div><div class="sc-reward"><b>승리</b><span>티켓 4장 · 1,200 EP</span></div><h3>최종 순위 추가 보상</h3>'+placements+'</div><div><h3>누적 경기 추가 보상</h3>'+milestones+'</div></div><p>감독 레벨 및 이벤트 보상 별도 · 전용 팩은 선수 보관함에서 무료 개봉 · OVR 88–98 스타 270명 중 1명 획득</p><button class="button secondary" data-tab="cards">선수팩 보러가기</button></section>';
  const schedulePanel='<section class="sc-panel"><header><h2>내 경기 일정</h2><span>'+progress+' / 30경기</span></header>'+(scheduleRows||'<p>리그에 참가하면 30경기 일정이 생성됩니다.</p>')+'</section>';
  const historyPanel='<section class="sc-panel"><header><h2>시즌 이력</h2></header>'+history+'</section>';
  const totalPacks=items.milestones.reduce((n,x)=>n+x[3],0)+items.placement.at(-1)[3];
  const overview='<section class="sp-brief"><div><h2>30경기, 마지막까지 도전</h2><p>15개 스타 구단과 홈·원정에서 각 한 번씩 경기합니다. 모든 구단의 승점으로 최종 순위를 결정합니다.</p><div class="sp-route sp-season-route">'+[1,10,20,30].map((n,i)=>'<div class="sp-step'+(progress>=n?' is-reached':'')+'"><b>'+n+'R</b><span>'+["첫 경기","10경기 달성","20경기 달성","최종 순위"][i]+'</span></div>').join("")+'</div></div><div class="sp-prize"><h2>대회 보상</h2><div><span>첫 경기 참가 보장</span><strong>티켓 3장</strong><b>800 EP · 전용팩 1개</b></div><div><span>30경기 완료 보장</span><strong>전용팩 '+totalPacks+'개 이상</strong><b>최종 순위 보상 포함</b></div><button type="button" class="sp-text-link" data-special-view="rewards">전체 보상 보기 ›</button></div></section>';
  const tabs=[["overview","대회 안내",overview],["standings","순위표",standings],["schedule","내 일정",schedulePanel],["rewards","보상",rewardPanel],["history","대회 이력",historyPanel]],selected=t?"standings":"overview";
  return '<section class="sc-page sp-page sp-challenger'+(t?' sp-entered':'')+(f?' sp-running':'')+'"><header class="sp-hero"><div class="sp-hero-copy"><img class="sp-brand" src="'+asset("public/assets/brand/cups/STAR-CHALLENGER.svg")+'" alt="STAR CHALLENGER LEAGUE"><h1>스타 챌린저 리그</h1><p>스타들과의 시즌, 당신의 순위를 증명하세요.</p><div class="sp-meta"><span>'+esc(c.season)+' 시즌</span><span>16팀 · 30경기</span><span>무료 참가</span><span>정규 리그 4위 이내 · 시즌당 1회</span>'+((t?.qualificationSeason||entry.qualificationSeason)&&Number.isInteger(t?.qualificationRank??entry.rank)?'<span class="sp-qualification">'+esc(t?.qualificationSeason||entry.qualificationSeason)+' 최종 '+(t?.qualificationRank??entry.rank)+'위</span>':'')+'</div>'+(!f?action:"")+'</div><div class="sp-trophy-wrap"><img class="sp-trophy" src="'+asset("public/assets/brand/trophies/STAR-CHALLENGER-3D.webp?v=trophy2")+'" alt="스타 챌린저 우승 트로피"></div></header>'+
  (t?stats+'<div class="sc-progress" aria-label="시즌 진행"><i style="width:'+progress/30*100+'%"></i></div>':"")+
  (f?'<section class="sc-next sp-next-match"><div class="sc-next-head"><small>다음 경기 · '+f.round+'라운드</small><div class="sc-versus"><span>'+mark(f.home,"sc-match-mark")+name(f.home)+'</span><b>VS</b><span>'+mark(f.away,"sc-match-mark")+name(f.away)+'</span></div></div><div class="sc-actions"><button class="button secondary" data-challenger="lineup">선발 명단</button>'+action+'<button type="button" class="button secondary sp-withdraw" data-challenger="withdraw">대회 포기</button></div></section>':t?.status==="completed"?'<section class="sc-next"><h2>시즌 종료 · 최종 '+t.rank+'위</h2><span>우승 '+name(t.champion)+' · 순위 보상 지급 완료</span></section>':"")+
  '<div class="sp-workspace"><nav class="sp-tabs" role="tablist" aria-label="스타 챌린저 리그 메뉴">'+tabs.map(([id,label])=>'<button type="button" role="tab" id="sc-tab-'+id+'" aria-controls="sc-panel-'+id+'" aria-selected="'+(selected===id)+'" tabindex="'+(selected===id?0:-1)+'" data-special-view="'+id+'">'+label+'</button>').join("")+'</nav>'+tabs.map(([id,label,html])=>'<div role="tabpanel" id="sc-panel-'+id+'" aria-labelledby="sc-tab-'+id+'" data-special-panel="'+id+'"'+(selected===id?"":" hidden")+'>'+html+'</div>').join("")+'</div><p class="ll-rules">정규 리그 최종 4위 이내만 참가 · 시즌당 1회 · 미사용 자격은 다음 시즌까지 · 포기 및 새 시즌 시작 시 남은 경기 종료 · 이미 획득한 보상 유지</p></section>';
 }
 const api={ID,current,scored,validate,table,eligibility,start,withdraw,due,settle,render};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.FIFOSStarChallengerLeague=api;
})(globalThis);


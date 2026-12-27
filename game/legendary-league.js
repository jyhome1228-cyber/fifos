"use strict";
(function(root){
 const ID="LEGENDARY", LABELS=["16강","8강","준결승","결승"], SIZES=[8,4,2,1];
 const own=(c,f)=>[f.home,f.away].includes(c.clubId);
 const scored=f=>Number.isInteger(f?.homeGoals)&&f.homeGoals>=0&&Number.isInteger(f?.awayGoals)&&f.awayGoals>=0;
 const copy=x=>JSON.parse(JSON.stringify(x));
 function rng(seed){let h=2166136261;for(const c of String(seed)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}let x=h>>>0||1;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};}
 function shuffle(ids,seed){const a=ids.slice().sort(),r=rng(seed);for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
 function winner(f){if(!scored(f))return null;if(f.homeGoals!==f.awayGoals)return f.homeGoals>f.awayGoals?f.home:f.away;return [f.home,f.away].includes(f.penaltyWinner)?f.penaltyWinner:null;}
 function fixture(stage,i,home,away){return {id:"LL-"+(stage+1)+"-"+(i+1),round:201+stage,stage,slot:i,competition:ID,cup:LABELS[stage],knockout:true,home,away};}
 function round(stage,ids){if(ids.length!==SIZES[stage]*2||new Set(ids).size!==ids.length)throw Error("레전더리 리그 대진 오류");return {stage,label:LABELS[stage],fixtures:Array.from({length:SIZES[stage]},(_,i)=>fixture(stage,i,ids[i*2],ids[i*2+1]))};}
 function current(c){const t=c?.legendaryLeague;return t&&t.season===c.season&&t.clubId===c.clubId?t:null;}
 function allFixtures(t){return t?.rounds?.flatMap(r=>r.fixtures)||[];}
 function validate(t){
  if(!t||t.version!==1||!Array.isArray(t.entrants)||t.entrants.length!==16||new Set(t.entrants).size!==16||!t.entrants.includes(t.clubId)||!Array.isArray(t.rounds)||!t.rounds.length||t.rounds.length>4||!["active","completed","withdrawn"].includes(t.status))throw Error("레전더리 리그 저장 정보 오류");
  let pool=t.entrants;
  t.rounds.forEach((r,stage)=>{
   const expected=round(stage,pool);
   if(r.stage!==stage||r.label!==expected.label||!Array.isArray(r.fixtures)||r.fixtures.length!==expected.fixtures.length)throw Error("레전더리 리그 라운드 오류");
   r.fixtures.forEach((f,i)=>{const e=expected.fixtures[i];if(["id","round","stage","slot","competition","cup","home","away"].some(k=>f[k]!==e[k])||f.knockout!==true)throw Error("레전더리 리그 경기 오류");});
   const done=r.fixtures.every(f=>winner(f));
   const mustBeDone=stage<t.rounds.length-1||t.status==="completed";
   if(mustBeDone&&!done||!mustBeDone&&r.fixtures.some(f=>scored(f)||f.homeGoals!=null||f.awayGoals!=null))throw Error("레전더리 리그 경기 진행 순서 오류");
   pool=r.fixtures.map(winner);
  });
  if(t.status==="completed"&&(t.rounds.length!==4||pool[0]!==t.champion))throw Error("레전더리 리그 우승 정보 오류");
  if(["active","withdrawn"].includes(t.status)&&(!t.rounds.at(-1).fixtures.some(f=>[f.home,f.away].includes(t.clubId))||t.champion))throw Error("레전더리 리그 참가 정보 오류");
  return t;
 }
 function eligibility(c){return root.FIFOSWorldSeason.specialEligibility(c,c?.legendaryLeague,c?.legendaryHistory,1);}
 function start(c,teams){
  if(!c?.id||!c.clubId||!c.season)throw Error("유효한 커리어가 필요합니다.");
  const entry=eligibility(c);if(!entry.canEnter)throw Error(entry.requirement+" · "+entry.reason);
  const ai=teams.filter(t=>t.id!==c.clubId);
  if(ai.length!==15||ai.some(t=>!/^LEG-\d{2}$/.test(t.id)||t.players?.length!==18)||new Set(ai.map(t=>t.id)).size!==15)throw Error("레전드 구단 선수단을 불러올 수 없습니다.");
  const seed=c.id+"|"+c.season+"|"+ID,entrants=shuffle([c.clubId,...ai.map(t=>t.id)],seed);
  const t=validate({version:1,qualificationSeason:entry.qualificationSeason,qualificationRank:entry.rank,qualificationLeague:entry.qualificationLeague,id:seed,season:c.season,clubId:c.clubId,seed,entrants,rounds:[round(0,entrants)],status:"active",champion:null,fitness:{},discipline:{}});
  return {...c,legendaryLeague:t};
 }
 function withdraw(c,reason="manual"){
  const t=current(c);if(!t||t.status!=="active"||(c.legendaryHistory||[]).some(h=>h.season===c.season))throw Error("진행 중인 레전더리 리그만 포기할 수 있습니다.");
  const next=validate({...t,status:"withdrawn",withdrawalReason:reason,champion:null});
  const history={season:c.season,qualificationSeason:t.qualificationSeason||t.season,qualificationRank:t.qualificationRank,qualificationLeague:t.qualificationLeague,clubId:c.clubId,id:t.id,status:"withdrawn",stage:reason==="season-ended"?"시즌 종료 · 포기":"중도 포기",played:allFixtures(t).filter(f=>own(c,f)&&scored(f)).length,champion:null};
  return {...c,legendaryLeague:next,legendaryHistory:[...(c.legendaryHistory||[]),history]};
 }
 function due(c){const t=current(c);if(!t||t.status!=="active")return null;validate(t);return t.rounds.at(-1).fixtures.find(f=>own(c,f))||null;}
 function penalties(f,seed){
  if(!scored(f))throw Error("경기 점수를 확인하세요.");
  if(f.homeGoals!==f.awayGoals)return {...f,tieWinner:winner(f)};
  const r=rng(seed+"|PK|"+f.id+"|"+f.home+"|"+f.away), kicks=[];let h=0,a=0,hn=0,an=0;
  const kick=side=>{const goal=r()<.76;kicks.push(goal);if(side==="home"){hn++;h+=+goal;}else{an++;a+=+goal;}};
  for(let i=0;i<5;i++){
   kick("home");if(h>a+5-an||a>h+5-hn)break;
   kick("away");if(h>a+5-an||a>h+5-hn)break;
  }
  while(h===a){kick("home");kick("away");}
  const win=h>a?f.home:f.away;
  return {...f,kicks,shootout:h+"–"+a,penaltyWinner:win,tieWinner:win};
 }
 function aiScore(f,t,teams){
  const rating=id=>teams.find(x=>x.id===id)?.strength?.startingXI??93;
  const r=rng(t.seed+"|AI|"+f.id+"|"+f.home+"|"+f.away);
  const pois=m=>{let p=1,k=0,n=Math.exp(-m);do{p*=r();k++;}while(p>n&&k<10);return k-1;};
  const d=(rating(f.home)-rating(f.away))*.035;
  return penalties({...f,homeGoals:pois(Math.max(.65,Math.min(2.4,1.45+d))),awayGoals:pois(Math.max(.65,Math.min(2.4,1.3-d)))},t.seed);
 }
 function compact(f){
  const keep=["id","round","stage","slot","competition","cup","knockout","home","away","homeGoals","awayGoals","tieWinner","penaltyWinner","kicks","shootout","referees"];
  return Object.fromEntries(keep.filter(k=>f[k]!==undefined).map(k=>[k,f[k]]));
 }
 function settle(c,played,teams,condition={}){
  const expected=due(c),prev=current(c);
  if(!expected||!scored(played)||["id","home","away","round","competition"].some(k=>played[k]!==expected[k]))throw Error("레전더리 리그의 현재 경기와 결과가 일치하지 않습니다.");
  // Recompute shootout deterministically; never trust caller-supplied winners.
  const full=penalties({...expected,homeGoals:played.homeGoals,awayGoals:played.awayGoals,report:played.report,referees:played.referees},prev.seed);
  const t=copy(prev);t.fitness=copy(condition.fitness||prev.fitness||{});t.discipline=copy(condition.discipline||prev.discipline||{});
  let r=t.rounds.at(-1);
  r.fixtures=r.fixtures.map(f=>f.id===expected.id?compact(full):compact(aiScore(f,t,teams)));
  const userWon=winner(full)===c.clubId;
  if(!userWon)t.eliminatedAt=r.label;
  while(true){
   const pool=r.fixtures.map(winner);
   if(pool.length===1){t.champion=pool[0];t.status="completed";break;}
   r=round(r.stage+1,pool);t.rounds.push(r);
   if(userWon)break;
   r.fixtures=r.fixtures.map(f=>compact(aiScore(f,t,teams)));
  }
  validate(t);
  let next={...c,legendaryLeague:t};
  if(t.status==="completed"){
   const final=t.rounds.at(-1).fixtures[0];
   const history={season:c.season,qualificationSeason:t.qualificationSeason||t.season,qualificationRank:t.qualificationRank,qualificationLeague:t.qualificationLeague,clubId:c.clubId,id:t.id,champion:t.champion,stage:t.champion===c.clubId?"우승":t.eliminatedAt+" 탈락",final:compact(final)};
   if((c.legendaryHistory||[]).some(h=>h.id===history.id||h.season===history.season))throw Error("레전더리 리그 결과가 이미 저장되었습니다.");
   next={...next,legendaryHistory:[...(c.legendaryHistory||[]),history]};
  }
  return {next,fixture:full};
 }
 function render(c,teams,markup){
  const {esc,logo,asset}=markup, t=current(c), f=t&&due(c), ai=teams.filter(x=>x.id!==c.clubId), by=new Map(teams.map(x=>[x.id,x]));
  const name=id=>esc(by.get(id)?.nameKo||id||"미정");
  const crest=id=>id?logo(by.get(id),"ll-team-mark",true):'<span class="ll-team-mark ll-pending-mark" aria-hidden="true">—</span>';
  const won=t?.status==="completed"&&t.champion===c.clubId;
  const history=(c.legendaryHistory||[]).slice().reverse();
  const teamRow=(id,score,w,pending)=>'<div class="ll-side'+(id===c.clubId?' is-own':'')+(w===id&&id?' is-winner':'')+'">'+crest(id)+'<span>'+ (id?name(id)+(id===c.clubId?'<em>내 팀</em>':''):esc(pending))+'</span><b>'+(score??"–")+'</b></div>';
  const columns=LABELS.map((label,i)=>{
   const actual=t?.rounds[i]?.fixtures;
   const rows=Array.from({length:SIZES[i]},(_,n)=>{
    const g=actual?.[n],w=g&&winner(g),ownGame=g&&own(c,g);
    return '<div class="ll-node'+(ownGame?' ll-own-node':'')+(g&&g.id===f?.id?' ll-next-node':'')+'"><small>'+esc(label)+' '+(n+1)+'</small>'+teamRow(g?.home,g?.homeGoals,w,i?LABELS[i-1]+" "+(n*2+1)+" 승자":"추첨 전")+teamRow(g?.away,g?.awayGoals,w,i?LABELS[i-1]+" "+(n*2+2)+" 승자":"추첨 전")+(g?.shootout?'<span class="ll-pk">PK '+esc(g.shootout)+'</span>':"")+'</div>';
   }).join("");
   return '<section class="ll-round ll-round-'+i+'"><h3>'+esc(label)+'</h3><div class="ll-round-games">'+rows+'</div></section>';
  }).join("");
  const entry=eligibility(c),action=!t?(entry.canEnter?'<button class="button primary ll-primary sp-cta" data-legendary="enter">대회 참가 · 대진 추첨</button>':'<span class="sp-entry-locked" role="status">'+esc(entry.reason)+'</span>'):f?'<button class="button primary ll-primary sp-cta" data-legendary="play">'+esc(f.cup)+' 경기 시작</button>':'<span class="ll-status">'+(t.status==="withdrawn"?"중도 포기 · 재참가 불가":won?"우승 완료":esc(t.eliminatedAt||"대회 종료")+(t.eliminatedAt?" 탈락":""))+'</span>';
  const matchup=f?'<section class="ll-match sp-next-match"><div><span>다음 경기 · '+esc(f.cup)+'</span><h2>다음 경기</h2><small>직접 경기 · 90분 동점 시 승부차기</small></div><div class="ll-versus">'+[f.home,f.away].map((id,i)=>'<div>'+ (i?'<span class="ll-vs">VS</span>':'')+logo(by.get(id),"ll-match-mark",true)+'<b>'+name(id)+'</b><small>'+(id===c.clubId?"내 구단":"레전더리 구단")+'</small></div>').join("")+'</div><div class="ll-match-actions"><button class="button secondary" data-legendary="lineup">선발 명단</button>'+action+'<button type="button" class="button secondary sp-withdraw" data-legendary="withdraw">대회 포기</button></div></section>':"";
  const clubcards=ai.map(team=>'<article class="ll-club">'+logo(team,"ll-roster-mark",true)+'<div><strong>'+esc(team.nameKo)+'</strong><small>'+esc(team.formation)+' · OVR '+Number(team.strength.startingXI).toFixed(1)+'</small><span>'+esc(team.players.find(p=>p.id===team.captainId)?.nameKo||"")+'</span></div></article>').join("");
  const rewards=root.FIFOSSpecialCompetitionRewards?.legendaryRows()||[];
  const rewardMarkup=rewards.length?'<section class="ll-rewards"><header><h2>대회 보상</h2><span>탈락해도 지급 · 경기 종료 후 자동 지급</span></header><div class="ll-rewards-grid">'+rewards.map(r=>'<article><h3>'+esc(r.label)+'</h3><div><span>참가 · 탈락 시</span><strong>티켓 '+r.participation.ticket+'장</strong><b>'+r.participation.ep.toLocaleString("ko-KR")+' EP</b></div><div><span>'+(r.isFinal?"우승 시":"진출 시")+'</span><strong>티켓 '+r.victory.ticket+'장</strong><b>'+r.victory.ep.toLocaleString("ko-KR")+' EP</b></div></article>').join("")+'</div><p>기본 경기 보상 포함 · 감독 레벨업 및 이벤트 보상 별도</p></section>':"";
  const historyRows=history.map(h=>'<div class="ll-history-row"><span>'+esc(h.season)+'</span><b>'+esc(h.stage)+'</b><span>'+(h.status==="withdrawn"?esc(h.played??0)+'경기 진행 · 미완료':'우승 · '+name(h.champion))+'</span></div>').join("")||'<p>아직 완료한 대회가 없습니다.</p>';
  const completed=t?allFixtures(t).filter(scored).length:0,stage=t?t.status==="withdrawn"?"중도 포기":won?"우승":t.eliminatedAt?t.eliminatedAt+" 탈락":t.rounds.at(-1).label:"참가 대기",first=rewards[0]?.participation,last=rewards.reduce((a,r)=>({ticket:a.ticket+r.victory.ticket,ep:a.ep+r.victory.ep}),{ticket:0,ep:0});
  const bracket='<section class="ll-bracket"><header><h2>토너먼트 대진표</h2><span>'+completed+' / 15경기 완료</span></header><div class="ll-bracket-grid">'+columns+'</div></section>';
  const clubs='<section class="ll-roster"><header><h2>참가 레전드 구단</h2><span>15팀 · 18명씩</span></header><div class="ll-roster-grid">'+clubcards+'</div></section>';
  const records='<section class="ll-history"><header><h2>대회 이력</h2><span>'+history.filter(h=>h.champion===c.clubId).length+'회 우승</span></header>'+historyRows+'</section>';
  const route='<div class="sp-route">'+LABELS.map((label,i)=>'<div class="sp-step'+(t&&t.rounds.some(r=>r.label===label)?' is-reached':'')+'"><b>'+esc(label)+'</b><span>'+[16,8,4,2][i]+'팀</span></div>').join("")+'</div>';
  const overview='<section class="sp-brief"><div><h2>우승까지 4경기</h2><p>전설의 구단 15팀과 단판 승부. 무승부 시 승부차기로 승자를 결정합니다.</p>'+route+'</div><div class="sp-prize"><h2>대회 보상</h2>'+(first?'<div><span>첫 경기 참가 보장</span><strong>티켓 '+first.ticket+'장</strong><b>'+first.ep.toLocaleString("ko-KR")+' EP</b></div><div><span>우승까지 누적</span><strong>티켓 '+last.ticket+'장</strong><b>'+last.ep.toLocaleString("ko-KR")+' EP</b></div>':'')+'<button type="button" class="sp-text-link" data-special-view="rewards">전체 보상 보기 ›</button></div></section>';
  const tabs=[["overview","대회 안내",overview],["bracket","대진표",bracket],["clubs","참가 구단",clubs],["rewards","보상",rewardMarkup],["history","대회 이력",records]],selected=t?"bracket":"overview";
  return '<section class="ll-page sp-page sp-legend'+(t?' sp-entered':'')+(f?' sp-running':'')+'"><header class="sp-hero"><div class="sp-hero-copy"><img class="sp-brand" src="'+asset("public/assets/brand/cups/LEGENDARY.svg")+'" alt="LEGENDARY LEAGUE"><h1>레전더리 리그</h1><p>전설을 넘어, 단 하나의 챔피언으로.</p><div class="sp-meta"><span>'+esc(c.season)+' 시즌</span><span>16팀 · 단판 토너먼트</span><span>무료 참가</span><span>정규 리그 1위 · 시즌당 1회</span>'+((t?.qualificationSeason||entry.qualificationSeason)&&Number.isInteger(t?.qualificationRank??entry.rank)?'<span class="sp-qualification">'+esc(t?.qualificationSeason||entry.qualificationSeason)+' 최종 '+(t?.qualificationRank??entry.rank)+'위</span>':'')+'</div>'+(!f?action:"")+'</div><div class="sp-trophy-wrap"><img class="sp-trophy" src="'+asset("public/assets/brand/trophies/LEGENDARY-3D.webp?v=trophy2")+'" alt="레전더리 리그 우승 트로피"></div></header>'+
  (t?'<div class="sp-status-strip"><div><span>내 구단</span><strong>'+name(c.clubId)+'</strong></div><div><span>'+(f?'현재 라운드':'대회 결과')+'</span><strong>'+esc(stage)+'</strong></div><div><span>토너먼트 진행</span><strong>'+completed+' / 15</strong></div><div><span>내 경기</span><strong>'+allFixtures(t).filter(g=>own(c,g)&&scored(g)).length+' / 4</strong></div></div>':"")+
  (t?.champion?'<div class="ll-complete">'+logo(by.get(t.champion),"ll-result-mark",true)+'<div><span>LEGENDARY LEAGUE CHAMPION</span><h2>'+name(t.champion)+'</h2><small>'+(won?"축하합니다! 우승 트로피를 획득했습니다.":"내 구단 · "+esc(stage))+'</small></div></div>':"")+matchup+
  '<div class="sp-workspace"><nav class="sp-tabs" role="tablist" aria-label="레전더리 리그 메뉴">'+tabs.map(([id,label])=>'<button type="button" role="tab" id="ll-tab-'+id+'" aria-controls="ll-panel-'+id+'" aria-selected="'+(selected===id)+'" tabindex="'+(selected===id?0:-1)+'" data-special-view="'+id+'">'+label+'</button>').join("")+'</nav>'+tabs.map(([id,label,html])=>'<div role="tabpanel" id="ll-panel-'+id+'" aria-labelledby="ll-tab-'+id+'" data-special-panel="'+id+'"'+(selected===id?"":" hidden")+'>'+html+'</div>').join("")+'</div><p class="ll-rules">정규 리그 최종 1위만 참가 · 시즌당 1회 · 직접 경기 · 미사용 자격은 다음 시즌까지 · 포기 및 새 시즌 시작 시 남은 경기 종료 · 이미 획득한 보상 유지</p></section>';
 }
 const api=Object.freeze({ID,LABELS,SIZES,current,due,eligibility,start,withdraw,settle,winner,scored,allFixtures,validate,penalties,render});
 if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.FIFOSLegendaryLeague=api;
})(globalThis);


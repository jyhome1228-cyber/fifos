"use strict";
(function(root){
 // The assistant coach reads the existing career records. Advice never changes
 // team selection, tactics, contracts, finances, or match results.
 const esc=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
 const name=p=>p.nameKo||p.name||p.id;
 const names=players=>players.slice(0,2).map(name).join(", ")+(players.length>2?" 외 "+(players.length-2)+"명":"");
 const ids=players=>players.map(p=>p.id).sort().join(",");
 const validMatch=f=>Number.isInteger(f.homeGoals)&&f.homeGoals>=0&&Number.isInteger(f.awayGoals)&&f.awayGoals>=0;
 const ownGames=c=>(root.FIFOSJourney?.managed(c)|| (c.fixtures||[]).filter(f=>[f.home,f.away].includes(c.clubId)).map(f=>({f,club:c.clubId})))
  .filter(({f,club})=>club===c.clubId&&validMatch(f)).map(({f})=>f).sort((a,b)=>a.round-b.round);
 const scope=c=>[c.season,c.clubId,root.FIFOSJourney?.read(c)?.appointmentSeason===c.season?root.FIFOSJourney.read(c).appointmentRound||1:1].join("|");
 const active=c=>!!root.FIFOSSeasonPlan?.visible(c);
 function model(c,team,plan,rows,next){
  if(!active(c))return [];
  const out=[],players=team.players||[],by=new Map(players.map(p=>[p.id,p])),D=root.FIFOSDiscipline,F=root.FIFOSFitness;
  const add=(id,priority,title,copy,action,label,fingerprint,urgent=false)=>out.push({id,priority,title,copy,action,label,fingerprint,urgent});
  const own=rows.find(r=>r.id===c.clubId),scheduled=(c.fixtures||[]).filter(f=>[f.home,f.away].includes(c.clubId)),remaining=scheduled.filter(f=>!validMatch(f)).length;
  const contract=root.ClubDesk?.contractReview(c,team);
  // Count existing contract records (and the discipline flag) to cover older saves.
  const expired=players.filter(p=>contract?.expired.some(x=>x.player.id===p.id)||c.discipline?.[p.id]?.contractExpired===true);
  const due=(contract?.due||[]).map(x=>x.player).filter(p=>!expired.some(x=>x.id===p.id));
  if(expired.length){
   add("contract",100,"계약 만료 · "+expired.length+"명",names(expired)+" 선수가 계약 만료로 출전할 수 없습니다. 재계약 및 선수단 구성을 확인하세요.","contracts","계약 관리","expired:"+ids(expired),true);
  }else if(!c.settledContracts&&due.length&&(contract?.show||remaining<=4)){
   add("contract",65,"시즌 계약 점검 · "+due.length+"명",names(due)+" 선수의 계약이 이번 시즌에 종료됩니다. 연봉과 팀 내 역할을 검토하고 재계약을 결정하세요.","contracts","계약 관리","due:"+ids(due));
  }
  if(next){
   const unavailable=players.filter(p=>(c.discipline?.[p.id]?.injury||0)>0||(c.discipline?.[p.id]?.ban||0)>0);
   if(unavailable.length){
    const injured=unavailable.filter(p=>c.discipline[p.id].injury>0),banned=unavailable.filter(p=>c.discipline[p.id].ban>0);
    const detail=unavailable.slice(0,2).map(p=>name(p)+" ("+[c.discipline[p.id].injury>0?"부상 "+c.discipline[p.id].injury+"경기":null,c.discipline[p.id].ban>0?"정지 "+c.discipline[p.id].ban+"경기":null].filter(Boolean).join(" · ")+")").join(", ")+(unavailable.length>2?" 외 "+(unavailable.length-2)+"명":"");
    const title=[injured.length?"부상 "+injured.length+"명":"",banned.length?"출전 정지 "+banned.length+"명":""].filter(Boolean).join(" · ");
    add("availability",90,title,detail+" · 구단 소식에서 복귀 상황을 확인하고 선발 명단을 점검하세요.","news","출전 정보 확인",ids(injured)+"|"+ids(banned),true);
   }
   const starters=(plan?.ids||[]).map(id=>by.get(id)).filter(p=>p&&!D?.blocked(c.discipline,p.id)&&!expired.some(x=>x.id===p.id));
   const avg=starters.length?Math.round(starters.reduce((n,p)=>n+F.value(c.fitness,p.id),0)/starters.length):null;
   const tired=starters.filter(p=>F.value(c.fitness,p.id)<65),severe=tired.filter(p=>F.value(c.fitness,p.id)<55);
   if(tired.length||avg!==null&&avg<80){
    const label=tired.length?"선발 "+tired.length+"명 체력 저하":"선발 평균 체력 "+avg;
    const detail=tired.length?tired.slice(0,2).map(p=>name(p)+" "+Math.round(F.value(c.fitness,p.id))).join(", ")+(tired.length>2?" 외 "+(tired.length-2)+"명":"")+" · ":"";
    add("fitness",severe.length?85:75,label,detail+"선발 평균 체력 "+avg+"/100. 휴식 및 교체 출전을 검토하세요.","condition","컨디션 관리",ids(tired)+"|"+ids(severe)+"|"+(avg<70?"low":avg<80?"mid":"normal"),!!severe.length);
   }
  }
  const games=ownGames(c);
  // Consecutive league losses only, and only at the currently managed club.
  // An unplayed/other-club fixture cannot create a losing streak.
  let losses=0,last=null,gf=0,ga=0;
  for(const f of games.slice().reverse()){
   if(last!==null&&f.round!==last-1)break;
   last=f.round;const home=f.home===c.clubId,scored=home?f.homeGoals:f.awayGoals,conceded=home?f.awayGoals:f.homeGoals;
   if(scored>=conceded)break;losses++;gf+=scored;ga+=conceded;
  }
  if(next&&losses>=2){
   add("form",losses>=3?60:50,"리그 "+losses+"연패","최근 연패 기간 "+gf+"득점 · "+ga+"실점입니다. "+(gf===0?"공격 전개와 득점 기회를":"선발 배치와 수비 균형을")+" 점검한 뒤 다음 경기를 준비하세요.","lineup","전술·선발 점검",losses>=3?"3+":String(losses));
  }
  const rule=root.FIFOSCompetitions?.leagueRules(c.leagueId),playoff=rule?.playoff||[];
  if(next?.competition==="PO"){
   add("promotion",45,"승강 플레이오프","정규 리그 순위만으로 승격이 확정되지 않습니다. 승강전 대진과 경기 준비 상태를 확인하세요.","match","플레이오프 준비","playoff");
  }else if(rule?.automatic&&own?.p>=Math.ceil(scheduled.length/2)&&remaining>0&&!c.completedSeason){
   const auto=rows[rule.automatic-1],lastPlayoff=playoff.at(-1),cut=rows[lastPlayoff-1];
   if(auto&&cut){
    const autoGap=Math.max(0,auto.points-own.points),playoffGap=Math.max(0,cut.points-own.points),bound=Math.min(6,remaining*3);
    if(own.rank<=lastPlayoff||playoffGap<=bound){
     const zone=own.rank<=rule.automatic?"자동 승격권":own.rank<=lastPlayoff?"플레이오프권":"승격 경쟁";
     const detail=own.rank<=rule.automatic?"현재 자동 승격권이지만 최종 순위로 확정됩니다.":own.rank<=lastPlayoff?"자동 승격권과 "+autoGap+"점 차입니다.":playoffGap===0?"플레이오프권과 승점 동률입니다.":"플레이오프권까지 "+playoffGap+"점 차입니다.";
     add("promotion",40,zone+" · "+own.rank+"위","리그 "+remaining+"경기 남음 · "+detail+" 경쟁 구단의 순위를 확인하세요.","standings","리그 순위 확인",zone+"|"+(remaining<=3?"final":"race"));
    }
   }
  }
  return out.sort((a,b)=>b.priority-a.priority);
 }
 const memory=new Map();
 const key=c=>"forza.coach.advice.v1."+c.id;
 function read(c){
  try{const saved=JSON.parse(root.localStorage?.getItem(key(c))||"null");if(saved&&typeof saved==="object")return saved;}catch{}
  return memory.get(key(c))||{};
 }
 function write(c,prefs){
  memory.set(key(c),prefs);try{root.localStorage?.setItem(key(c),JSON.stringify(prefs));}catch{}
 }
 function clear(c){write(c,{scope:scope(c),items:{}});}
 function visibleItems(c,items){
  const s=scope(c),played=ownGames(c).length,old=read(c),prior=old.scope===s&&old.items&&typeof old.items==="object"?old.items:{};
  // Only snooze the actual condition. A new injury/expiry, worsening fatigue or
  // a new season can be shown immediately; unresolved items return after three league matches.
  const retained=Object.fromEntries(items.filter(a=>prior[a.id]?.fingerprint===a.fingerprint&&Number.isInteger(prior[a.id].played)&&played>=prior[a.id].played&&played-prior[a.id].played<3).map(a=>[a.id,prior[a.id]]));
  if(old.scope!==s||JSON.stringify(prior)!==JSON.stringify(retained))write(c,{scope:s,items:retained});
  return items.filter(a=>!Object.hasOwn(retained,a.id));
 }
 function dismiss(c,id,fingerprint){
  if(!["contract","availability","fitness","form","promotion"].includes(id)||typeof fingerprint!=="string"||fingerprint.length>2000)return;
  const s=scope(c),old=read(c);write(c,{scope:s,items:{...(old.scope===s?old.items:{}),[id]:{fingerprint,played:ownGames(c).length}}});
 }
 function buttons(a){return '<div class="ca-actions"><button type="button" class="ca-go" '+(a.action==="condition"?'data-coach-advice-go="condition"':'data-tab="'+esc(a.action)+'"')+'>'+esc(a.label)+'</button><button type="button" class="ca-later" data-coach-advice-dismiss="'+esc(a.id)+'" data-coach-advice-signature="'+esc(a.fingerprint)+'">나중에</button></div>';}
 function item(a,primary=false){return '<div class="ca-item'+(primary?' ca-primary':'')+'" data-advice-kind="'+esc(a.id)+'"><div class="ca-message"><h3>'+esc(a.title)+'</h3><p>'+esc(a.copy)+'</p></div>'+buttons(a)+'</div>';}
 function view(c,team,plan,rows,next,portrait=""){
  if(!active(c))return "";
  const all=model(c,team,plan,rows,next),shown=visibleItems(c,all);
  if(!all.length)return "";
  if(!shown.length)return '<aside class="coach-advice ca-snoozed" aria-label="수석 코치 조언"><span><b>수석 코치</b> · 나중에 확인할 조언 '+all.length+'개</span><button type="button" data-coach-advice-reset>조언 다시 보기</button></aside>';
  const a=shown[0],others=shown.slice(1);
  return '<aside class="coach-advice'+(a.urgent?' ca-urgent':'')+'" aria-label="수석 코치 조언"><div class="ca-head"><span class="ca-coach-mark" aria-hidden="true">'+(portrait||'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.3 9.3 9.3 0 0 1-3.7-.7L3 21l1.8-5.4A8 8 0 0 1 3 10.5C3 6 7 3 12 3s9 3.5 9 8.5Z"/><path d="M8 10h8M8 14h5"/></svg>')+'</span><b>수석 코치</b><span class="ca-level">'+(a.urgent?"우선 확인":"조언")+'</span></div>'+item(a,true)+(others.length?'<details class="ca-more"><summary>다른 조언 '+others.length+'개</summary>'+others.map(b=>item(b)).join("")+'</details>':"")+(all.length>shown.length?'<button type="button" class="ca-restore" data-coach-advice-reset>미뤄둔 조언 '+(all.length-shown.length)+'개 다시 보기</button>':"")+'</aside>';
 }
 root.FIFOSCoachAdvice={active,model,view,ownGames,visibleItems,dismiss,clear};
})(globalThis);

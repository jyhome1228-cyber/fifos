"use strict";
(function(root){
 // Career-scoped receipts, independent of the account welcome bundle and existing prizes.
 const MISSIONS=Object.freeze([
  {id:"appointment",title:"새로운 감독의 시작",detail:"구단 부임을 완료하세요.",ep:500},
  {id:"pack",title:"첫 선수팩 개봉",detail:"선수팩을 열고 선수단을 보강하세요.",tickets:3,tab:"packs",action:"선수팩 열기"},
  {id:"lineup",title:"첫 선발 명단 완성",detail:"포메이션과 선발 11명을 확인하세요.",tickets:2,tab:"lineup",action:"선발 확인"},
  {id:"match",title:"감독 데뷔전",detail:"경기를 끝까지 진행하세요.",tickets:5,tab:"match",action:"경기 준비"},
  {id:"win",title:"첫 승리의 기쁨",detail:"첫 경기 승리를 달성하세요.",packs:{premium:1},tab:"match",action:"경기 준비"},
  {id:"growth",title:"첫 선수 성장",detail:"훈련에서 성장 포인트 1 PT 이상 배분하세요.",ep:1000,tab:"training",action:"선수 성장"}
 ].map(Object.freeze));
 const FINAL=Object.freeze({id:"complete",tickets:10,packs:{legendary:1}});
 const ALL=[...MISSIONS,FINAL],BY_ID=new Map(ALL.map(m=>[m.id,m]));
 function receipts(c){return [...new Set(c.onboardingMissions?.version===1&&Array.isArray(c.onboardingMissions.claimed)?c.onboardingMissions.claimed:[])].filter(id=>BY_ID.has(id));}
 function facts(c){
  const own=f=>[f?.home,f?.away].includes(c.clubId)&&Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals)&&f.homeGoals>=0&&f.awayGoals>=0;
  const fixtures=[...(c.fixtures||[]),...Object.values(c.extraMatches||{}),...(c.crownCup?.rounds||[]).flatMap(r=>r.fixtures||[])].filter(own);
  const matchRewards=Object.entries(c.matchRewards||{}).filter(([key,r])=>{const parts=key.split("|");return parts.length===5&&["league","cup"].includes(parts[1])&&parts.slice(3).includes(c.clubId)&&r?.ticket===1;}).map(([,r])=>r);
  const past=(c.seasonHistory||[]).map(h=>h.tables?.[h.ownLeague]?.find(r=>r.id===c.clubId)).filter(Boolean);
  const played=!!(fixtures.length||matchRewards.length||c.seasonCarry?.matches>0||past.some(r=>r.p>0));
  const win=fixtures.some(f=>f.penaltyWinner?f.penaltyWinner===c.clubId:(f.homeGoals-f.awayGoals)*(f.home===c.clubId?1:-1)>0)||matchRewards.some(r=>r.ep===450)||past.some(r=>r.w>0);
  const growth=Object.values(c.growth?.allocations||{}).some(stats=>Object.values(stats||{}).some(n=>Number.isInteger(n)&&n>0));
  return {appointment:!!(c.id&&c.clubId&&c.manager),pack:(c.specialPacks?.history||[]).some(r=>r?.playerId&&r.packId&&!["trade","reward"].includes(r.packId)),lineup:!!(c.lineup?.ids?.length===11||played),match:played,win,growth};
 }
 function status(c){
  const done=facts(c),claimed=new Set(receipts(c));
  const rows=MISSIONS.map(m=>({...m,done:!!done[m.id]||claimed.has(m.id),claimed:claimed.has(m.id)}));
  return {rows,finished:rows.filter(m=>m.done).length,claimed:claimed.size,complete:rows.every(m=>m.done),finalClaimed:claimed.has(FINAL.id),finalReady:rows.every(m=>m.claimed)};
 }
 function claim(c,id){
  const s=status(c);
  if(!BY_ID.has(id)||receipts(c).includes(id))throw Error("이미 받았거나 존재하지 않는 미션 보상입니다.");
  if(id===FINAL.id?!s.finalReady:!s.rows.find(m=>m.id===id)?.done)throw Error("미션을 먼저 완료하세요.");
  return {...c,onboardingMissions:{version:1,claimed:[...receipts(c),id]}};
 }
 function totals(c){
  const out={tickets:0,ep:0,packs:{}};
  for(const id of receipts(c)){const m=BY_ID.get(id);out.tickets+=m.tickets||0;out.ep+=m.ep||0;for(const [key,n] of Object.entries(m.packs||{}))out.packs[key]=(out.packs[key]||0)+n;}
  return out;
 }
 function packKeys(c,packId){const keys=[];for(const id of receipts(c))for(let i=1;i<=(BY_ID.get(id).packs?.[packId]||0);i++)keys.push("onboarding/"+id+"/"+packId+"/"+i);return keys;}
 function label(m){return [m.ep?m.ep.toLocaleString("ko-KR")+" EP":"",m.tickets?"티켓 "+m.tickets+"장":"",...Object.entries(m.packs||{}).map(([id,n])=>({premium:"70+ 선수팩",legendary:"80+ 선수팩"}[id]||id)+" "+n+"개")].filter(Boolean).join(" · ");}
 const folded=new Set();
 function toggle(c,button){
  const panel=button.closest(".onboarding-missions"),closed=!folded.has(c.id);
  if(closed)folded.add(c.id);else folded.delete(c.id);
  button.setAttribute("aria-expanded",String(!closed));
  button.textContent=closed?"펼치기":"접기";
  panel.querySelector(".om-items").hidden=closed;
 }
 function view(c){
  const s=status(c),next=s.rows.find(m=>m.done&&!m.claimed)||s.rows.find(m=>!m.done);
  if(s.finalClaimed)return '<section class="hub-panel onboarding-missions om-complete" aria-label="신규 감독 미션"><div><h2>신규 감독 미션 완료</h2><p>모든 데뷔 미션 보상을 받았습니다. 이제 시즌 목표에 도전하세요.</p></div><span class="om-completed-mark">6 / 6</span></section>';
  const closed=folded.has(c.id),ready=s.rows.filter(m=>m.done&&!m.claimed).length+(s.finalReady?1:0);
  const caption=ready?"받을 수 있는 보상 "+ready+"개":"첫 시즌의 미션을 완료하세요.";
  const action=m=>m.claimed?'<span class="om-claimed">수령 완료</span>':m.done?'<button type="button" class="om-claim" data-onboard-claim="'+m.id+'">보상 받기</button>':'<button type="button" class="om-go" data-tab="'+m.tab+'">'+m.action+'</button>';
  const rows=s.rows.map(m=>'<li class="om-row '+(m.done?'is-done':'')+(m.id===next?.id?' is-next':'')+'"><span class="om-check" aria-hidden="true">'+(m.done?'✓':'')+'</span><div class="om-copy"><strong>'+m.title+'</strong><small>'+m.detail+'</small></div><span class="om-reward">'+label(m)+'</span>'+action(m)+'</li>').join("");
  return '<section class="hub-panel onboarding-missions" aria-label="신규 감독 미션"><header class="om-header"><div><h2>신규 감독 미션</h2><p>'+caption+'</p></div><div class="om-count"><b>'+s.finished+'</b> / '+MISSIONS.length+'</div><button type="button" class="om-toggle" aria-controls="om-items" aria-expanded="'+(!closed)+'">'+(closed?'펼치기':'접기')+'</button></header><div class="om-track" role="progressbar" aria-label="신규 감독 미션 진척도" aria-valuemin="0" aria-valuemax="'+MISSIONS.length+'" aria-valuenow="'+s.finished+'"><i style="width:'+s.finished/MISSIONS.length*100+'%"></i></div><div class="om-items" id="om-items" '+(closed?'hidden':'')+'><ul class="om-list">'+rows+'</ul><footer class="om-final"><div><strong>모든 미션 완료 보상</strong><small>'+label(FINAL)+'</small></div><button type="button" class="om-claim" data-onboard-claim="complete" '+(s.finalReady?'':'disabled')+'>'+ (s.finalReady?'특별 보상 받기':'미션 보상을 모두 받으면 수령 가능')+'</button></footer></div></section>';
 }
 function lineupGuide(c,dirty){if(status(c).rows.find(m=>m.id==="lineup").done)return "";return '<section class="om-lineup-guide" aria-label="신규 감독 선발 미션"><div><strong>첫 선발 명단 완성</strong><p>기본 선발 11명을 그대로 사용하거나 전술을 변경하세요.</p></div><button type="button" class="om-go" data-onboard-lineup="1" '+(dirty?'disabled':'')+'>'+(dirty?'명단 저장 후 완료':'현재 명단 확인 완료')+'</button></section>';}
 root.FIFOSOnboardingMissions={MISSIONS,FINAL,facts,status,claim,totals,packKeys,label,view,toggle,lineupGuide};
})(globalThis);

"use strict";
(function(root){
 const VERSION=1,MAX_EVENTS=120,PER_PLAYER=6,MAX_RECEIPTS=128,MAX_MATCH_EVENTS=3,COOLDOWN=3;
 const list=x=>Array.isArray(x)?x:[],finite=Number.isFinite,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),esc=x=>String(x??"—").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[ch]);
 const own=(c,t,p)=>!!p&&!!t&&t.id===c?.clubId&&list(t.players).some(x=>x.id===p.id);
 function read(c){const d=c?.playerEvents;return d?.version===VERSION?{version:VERSION,seq:Number.isInteger(d.seq)&&d.seq>=0?d.seq:0,events:list(d.events),receipts:list(d.receipts)}:{version:VERSION,seq:0,events:[],receipts:[]};}
 function add(d,rows,receipt,advance=false){
  const seq=d.seq+Number(advance),events=[...rows.map(x=>({...x,seq})),...d.events],seen=new Map(),limited=[];
  for(const e of events){const k=JSON.stringify([e.clubId,e.playerId]);let n=seen.get(k)||0;if(n>=PER_PLAYER)continue;seen.set(k,n+1);limited.push(e);if(limited.length>=MAX_EVENTS)break;}
  return {version:VERSION,seq,events:limited,receipts:receipt?[receipt,...d.receipts].slice(0,MAX_RECEIPTS):d.receipts};
 }
 const ownEvents=(c,id)=>read(c).events.filter(e=>e.clubId===c.clubId&&e.playerId===id);
 const mental=(c,p)=>{const m=root.FIFOSMindset?.info(c,p);return m&&[m.morale,m.trust,m.satisfaction].every(finite)?{name:m.name||"미확인",morale:clamp(m.morale,0,100),trust:clamp(m.trust,0,100),satisfaction:clamp(m.satisfaction,0,100),issue:Number.isInteger(m.issue)?clamp(m.issue,0,4):0}:null;};
 const blocked=(c,id)=>!!root.FIFOSDiscipline?.blocked(c.discipline,id);
 const stage=n=>root.FIFOSOffice?.stages?.[n]?.[0]||["안정","출전 불만","감독과 갈등","태업","이적 요청"][n]||"미확인";
 function observed(f,club){
  const side=f.home===club?"home":f.away===club?"away":null;if(!side)return null;
  const rated=f.report?.ratings?.version===1?list(f.report.ratings[side]):[],fit=list(f.report?.fitness?.[side]),m=new Map();
  for(const row of fit){const id=Array.isArray(row)?row[0]:row?.id,v=Array.isArray(row)?row[2]:row?.minutes;if(typeof id==="string"&&finite(v)&&v>=0)m.set(id,clamp(Math.floor(v),0,120));}
  for(const row of rated){if(Array.isArray(row)&&typeof row[0]==="string"&&finite(row[2])&&row[2]>=0)m.set(row[0],clamp(Math.floor(row[2]),0,120));}
  return m.size?m:null;
 }
 function event(c,p,a,b,key,extra){return {id:JSON.stringify([key,p.id,extra.type]),clubId:c.clubId,playerId:p.id,name:p.nameKo||p.name||p.id,season:c.season,round:extra.round??c.round,before:a,after:b,...extra};}
 function candidate(before,c,p,f,key,mins,old,n,regular){
  const activeBefore=before.office?.active,active=c.office?.active,meeting=list(c.office?.history).find(x=>x.key===key&&x.id===p.id);
  const prevRows=list(root.FIFOSSquadDevelopment?.read(before)?.minutes?.[p.id]).filter(x=>finite(x.minutes)&&x.minutes>=0).slice(-2);
  const ledger=list(c.development?.history?.[p.id]).find(x=>x?.key===key&&x.season===c.season);
  const a=old,b=n,prevBlocked=blocked(before,p.id),eligible=!prevBlocked;
  const out=(type,title,detail,advice,priority,tone,critical=false)=>({type,title,detail,advice,priority,tone,critical,source:"match",round:f.round,competition:key.includes("|cup|")?"컵·추가 경기":"리그",minutes:mins});
  // Existing office decisions are authoritative; no additional stat adjustments.
  if(meeting&&["약속 이행","약속 불이행","요청 해소"].includes(meeting.title)){
   const fail=meeting.title==="약속 불이행";return out(fail?"promise-broken":meeting.title==="약속 이행"?"promise-kept":"request-resolved",meeting.title,meeting.text||"기존 감독실 면담 결과가 정산되었습니다.",fail?"신뢰 회복을 위해 기존 감독실에서 역할과 출전 계획을 재검토하세요.":"이행된 역할을 유지하며 체력과 전술에 맞춰 출전시키세요.",fail?100:85,fail?"notice":"good",true);
  }
  if(b.issue>a.issue)return out("unrest-rise","선수 관계 악화",stage(a.issue)+" → "+stage(b.issue)+(c.unrest?.[p.id]?.reason?" · "+c.unrest[p.id].reason:""),b.issue===4?"기존 이적 요청 상태와 협상 여부를 확인하세요.":"현재 출전 가능 여부를 확인하고 면담 또는 역할 조정을 검토하세요.",90+b.issue,"notice",true);
  if(b.issue<a.issue)return out("unrest-eased","선수 관계 회복",stage(a.issue)+" → "+stage(b.issue),"해소된 불만과 현재 출전 만족도를 계속 확인하세요.",80,"good",true);
  if(active?.id===p.id&&active.status==="request"&&!(activeBefore?.id===p.id&&activeBefore.status==="request"))return out("meeting-request","선수 면담 요청","기존 감독실에서 "+b.name+" 선수의 면담 요청이 접수됐습니다.","선수 면담에서 역할 설명, 경쟁 요청 또는 선발 약속을 선택하세요.",88,"notice",true);
  // Only actual positive training/OVR evidence. Exact fixture key prevents cup/league mixing.
  if(ledger&&finite(ledger.delta)&&ledger.delta>0)return out("growth-milestone","성장 이정표","실제 성장 정산에서 훈련 OVR +"+ledger.delta+" 변화가 확인되었습니다.","기존 육성 계획과 남은 성장 목표를 점검하세요.",75,"good");
  if(!eligible||blocked(c,p.id))return null;
  if(mins>=60&&prevRows.length===2&&prevRows.every(x=>x.minutes<30)&&b.satisfaction>a.satisfaction)return out("opportunity","출전 기회 회복","직전 확인 2경기 "+prevRows.map(x=>x.minutes+"분").join("·")+" → 이번 "+mins+"분 출전.","체력에 맞춰 출전 기회를 이어가고 만족도 변화를 지켜보세요.",68,"good");
  const goal=regular?65:p.age<=23?20:32;
  const limit=b.name==="야망형"?55:["충성형","성실형"].includes(b.name)?42:48;
  const avg=prevRows.length===2?(prevRows.reduce((n,r)=>n+r.minutes,0)+mins)/3:null;
  if(avg!==null&&avg<goal*.55&&mins<goal&&b.satisfaction<limit)return out("opportunity-low",b.name==="야망형"?"야망형 선수의 출전 고민":b.name==="충성형"?"충성형 선수의 역할 고민":"출전 기회 부족","최근 확인 3경기 평균 "+Math.round(avg)+"분 · 만족도 "+b.satisfaction+" / 100","기존 출전 관리와 면담에서 선수의 역할·교체 기회를 검토하세요.",64,"notice");
  if(a.trust>=45&&b.trust<45)return out("trust-low",b.name==="충성형"?"충성형 선수와의 신뢰 경고":"감독 신뢰 저하","감독 신뢰도 "+a.trust+" → "+b.trust,"경기력·훈련에 영향을 주는 기존 신뢰 관계를 확인하세요.",63,"notice");
  if(a.trust<75&&b.trust>=75)return out("trust-high",b.name==="충성형"?"충성형 선수와의 신뢰 강화":"감독과의 신뢰 강화","감독 신뢰도 "+a.trust+" → "+b.trust,"현재 역할과 신뢰를 유지할 수 있도록 경기·훈련 계획을 검토하세요.",52,"good");
  if(ledger?.trained===true&&finite(ledger.trainingPT)&&ledger.trainingPT>0&&(b.name==="성실형"||p.age<=23))return out("training-progress",b.name==="성실형"?"성실한 훈련의 결실":"유망주 훈련 성과","실제 집중 훈련 "+ledger.trainingPT+" PT 획득"+(finite(ledger.auto)&&ledger.auto>0?" · 자동 배분 "+ledger.auto+" PT":"")+".","기존 PT 배분과 육성 계획을 확인하세요.",45,"good");
  if(b.name==="승부사형"&&Math.abs(b.morale-a.morale)>=7&&mins>=20)return out("competitive-morale","승부사형 선수의 사기 변화","경기 후 사기 "+a.morale+" → "+b.morale,"경기 결과에 민감한 성격입니다. 다음 경기 컨디션을 확인하세요.",40,b.morale>a.morale?"good":"notice");
  return null;
 }
 function settle(before,c,f,key,resolveTeam){
  if(!before||!c||before.clubId!==c.clubId||before.season!==c.season||typeof key!=="string"||!key||!f||!Number.isInteger(f.homeGoals)||f.homeGoals<0||!Number.isInteger(f.awayGoals)||f.awayGoals<0||before.matchRewards?.[key])return c;
  const d=read(c);if(d.receipts.includes(key))return c;
  const mins=observed(f,c.clubId);if(!mins)return c;
  const t=typeof resolveTeam==="function"?resolveTeam():resolveTeam;if(t?.id!==c.clubId)return c;
  const choices=[];
  for(const p of list(t.players)){
   const a=mental(before,p),b=mental(c,p);if(!a||!b)continue;
   const x=candidate(before,c,p,f,key,mins.get(p.id)??0,a,b,list(t.startingXI).includes(p.id));if(!x)continue;
   const recent=d.events.find(e=>e.playerId===p.id&&e.clubId===c.clubId&&e.source==="match");
   if(!x.critical&&recent&&d.seq+1-recent.seq<COOLDOWN)continue;
   choices.push(event(c,p,a,b,key,x));
  }
  choices.sort((a,b)=>b.priority-a.priority||a.playerId.localeCompare(b.playerId));
  return {...c,playerEvents:add(d,choices.slice(0,MAX_MATCH_EVENTS),key,true)};
 }
 function recordMeeting(before,c,t,p){
  if(!own(before,t,p)||before.clubId!==c.clubId||before.season!==c.season||before.office?.active?.id!==p.id||before.office.active.status!=="request")return c;
  const h=list(c.office?.history)[0],prev=list(before.office?.history)[0],a=mental(before,p),b=mental(c,p);
  if(!h||h===prev||h.id!==p.id||!["선발 약속","전술 설명","경쟁 요청"].includes(h.title)||!a||!b)return c;
  const key=JSON.stringify(["meeting",c.clubId,c.season,h.at,p.id,h.title]),d=read(c);if(d.receipts.includes(key))return c;
  const row=event(c,p,a,b,key,{source:"meeting",type:"manager-response",title:h.title,detail:h.text||"기존 감독실 답변이 저장되었습니다.",advice:h.title==="선발 약속"?"다음 실제 경기에서 기존 선발 약속 이행 여부가 정산됩니다.":"선수 반응과 신뢰도·출전 만족도를 지켜보세요.",tone:b.trust<a.trust?"notice":"good",priority:75,round:c.round,competition:"감독실"});
  return {...c,playerEvents:add(d,[row],key)};
 }
 function profile(c,t,p){
  if(!own(c,t,p))return "";
  const m=mental(c,p);if(!m)return "";
  const active=c.office?.active,on=active?.id===p.id,history=ownEvents(c,p.id),office=root.FIFOSOffice;
  const button=(k,label,value="",disabled=false)=>'<button type="button" data-sd-action="'+k+'" data-sd-id="'+esc(p.id)+'" data-sd-value="'+esc(value)+'"'+(disabled?" disabled":"")+'>'+esc(label)+'</button>';
  const cooldown=list(c.office?.history).some(h=>h.id===p.id&&(c.office?.games??0)-h.at<3);
  let meeting=on&&active.status==="request"?'<p>선수와 면담 중입니다. 선택에 따른 효과는 기존 감독실 규칙으로 적용됩니다.</p><div class="event-actions">'+button("talk","다음 선발 약속","promise")+button("talk","전술과 역할 설명","explain")+button("talk","훈련 경쟁 요청","challenge")+'</div>':on?'<p>다음 경기 선발 약속 진행 중입니다.</p>':'<p>'+esc(active?"다른 선수와 면담 중입니다.":blocked(c,p.id)?"현재 출전 제한이 있어 새 면담을 시작할 수 없습니다.":cooldown?"같은 선수의 면담은 기존 3경기 대기 규칙을 따릅니다.":"선수의 성격과 역할을 고려해 기존 감독실 면담을 시작하세요.")+'</p><div class="event-actions">'+button("meeting","선수 면담 시작","",!!active||blocked(c,p.id)||cooldown||!office)+'</div>';
  const score=(name,n)=>'<div><span>'+name+'</span><b>'+esc(n)+' / 100</b><progress aria-label="'+name+'" max="100" value="'+n+'"></progress></div>';
  const rows=history.map(e=>'<article class="player-event-row" data-tone="'+esc(e.tone)+'"><header><b>'+esc(e.title)+'</b><small>'+esc(e.season)+' · '+esc(e.competition)+' '+esc(e.round)+'R</small></header><p>'+esc(e.detail)+'</p><div class="event-deltas">'+[["사기","morale"],["신뢰","trust"],["만족도","satisfaction"]].map(([label,k])=>'<span>'+label+' <b>'+esc(e.before?.[k])+' → '+esc(e.after?.[k])+'</b></span>').join("")+'</div><p class="event-coach">'+esc(e.advice)+'</p></article>').join("");
  return '<section class="fe-player-events" aria-label="선수 관계 및 성장 이벤트"><header><div><h3>선수 관계 · 성장 이벤트</h3><p>'+esc(m.name)+' · '+esc(stage(m.issue))+'</p></div><b class="event-attachment">'+esc(m.name==="충성형"?"충성형 · 신뢰 하락 완화":"성격 기준 관계 관리")+'</b></header><div class="event-mental">'+score("사기",m.morale)+score("감독 신뢰도",m.trust)+score("출전 만족도",m.satisfaction)+'</div><p>충성 성향은 기존 선수 성격에 반영됩니다. 별도의 임의 충성도 수치는 만들지 않습니다.</p><section class="event-meeting"><h4>감독실 면담</h4>'+meeting+'<p class="sd-message" role="status" hidden></p></section><section class="event-history"><h4>개인 성장 이벤트</h4>'+(rows||'<p>아직 저장된 개인 이벤트가 없습니다. 앞으로 실제 경기 정산과 감독실 면담에서 조건에 맞는 사건이 기록됩니다.</p>')+'</section>'+(root.FORZASquadChemistry?.profile(c,t,p)||"")+'<p class="event-note">최근 최대 6건 · 커리어 전체 120건. 경기당 주요 사건 최대 3건, 일반 사건 3경기 간격. 기존 출전·심리·성장·이적 판정에는 추가 보정을 적용하지 않습니다.</p></section>';
 }
 function desk(c,t){
  if(t?.id!==c?.clubId)return "";
  const d=read(c),active=c.office?.active,ps=list(t.players),entries=ps.map(p=>({p,m:mental(c,p),e:d.events.find(e=>e.clubId===c.clubId&&e.playerId===p.id)})).filter(x=>x.m&&(x.e||x.m.issue>0||active?.id===x.p.id)).sort((a,b)=>Number(active?.id===b.p.id)-Number(active?.id===a.p.id)||b.m.issue-a.m.issue||(b.e?.seq??-1)-(a.e?.seq??-1)||a.p.id.localeCompare(b.p.id));
  const concern=ps.filter(p=>mental(c,p)?.issue>0||active?.id===p.id).length;
  return '<section class="player-event-desk dash-card" aria-label="선수 관계 이벤트 현황"><header><h3>선수 관계 이벤트</h3><span>면담·불만 확인 '+concern+'명</span></header>'+(entries.length?'<div class="event-desk-list">'+entries.slice(0,8).map(({p,m,e})=>'<button type="button" data-event-open="1" data-scout="'+esc(t.id)+'" data-pid="'+esc(p.id)+'"><span><b>'+esc(p.nameKo||p.name)+'</b><small>'+esc(p.position)+' · '+esc(m.name)+'</small></span><span><b>'+esc(active?.id===p.id?"면담 진행 중":m.issue?stage(m.issue):e?.title||"관계 확인")+'</b><small>'+esc(e?e.season+" · "+e.round+"R":"현재 상태")+'</small></span><span><b>'+m.trust+'</b><small>신뢰도</small></span></button>').join("")+'</div>':'<p>현재 면담 요청이나 기록된 개인 성장 이벤트가 없습니다.</p>')+'</section>';
 }
 const api={read,ownEvents,settle,recordMeeting,profile,desk,observed};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.FORZAPlayerEvents=Object.freeze(api);
})(globalThis);

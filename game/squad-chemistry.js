"use strict";
(function(root){
 const VERSION=1,WINDOW=12,MAX_RECORDS=48,MAX_ACTIONS=32,MAX_RECEIPTS=128;
 const list=v=>Array.isArray(v)?v:[],finite=Number.isFinite,id=v=>typeof v==="string"&&v.length>0&&v.length<=180,unique=v=>[...new Set(list(v).filter(id))];
 const esc=v=>String(v??"—").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[x]);
 const valid=(c,t)=>!!c&&!!t&&t.id===c.clubId, own=(c,t,p)=>valid(c,t)&&list(t.players).some(q=>q.id===p?.id);
 const name=p=>p?.nameKo||p?.name||p?.id||"미지정";
 function read(c){
  const d=c?.squadChemistry;
  if(d?.version!==VERSION)return {version:VERSION,records:[],actions:[],receipts:[]};
  return {version:VERSION,records:list(d.records).filter(r=>r&&id(r.key)&&id(r.clubId)&&id(r.season)&&Array.isArray(r.played)&&Array.isArray(r.started)).slice(0,MAX_RECORDS),actions:list(d.actions).filter(a=>a&&id(a.clubId)&&id(a.season)&&id(a.playerId)).slice(0,MAX_ACTIONS),receipts:unique(d.receipts).slice(0,MAX_RECEIPTS)};
 }
 const current=(c)=>read(c).records.filter(r=>r.clubId===c.clubId&&r.season===c.season).slice(0,WINDOW);
 const teamMap=t=>new Map(list(t?.players).filter(p=>id(p?.id)).map(p=>[p.id,p]));
 function settle(before,c,f,key,t){
  if(!valid(before,t)||!c||before.clubId!==c.clubId||before.season!==c.season||!id(key)||!f?.report||
    !Number.isInteger(f.homeGoals)||!Number.isInteger(f.awayGoals)||f.homeGoals<0||f.awayGoals<0||
    before.matchRewards?.[key])return c;
  const d=read(c);if(d.receipts.includes(key)||d.records.some(r=>r.key===key&&r.clubId===c.clubId))return c;
  const side=f.home===c.clubId?"home":f.away===c.clubId?"away":null;
  if(!side)return c;
  const roster=teamMap(t),minutes=root.FORZAPlayerEvents?.observed(f,c.clubId);
  if(!minutes)return c;
  const played=[...minutes].filter(([pid,n])=>roster.has(pid)&&n>0).map(([pid])=>pid);
  if(!played.length)return c;
  const on=new Set(played),xi=f.report[side+"XI"],hasXI=Array.isArray(xi)&&xi.length>0;
  const started=hasXI?unique(xi.map(x=>x?.id)).filter(pid=>on.has(pid)):[];
  const leadership=hasXI&&started.length?root.FIFOSCareerDevelopment?.leadership(before,t,started):null;
  // Only the initial lineup is verified: never infer shared minutes or mid-match armband changes.
  const goals=list(Array.isArray(f.report.events)?f.report.events:f.report.timeline).filter(e=>e?.side===side&&e.type==="goal"&&e.playerId!==e.assistId&&on.has(e.playerId)&&on.has(e.assistId)).slice(0,30).map(e=>[e.assistId,e.playerId]);
  const tactical=root.FIFOSTactics;
  const cohesion=tactical&&list(c.tacticalProgress?.receipts).includes(key)?[tactical.progress(before).cohesion,tactical.progress(c).cohesion]:null;
  const S=root.FIFOSSquadDevelopment,old=S?.read(before)?.mentors||{},now=S?.read(c)?.mentors||{};
  const mentors=Object.entries(now).filter(([y,m])=>roster.has(y)&&roster.has(m?.id)&&old[y]?.id===m.id&&finite(m.sessions)&&m.sessions>(old[y].sessions||0)).map(([y,m])=>[y,m.id,m.sessions-(old[y].sessions||0)]);
  const row={key,clubId:c.clubId,season:c.season,round:f.round,competition:key.includes("|cup|")?"컵·추가 경기":"리그",played,started,hasXI,goals,mentors,captain:leadership?.captain?.id||null,vice:leadership?.vice?.id||null,cohesion};
  const counts=new Map(),records=[];
  for(const r of [row,...d.records]){
   const bucket=JSON.stringify([r.clubId,r.season]),n=counts.get(bucket)||0;
   if(n>=WINDOW)continue;counts.set(bucket,n+1);records.push(r);if(records.length>=MAX_RECORDS)break;
  }
  return {...c,squadChemistry:{...d,records,receipts:[key,...d.receipts].slice(0,MAX_RECEIPTS)}};
 }
 function record(before,c,t,pid,type,role){
  if(!valid(before,t)||!valid(c,t)||before.season!==c.season||!teamMap(t).has(pid))return c;
  const S=root.FIFOSSquadDevelopment,A=root.FIFOSCareerDevelopment;
  let prev,next;
  if(type==="mentor"){
   prev=S?.read(before).mentors[pid]?.id||null;next=S?.read(c).mentors[pid]?.id||null;
  }else if(type==="leader"&&["captain","vice"].includes(role)){
   prev=A?.read(before).leaders[role]||null;next=A?.read(c).leaders[role]||null;
   if(next!==pid)return c;
  }else return c;
  if(prev===next||(!next&&!prev)||next&&!teamMap(t).has(next))return c;
  const d=read(c),action={clubId:c.clubId,season:c.season,round:c.round,type,role:role||null,playerId:pid,prev,next};
  return {...c,squadChemistry:{...d,actions:[action,...d.actions].slice(0,MAX_ACTIONS)}};
 }
 function pairRows(c,t){
  if(!valid(c,t))return [];
  const roster=teamMap(t),pairs=new Map();
  const pair=(a,b)=>{const ids=[a,b].sort(),k=JSON.stringify(ids);if(!pairs.has(k))pairs.set(k,{ids,shared:0,starts:0,goals:0});return pairs.get(k);};
  for(const r of current(c)){
   const played=unique(r.played).filter(x=>roster.has(x)),starts=new Set(unique(r.started));
   for(let i=0;i<played.length;i++)for(let j=i+1;j<played.length;j++){
    const v=pair(played[i],played[j]);v.shared++;if(starts.has(played[i])&&starts.has(played[j]))v.starts++;
   }
   const on=new Set(played);
   for(const g of list(r.goals))if(Array.isArray(g)&&g[0]!==g[1]&&on.has(g[0])&&on.has(g[1]))pair(g[0],g[1]).goals++;
  }
  return [...pairs.values()].sort((a,b)=>b.shared-a.shared||b.goals-a.goals||b.starts-a.starts||a.ids.join("|").localeCompare(b.ids.join("|")));
 }
 const stage=n=>n>=6?"꾸준한 동반 출전":n>=3?"반복 동반 출전":"호흡 형성 중";
 function mentorship(c,t){
  if(!valid(c,t))return [];
  const roster=teamMap(t),S=root.FIFOSSquadDevelopment;if(!S)return [];
  return Object.entries(S.read(c).mentors).filter(([y,m])=>roster.has(y)&&roster.has(m?.id)&&!S.active(c,y)&&!S.active(c,m.id)).map(([y,m])=>{
   const p=roster.get(y),q=roster.get(m.id),sessions=finite(m.sessions)?Math.max(0,m.sessions):0;
   const recent=current(c).reduce((a,r)=>a+list(r.mentors).filter(x=>Array.isArray(x)&&x[0]===y&&x[1]===m.id&&finite(x[2])).reduce((z,x)=>z+Math.max(0,x[2]),0),0);
   return {youth:p,mentor:q,sessions,recent,boost:S.mentorBoost(c,p)};
  }).sort((a,b)=>b.sessions-a.sessions||a.youth.id.localeCompare(b.youth.id));
 }
 function actionText(a,roster){
  if(!roster.has(a.playerId)||a.next&&!roster.has(a.next)||a.prev&&!roster.has(a.prev))return "";
  if(a.type==="leader")return (a.role==="vice"?"부주장 ":"주장 ")+name(roster.get(a.next))+" 지정"+(a.prev?" · 이전 "+name(roster.get(a.prev)):"");
  if(a.type==="mentor")return name(roster.get(a.playerId))+" · "+(a.next?"멘토 "+name(roster.get(a.next))+" 지정":"멘토 "+name(roster.get(a.prev))+" 해제");
  return "";
 }
 function summary(c,t,plan,tactic,detail){
  if(!valid(c,t))return null;
  const roster=teamMap(t),rows=current(c),A=root.FIFOSCareerDevelopment,M=root.FIFOSMindset,T=root.FIFOSTactics,
    leaders=A?.leadership(c,t,plan?.ids),states=list(t.players).map(p=>M?.info(c,p)).filter(m=>m&&finite(m.morale)&&finite(m.trust)&&finite(m.satisfaction));
  const avg=k=>states.length?Math.round(states.reduce((n,m)=>n+m[k],0)/states.length):null;
  return {rows,cohesion:T?.progress(c).cohesion??null,projected:plan&&T?T.context(c,plan,tactic,detail).cohesion:null,leaders,morale:avg("morale"),trust:avg("trust"),satisfaction:avg("satisfaction"),concern:states.filter(m=>m.issue>0).length,pairs:pairRows(c,t),mentors:mentorship(c,t),last:rows[0]||null,actions:read(c).actions.filter(a=>a.clubId===c.clubId&&a.season===c.season).map(a=>({...a,text:actionText(a,roster)})).filter(a=>a.text)};
 }
 const open=(t,p,label=name(p))=>'<button type="button" class="chem-player-link" data-scout="'+esc(t.id)+'" data-pid="'+esc(p.id)+'" data-event-open="1">'+esc(label)+'</button>';
 function profile(c,t,p){
  if(!own(c,t,p))return "";
  const roster=teamMap(t),rows=current(c),pairs=pairRows(c,t).filter(x=>x.ids.includes(p.id)).slice(0,5),played=rows.filter(r=>list(r.played).includes(p.id)),captain=played.filter(r=>r.captain===p.id).length,vice=played.filter(r=>r.vice===p.id).length,withCaptain=played.filter(r=>r.captain&&r.captain!==p.id&&list(r.played).includes(r.captain)).length;
  const A=root.FIFOSCareerDevelopment,S=root.FIFOSSquadDevelopment,leaders=A?.read(c).leaders||{},related=mentorship(c,t).filter(m=>m.youth.id===p.id||m.mentor.id===p.id),mentor=related.find(m=>m.youth.id===p.id),options=S?.mentorOptions(c,t,p)||[];
  const mentorButton=(pid,label)=>'<button type="button" data-sd-action="mentor" data-sd-id="'+esc(p.id)+'" data-sd-value="'+esc(pid)+'"'+(mentor?.mentor.id===pid?" disabled":"")+'>'+esc(label)+'</button>';
  const mentors=related.map(m=>'<article><b>'+esc(m.youth.id===p.id?"멘토 · "+name(m.mentor):"멘티 · "+name(m.youth))+'</b><span>'+m.sessions+'회 누적 · 최근 '+m.recent+'회 · 기존 성장 효율 +'+Math.round(m.boost*100)+'%</span></article>').join("");
  const controls=p.age<=23&&S?'<div class="event-actions">'+options.map(q=>mentorButton(q.id,name(q)+" · "+S.mentorScore(c,q))).join("")+(mentor?mentorButton("off","멘토 해제"):"")+'</div>':"";
  const mentorInfo=mentors||'<p>'+(p.age<=23?"등록된 베테랑 멘토가 없습니다. 같은 포지션군 30세 이상·적합도 65 이상 선수의 기존 멘토링 규칙을 따릅니다.":"현재 등록된 멘티가 없습니다.")+'</p>';
  const pairList=pairs.map(x=>{const other=roster.get(x.ids.find(y=>y!==p.id));return '<article class="chem-pair"><b>'+esc(name(other))+'</b><small>'+esc(other.position)+' · '+stage(x.shared)+'</small><span>동반 출전 <b>'+x.shared+'경기</b> · 동반 선발 '+x.starts+'경기 · 골·도움 연결 '+x.goals+'회</span></article>';}).join("");
  return '<section class="fe-squad-chemistry" aria-label="선수단 케미스트리"><header><h4>동료와의 관계</h4><small>최근 확인 '+rows.length+' / '+WINDOW+'경기</small></header><div class="chem-metrics"><div><small>실제 출전</small><b>'+played.length+'경기</b></div><div><small>선발 기준 주장·부주장</small><b>'+captain+' · '+vice+'경기</b></div><div><small>주장과 동반 출전</small><b>'+withCaptain+'경기</b></div></div>'+(leaders.captain===p.id||leaders.vice===p.id?'<p>현재 '+(leaders.captain===p.id?"주장":"부주장")+' 지정 선수</p>':"")+'<h4>함께한 동료</h4>'+(pairList||'<p>아직 확인된 동반 출전이 없습니다.</p>')+'<h4>선후배 멘토링</h4>'+mentorInfo+controls+'<p class="chem-note">동반 출전은 같은 경기에서 각각 출전한 기록입니다. 실제 동시 출전 시간이나 친분을 추정하지 않으며, 별도 보너스는 적용하지 않습니다.</p></section>';
 }
 function desk(c,t,plan,tactic,detail){
  const s=summary(c,t,plan,tactic,detail);if(!s)return "";
  const roster=teamMap(t),score=(label,v)=>'<div><small>'+label+'</small><b>'+esc(v)+'</b></div>',leader=(label,p)=>'<article><small>'+label+'</small>'+(p?open(t,p):'<b>미지정</b>')+'</article>';
  const pairs=s.pairs.slice(0,5).map(x=>'<article class="chem-pair"><div>'+open(t,roster.get(x.ids[0]))+'<span class="chem-join"> · </span>'+open(t,roster.get(x.ids[1]))+'</div><small>'+stage(x.shared)+'</small><span>동반 '+x.shared+'경기 · 동반 선발 '+x.starts+'경기 · 골·도움 연결 '+x.goals+'회</span></article>').join("");
  const mentorRows=s.mentors.map(m=>'<article class="chem-pair"><div>'+open(t,m.mentor)+'<span class="chem-join"> → </span>'+open(t,m.youth)+'</div><small>멘토 → 멘티</small><span>'+m.sessions+'회 누적 · 최근 '+m.recent+'회 · 기존 성장 효율 +'+Math.round(m.boost*100)+'%</span></article>').join("");
  const last=s.last,leaderLabel=pid=>roster.has(pid)?name(roster.get(pid)):"미확인";
  const history=s.actions.slice(0,5).map(a=>'<article><small>'+esc(a.season)+' · '+esc(a.round)+'R</small><b>'+esc(a.text)+'</b></article>').join("");
  return '<section class="team-chemistry-desk dash-card" aria-label="선수단 케미스트리 리포트"><header><div><h3>선수단 케미스트리</h3><p>실제 출전·기존 조직력·멘토링과 주장단</p></div><small>최근 확인 '+s.rows.length+' / '+WINDOW+'경기</small></header><div class="chem-metrics">'+score("팀 조직력",s.cohesion===null?"미집계":s.cohesion+" / 100")+score("선발 적용 조직력",s.projected===null?"미집계":s.projected+" / 100")+score("평균 사기",s.morale===null?"미집계":s.morale+" / 100")+score("평균 감독 신뢰",s.trust===null?"미집계":s.trust+" / 100")+score("평균 출전 만족",s.satisfaction===null?"미집계":s.satisfaction+" / 100")+score("불만 확인",s.concern+"명")+'</div><h4>선발 기준 주장단</h4><div class="chem-leaders">'+leader("주장",s.leaders?.captain)+leader("부주장",s.leaders?.vice)+'</div>'+(last?'<p>최근 '+esc(last.competition)+' '+esc(last.round)+'R · 선발 기준 주장 '+esc(leaderLabel(last.captain))+' · 부주장 '+esc(leaderLabel(last.vice))+(last.cohesion?' · 팀 조직력 '+esc(last.cohesion[0])+' → '+esc(last.cohesion[1]):"")+'</p>':"")+'<h4>주요 동반 출전 조합</h4>'+(pairs||'<p>아직 확인된 경기 기록이 없습니다. 실제 경기 종료 후 누적됩니다.</p>')+'<h4>선후배 멘토링</h4>'+(mentorRows||'<p>현재 지정된 멘토링이 없습니다. 23세 이하 선수의 관계·이벤트에서 기존 멘토를 지정할 수 있습니다.</p>')+'<h4>최근 관계 관리</h4>'+(history?'<div class="chem-actions-history">'+history+'</div>':'<p>이번 시즌 확인된 주장단·멘토 변경 기록이 없습니다.</p>')+'<p class="chem-note">24차 이후 확인된 같은 시즌 경기 최대 '+WINDOW+'건만 집계합니다. 실제 동반 출전·골 도움 기록이며 기존 조직력·멘토링·리더십 외 추가 보정은 없습니다.</p></section>';
 }
 const api={read,current,settle,record,pairRows,mentorship,summary,profile,desk};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.FORZASquadChemistry=Object.freeze(api);
})(globalThis);

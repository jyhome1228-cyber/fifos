"use strict";
(function(root){
 const LIMIT=3,list=v=>Array.isArray(v)?v:[],finite=Number.isFinite,esc=v=>String(v??"—").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[x]),fmt=n=>finite(n)?Math.round(n).toLocaleString("ko-KR"):"—";
 function createSelection(){
  let scope=null,items=[];
  const copy=()=>items.map(x=>({...x}));
  function sync(key){const next=typeof key==="string"&&key?key:null;if(next!==scope){scope=next;items=[];}return copy();}
  function toggle(key,entry){
   sync(key);if(!scope||typeof entry?.id!=="string"||!entry.id||typeof entry.teamId!=="string"||!entry.teamId)return {ok:false,reason:"invalid",items:copy()};
   const i=items.findIndex(x=>x.id===entry.id);if(i>=0){items=items.filter((_,j)=>j!==i);return {ok:true,selected:false,items:copy()};}
   if(items.length>=LIMIT)return {ok:false,reason:"limit",items:copy()};
   items=[...items,{id:entry.id,teamId:entry.teamId,name:String(entry.name||entry.id)}];return {ok:true,selected:true,items:copy()};
  }
  function remove(key,id){sync(key);items=items.filter(x=>x.id!==id);return copy();}
  function clear(key){sync(key);items=[];return copy();}
  return Object.freeze({sync,toggle,remove,clear,limit:LIMIT});
 }
 // Resolve current registered player by exact ID; never substitute the catalog
 // source ID for a pack copy or display an obsolete cached rating after transfer.
 function resolveEntries(c,items,resolveTeam){
  if(!c?.clubId||typeof resolveTeam!=="function")return [];
  const cache=new Map(),get=id=>{if(!id)return null;if(!cache.has(id))cache.set(id,resolveTeam(id)||null);return cache.get(id);};
  const seen=new Set();
  return list(items).slice(0,LIMIT).flatMap(entry=>{
   if(!entry?.id||seen.has(entry.id))return [];seen.add(entry.id);
   const sale=list(c.sales).slice().reverse().find(x=>x?.player?.id===entry.id);
   const ids=[...new Set([entry.teamId,c.clubId,sale?.buyer].filter(Boolean))];
   for(const id of ids){const t=get(id),p=list(t?.players).find(x=>x.id===entry.id);if(p)return [{entry,t,p}];}
   return [{entry,t:null,p:null}];
  });
 }
 function traits(c,t,p){
  const catalog=new Map(list(root.FORZAPlayerStories?.catalog).map(x=>[x.id,x]));
  const T=root.FIFOSPlayerTraits,raw=list(T?.entries?.(p)),result=[];
  for(const x of raw){const info=catalog.get(x.id);if(!info)continue;const risk=info.group==="risk";result.push({id:info.id,name:info.name,group:risk?"risk":"strength",grade:risk?(x.level===3?"높은 주의":"주의"):["","브론즈","실버","골드"][x.level]||"특성",level:x.level});}
  if(t.id===c.clubId){
   const key=root.FIFOSGrowth?.trait?.(c,p.id),info=catalog.get("legacy-"+key);
   if(info)result.push({id:info.id,name:info.name,group:"legacy",grade:"성장 특성",level:null});
  }
  return {known:raw.length>0,items:result};
 }
 function build(c,resolved,options={}){
  const V=root.FORZAPlayerValue;
  return list(resolved).map(({entry,t,p})=>{
   if(!t||!p)return {entry,t:null,p:null,value:null,traits:{known:false,items:[]}};
   const own=t.id===c.clubId,q=own?null:options.quote?.(t,p);
   const a=V?.analyze(c,t,p,{ownTeam:options.ownTeam,quote:q,balance:options.balance})||null;
   // Read only: both value analysis and record statistics use existing reports.
   return {entry,t,p,own,value:a,traits:traits(c,t,p),state:own?c.discipline?.[p.id]||{}:null};
  });
 }
 const FIELD=["pace","shooting","passing","dribbling","defending","physical"],GK=["diving","handling","kicking","reflexes","positioning"],COMMON=["stamina","leadership"];
 const STAT_NAMES={pace:"스피드",shooting:"슈팅",passing:"패스",dribbling:"드리블",defending:"수비",physical:"피지컬",diving:"다이빙",handling:"볼 처리",kicking:"킥",reflexes:"반사 신경",positioning:"위치 선정",stamina:"지구력",leadership:"리더십"};
 function stat(p,k){if(!p||p.position==="GK"&&FIELD.includes(k)||p.position!=="GK"&&GK.includes(k))return null;return finite(p.stats?.[k])?p.stats[k]:null;}
 function leaders(values,comparable=true){
  const known=values.filter(finite);if(!comparable||known.length<2||Math.min(...known)===Math.max(...known))return values.map(()=>false);
  const max=Math.max(...known);return values.map(x=>finite(x)&&x===max);
 }
 function profileControls(items,t,p){
  const selected=list(items).some(x=>x.id===p.id),count=list(items).length,full=count>=LIMIT&&!selected;
  return '<div class="compare-profile-controls" data-compare-profile><button type="button" data-compare-action="toggle" data-compare-team="'+esc(t.id)+'" data-compare-player="'+esc(p.id)+'" aria-pressed="'+selected+'" '+(full?'disabled title="비교 대상은 최대 3명입니다."':'')+'>'+ (selected?"비교에서 제외":full?"비교 3명 선택됨":"비교에 추가")+'</button><button type="button" data-compare-action="open">선수 비교 <span data-compare-count>'+count+' / '+LIMIT+'</span></button></div>';
 }
 function entryBar(items){
  return '<section class="compare-entry" aria-label="선수 비교 도구"><p><b>선수 비교</b><span>선수 상세에서 최대 3명 선택</span></p><button type="button" data-compare-action="open">비교 목록 <span data-compare-count>'+list(items).length+' / '+LIMIT+'</span></button></section>';
 }
 const cellText=v=>v===null||v===undefined||v===""?"—":esc(v);
 function traitList(x,group,options){
  if(!x.p)return '<span class="compare-muted">—</span>';
  const a=x.traits.items.filter(t=>t.group===group);
  if(!a.length)return '<span class="compare-muted">'+(group==="legacy"?(x.own?"해당 없음":"내 구단만 표시"):x.traits.known?"해당 없음":"미등록")+'</span>';
  return '<ul class="compare-traits">'+a.map(t=>{let url="";if(options.assetBase&&/^[a-z-]+$/.test(t.id)){try{url=new URL("public/assets/traits/"+t.id+".svg",options.assetBase).href;}catch{}}
   return '<li class="compare-trait '+esc(t.group)+'">'+(url?'<img src="'+esc(url)+'" alt="" width="24" height="24" loading="lazy">':"")+'<span><b>'+esc(t.name)+'</b><small>'+esc(t.grade)+'</small></span></li>';}).join("")+'</ul>';
 }
 function render(c,columns,options={}){
  const a=list(columns),count=a.length,head='<header class="compare-header"><div><h2 id="player-compare-title">선수 비교</h2><span>'+count+' / '+LIMIT+'명 선택</span></div><div class="compare-header-actions">'+(count?'<button type="button" data-compare-action="clear">전체 해제</button>':"")+'<button type="button" data-compare-action="close" aria-label="선수 비교 닫기" autofocus>닫기</button></div></header>';
  if(!count)return head+'<div class="compare-empty"><h3>비교할 선수를 선택하세요.</h3><p>선수단·이적시장·훈련의 선수 상세에서 비교에 추가할 수 있습니다. 최대 3명까지 선택됩니다.</p></div>';
  const ids=a.map(x=>esc(x.entry.id)),active=a.filter(x=>x.p),samePosition=active.length>=2&&active.every(x=>x.p.position===active[0].p.position);
  const row=(key,label,values,opts={})=>{
   const flags=leaders(values,!!opts.best);
   return '<tr data-compare-row="'+esc(key)+'"><th scope="row">'+esc(label)+'</th>'+values.map((v,i)=>'<td data-compare-id="'+ids[i]+'"'+(flags[i]?' class="compare-leading"':'')+'>'+(opts.html?v:cellText(v))+'</td>').join("")+'</tr>';
  };
  const group=label=>'<tr class="compare-row-group"><th scope="rowgroup" colspan="'+(count+1)+'">'+esc(label)+'</th></tr>';
  const vals=f=>a.map(x=>x.p?f(x):null),value=f=>vals(x=>x.value?f(x.value,x):null);
  const headers=a.map(x=>'<th scope="col" data-compare-id="'+esc(x.entry.id)+'"><div class="compare-player-head">'+(x.p?'<div class="compare-portrait">'+(options.portrait?.(x.p)||"")+'</div><b>'+esc(x.p.nameKo||x.p.name||x.entry.name)+'</b><small>'+esc(x.t.nameKo||x.t.name||x.t.id)+'</small><span>'+esc(x.own?"내 구단":"영입 후보")+' · '+esc(x.p.position)+'</span>':'<b>'+esc(x.entry.name)+'</b><small>현재 등록 위치 확인 불가</small>')+'<button type="button" data-compare-action="remove" data-compare-player="'+esc(x.entry.id)+'" aria-label="'+esc((x.p?.nameKo||x.entry.name)+" 비교에서 제외")+'">제외</button></div></th>').join("");
  let rows=group("기본 정보")+row("overall","현재 OVR",vals(x=>x.p.overall),{best:true})+row("position","포지션",vals(x=>x.p.position))+row("age","나이",vals(x=>finite(x.p.age)?x.p.age+"세":null))+row("nationality","국적",vals(x=>x.p.nationalityKo||x.p.nationality));
  rows+=group("능력치");
  for(const k of [...FIELD,...GK,...COMMON]){const v=vals(x=>stat(x.p,k));if(v.some(finite))rows+=row(k,STAT_NAMES[k],v,{best:samePosition});}
  rows+=group("육성·스카우팅");
  rows+=row("potential","육성 목표 / 관찰 범위",value(v=>v.own?finite(v.target)?v.target+" (목표)":"미확인":v.observed&&finite(v.target)&&finite(v.high)?v.target+"–"+v.high:"미확인"));
  rows+=row("observation","판단 근거",value(v=>v.own?"기존 육성 목표":v.observed?(v.report?.status==="pending"?"1차 보고서 · 정밀 관찰 중":v.report?.stage===2?"정밀 관찰 완료":"1차 관찰 완료"):"스카우팅 필요"));
  rows+=row("growth-gap","보수적 성장 여유",value(v=>v.evaluation?"+"+v.evaluation.gap:"미확인"))+row("value-index","육성우선지수",value(v=>v.evaluation?v.evaluation.index+" / 100":"미확인"));
  rows+=row("learning","학습 특성 배율",value(v=>v.factors.known?v.factors.learning.toFixed(2)+"×":"미등록"))+row("injury-risk","특성 부상 위험",value(v=>v.factors.known?v.factors.injury.toFixed(2)+"×":"미등록"));
  rows+=row("recommendation","관리·검토 방향",value(v=>v.recommendation));
  rows+=group("고유 특성")+row("strengths","강점",a.map(x=>traitList(x,"strength",options)),{html:true})+row("risks","주의 특성",a.map(x=>traitList(x,"risk",options)),{html:true})+row("legacy","커리어 성장 특성",a.map(x=>traitList(x,"legacy",options)),{html:true});
  rows+=group("이적 조건")+row("fee","희망 이적료",value(v=>v.own?"보유 선수":v.fee!==null?fmt(v.fee)+" EP":"미확인"))+row("budget","예산·영입 가능",value(v=>v.own?"—":v.unavailable?"영입 제한":v.shortfall===null?"미확인":v.shortfall>0?fmt(v.shortfall)+" EP 부족":"예산 이내"));
  rows+=group("내 커리어 실제 기록")+row("appearances","출전 / 시간",value(v=>!v.own?"타 구단 미집계":v.records?v.records.apps+"경기 · "+v.records.minutes+"분"+(v.records.covered<v.records.played?"*":""):"미확인"));
  rows+=row("rating","평균 평점",value(v=>!v.own?"타 구단 미집계":v.records?.ratingN?v.records.rating.toFixed(2)+" · "+v.records.ratingN+"경기":"기록 없음"))+row("training","최근 성장 PT",value(v=>!v.own?"타 구단 미집계":v.records?.rows?v.records.pt+" PT · "+v.records.rows+"건":"기록 없음"));
  rows+=row("fitness","현재 체력",value(v=>!v.own?"타 구단 미집계":finite(v.fitness)?Math.round(v.fitness)+" / 100":"미확인"))+row("injury","현재 출전 상태",value((v,x)=>!v.own?"타 구단 미집계":x.state?.contractExpired?"계약 만료":v.injury>0?"부상 "+v.injury+"경기 결장":x.state?.ban>0?"출전 정지 "+x.state.ban+"경기":"출전 가능"))+row("injury-history","확인된 경기 부상",value(v=>!v.own?"타 구단 미집계":v.records?v.records.injuries+"건"+(v.records.injuryCovered<v.records.played?"*":""):"미확인"));
  return head+'<div class="compare-caption"><span>보유 '+fmt(options.balance)+' EP · 희망 이적료는 후보별 비교 (연봉 별도)</span><span>'+ (count<2?"다른 선수를 추가하면 나란히 비교할 수 있습니다.":"능력치 강조는 동일 포지션 내 비교 기준입니다.")+'</span></div><div class="compare-table-scroll" tabindex="0" aria-label="선수 비교표 가로·세로 스크롤"><table class="compare-table compare-'+count+'"><colgroup><col class="compare-label-col">'+a.map(()=>'<col class="compare-player-col">').join("")+'</colgroup><thead><tr><th scope="col">선수</th>'+headers+'</tr></thead><tbody>'+rows+'</tbody></table></div><footer class="compare-foot">* 실제 기록 일부 미집계. 관찰 범위와 기존 육성 목표는 다른 기준이며 지수는 성장 성공 확률이 아닙니다. 비교 선택은 현재 커리어 화면에서만 유지됩니다.</footer>';
 }
 const api=Object.freeze({LIMIT,createSelection,resolveEntries,traits,build,stat,leaders,profileControls,entryBar,render});
 if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.FORZAPlayerCompare=api;
})(globalThis);

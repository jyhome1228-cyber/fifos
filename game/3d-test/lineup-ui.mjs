import {FORMATION_IDS,ROLE_INFO,fitFor} from './lineup.mjs';
const teamLabel=t=>t===0?'HOME':'AWAY';
const shirt=n=>String(n).padStart(2,'0');
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const option=(value,label)=>{const e=make('option',label);e.value=String(value);return e;};
const groupFor=(role,formation)=>{
 const type=ROLE_INFO[role].type;
 if(formation==='4-2-3-1')return type==='keeper'?0:['centerback','fullback'].includes(type)?1:type==='anchor'?2:type==='striker'?4:3;
 return type==='keeper'?0:['centerback','fullback'].includes(type)?1:['striker','wing'].includes(type)?3:2;
};
const why={slot:'선수 선택 오류',stale:'선수 정보가 변경됐습니다',bench:'이미 투입된 후보입니다',keeper:'골키퍼끼리만 교체 가능합니다',reserved:'이미 대기 중인 교체입니다',limit:'교체 한도에 도달했습니다'};
export function createLineupUI(root,send){
 let data=null,ability=null,enabled=false,lastRevision=-1,lastEnabled=false,lastConditionAt=-Infinity,serial=0;
 const panels=[0,1].map(t=>{
  const panel=make('div',null,'lineup-team '+(t===0?'lineup-home':'lineup-away'));
  // Entire template is fixed; each dynamic player label is inserted with textContent.
  panel.innerHTML='<div class="lineup-head"><strong>'+teamLabel(t)+' 라인업</strong><label>포메이션 <select class="formation-select" aria-label="'+teamLabel(t)+' 포메이션"></select></label><span class="sub-limit">교체 0 / 5</span></div><div class="formation-map" aria-label="'+teamLabel(t)+' 포메이션 배치"></div><div class="lineup-form"><label>나갈 선수 <select class="outgoing" aria-label="'+teamLabel(t)+' 나갈 선수"></select></label><label>들어올 선수 <select class="incoming" aria-label="'+teamLabel(t)+' 들어올 선수"></select></label><button class="queue-sub" type="button">교체 지시</button></div><div class="selection-condition"></div><div class="lineup-form swap-form"><label>포지션 교환 상대 <select class="swap-target" aria-label="'+teamLabel(t)+' 포지션 교환 상대"></select></label><button class="swap-role secondary" type="button">포지션 교환</button></div><div class="sub-queue"></div><details class="sub-archive" hidden><summary>교체 기록</summary><div class="sub-archive-items"></div></details><div class="lineup-message" role="status"></div>';
  root.append(panel);
  const find=sel=>panel.querySelector(sel),p={t,panel,formation:find('.formation-select'),map:find('.formation-map'),out:find('.outgoing'),incoming:find('.incoming'),swap:find('.swap-target'),queue:find('.queue-sub'),swapButton:find('.swap-role'),status:find('.sub-limit'),condition:find('.selection-condition'),list:find('.sub-queue'),archive:find('.sub-archive'),archiveItems:find('.sub-archive-items'),message:find('.lineup-message'),pending:null};
  p.formation.replaceChildren(...FORMATION_IDS.map(x=>option(x,x)));
  p.formation.id='formation-'+t;p.out.id='sub-out-'+t;p.incoming.id='sub-in-'+t;p.swap.id='swap-target-'+t;p.queue.id='sub-submit-'+t;p.swapButton.id='swap-submit-'+t;p.status.id='sub-count-'+t;p.message.id='lineup-message-'+t;
  const post=(command,fields)=>{
   if(!enabled||p.pending)return;
   const id=++serial;p.pending=id;p.message.textContent='지시 전달 중';send({type:'lineup',id,team:t,command,...fields});updateControls(p);
  };
  p.post=post;
  p.formation.onchange=()=>post('formation',{formation:p.formation.value});
  p.out.onchange=()=>updateSelection(p);
  p.incoming.onchange=()=>updateCondition(p,true);
  p.swap.onchange=()=>updateControls(p);
  p.queue.onclick=()=>{const slot=Number(p.out.value);const active=data?.active[slot];if(active&&p.incoming.value)post('sub',{slot,outgoing:active.id,incoming:Number(p.incoming.value)});};
  p.swapButton.onclick=()=>{if(p.out.value!==''&&p.swap.value!=='')post('swap',{a:Number(p.out.value),b:Number(p.swap.value)});};
  return p;
 });
 function updateControls(p){
  const allowed=enabled&&!!data&&!p.pending,slot=Number(p.out.value),queued=data?.queue.filter(q=>q.team===p.t)??[];
  p.formation.disabled=!allowed;p.out.disabled=!allowed;p.incoming.disabled=!allowed||p.incoming.value==='';p.swap.disabled=!allowed||slot%11===0||!p.swap.options.length;
  p.queue.disabled=!allowed||p.out.value===''||p.incoming.value===''||data.used[p.t]+queued.length>=data.limit||queued.some(q=>q.slot===slot);
  p.swapButton.disabled=!allowed||p.out.value===''||slot%11===0||p.swap.value==='';
  for(const button of p.list.querySelectorAll('button'))button.disabled=!allowed;
 }
 function updateCondition(p,force=false){
  if(!data||!ability||p.out.value===''){p.condition.textContent='';return;}
  const slot=Number(p.out.value),a=data.active[slot],b=data.bench[p.t].find(x=>x.id===Number(p.incoming.value));
  p.condition.textContent='체력 '+ability.energy[slot].toFixed(1)+'% · 현재 포지션 적합도 '+a.fit+'%'+(b?' · 후보 적합도 '+Math.round(fitFor(b.native,a.role)*100)+'%':'');
 }
 function updateSelection(p){
  if(!data)return;
  const slot=Number(p.out.value),active=data.active[slot],prev=p.incoming.value,prevSwap=p.swap.value;
  if(!active)return;
  const used=new Set(data.queue.map(q=>q.incoming));
  const candidates=data.bench[p.t].filter(b=>b.status==='bench'&&!used.has(b.id)&&(b.native==='GK')===(slot%11===0)).sort((a,b)=>fitFor(b.native,active.role)-fitFor(a.native,active.role));
  p.incoming.replaceChildren(...(candidates.length?candidates.map(b=>option(b.id,shirt(b.shirt)+' · '+b.native+' ('+Math.round(fitFor(b.native,active.role)*100)+'%)')):[option('','교체 가능 후보 없음')]));
  if(candidates.some(b=>String(b.id)===prev))p.incoming.value=prev;
  const rivals=data.active.map((a,i)=>({a,i})).filter(({i,a})=>!a.dismissed&&i>=p.t*11+1&&i<p.t*11+11&&i!==slot);
  p.swap.replaceChildren(...rivals.map(({a,i})=>option(i,shirt(a.shirt)+' · '+a.role)));
  if(rivals.some(({i})=>String(i)===prevSwap))p.swap.value=prevSwap;
  updateCondition(p,true);updateControls(p);
 }
 function rebuild(p){
  if(!data)return;
  p.formation.value=data.formations[p.t];
  const current=p.out.value,players=data.active.slice(p.t*11,p.t*11+11),queued=data.queue.filter(q=>q.team===p.t);
  const formation=data.formations[p.t],groups=Array.from({length:formation==='4-2-3-1'?5:4},()=>make('div',null,'formation-line'));p.map.style.gridTemplateColumns='repeat('+groups.length+',minmax(0,1fr))';
  for(const [j,a] of players.entries()){if(a.dismissed)continue;
   const tile=make('span',shirt(a.shirt)+' '+a.role,'formation-player');tile.title='포지션 적합도 '+a.fit+'%';tile.dataset.fit=String(a.fit);groups[groupFor(a.role,formation)].append(tile);
  }
  // Sort each tactical line by its lane, keeping the field diagram stable after a role swap.
  for(const group of groups){
   const sorted=[...group.children].sort((a,b)=>ROLE_INFO[a.textContent.split(' ')[1]].z-ROLE_INFO[b.textContent.split(' ')[1]].z);
   group.replaceChildren(...sorted);
  }
  p.map.replaceChildren(...groups);
  p.out.replaceChildren(...players.flatMap((a,j)=>a.dismissed?[]:[option(p.t*11+j,shirt(a.shirt)+' · '+a.role+(queued.some(q=>q.slot===p.t*11+j)?' (대기)':''))]));
  if(current!==''&&players.some((a,j)=>!a.dismissed&&String(p.t*11+j)===current))p.out.value=current;
  else p.out.value=String(p.t*11+(players[9].dismissed?players.findIndex(a=>!a.dismissed):9));
  p.status.textContent='교체 '+data.used[p.t]+' / '+data.limit+(queued.length?' · 대기 '+queued.length:'');
  p.list.replaceChildren(...queued.map(q=>{
   const row=make('div',null,'queue-row'),out=data.active[q.slot],incoming=data.bench[p.t].find(b=>b.id===q.incoming);
   row.append(make('span',shirt(out.shirt)+' '+out.role+' → '+shirt(incoming.shirt)+' '+incoming.native+' · 경기 중단 시 투입'));
   const cancel=make('button','취소','secondary');cancel.type='button';cancel.onclick=()=>p.post('cancel',{slot:q.slot});row.append(cancel);return row;
  }));
  const recent=data.history.filter(x=>x.team===p.t).at(-1);
  if(recent&&!queued.length){
   p.list.append(make('div','최근 교체 '+shirt(recent.outShirt)+' → '+shirt(recent.inShirt)+' · '+Math.floor(recent.time/60)+'분','sub-history'));
   if(p.message.textContent==='경기 중단 시 교체')p.message.textContent='교체 완료';
  }
  const archive=data.archive.filter(a=>Math.floor(a.id/100)===p.t);p.archive.hidden=!archive.length;
  p.archiveItems.replaceChildren(...archive.map(a=>make('div',shirt(a.shirt)+' '+a.role+' · '+a.energy.toFixed(1)+'% · 패스 '+a.individual.completed+'/'+a.individual.passes+' · 슈팅 '+a.individual.shots+' · 탈취 '+a.individual.steals,'sub-history')));
  updateSelection(p);
 }
 return {
  sync(l,a,canUse,force=false){
   data=l;ability=a;enabled=canUse&&!!l;root.hidden=!l;
   if(!l){lastRevision=-1;return;}
   if(force||lastRevision!==l.revision||lastEnabled!==enabled){lastRevision=l.revision;lastEnabled=enabled;panels.forEach(rebuild);}
   const now=performance.now();if(force||now-lastConditionAt>400){lastConditionAt=now;panels.forEach(p=>updateCondition(p));}
  },
  ack(ack){
   const p=panels[ack.team];if(!p||p.pending!==ack.id)return;p.pending=null;
   p.message.textContent=ack.accepted?({formation:'포메이션 적용',swap:'포지션 교환 적용',sub:'경기 중단 시 교체',cancel:'교체 지시 취소'}[ack.command]||'적용 완료'):(why[ack.reason]||'지시 적용 실패');
   rebuild(p);
  },
  reset(){lastRevision=-1;lastConditionAt=-Infinity;for(const p of panels){p.pending=null;p.out.value='';p.message.textContent='';}}
 };
}

"use strict";
(function(root){
 const plans=["press","balanced","counter"];
 const names={press:"전진 압박",balanced:"균형",counter:"빠른 역습"};
 const hint={
  press:"전방에서 압박합니다. 체력이 더 빨리 줄어듭니다.",
  balanced:"공수 간격을 유지하며 기회를 기다립니다.",
  counter:"수비선을 내리고 공을 따내면 바로 전진합니다."
 };
 const T=root.FIFOSTactics;
 function preset(key,old){
  if(!plans.includes(key))return null;
  const p=T.PRESETS[key];
  return {tactic:p.tactic,detail:T.withOrders(p.detail,old)};
 }
 function current(tactic,detail){
  const d=T.normalize(detail);
  return plans.find(key=>{
   const p=T.PRESETS[key];
   return p.tactic===tactic&&Object.keys(T.GROUPS).every(k=>d[k]===p.detail[k]);
  })||"";
 }
 function name(t,d){
  try{return names[current(t,d)]||(root.FIFOSMatch?.TACTICS[t]?.name||"직접 설정")+" · 세부 설정";}
  catch{return "세부 설정";}
 }
 // The engine generates a future replay. Only the publicly shown events and
 // the completed minute prefix can be used for a sideline recommendation.
 function signal(s,v,through,active){
  if(!v||s.paused||s.finished||s.orderPending||s.goalScene||s.penaltyScene||s.ruling||s.medicalScene||
     s.halftimeBreak||s.uiManagerOpen||s.firstKickoffDeadline||s.secondKickoffDeadline)return null;
  const start=[12,55,74].find(m=>through>=m&&through<m+11);
  if(!start||s.changes.some(c=>c.type==="tactics"&&!c.ai&&c.minute>=start-7))return null;
  const us=s.ownHome?"home":"away",them=s.ownHome?"away":"home",f=s.fixture;
  const two=f.leg===2&&Number.isInteger(f.firstHome)&&Number.isInteger(f.firstAway);
  const margin=v[us].goals-v[them].goals+(two?(f.firstAway-f.firstHome)*(s.ownHome?1:-1):0);
  const deficit=two?"합산 ":"";
  const recent=v.events.filter(e=>e.minute>through-10&&e.minute<=through&&!e.stoppageMinute);
  const ours=recent.filter(e=>e.side===us).length,theirs=recent.length-ours;
  const reds=side=>v.incidents.filter(e=>e.side===side&&e.type==="red").length;
  const sentOff=reds(us)>reds(them);
  const ask=(key,text)=>({key,text,start});
  if(sentOff&&active==="press")return ask("balanced","수적 열세입니다. 간격을 좁혀 버틸까요?");
  if(start===74&&margin>0)return active==="counter"?null:ask("counter",deficit+"앞서고 있습니다. 라인을 내리고 역습을 노릴까요?");
  if(start===74&&margin<0)return f.leg===1||sentOff||active==="press"?null:ask("press",deficit+"뒤지고 있습니다. 전방에서부터 압박할까요?");
  if(theirs>ours&&active!=="counter")return ask("counter","최근 10분 슈팅 "+ours+" 대 "+theirs+". 역습을 노릴까요?");
  if(!ours&&!sentOff&&active!=="press"&&f.leg!==1)return ask("press","10분째 슈팅이 없습니다. 압박을 올릴까요?");
  if(active==="press"&&(ours<=theirs||margin>0))return ask("balanced","압박으로 체력 소모가 큽니다. 균형을 되찾을까요?");
  if(active==="counter"&&theirs>ours)return ask("balanced","중원에서 공을 더 오래 잡도록 라인을 올릴까요?");
  if(active!=="press"&&margin<=0&&!sentOff&&f.leg!==1)return ask("press","공을 더 높은 곳에서 뺏어볼까요?");
  return null;
 }
 // As in the full analysis, discard the minute that contained the order.
 // Bound both sides by the adjacent changes. Do not attribute later play
 // to an instruction that is no longer in force.
 function review(report,side,orders,i,through){
  const c=orders[i],next=orders[i+1];
  if(!c||!Array.isArray(report?.possessions))return null;
  const end=Math.min(through,c.minute+8,next?next.minute-1:90);
  if(end<c.minute+3)return null;
  // Reports fold added time into minutes 45 and 90. Use the regular
  // sample for these minutes, consistent with the shot windows.
  let regular=report;
  for(const [half,m] of [["first",45],["second",90]]){
   const samples=report.addedTime?.[half];
   if(!samples||m>end||m<c.minute-8)continue;
   if(regular===report)regular={...report,possessions:report.possessions.slice(),spatialMetrics:report.spatialMetrics?.slice()};
   if(Number.isFinite(samples.possessionSamples?.[0]))regular.possessions[m-1]=samples.possessionSamples[0];
   if(regular.spatialMetrics&&samples.metricSamples?.[0])regular.spatialMetrics[m-1]=samples.metricSamples[0];
  }
  const a=T.impact(regular,side,end,orders.slice(Math.max(0,i-1),i+1));
  if(!a?.before)return null;
  const row=(title,key,suffix="")=>title+" "+a.before[key]+suffix+" → "+a.after[key]+suffix;
  const [before,after]=[a.before,a.after].map(shotsAgainst);
  const second=before!==after?"상대 슈팅 "+before+" → "+after:row("점유율","possession","%");
  function shotsAgainst(q){
   const from=q===a.before?c.minute-1-a.length:c.minute;
   return (report.timeline||[]).filter(e=>e.side!==side&&e.minute>from&&e.minute<=from+a.length&&!e.stoppageMinute&&["goal","miss","save"].includes(e.type)).length;
  }
  const quiet=!a.before.shots&&!a.after.shots&&(a.before.passes||a.after.passes);
  return {length:a.length,first:quiet?row("패스 성공","passes"):row("슈팅","shots"),second};
 }
 function markup(face){
  return '<section class="tl" id="touchline" aria-label="경기 중 전술">'+
   '<div class="tl-head">'+face+'<div class="tl-note"><div><strong data-tl-title>수석 코치</strong><span data-tl-stamp></span></div><p role="status" data-tl-message></p></div>'+
   '<button type="button" data-action="live-restore" hidden>되돌리기</button></div>'+
   '<div class="tl-options" role="group" aria-label="빠른 전술">'+plans.map(k=>
    '<button type="button" data-live-plan="'+k+'" aria-pressed="false" title="'+hint[k]+'"><strong>'+names[k]+'</strong><span>'+({press:"높은 라인",balanced:"공수 균형",counter:"낮은 라인"})[k]+'</span></button>').join("")+
   '</div></section>';
 }
 // The completed minute changes more often than the labels and buttons.
 // Keep the cache off the DOM and leave unchanged controls untouched.
 const rendered=new WeakMap();
 function update(node,s,visible,incomplete=false){
  if(!node)return;
  const minute=s.minute||0;
  const m=Math.max(0,minute-(incomplete||(s.spatialProgress??1)<1||s.ruling?1:0));
  const orders=s.changes.filter(c=>c.type==="tactics"&&!c.ai),last=orders.at(-1);
  const locked=!!(s.orderPending||s.firstKickoffDeadline||s.secondKickoffDeadline||s.finished||minute>=90);
  // Only the verified motion now on the pitch may override the saved plan.
  // A failed or retired replay must restore the old selection in the same minute.
  const playing=s.orderPending&&!s.actionError&&s.orderPlayback?.playingPlan;
  const staged=playing?current(playing.tactic,playing.detail):null;
  const key=[m,minute,orders.length,s.tactic,s.orderPending,!!playing,playing?.tactic,staged,locked,s.paused,s.uiManagerOpen,s.halftimeBreak,!!s.goalScene,!!s.ruling,!!s.penaltyScene,!!s.medicalScene,s.actionError,visible.home.goals,visible.away.goals,visible.incidents.length].join("|");
  if(rendered.get(node)===key)return;
  const plan=playing||s,active=staged??current(s.tactic,s.detail),us=s.ownHome?"home":"away";
  const label=name(plan.tactic,plan.detail),cue=signal(s,visible,m,active);
  const since=last?m-last.minute:-1;
  let title="현재 전술",stamp=label,message=hint[active]||"빠른 전술을 선택하면 상대 선수별 지시는 유지됩니다.",mode="normal";
  if(s.actionError){title="감독 지시";message=s.actionError;mode="error";}
  else if(playing){title=label;stamp="반영 중";message="선수들이 새 지시를 따르고 있습니다.";mode="playing";}
  else if(s.orderPending){title="감독 지시";stamp="";message="지시를 전달하고 있습니다.";}
  else if(s.finished){title="경기 종료";message="경기 결과에서 전술 변경 기록을 볼 수 있습니다.";}
  else if(s.goalScene&&last&&last.minute>=s.goalOrderMinute&&
          (minute===s.goalOrderMinute||minute===s.goalOrderMinute+1&&minute!==46)){
   title=label;stamp="적용";mode="applied";message="경기가 재개되면 새 전술로 플레이합니다.";
  }
  else if(cue){
   mode="decision";title="수석 코치";stamp=cue.key&&cue.key!==active?names[cue.key]+" 제안":label;
   message=cue.text;
  }else if(last&&since<=12){
   title=label;stamp="적용";mode="applied";
   const a=review(s.fixture.report,us,orders,orders.length-1,m);
   if(a){stamp="전후 각 "+a.length+"분";message=a.first+"　"+a.second;mode="impact";}
   else if(since<0)message="다음 플레이부터 적용됩니다.";
   else if(last.minute-(orders.at(-2)?.minute||0)<4||last.minute>87){
    stamp="적용";message="비교할 시간이 짧아 전술만 표시합니다.";
   }
  }
  if(node.dataset.mode!==mode)node.dataset.mode=mode;
  const put=(selector,text)=>{
   const n=node.querySelector(selector),child=n.firstChild;
   if(child?.nodeType===3&&!child.nextSibling){
    if(child.data!==text)child.data=text;
   }else if(n.textContent!==text)n.textContent=text;
  };
  put("[data-tl-title]",title);put("[data-tl-stamp]",stamp);put("[data-tl-message]",message);
  const undo=node.querySelector("[data-action=live-restore]");
  const hidden=!s.priorOrder||!!s.finished;
  if(undo.hidden!==hidden)undo.hidden=hidden;
  if(undo.disabled!==locked)undo.disabled=locked;
  for(const b of node.querySelectorAll("[data-live-plan]")){
   const k=b.dataset.livePlan,pressed=String(k===active);
   if(b.getAttribute?.("aria-pressed")!==pressed)b.setAttribute("aria-pressed",pressed);
   const suggested=!!cue&&mode==="decision"&&cue.key===k&&k!==active;
   if(b.hasAttribute?.("data-suggested")!==suggested)b.toggleAttribute("data-suggested",suggested);
   if(b.disabled!==locked)b.disabled=locked;
  }
  rendered.set(node,key);
 }
 function recap(f,clubId){
  if(!f.report||![f.home,f.away].includes(clubId))return "";
  const side=f.home===clubId?"home":"away";
  const orders=(f.report.changes||[]).filter(c=>c.type==="tactics"&&!c.ai&&c.side===side&&Number.isInteger(c.minute));
  if(!orders.length)return "";
  const items=orders.map((c,i)=>{
   const a=review(f.report,side,orders,i,90);
   const when=(c.minute>45?"후반 "+(c.minute-45):"전반 "+c.minute)+(Number.isInteger(c.stoppageMinute)&&c.stoppageMinute?"+"+c.stoppageMinute:"")+"분";
   const change=name(c.tactic,c.detail);
   return '<li><strong>'+when+' · '+change+'</strong><span>'+(a?'전후 각 '+a.length+'분　'+a.first+'　'+a.second:"비교 구간 부족")+'</span></li>';
  });
  return '<details class="tl-recap"><summary>감독 지시 <b>'+orders.length+'회</b> · 전술 변경 전후</summary><ol>'+items.join("")+'</ol></details>';
 }
 root.ForzaTouchline={preset,current,signal,review,markup,update,recap,name};
})(globalThis);

"use strict";
(function(root){
 const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function ruling(e){
  const check=e.stage==="checking"||e.stage==="check",yes=e.result==="confirmed",goal=e.subject==="goal";
  if(e.type==="red")return {tone:"sent",title:e.violentConduct?"폭력 행위 퇴장":e.reason==="second-yellow"?"경고 누적 퇴장":"직접 퇴장",note:e.games?e.games+"경기 출전 정지":"레드카드"};
  if(e.type==="offside")return {tone:"flag",title:"오프사이드",note:"상대 간접 프리킥"};
  if(e.type!=="var")return null;
  if(check)return {tone:"review",title:"VAR 판독 중",note:goal?"득점 전 오프사이드 확인":"파울 위치 확인"};
  if(goal)return {tone:yes?"allow":"deny",title:yes?"골 승인":"골 취소",note:yes?"온사이드":"오프사이드"};
  return {tone:yes?"allow":"deny",title:yes?"페널티킥 인정":"페널티킥 취소",note:yes?"박스 안 파울":"프리킥으로 변경"};
 }
 function card(e){
  return '<span class="fe-ref-cards">'+(e.reason==="second-yellow"?'<i></i>':'')+'<b></b></span>';
 }
 function symbol(e,tone){
  if(tone==="sent")return card(e);
  const graphic=tone==="flag"
   ?'<path d="M7 32V4m0 1h22l-3 8 3 8H7" stroke="currentColor" stroke-width="2"/><path d="M7 5h10v8H7zm10 8h9l3 8H17z" fill="currentColor"/>'
   :tone==="review"?'<path d="M3 6H33V26H3ZM18 26v5m-8 0h16" stroke="currentColor" stroke-width="2.5"/><path d="M10 10v12l9-6zM21 10h2.5v12H21zm5 0h2.5v12H26z" fill="currentColor"/>'
   :'<path class="fe-ref-mark" stroke="currentColor" stroke-width="4" stroke-linecap="square" pathLength="1" d="'+(tone==="allow"?'m6 18 8 8L30 10':'M8 8l20 20M8 28 28 8')+'"/>';
  return '<svg viewBox="0 0 36 36" fill="none" aria-hidden="true">'+graphic+'</svg>';
 }
 // An attack-relative close-up of the two positions at the instant of the pass.
 // Zoom follows the separation, so a marginal decision remains readable.
 function diagram(e,r){
  const m=e.marginM;
  if(!Number.isFinite(m)||e.subject==="penalty"||r.tone==="review"){
   return '<div class="fe-ref-monitor">'+symbol(e,r.tone)+'<b>'+(e.type==="var"?"VAR":"OFFSIDE")+'</b></div>';
  }
  const zoom=Math.min(44,45/Math.max(.01,Math.abs(m))),gap=m*zoom;
  const line=60-gap/2,run=60+gap/2;
  const y=Number.isFinite(e.runnerY)?Math.max(20,Math.min(72,e.runnerY*92)):44;
  const cm=Math.round(Math.abs(m)*100);
  const distance=cm===0?(m===0?"동일선상":"1cm 미만"):cm<100?cm+"cm":(cm/100).toFixed(2)+"m";
  return '<svg class="fe-ref-lines" viewBox="0 0 120 120" fill="none">'+
   '<path fill="#163f46" d="M0 0h120v120H0Z"/><path stroke="#edf8ff0c" stroke-width="20" d="M10 0v120M50 0v120M90 0v120"/>'+
   '<path fill="#aeefff16" d="M'+line+' 0H120V120H'+line+'Z"/>'+
   '<path stroke="#89d7ff" stroke-width="2" d="M'+line+' 0v95"/>'+
   '<path stroke="currentColor" stroke-width="2" stroke-dasharray="5 3" d="M'+run+' 0v95"/>'+
   '<circle cx="'+run+'" cy="'+y+'" r="10" fill="#0a1c2b" stroke="currentColor" stroke-width="2"/>'+
   '<circle cx="'+run+'" cy="'+y+'" r="5" fill="currentColor"/>'+
   '<path d="M13 13h15m-5-5 5 5-5 5" stroke="#fff" stroke-width="2"/>'+
   '<path d="M0 92h120v28H0Z" fill="#071c2a"/><text x="60" y="111" text-anchor="middle" fill="currentColor" font-size="15" font-weight="750">'+distance+'</text></svg>';
 }
 function render(e,info={}){
  const r=ruling(e);if(!r)return "";
  const actor=info.actor||e.playerName||"",sent=e.type==="red";
  const art=sent?(info.portrait||"")+card(e):diagram(e,r);
  const minute=info.minute||(e.minute?e.minute+"′":"");
  return '<article class="fe-ref fe-ref-dock" data-kind="'+e.type+'" data-ruling="'+r.tone+'">'+
   '<div class="fe-ref-graphic'+(sent&&info.portrait?' has-athlete':'')+'" aria-hidden="true">'+art+'</div>'+
   '<div class="fe-ref-copy"><div class="fe-ref-meta"><b>'+esc(minute)+'</b><span>'+esc(info.team)+'</span></div>'+
   '<strong>'+r.title+'</strong>'+(actor?'<span>'+esc(actor)+'</span>':'')+
   '<small>'+(e.type==="var"&&r.tone!=="review"?'VAR · ':'')+esc(r.note)+'</small></div></article>';
 }
 // A magnified side view uses the frozen line at release, never the
 // runner's position at reception. Keep the actual direction after halftime.
 function freeze(e,r){
  if(r.tone==="review"||e.subject==="penalty"||!(e.marginM>0)||
     ![e.runnerX,e.lineX,e.ballX,e.marginM].every(Number.isFinite))return "";
  const dir=e.runnerX>e.lineX?1:-1;
  const line=67-dir*Math.min(36,9+e.marginM*9),runner=134-line;
  const limit=Math.abs(e.ballX-e.lineX)<1e-7?"공":"수비";
  const mark=limit==="공"?"#fff":"#89d7ff";
  const delta=e.marginM>=1?e.marginM.toFixed(2)+"m":Math.round(e.marginM*100)?Math.round(e.marginM*100)+"cm":"1cm 미만";
  return '<div class="fe-line-check"><svg viewBox="0 0 134 64" aria-hidden="true">'+
   '<path fill="#174f47" d="M0 0H134V64H0Z"/><path fill="#001a2880" d="M'+line+' 0H'+(dir>0?134:0)+'V64H'+line+'Z"/>'+
   '<path stroke="#89d7ff" stroke-width="2" d="M'+line+' 0v64"/><path stroke="#ffbc63" stroke-width="2" stroke-dasharray="4 3" d="M'+runner+' 0v64"/>'+
   '<text x="'+(dir>0?6:128)+'" y="14" font-size="10" text-anchor="'+(dir>0?'start':'end')+'" fill="#89d7ff">'+limit+'</text>'+
   '<text x="'+(dir>0?128:6)+'" y="57" font-size="10" text-anchor="'+(dir>0?'end':'start')+'" fill="#ffbc63">공격</text>'+
   '<circle cx="'+line+'" cy="18" r="5" fill="'+mark+'"/><circle cx="'+runner+'" cy="44" r="5" fill="#ffbc63"/>'+
   '<path stroke="#fff" fill="none" d="M'+line+' 31H'+runner+'l'+(-5*dir)+' -4m0 8 '+(5*dir)+' -4"/></svg>'+
   '<span>패스 순간 · 확대<b><i>'+limit+' 기준선</i>보다 공격수가</b><strong>'+delta+' 앞섬</strong></span></div>';
 }
 function ribbon(e,info={}){
  const r=ruling(e);if(!r)return "";
  const minute=info.minute||(e.minute?e.minute+"′":"");
  const actor=[minute,info.actor||e.playerName].filter(Boolean).join(" ");
  const note=e.type!=="var"?r.note:r.tone==="review"?(e.subject==="goal"?"오프사이드 확인":"파울 위치 확인"):"VAR · "+r.note;
  const goal=e.type==="var"&&e.subject==="goal"&&r.tone==="allow"&&info.moment;
  return freeze(e,r)+'<div class="fe-ref fe-ref-ribbon fe-pitch-notice" data-ruling="'+r.tone+'">'+
   '<div class="fe-pitch-label"><span class="fe-ref-symbol">'+symbol(e,r.tone)+'</span>'+
   '<strong>'+r.title+'</strong><small>'+esc(note)+'</small></div>'+
   (info.crest||"")+'<div class="fe-pitch-player"><b>'+esc(actor)+'</b><small>'+esc(info.team)+'</small></div>'+
   (goal?'<em class="fe-pitch-score"><b>'+esc(goal.score)+'</b><small>'+esc(goal.label)+'</small></em>':'')+'</div>';
 }
 root.ForzaDecisionOverlay={render,ribbon};
})(globalThis);

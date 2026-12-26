"use strict";
function giftButton(c){
 const pending=ClubDesk.load(c).items.length;
 return '<button id="desk-gift" type="button" aria-label="이벤트 및 선물함" title="이벤트 및 선물함"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M2 9H22V13H2ZM4 13V22H20V13M12 9V22M12 9C2 9 4 0 9 4Q11 5 12 9C22 9 20 0 15 4Q13 5 12 9"/></svg><span>선물함</span>'+(pending?'<i class="desk-dot"></i>':'')+'</button>';
}
(function(){
 const D=ClubDesk;
 let prior=null,since=Date.now(),visible=!document.hidden,weekendRetry=null;
 const current=()=>["dashboard","live","prematch","postmatch"].includes(state.page)?state.career:null;
 // Credit the first visible dashboard before its balances and shop controls are built.
 // The timer also handles midnight in Korea and returning from a hidden tab.
 D.syncWeekend=function(now=Date.now()){
  const c=state.career,api=window.FIFOSPlayerPacks;
  if(!c||state.page!=="dashboard"||document.hidden||!api?.weekendAccess)return false;
  const next=api.weekendAccess(c,now);
  if(next===c)return false;
  const day=next.eventCampaigns.weekendDay;
  if(weekendRetry?.career===c&&weekendRetry.day===day&&now<weekendRetry.after)return false;
  try{core.update(careerStorage(),c,next);}
  catch(error){
   // Another tab may have committed this exact attendance receipt first.
   // Any other difference is a real conflict and must not be overwritten.
   let saved;
   try{saved=core.read(careerStorage()).find(row=>row.id===c.id);}catch{}
   if(!saved||JSON.stringify(saved)!==JSON.stringify(next)){
    weekendRetry={career:c,day,after:now+30000};
    console.warn("주말 접속 보상 저장 대기",error);
    return false;
   }
  }
  weekendRetry=null;
  state.career=next;readSaves();
  return true;
 };
 function tick(){
  const now=Date.now(),elapsed=Math.max(0,Math.min(10000,now-since));
  if(D.syncWeekend(now)){
   if(state.tab==="packs"&&!packUI.reveal)render();
   else{
    frameStatus();
    if(state.tab==="packs"&&packUI.reveal?.phase==="review"){
     packUI.reveal.quote=FIFOSPlayerPacks.batchQuote(state.career,packUI.reveal.packId);
     renderPackDialog();
    }
   }
  }
  const c=current();
  if(c){
   const r=D.load(c,now),day=r.day,count=r.seq;
   D.advance(r,now,prior===c.id&&visible?elapsed:0);
   if(day!==r.day||r.ms<4*D.step||r.seq!==count)try{localStorage.setItem(D.key(c),JSON.stringify(r));}catch{}
   const btn=document.getElementById("desk-gift");
   if(btn&&!!btn.querySelector("i")!==!!r.items.length)btn.outerHTML=giftButton(c);
   const box=document.getElementById("gift-box");
   if(box?.open)update(box,c,r);
  }
  since=now;prior=c?.id;visible=!document.hidden;
 }
 function update(box,c,r){
  const a=D.attendance(c,r),n=a.reached,left=Math.ceil((D.step-a.elapsed%D.step)/1000);
  const clock=ms=>Math.floor(ms/60000)+"분 "+String(Math.floor(ms/1000)%60).padStart(2,"0")+"초";
  box.querySelector(".gift-attendance progress").value=a.elapsed;
  box.querySelector(".gift-time").textContent=a.complete?"오늘의 선물 모두 받기 완료":n===4?"접속 목표 달성 · 선물을 받아주세요":"다음 선물까지 "+clock(left*1000);
  box.querySelector(".gift-count").textContent=a.received+" / 4";
  box.querySelector(".gift-elapsed").textContent=clock(a.elapsed)+" / 120분";
  box.querySelector(".gift-percent").textContent=Math.floor(a.elapsed/(4*D.step)*100)+"%";
  const status=FIFOSPlayerPacks.campaignStatus(c),signature=[r.day,r.seq,n,a.received,c.giftTaken,status.day,status.week,status.games,status.weekendPaid,c.welcomeBundle,a.total].join("/");
  if(box.dataset.signature===signature)return;
  box.dataset.signature=signature;
  const welcomePaid=c.welcomeBundle===1,welcome=welcomePaid?"받기 완료":accountMode==="cloud"?"첫 커리어 전용":"회원가입 전용",weekendLabel=status.weekend?(status.weekendPaid?"오늘 지급 완료":"지급 예정"):"토·일 진행";
  const milestone=(count,value)=>'<div class="gift-milestone" data-done="'+(status.games>=count)+'"><b>'+count+'경기</b><strong>+'+value+'장</strong><small>'+(status.games>=count?'받기 완료':(count-status.games)+'경기 남음')+'</small></div>';
  box.querySelector(".gift-campaigns").innerHTML='<article class="gift-event gift-welcome"><div class="gift-event-head"><b>신규 감독 웰컴 리워드</b><span class="gift-event-status" data-done="'+welcomePaid+'">'+welcome+'</span></div><div class="gift-event-value"><strong>50<span>장</span></strong><small>경기 티켓</small></div><small>선수팩 14개 · 시작 EP 1,000</small><div class="gift-single-progress"><span>첫 커리어 보상</span><b>'+(welcomePaid?'1 / 1':'0 / 1')+'</b></div></article><article class="gift-event gift-weekend"><div class="gift-event-head"><b>주말 접속 보상</b><span class="gift-event-status" data-done="'+(status.weekend&&status.weekendPaid)+'">'+weekendLabel+'</span></div><div class="gift-event-value"><strong>10<span>장</span></strong><small>토·일 각각 자동 지급</small></div><div class="gift-weekend-progress"><span>'+(status.weekend?(status.weekendPaid?'오늘 1 / 1회':'오늘 0 / 1회'):'토·일 접속 시 시작')+'</span>'+(status.weekend?'<progress aria-label="오늘 주말 보상" max="1" value="'+Number(status.weekendPaid)+'"></progress>':'')+'</div><small>커리어별 하루 1회 · 주말 최대 20장</small></article><article class="gift-event gift-burning"><div class="gift-event-head"><b>플레이 버닝!</b><span class="gift-event-status" data-done="'+(status.games>=20)+'">'+status.games+' / 20경기</span></div><progress aria-label="이번 주 경기 수" max="20" value="'+status.games+'"></progress><div class="gift-milestones">'+milestone(10,10)+milestone(20,20)+'</div><small>리그 · 컵 · 퀵매치 완료 경기 · 월요일 초기화</small></article>';
  const older=a.older;
  box.querySelector(".gift-steps").innerHTML=[1,2,3,4].map(index=>{
   const item=a.pending.find(x=>x.index===index),done=index<=a.received,next=!item&&!done&&index===n+1;
   return '<div class="'+(item?"ready":done?"done":next?"next":"")+'" data-step="'+index+'"'+(next?' aria-current="step"':'')+'><b>'+index*30+'분</b><strong>'+(item?item.value+"장":done?"✓ 완료":"2~10장")+'</strong><small>'+(item?"받기 가능":done?"선물 받기 완료":next?"접속 진행 중":index<=n?"확인 중":"대기 중")+'</small></div>';
  }).join("");
  const btn=box.querySelector("[data-claim]");
  if(r.items.length&&box.classList.contains("prize-collected")){
   box.classList.remove("prize-collected");
   box.querySelector("[role=status]").textContent="";
  }
  btn.disabled=!r.items.length;
  btn.textContent=r.items.length?"티켓 "+a.total+"장 모두 받기":a.received?"선물 받기 완료 ("+a.received+"/4)":"다음 선물 대기 중";
  btn.dataset.state=r.items.length?"ready":a.received?"complete":"waiting";
  box.querySelector(".gift-footer-summary").textContent="오늘 "+a.received+"/4 수령"+(a.received===4?" 완료":"")+" · "+(r.items.length?r.items.length+"개 받기 가능":"받을 선물 없음");
  box.querySelector(".gift-old").textContent=older.length?"이전 미수령 선물 "+older.length+"개 포함":"";
 }
 function open(){
  tick();const c=current();if(!c||document.getElementById("gift-box"))return;
  const box=document.createElement("dialog");box.id="gift-box";box.setAttribute("aria-label","이벤트 및 선물함");
  box.innerHTML='<header><h2>이벤트 및 선물함</h2><button aria-label="닫기">×</button></header><section class="gift-body"><article class="gift-attendance"><div class="gift-hero"><div>오늘의 접속 보상<strong class="gift-time"></strong></div><div class="gift-count-block"><span class="gift-count"></span><small>선물 수령</small></div></div><div class="gift-progress-caption"><span>누적 접속 <b class="gift-elapsed"></b></span><b class="gift-percent"></b></div><progress aria-label="오늘의 접속 시간" max="7200000"></progress><div class="gift-steps"></div><p>30분마다 티켓 2~10장 · 하루 최대 4회</p><small>게임 탭이 보이는 동안 누적 · 한국 시간 0시 초기화</small><p class="gift-old"></p></article><div class="gift-campaigns" aria-label="진행 중인 이벤트"></div></section><footer><div class="gift-footer-summary"></div><div role="status" aria-live="polite"></div><button data-claim></button></footer>';
  box.querySelector("header button").onclick=()=>box.close();
  box.onclose=()=>box.remove();
  box.querySelector("[data-claim]").onclick=()=>{
   try{
    const before=current(),r=D.load(before),next=D.claim(before,r);
    if(next===before)return;
    core.update(careerStorage(),before,next);state.career=next;readSaves();
    if(state.tab==="packs"&&state.page==="dashboard"&&!packUI.reveal)render();else frameStatus();
    update(box,next,D.load(next));
    const gained=next.giftTickets-(before.giftTickets||0);
    const total=FIFOSPlayerPacks.earned(next).total-(next.specialPacks?.spent||0);
    const status=box.querySelector("[role=status]");
    status.innerHTML='<span class="desk-ticket">+'+gained+'장</span><strong>수령 완료</strong><span>보유 티켓 '+total+'장</span>';
    box.classList.add("prize-collected");
   }catch(err){box.querySelector("[role=status]").textContent=err.message;}
  };
  document.body.appendChild(box);update(box,c,D.load(c));box.showModal();
 }
 document.addEventListener("click",e=>{if(e.target.closest?.("#desk-gift"))open()});
 document.addEventListener("visibilitychange",tick);
 window.addEventListener("pagehide",tick);
 setInterval(tick,1000);
})();

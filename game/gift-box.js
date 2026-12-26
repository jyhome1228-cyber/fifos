"use strict";
function giftButton(c){
 const pending=ClubDesk.load(c).items.length+Number(giftWelcomeAvailable(c));
 return '<button id="desk-gift" type="button" aria-label="이벤트 및 선물함" title="이벤트 및 선물함"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M2 9H22V13H2ZM4 13V22H20V13M12 9V22M12 9C2 9 4 0 9 4Q11 5 12 9C22 9 20 0 15 4Q13 5 12 9"/></svg><span>선물함</span>'+(pending?'<i class="desk-dot"></i>':'')+'</button>';
}
function giftWelcomeAvailable(c){
 return ClubDesk.welcomeAvailable(c,typeof accountMode==="undefined"?"":accountMode,typeof saves==="undefined"?[]:saves,typeof accountInfo==="function"?accountInfo():{});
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
   if(btn&&!!btn.querySelector("i")!==!!(r.items.length||giftWelcomeAvailable(c)))btn.outerHTML=giftButton(c);
   const box=document.getElementById("gift-box");
   if(box?.open)update(box,c,r);
  }
  since=now;prior=c?.id;visible=!document.hidden;
 }
 const clock=ms=>Math.floor(ms/60000)+":"+String(Math.floor(ms/1000)%60).padStart(2,"0");
 const ticket=(amount)=>'<span class="gift-ticket-art" aria-hidden="true"><svg viewBox="0 0 56 36" width="56" height="36"><path fill="currentColor" d="M0 0h56v11a7 7 0 0 0 0 14v11H0V25a7 7 0 0 0 0-14Z"/><path d="M39 4v28" stroke="#745420" stroke-dasharray="2 3"/><path d="m19 7 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1Z" fill="#815b24"/></svg><b>'+amount+'</b></span>';
 function update(box,c,r){
  const status=FIFOSPlayerPacks.campaignStatus(c),view=D.giftView(c,r,status,giftWelcomeAvailable(c)),a=view.attendance;
  const countdown=box.querySelector(".gift-clock");
  if(countdown)countdown.textContent=clock(Math.ceil((D.step-a.elapsed%D.step)/1000)*1000);
  const fill=box.querySelector(".gift-time-progress");if(fill)fill.value=a.elapsed%D.step;
  const signature=[r.day,r.seq,a.reached,a.received,a.total,status.day,status.week,status.games,status.weekendPaid,view.welcome,r.items.length].join("/");
  if(box.dataset.signature===signature)return;
  box.dataset.signature=signature;
  const ready=[];
  if(view.welcome)ready.push('<article class="inbox-row inbox-welcome">'+ticket("50")+'<div><strong>신규 감독 웰컴 리워드</strong><small>티켓 50장 · 선수팩 14개</small></div><button type="button" data-welcome-claim>받기</button></article>');
  if(view.ready)ready.push('<article class="inbox-row">'+ticket("+"+a.total)+'<div><strong>접속 선물 '+view.ready+'개</strong><small>'+a.total+'장'+(a.older.length?' · 이전 미수령 포함':'')+'</small></div><button type="button" data-claim>모두 받기</button></article>');
  box.querySelector(".gift-inbox").innerHTML=ready.length?'<h3>받을 선물 <b>'+((view.welcome?1:0)+view.ready)+'</b></h3>'+ready.join(""):'<div class="gift-empty"><span aria-hidden="true">✓</span><strong>받을 선물이 없어요</strong></div>';
  const events=[];
  if(view.next)events.push('<article class="inbox-event"><div class="inbox-event-head"><div><strong>'+view.next*30+'분 접속 선물</strong><small>티켓 2~10장 · 하루 최대 4회</small></div><b class="gift-clock">'+clock(Math.ceil((D.step-a.elapsed%D.step)/1000)*1000)+'</b></div><progress class="gift-time-progress" aria-label="다음 접속 선물까지" max="'+D.step+'" value="'+a.elapsed%D.step+'"></progress></article>');
  if(view.showBurning){const goal=view.burningGoal;events.push('<article class="inbox-event"><div class="inbox-event-head"><div><strong>플레이 버닝 · '+goal+'경기</strong><small>달성 시 티켓 '+goal+'장 자동 지급</small></div><b>'+status.games+' / '+goal+'</b></div><progress aria-label="이번 주 경기 수" max="'+goal+'" value="'+status.games+'"></progress></article>');}
  if(view.showWeekend)events.push('<article class="inbox-event"><div class="inbox-event-head"><div><strong>주말 접속 보상</strong><small>접속 시 자동 지급</small></div><b>+10장</b></div></article>');
  box.querySelector(".gift-active").innerHTML=events.length?'<h3>진행 중인 이벤트</h3>'+events.join(""):'';
  box.querySelector(".gift-active").hidden=!events.length;
  if(box.dataset.busy==="true")box.querySelectorAll(".gift-inbox button").forEach(b=>b.disabled=true);
 }
 function open(){
  tick();const c=current();if(!c||document.getElementById("gift-box"))return;
  const box=document.createElement("dialog");box.id="gift-box";box.className="gift-inbox-dialog";box.setAttribute("aria-label","이벤트 및 선물함");
  box.innerHTML='<header><h2>이벤트 및 선물함</h2><button type="button" aria-label="닫기">×</button></header><section class="gift-body"><div class="gift-inbox"></div><div class="gift-active"></div><div class="gift-toast" role="status" aria-live="polite"></div></section>';
  let toastTimer;
  function notify(message){const target=box.querySelector(".gift-toast");target.textContent=message;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{target.textContent=""},3000);}
  box.querySelector("header button").onclick=()=>{if(box.dataset.busy!=="true")box.close()};
  box.addEventListener("cancel",e=>{if(box.dataset.busy==="true")e.preventDefault()});
  box.onclose=()=>{clearTimeout(toastTimer);box.remove()};
  box.addEventListener("click",async e=>{
   const b=e.target.closest("[data-claim],[data-welcome-claim]");if(!b||b.disabled||box.dataset.busy==="true")return;
   box.dataset.busy="true";box.querySelectorAll(".gift-inbox button").forEach(x=>x.disabled=true);
   try{
    const before=current();if(!before)return;
    let next,gained;
    if(b.hasAttribute("data-welcome-claim")){
     const records=core.read(careerStorage());
     if(!D.welcomeAvailable(before,accountMode,records,accountInfo()))throw Error("이미 받은 웰컴 리워드입니다.");
     next={...before,welcomeBundle:1,welcomeLate:true};
     if(accountMode==="cloud")await accountApi.claimWelcome(before,next);
     else{core.update(careerStorage(),before,next);try{localStorage.setItem("fe.welcome.received.v1","1")}catch{}}
     gained="웰컴 리워드 지급 · 티켓 50장 + 선수팩 14개";
    }else{
     next=D.claim(before,D.load(before));if(next===before)return;
     core.update(careerStorage(),before,next);gained="티켓 "+(next.giftTickets-(before.giftTickets||0))+"장 지급";
    }
    if(current()?.id!==before.id)return;
    state.career=next;readSaves();
    if(state.tab==="packs"&&state.page==="dashboard"&&!packUI.reveal)render();else frameStatus();
    notify(gained);
   }catch(err){notify(err.message);}
   finally{box.dataset.busy="false";box.dataset.signature="";if(current())update(box,current(),D.load(current()));}
  });
  document.body.appendChild(box);update(box,c,D.load(c));box.showModal();
 }
 document.addEventListener("click",e=>{if(e.target.closest?.("#desk-gift"))open()});
 document.addEventListener("visibilitychange",tick);
 window.addEventListener("pagehide",tick);
 setInterval(tick,1000);
})();

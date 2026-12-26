"use strict";
function giftButton(c){
 const pending=ClubDesk.load(c).items.length;
 return '<button id="desk-gift" type="button" aria-label="이벤트 및 선물함" title="이벤트 및 선물함"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M2 9H22V13H2ZM4 13V22H20V13M12 9V22M12 9C2 9 4 0 9 4Q11 5 12 9C22 9 20 0 15 4Q13 5 12 9"/></svg><span>이벤트</span>'+(pending?'<i class="desk-dot"></i>':'')+'</button>';
}
(function(){
 const D=ClubDesk;
 let prior=null,since=Date.now(),visible=!document.hidden,lastWeekendAttempt=0,lastWeekendKey="";
 const current=()=>["dashboard","live","prematch","postmatch"].includes(state.page)?state.career:null;
 function tick(){
  const now=Date.now();let c=current();const elapsed=Math.max(0,Math.min(10000,now-since));
  // Automatic attendance award only while on the dashboard, never during match settlement.
  if(c&&state.page==="dashboard"&&!document.hidden&&window.FIFOSPlayerPacks?.weekendAccess){
   const next=FIFOSPlayerPacks.weekendAccess(c,now),k=c.id+"/"+FIFOSPlayerPacks.campaignStatus(c,now).day;
   if(next!==c&&(lastWeekendKey!==k||now-lastWeekendAttempt>=30000)){
    lastWeekendAttempt=now;lastWeekendKey=k;
    try{core.update(careerStorage(),c,next);state.career=c=next;readSaves();frameStatus();}catch(error){console.warn("주말 접속 보상 저장 대기",error);}
   }
  }
  if(c&&prior===c.id&&visible){
   const r=D.load(c,now),day=r.day,count=r.seq;
   D.advance(r,now,elapsed);
   if(day!==r.day||r.ms<4*D.step||r.seq!==count)try{localStorage.setItem(D.key(c),JSON.stringify(r));}catch{}
   const btn=document.getElementById("desk-gift");
   if(btn&&!!btn.querySelector("i")!==!!r.items.length)btn.outerHTML=giftButton(c);
   const box=document.getElementById("gift-box");
   if(box?.open)update(box,c,r);
  }
  since=now;prior=c?.id;visible=!document.hidden;
 }
 function update(box,c,r){
  const n=Math.min(4,Math.floor(r.ms/D.step)),left=Math.ceil((D.step-r.ms%D.step)/1000);
  box.querySelector("progress").value=r.ms;
  box.querySelector(".gift-time").textContent=n===4?"오늘의 접속 목표 달성":"다음 선물까지 "+Math.floor(left/60)+"분 "+String(left%60).padStart(2,"0")+"초";
  box.querySelector(".gift-count").textContent=n+" / 4";
  const status=FIFOSPlayerPacks.campaignStatus(c),signature=[r.day,r.seq,c.giftTaken,status.day,status.week,status.games,status.weekendPaid,c.welcomeBundle].join("/");
  if(box.dataset.signature===signature)return;
  box.dataset.signature=signature;
  const welcome=c.welcomeBundle===1?"지급 완료":accountMode==="cloud"?"신규 계정 첫 커리어 전용":"회원가입 후 첫 클라우드 커리어";
  box.querySelector(".gift-campaigns").innerHTML='<article><div><b>신규 감독 웰컴 리워드</b><small>티켓 50장 · 선수팩 14개 · 시작 EP 1,000</small></div><strong>'+welcome+'</strong></article><article><div><b>주말 접속 보상</b><small>토·일 각각 접속 시 티켓 10장 자동 지급</small></div><strong>'+(status.weekend?(status.weekendPaid?'오늘 지급 완료':'지급 대기'):'주말 진행')+'</strong></article><article class="gift-burning"><div><b>플레이 버닝!</b><small>매주 10경기 티켓 10장 · 20경기 추가 20장</small><progress aria-label="이번 주 경기 수" max="20" value="'+status.games+'"></progress><small>10경기 '+(status.games>=10?'완료':'미달성')+' · 20경기 '+(status.games>=20?'완료':'미달성')+'</small></div><strong>'+status.games+' / 20경기</strong></article>';
  const older=r.items.filter(x=>x.day<r.day);
  box.querySelector(".gift-steps").innerHTML=[1,2,3,4].map(index=>{
   const item=r.items.find(x=>x.day===r.day&&x.index===index);
   return '<div class="'+(item?"ready":index<=n?"done":"")+'"><b>'+index*30+'분</b><span class="desk-ticket">'+(item?item.value+"장":index<=n?"수령 완료":"2~10장")+'</span></div>';
  }).join("");
  const btn=box.querySelector("[data-claim]");
  if(r.items.length&&box.classList.contains("prize-collected")){
   box.classList.remove("prize-collected");
   box.querySelector("[role=status]").textContent="";
  }
  btn.disabled=!r.items.length;
  btn.textContent=r.items.length?"티켓 "+r.items.reduce((a,x)=>a+x.value,0)+"장 모두 받기":"받을 선물이 없습니다";
  box.querySelector(".gift-old").textContent=older.length?"이전 미수령 선물 "+older.length+"개 포함":"";
 }
 function open(){
  tick();const c=current();if(!c||document.getElementById("gift-box"))return;
  const box=document.createElement("dialog");box.id="gift-box";box.setAttribute("aria-label","이벤트 및 선물함");
  box.innerHTML='<header><h2>이벤트 및 선물함</h2><button aria-label="닫기">×</button></header><section><div class="gift-hero"><div>오늘의 접속 보상<strong class="gift-time"></strong></div><span class="gift-count"></span></div><progress aria-label="오늘의 접속 시간" max="7200000"></progress><div class="gift-steps"></div><p>30분마다 티켓 2~10장 · 하루 최대 2시간</p><small>게임 탭이 보이는 동안 누적됩니다. 매일 한국 시간 0시에 초기화되며 미수령 선물은 보관됩니다.</small><p class="gift-old"></p><div class="gift-campaigns" aria-label="진행 중인 이벤트"></div></section><footer><div role="status" aria-live="polite"></div><button data-claim></button></footer>';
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

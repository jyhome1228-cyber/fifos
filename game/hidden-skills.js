"use strict";
(function(root){
 const skills={
  tackle:["태클 마스터","정면 태클","수비 +4"], aerial:["공중 지배","크로스 경합","피지컬 +4"],
  read:["예측 차단","패스 길목 차단","수비 +3"], escape:["압박 탈출","두 명 이상 압박 시 첫 터치","드리블 +4"],
  through:["침투 패스","침투하는 동료에게 스루패스","패스 +4"], sprint:["치고 달리기","돌파 직후 1초","스피드 +3"],
  finish:["침착한 마무리","골키퍼와 일대일","슈팅 +3"], volley:["발리 스페셜리스트","발리 슈팅","슈팅 +4"],
  rebound:["세컨드 볼","선방 후 2초 내 재슈팅","슈팅 +3"], reflex:["반사 신경","근거리 슈팅 방어","반응 +4"],
  catch:["철벽 캐칭","정면 슈팅 처리","핸들링 +4"], rush:["일대일 수호자","일대일 방어","위치 선정 +3"],
  kick:["롱킥 배급","역습 시작 킥","킥 +4"], dive:["다이빙 마스터","골문 구석 슈팅 방어","다이빙 +4"],
  penaltySave:["승부사","페널티킥 방어","반응 +4"],
  short:["패스 장인","15m 이내 연결","패스 +2"],long:["롱패스 장인","30m 이상 패스","패스 +3"],
  switchPlay:["전환의 달인","좌우 22m 이상 전환","패스 +3"],cross:["핀포인트 크로스","오픈 플레이 크로스","패스 +4"],
  wall:["원투 마스터","원투패스","패스 +4"],shield:["볼 키핑","태클을 등지고 방어","피지컬 +4"],
  feint:["페인트 마스터","헛다리 동작 중 경합","드리블 +4"],touch:["퍼스트 터치","지상 패스 받기","드리블 +2"],
  recover:["복귀 본능","수비 진영 복귀 질주","스피드 +2"],block:["육탄 방어","슈팅 차단","수비 +4"],
  distance:["중거리 포","20m 이상 중거리 슛","슈팅 +3"],header:["파워 헤더","헤더 슈팅","피지컬 +4"],
  freeKick:["프리킥 스페셜리스트","직접 프리킥","슈팅 +4"],penalty:["강심장","페널티킥","슈팅 +3"],
  tight:["각도 파괴자","측면 사각 슈팅","슈팅 +3"]
 };
 function legacyPool(p){
  if(p.position==="GK")return ["reflex","catch","rush","kick","dive"];
  const shared=["escape","through","sprint","aerial"];
  if(/^(CB|RB|LB|RWB|LWB|DM|CDM|DF|SW)$/.test(p.position))return [...shared,"tackle","read"];
  const attack=["finish","volley","rebound"];
  return /^(ST|CF|FW|LW|RW|SS)$/.test(p.position)?[...shared,...attack]:[...shared,"read","tackle",...attack];
 }
 function pool(p){
  const original=legacyPool(p);
  if(p.position==="GK")return [...original,"penaltySave"];
  const extras=["short","long","switchPlay","cross","wall","shield","feint","touch"];
  if(original.includes("tackle"))extras.push("recover","block");
  if(original.includes("finish"))extras.push("distance","header","freeKick","penalty","tight");
  return original.concat(extras);
 }
 function signature(p){
  if(root.FIFOSPlayerCards.edition(p)!=="legend")return null;
  let n=0;for(const ch of p.id)n=(Math.imul(n,31)+ch.charCodeAt(0))>>>0;
  const keys=legacyPool(p.naturalPosition?{...p,position:p.naturalPosition}:p);return keys[n%keys.length];
 }
 function inspect(c,p){
  const book=c.hiddenSkills||{spent:0,players:{}},row=book.players[p.id]||{};
  const fixed=signature(p),size=fixed||root.FIFOSGrowth.trait(c,p.id)?2:1;
  const slots=Array.from({length:size},(_,i)=>i===0&&fixed?fixed:row.slots?.[i]||null);
  const matches=root.FIFOSPlayerPacks.earned(c).matches;
  const balance=3+Math.floor(matches/5)-book.spent;
  return {fixed,slots,balance,remaining:5-matches%5,pending:row.pending,book};
 }
 function change(c,p,slot,action,key,random=Math.random){
  const {fixed,slots,balance,pending,book}=inspect(c,p);
  if(!Number.isInteger(slot)||slot<0||slot>=slots.length||fixed&&slot===0)throw Error("변경할 수 없는 슬롯입니다.");
  let spent=book.spent,next;
  if(action==="draw"){
   if(pending)throw Error("먼저 남은 후보를 선택하세요.");
   const cost=slots[slot]?1:0;
   if(balance<cost)throw Error("히든 스카우트권이 부족합니다.");
   const choices=pool(p).filter(k=>!slots.includes(k)),ids=[];
   if(choices.length<3)throw Error("후보가 부족합니다.");
   while(ids.length<3)ids.push(choices.splice(Math.floor(random()*choices.length),1)[0]);
   spent+=cost;next={slot,ids};
  }else{
   if(!pending||pending.slot!==slot)throw Error("이미 처리한 후보입니다.");
   if(action==="equip"&&pending.ids.includes(key)&&!slots.includes(key))slots[slot]=key;
   else if(action!=="keep"||!slots[slot])throw Error("선택할 수 없는 스킬입니다.");
  }
  const record=next?{slots,pending:next}:{slots};
  return {...c,hiddenSkills:{version:1,spent,players:{...book.players,[p.id]:record}}};
 }
 const esc=s=>String(s).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
 function trigger(c,p){
  const s=inspect(c,p),names=s.slots.filter(Boolean).map(k=>skills[k][0]);
  return '<button type="button" class="hs-open" data-hidden-player="'+esc(p.id)+'"><b>히든 스킬</b><span>'+ (s.pending?"후보 선택 중":names.join(" · ")||"첫 장착 무료")+'</span><strong>'+names.length+' / '+s.slots.length+' ›</strong></button>';
 }
 function open(p,get,save){
  const dialog=document.createElement("dialog"),careerId=get().id;
  dialog.className="hs-dialog";dialog.setAttribute("aria-labelledby","hs-title");document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  const desc=k=>'<strong>'+skills[k][0]+'</strong><small>'+skills[k][1]+' · '+skills[k][2]+'</small>';
  function paint(note=""){
   const s=inspect(get(),p),q=s.pending;
   dialog.innerHTML='<header><div><small>'+esc(p.position)+' · OVR '+Number(p.overall)+'</small><h2 id="hs-title">'+esc(p.nameKo||p.name)+' · 히든 스킬</h2></div><button aria-label="닫기" data-close>×</button></header>'+
    '<section><div class="hs-wallet"><b>히든 스카우트권 '+s.balance+'장</b><span>'+s.remaining+'경기 후 1장 지급</span></div>'+
    s.slots.map((k,i)=>{
     const lock=i===0&&s.fixed;
     return '<div class="hs-slot"><b>0'+(i+1)+'</b><div>'+(k?desc(k):'<strong>빈 슬롯</strong><small>첫 장착 무료</small>')+'</div>'+
      (lock?'<em>레전드 고유</em>':q?'<em>'+(i===q.slot?'선택 중':'')+'</em>':'<button data-draw="'+i+'" '+(k&&s.balance<1?'disabled':'')+'>'+(k?'교체 · 1장':'무료 뽑기')+'</button>')+'</div>';
    }).join("")+
    (q?'<h3>후보 3개 중 하나를 선택하세요</h3><div class="hs-choices">'+q.ids.map(k=>'<button data-equip="'+k+'">'+desc(k)+'<b>'+(s.slots[q.slot]?'교체하기':'장착하기')+'</b></button>').join("")+'</div>'+
     (s.slots[q.slot]?'<button class="hs-keep" data-keep>기존 유지 · 후보 포기</button>':'')+'<p>닫아도 후보가 저장됩니다. 선택하면 나머지 후보는 사라집니다.</p>':
     '<p>슬롯마다 첫 뽑기는 무료입니다. 교체 후보를 뽑으면 1장이 사용되며 기존 스킬을 유지해도 반환되지 않습니다. 공식 리그·컵 합산 5경기마다 1장을 받습니다.</p>')+
    '<p>실시간 경기에서 조건을 만족하면 자동 발동합니다. 같은 판정에는 스킬 하나만 적용됩니다.</p><output role="status">'+esc(note)+'</output></section>';
  }
  dialog.onclick=e=>{
   const b=e.target.closest("button");if(!b||b.disabled||!dialog.contains(b))return;
   const d=b.dataset;if("close" in d)return dialog.close();
   if(e.detail>1)return;
   try{
    const c=get();if(c?.id!==careerId)return dialog.close();
    const draw="draw" in d,keep="keep" in d;
    const next=change(c,p,draw?Number(d.draw):inspect(c,p).pending?.slot,draw?"draw":keep?"keep":"equip",d.equip);
    save(c,next);paint(draw?"후보 저장 완료":keep?"기존 스킬을 유지했습니다.":skills[d.equip][0]+" 장착 완료");
    dialog.querySelector("[data-equip],[data-close]:only-child")?.focus({preventScroll:true});
   }catch(error){dialog.querySelector("output").textContent=error.message}
  };
  paint();dialog.showModal();
 }
 root.ForzaHidden={skills,pool,signature,inspect,change,trigger,open};
})(globalThis);

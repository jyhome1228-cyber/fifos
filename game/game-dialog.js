"use strict";
(function(root){
  // A persistent, game-native dialog lives outside the screen renderer so that
  // live updates or navigating between panels never remove an open confirmation.
  let active=null;
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money=n=>Number(n).toLocaleString("ko-KR");
  function markup(o,notice){
    const done=o.kind==="success",danger=o.kind==="warning",error=o.kind==="error";
    const color=/^#[0-9a-f]{3,8}$/i.test(o.color||"")?o.color:"#245875";
    return '<dialog class="fe-decision '+(done?"is-success":error?"is-error":danger?"is-warning":"")+(o.variant==="transfer-response"?" fe-transfer-response":o.variant==="mission-reward"?" fe-mission-reward":"")+'" aria-labelledby="fe-decision-title" aria-describedby="fe-decision-copy" style="--decision-accent:'+color+'"><div class="fe-decision-shell"><header><div><small>'+esc(o.kicker||"FORZA ELEVEN")+'</small><h2 id="fe-decision-title">'+esc(o.title||"안내")+'</h2></div><button type="button" class="fe-decision-close" aria-label="닫기" data-decision="cancel">×</button></header><div class="fe-decision-body">'+
    (o.brand?'<div class="fe-decision-brand"><img src="'+esc(o.brand.src)+'" alt=""><div><strong>'+esc(o.brand.name)+'</strong><span>'+esc(o.brand.subtitle||"")+'</span></div></div>':"")+
    (o.variant==="transfer-response"?'<div class="fe-decision-status"><span aria-hidden="true">×</span><strong>'+esc(o.status||"제안 거절")+'</strong></div>':done?'<div class="fe-decision-status"><span aria-hidden="true">✓</span><strong>'+esc(o.status||"처리 완료")+'</strong></div>':"")+
    (Number.isFinite(o.amount)?'<div class="fe-decision-money"><span>'+esc(o.amountLabel||"계약금")+'</span><strong>'+(o.amount>=0?"+":"−")+money(Math.abs(o.amount))+' <small>EP</small></strong></div>':"")+
    (o.facts?.length?'<dl class="fe-decision-facts">'+o.facts.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join("")+'</dl>':"")+
    '<p id="fe-decision-copy">'+esc(o.copy||"")+'</p></div><footer>'+(notice?"":'<button type="button" data-decision="cancel">취소</button>')+'<button type="button" class="fe-decision-primary" data-decision="confirm">'+esc(o.action||(notice?"확인":"확정"))+'</button></footer></div></dialog>';
  }
  function open(o,notice=false){
    if(active)return Promise.resolve(false);
    const origin=document.activeElement;
    document.body.insertAdjacentHTML("beforeend",markup(o,notice));
    const dialog=document.body.lastElementChild;
    active=dialog;
    return new Promise(resolve=>{
      let finished=false;
      function finish(value){
        if(finished)return;finished=true;active=null;
        if(dialog.open)dialog.close();
        dialog.remove();if(origin?.isConnected)origin.focus?.({preventScroll:true});resolve(value);
      }
      dialog.addEventListener("cancel",e=>{e.preventDefault();finish(false)});
      dialog.addEventListener("close",()=>finish(false));
      dialog.addEventListener("click",e=>{const b=e.target.closest("[data-decision]");if(b){e.stopPropagation();finish(b.dataset.decision==="confirm");}});
      dialog.showModal();
      dialog.querySelector(notice?'[data-decision="confirm"]':'footer [data-decision="cancel"]')?.focus({preventScroll:true});
    });
  }
  root.FIFOSDialogs={ask:o=>open(o),notice:o=>open(o,true),markup};
})(globalThis);

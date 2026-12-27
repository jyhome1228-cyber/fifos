"use strict";
(function(root){
 const rates=[80,70,50,40,30],fee=2000;
 const esc=v=>String(v).replace(/[&<>"']/g,x=>"&#"+x.charCodeAt(0)+";");
 function options(c,p,players){
  const api=root.FIFOSPlayerPacks,byId=new Map(players.map(x=>[x.id,x]));
  return api.cardCopies(c).filter(x=>x.state==="storage").map(x=>({...x,p:byId.get(x.playerId)}))
   .filter(x=>x.p&&Math.abs(x.p.overall-p.overall)<=3).sort((a,b)=>a.p.overall-b.p.overall);
 }
 function attempt(c,team,players,id,cardId,rng=Math.random){throw Error("스타 강화가 종료되었습니다.");
  const target=team.players.find(x=>x.id===id),log=root.FIFOSEnhancement.ledger(c),from=log.stars.get(id)||0;
  if(!target||team.id!==c.clubId||from>=5||log.balance<fee)throw Error("선수 또는 잔액을 확인하세요.");
  const mat=options(c,target,players).find(x=>x.cardId===cardId);
  if(!mat)throw Error("재료 카드를 다시 선택하세요.");
  const roll=rng();if(!(roll>=0&&roll<1))throw Error("확률 처리 오류");
  const success=roll<rates[from]/100;
  const next={...c,starAttempts:[...(c.starAttempts||[]),{id,from,cardId,material:mat.playerId,success}]};
  if(!root.FIFOSPlayerPacks.cardCopies(next).some(x=>x.playerId===mat.playerId&&["registered","storage"].includes(x.state)))
   next.cardArchive=(c.cardArchive||[]).filter(x=>x.specialOrigin!=="pack"||x.id!==mat.playerId);
  root.FIFOSEnhancement.ledger(next);
  return next;
 }
 let selected="",owner,result;
 const name=p=>p.nameKo||p.name||p.id;
 const ep=n=>n.toLocaleString("ko-KR")+" EP";
 function view(c,t,players,base){
  if(owner!==c.id){selected="";result=null;owner=c.id}
  const list=t.players.slice().sort((a,b)=>b.overall-a.overall);
  const p=list.find(x=>x.id===selected)||list[0];
  if(!p)return '<section class="sc-up">강화할 선수가 없습니다.</section>';
  selected=p.id;
  const log=root.FIFOSEnhancement.ledger(c),balance=log.balance;
  const level=q=>log.stars.get(q.id)||0,n=level(p),max=n===5;
  const eligible=max?[]:options(c,p,players);
  const art=(q,mini=false)=>root.FIFOSPlayerCards.art(q,q.collection?null:t,base,{mini,portraitHtml:q.collection?root.FIFOSPlayerPacks.face(q,base):""});
  const stored=root.FIFOSPlayerPacks.cardCopies(c).filter(x=>x.state==="storage");
  const ratings=new Map(players.map(x=>[x.id,x.overall]));
  const available=new Set(stored.map(x=>ratings.get(x.playerId)));
  const hasMaterial=q=>level(q)<5&&Array.from(available).some(v=>Math.abs(v-q.overall)<=3);
  const row=(q,cardId)=>'<button type="button" class="su-row" '+(cardId?'data-sc-mat="'+esc(cardId)+'"':'data-sc-target="'+esc(q.id)+'"')+' aria-pressed="'+(!cardId&&q.id===p.id)+'" data-key="'+esc([name(q),q.name,q.position,q.overall].join(" ").toLowerCase())+'"><span class="su-face">'+art(q,true)+'</span><span><b>'+esc(name(q))+'</b><small>'+esc(q.position)+' · '+(cardId?'보관 카드 #'+esc(cardId.slice(5)):level(q)+'성'+(hasMaterial(q)?' <em>재료 보유</em>':''))+'</small></span><strong>'+q.overall+'</strong></button>';
  const history=(c.starAttempts||[]).slice(-5).reverse().map(a=>{
   const who=t.players.find(v=>v.id===a.id)||players.find(v=>v.id===a.id);
   return '<li><b>'+esc(who?name(who):"이전 소속 선수")+'</b><span>'+a.from+'성 → '+(a.from+Number(a.success))+'성</span><strong>'+(a.success?'성공':'실패')+'</strong></li>';
  }).join("");
  const notice=result&&result.id===p.id?`<div role="status" class="su-result ${result.success?'won':'held'}">
   <strong>${result.success?(n===5?'5성 달성':n===4?'4성 강화 성공':'강화 성공'):'강화 실패'}</strong>
   <span>${result.success?result.from+'성 → '+n+'성 · OVR '+result.old+' → '+(result.old+1):n+'성 유지 · OVR '+result.old+' 유지'}</span>
   <small>재료 1장과 ${ep(fee)}를 사용했습니다.</small></div>`:'';
  return `<section class="sc-up">
   <header class="su-head"><h2>스타 강화</h2><span>보유 EP <b>${balance.toLocaleString("ko-KR")}</b></span></header>
   <div class="su-board">
    <section class="su-roster"><h3>강화할 선수 <small>${list.length}명</small></h3>
     <input type="search" placeholder="선수명, 포지션, OVR 검색" aria-label="강화할 선수 검색">
     <div class="su-list">${list.map(q=>row(q)).join("")}</div><p hidden data-empty>검색 결과가 없습니다.</p>
    </section>
    <section class="su-stage">
     <div class="su-pitch"><div class="su-stars" aria-label="${n}성">${rates.map((r,i)=>'<i class="'+(i<n?'on':i===n?'next':'')+'">'+(i<n?'★':'☆')+'</i>').join("")}</div>
      <div class="su-hero">${art(p)}</div>
      <h3>${esc(name(p))}</h3><span>${esc(p.position)} · ${max?'최고 단계 달성':n+'성 → '+(n+1)+'성'}</span>
     </div>
     ${notice}
     <div class="su-metrics"><div>${max?"종합 능력치":"성공 시 OVR"}<b>${p.overall}${max?'':' → '+(p.overall+1)}</b></div><div>성공 확률<b>${max?'완료':rates[n]+'%'}</b></div></div>
     <div class="su-steps">${rates.map((r,i)=>'<span '+(i===n?'aria-current="step"':'')+'>'+ (i+1)+'성<b>'+r+'%</b></span>').join("")}</div>
     <p>${max?'5성 강화를 완료했습니다.':'성공하면 OVR과 모든 능력치가 1씩 오릅니다. 실패해도 현재 단계는 유지됩니다.'}</p>
    </section>
    <section class="su-fuel"><h3>재료 카드 <small>${eligible.length}장</small></h3>
     ${max?'<p>최고 단계에 도달해 추가 재료가 필요하지 않습니다.</p>':`
     <p>기본 OVR ${p.overall-3}~${p.overall+3} · 낮은 OVR순</p>
     ${eligible.length?'<div class="su-list">'+eligible.map(x=>row(x.p,x.cardId)).join("")+'</div>':'<div class="su-none">조건에 맞는 보관 카드가 없습니다.<br>재료 보유 표시가 있는 선수를 고르거나 선수팩을 열어 보세요.<br><button type="button" data-tab="packs">선수팩 보기</button></div>'}
     <div class="su-bill"><div data-material ${eligible.length?"":"hidden"}>재료 카드 1장을 선택하세요.</div>
      <span>강화 비용<b>${ep(fee)}</b></span><span>${balance<fee?'부족한 EP':'강화 후 잔액'}<b>${ep(Math.abs(balance-fee))}</b></span>
      <p>실패해도 재료 1장과 강화 비용이 소모됩니다.</p>
      <button type="button" data-sc-run disabled>${balance<fee?'EP 부족':!eligible.length?'재료 카드 없음':'강화하기'}</button></div>`}
    </section>
   </div>
   ${history?'<section class="su-recent"><h3>최근 강화 기록</h3><ul>'+history+'</ul></section>':''}
   <dialog class="su-confirm" aria-label="스타 강화 확인"><h3>스타 강화 확인</h3><p data-review></p><p>성공 여부와 관계없이 재료 1장과 ${ep(fee)}가 소모됩니다.</p><p role="alert"></p><div><button type="button" data-back>취소</button><button type="button" data-commit>강화 진행</button></div></dialog>
  </section>`;
 }
 // Only animate an accepted attempt, never a subsequent panel render.
 function reveal(el,outcome){
  const stage=el.querySelector(".su-stage"),pitch=stage?.querySelector(".su-pitch");
  const star=pitch?.querySelectorAll(".su-stars i")[outcome.from],hero=pitch?.querySelector(".su-hero");
  if(!star||!hero||!stage.querySelector(".su-result"))return;
  pitch.scrollIntoView({block:"center",behavior:"instant"});
  if(root.matchMedia?.("(prefers-reduced-motion: reduce)").matches)return;
  const anchor=star.getBoundingClientRect(),card=hero.getBoundingClientRect();
  star.style.setProperty("--su-x",card.left+card.width/2-anchor.left-anchor.width/2+"px");
  star.style.setProperty("--su-y",card.top+card.height*.62-anchor.top-anchor.height/2+"px");
  if(outcome.success&&outcome.from>=3){
   const tier=outcome.from+1;
   stage.dataset.tier=tier;
   const rays=document.createElement("div");
   rays.className="su-rays";rays.setAttribute("aria-hidden","true");
   rays.style.left=card.left+card.width/2-pitch.getBoundingClientRect().left+"px";
   rays.style.top=card.top+card.height/2-pitch.getBoundingClientRect().top+"px";
   const count=tier===5?32:18;
   for(let i=0;i<count;i++){
    const spark=document.createElement("i");
    spark.style.setProperty("--angle",i*360/count+"deg");
    spark.style.setProperty("--reach",Math.round(card.height*(.56+.09*(i%4)))+"px");
    spark.style.setProperty("--lag",(.29+(i%5)*.052)+"s");
    rays.append(spark);
   }
   pitch.prepend(rays);
   setTimeout(()=>rays.remove(),2100);
  }
  star.classList.add("su-impact");
  stage.classList.add(outcome.success?"su-rise":"su-hold");
 }
 function mount(el,state,c,t,players,base,save){
  const box=el.querySelector(".sc-up"),find=s=>box.querySelector(s);
  const input=find("input");if(!input)return;
  const run=find("[data-sc-run]"),modal=find("dialog"),commit=find("[data-commit]");
  let material=null;
  input.oninput=()=>{
   let count=0;
   box.querySelectorAll("[data-sc-target]").forEach(row=>{
    row.hidden=!row.dataset.key.includes(input.value.trim().toLowerCase());if(!row.hidden)count++;
   });
   find("[data-empty]").hidden=!!count;
  };
  box.onclick=e=>{
   const b=e.target.closest("button");if(!b||b.dataset.tab)return;
   e.stopPropagation();
   if(b.dataset.scTarget){
    const y=find(".su-list").scrollTop,term=input.value;
    selected=b.dataset.scTarget;result=null;
    box.outerHTML=view(c,t,players,base);mount(el,state,c,t,players,base,save);
    const fresh=el.querySelector(".sc-up"),q=fresh.querySelector("input");
    q.value=term;q.oninput();fresh.querySelector(".su-list").scrollTop=y;
    fresh.querySelector('[data-sc-target][aria-pressed=true]').focus({preventScroll:true});
    return;
   }
   if(!run||state.career!==c)return;
   const p=t.players.find(x=>x.id===selected);
   if(b.dataset.scMat){
    material=options(c,p,players).find(x=>x.cardId===b.dataset.scMat);
    box.querySelectorAll("[data-sc-mat]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));
    run.disabled=!material||root.FIFOSEnhancement.ledger(c).balance<fee;
    find("[data-material]").textContent=material?name(material.p)+" · OVR "+material.p.overall+" · #"+material.cardId.slice(5):"재료를 다시 선택하세요.";
   }else if(b.hasAttribute("data-back"))modal.close();
   else if(b===run&&material&&!run.disabled){
    const n=root.FIFOSEnhancement.ledger(c).stars.get(selected)||0;
    find("[data-review]").textContent=name(p)+" · "+n+"성 → "+(n+1)+"성 · 성공 확률 "+rates[n]+"%\n소모 카드  "+name(material.p)+" · OVR "+material.p.overall+" (#"+material.cardId.slice(5)+")";
    modal.showModal();find("[data-back]").focus();
   }else if(b===commit&&modal.open&&material&&!commit.disabled){
    commit.disabled=true;
    try{
     const next=attempt(c,t,players,selected,material.cardId);
     result={...next.starAttempts.at(-1),old:p.overall};save(next);
     const outcome=result;result=null;
     requestAnimationFrame(()=>reveal(el,outcome));
    }catch(err){result=null;find("[role=alert]").textContent=err.message;commit.disabled=false}
   }
  };
 }
 function sellMany(c,players,ids){
  if(!Array.isArray(ids)||!ids.length||ids.length>10||new Set(ids).size!==ids.length)throw Error("서로 다른 보관 카드 1~10장을 선택하세요.");
  let next=c,total=0;
  for(const id of ids){
   const sale=root.FIFOSPlayerPacks.sell(next,players,id);
   total+=sale.record.ep;next=sale.next;
  }
  return {next,total};
 }
 function openSale(el,c,players,base,save){
  if(el.querySelector(".su-sale"))return;
  const api=root.FIFOSPlayerPacks,byId=new Map(players.map(p=>[p.id,p]));
  const cards=api.cardCopies(c).filter(x=>x.state==="storage"&&byId.has(x.playerId)).map(x=>({...x,p:byId.get(x.playerId)})).sort((a,b)=>a.p.overall-b.p.overall);
  const chosen=new Set(),dialog=document.createElement("dialog");
  dialog.className="su-sale";dialog.setAttribute("aria-label","카드 일괄 판매");
  dialog.innerHTML='<header><h3>카드 일괄 판매</h3><button type="button" data-close>닫기</button></header><p>보관 카드만 판매할 수 있습니다. 같은 선수도 카드 번호별로 선택하세요.</p><input type="search" aria-label="보관 카드 검색" placeholder="선수명, 포지션, OVR 검색"><div class="su-list"></div><p role="alert"></p><footer><b role="status"></b><button type="button" data-edit>선택 해제</button><button type="button" data-submit>판매 확인</button></footer>';
  const get=q=>dialog.querySelector(q),list=get(".su-list"),input=get("input"),submit=get("[data-submit]"),edit=get("[data-edit]"),error=get("[role=alert]");
  let reviewing=false,busy=false,total=0;
  function sync(){
   total=cards.reduce((sum,x)=>sum+(chosen.has(x.cardId)?api.salePrice(x.p):0),0);
   get("[role=status]").textContent=chosen.size+" / 10장 · +"+ep(total);
   submit.disabled=edit.disabled=!chosen.size;
   submit.textContent=reviewing?chosen.size+"장 판매 확정":"판매 확인";
   edit.textContent=reviewing?"다시 선택":"선택 해제";
   input.hidden=reviewing;
   get("p").textContent=reviewing?"아래 카드를 판매하면 되돌릴 수 없습니다.":"보관 카드만 표시합니다. 같은 선수도 카드 번호별로 선택하세요.";
   for(const b of list.querySelectorAll("button")){
    const active=chosen.has(b.dataset.copy);
    b.setAttribute("aria-pressed",String(active));b.disabled=reviewing||(!active&&chosen.size>=10);
   }
  }
  function draw(){
   const term=input.value.trim().toLowerCase();
   list.innerHTML=cards.filter(x=>reviewing?chosen.has(x.cardId):[name(x.p),x.p.name,x.p.position,x.p.overall].join(" ").toLowerCase().includes(term)).map(({p,cardId})=>
    '<button type="button" class="su-row" data-copy="'+esc(cardId)+'"><span class="su-face">'+root.FIFOSPlayerCards.art(p,null,base,{mini:true,portraitHtml:api.face(p,base)})+'</span><span><b>'+esc(name(p))+'</b><small>'+esc(p.position)+' · OVR '+p.overall+' · #'+esc(cardId.slice(5))+'</small></span><strong>'+ep(api.salePrice(p))+'</strong></button>').join("")||'<p>'+(cards.length?"검색 결과가 없습니다.":"판매할 수 있는 보관 카드가 없습니다.")+'</p>';
   list.scrollTop=0;sync();
  }
  dialog.onclick=e=>{
   e.stopPropagation();const b=e.target.closest("button");if(!b||busy||b.disabled)return;
   error.textContent="";
   if(b.hasAttribute("data-close"))return dialog.close();
   if(b.dataset.copy&&!reviewing){
    const id=b.dataset.copy;if(chosen.has(id))chosen.delete(id);else if(chosen.size<10)chosen.add(id);
    sync();return;
   }
   if(b===edit){if(!reviewing)chosen.clear();reviewing=false;draw();return}
   if(b!==submit||!chosen.size)return;
   if(!reviewing){reviewing=true;draw();edit.focus();return}
   busy=true;submit.disabled=true;
   try{
    const sale=sellMany(c,players,[...chosen]);
    if(total!==sale.total)throw Error("판매 금액을 다시 확인하세요.");
    save(sale.next,chosen.size,sale.total);
    if(dialog.open)dialog.close();
   }catch(err){error.textContent=err.message;busy=false;submit.disabled=false}
  };
  dialog.onclose=()=>dialog.remove();input.oninput=draw;
  el.append(dialog);draw();dialog.showModal();get("[data-close]").focus();
 }
 root.FEStars={view,mount,attempt,options,rates,sellMany,openSale};
})(globalThis);

"use strict";
(function(root){
 const rates=[80,70,50,40,30],fee=2000;
 const esc=v=>String(v).replace(/[&<>"']/g,x=>"&#"+x.charCodeAt(0)+";");
 function options(c,p,players){
  const api=root.FIFOSPlayerPacks,byId=new Map(players.map(x=>[x.id,x]));
  return api.cardCopies(c).filter(x=>x.state==="storage").map(x=>({...x,p:byId.get(x.playerId)}))
   .filter(x=>x.p&&Math.abs(x.p.overall-p.overall)<=3).sort((a,b)=>a.p.overall-b.p.overall);
 }
 function attempt(c,team,players,id,cardId,rng=Math.random){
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
 let selected="",message="",owner;
 function view(c,t,players,base){
  if(owner!==c.id){selected=message="";owner=c.id}
  const list=t.players.slice().sort((a,b)=>b.overall-a.overall);
  const p=list.find(x=>x.id===selected)||list[0];selected=p.id;
  const n=p.starLevel||0,balance=root.FIFOSEnhancement.ledger(c).balance;
  const eligible=n<5?options(c,p,players):[];
  const card=p.collection?root.FIFOSPlayerPacks.playerCard(p,base):root.FIFOSPlayerCards.art(p,t,base);
  return '<section class="sc-up"><div class="five-banner"><h2>스타 강화</h2><strong>'+balance.toLocaleString("ko-KR")+' EP</strong></div><div class="sc-form"><div class="sc-target">'+card+'</div><div><label>강화할 선수<select data-sc-target>'+list.map(q=>'<option value="'+esc(q.id)+'" '+(q.id===p.id?'selected':'')+'>'+esc(q.nameKo)+' · '+esc(q.position)+' · OVR '+q.overall+' · '+(q.starLevel||0)+'성</option>').join("")+'</select></label>'+
   '<h3>'+(n===5?'5성 강화 완료':n+'성 → '+(n+1)+'성 · 성공 확률 '+rates[n]+'%')+'</h3>'+
   (n===5?'':'<p>성공 시 OVR 및 모든 능력치 +1 · 실패 시 단계 유지</p><label>재료 카드 · 기본 OVR '+(p.overall-3)+'~'+(p.overall+3)+'<select data-sc-mat><option value="">'+(eligible.length?'보관 카드 선택':'사용 가능한 카드 없음')+'</option>'+eligible.map(x=>'<option value="'+esc(x.cardId)+'">'+esc(x.p.nameKo)+' · '+esc(x.p.position)+' · OVR '+x.p.overall+' (#'+x.cardId.slice(5)+')</option>').join("")+'</select></label><p>성공 여부와 관계없이 재료 1장과 2,000 EP가 소모됩니다.</p><button type="button" data-sc-run disabled>'+(balance<fee?'EP 부족':'2,000 EP로 강화')+'</button>')+'<p role="status">'+esc(message)+'</p></div></div></section>';
 }
 function mount(el,state,c,t,players,base,save){
  const box=el.querySelector('.sc-up'),mat=box.querySelector('[data-sc-mat]'),run=box.querySelector('[data-sc-run]');
  box.querySelector('[data-sc-target]').onchange=e=>{selected=e.target.value;message="";box.outerHTML=view(c,t,players,base);mount(el,state,c,t,players,base,save)};
  if(!run)return;
  mat.onchange=()=>{run.disabled=!mat.value||root.FIFOSEnhancement.ledger(c).balance<fee};
  run.onclick=e=>{
   e.stopPropagation();if(run.disabled||state.career!==c||!mat.value)return;
   const p=t.players.find(x=>x.id===selected);
   if(!confirm(p.nameKo+" 강화에 "+mat.selectedOptions[0].text+" 카드 1장과 2,000 EP를 사용합니다. 실패해도 소모됩니다. 진행할까요?"))return;
   run.disabled=true;
   try{const next=attempt(c,t,players,selected,mat.value),r=next.starAttempts.at(-1);
    message=p.nameKo+(r.success?" 강화 성공 · "+(r.from+1)+"성 · OVR "+(p.overall+1):" 강화 실패 · "+r.from+"성 유지");save(next);
   }catch(err){message="";box.querySelector('[role=status]').textContent=err.message;run.disabled=false}
  };
 }
 root.FEStars={view,mount,attempt,options,rates};
})(globalThis);

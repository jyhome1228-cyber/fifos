"use strict";
(function(root){
 const step=1800000,day=86400000,offset=9*3600000;
 const date=now=>Math.floor((now+offset)/day);
 const key=c=>"fe.rewards.1."+c.id;
 function load(c,now=Date.now()){
  let r;try{r=JSON.parse(localStorage.getItem(key(c))||"null")}catch{}
  if(!r||!Array.isArray(r.items))r={day:date(now),ms:0,last:0,items:[],seq:c.giftTaken||0};
  r.seq=Math.max(r.seq,c.giftTaken||0);
  const paid=c.giftDays||{};
  r.items=r.items.filter(x=>x.id>(c.giftTaken||0)&&x.index>(paid[x.day]||0));
  // Restore completed checkpoints from the cloud career on a different device.
  if(r.day===date(now))r.ms=Math.max(r.ms,Math.min(4,paid[r.day]||0)*step);
  return r;
 }
 function advance(r,now,elapsed,roll=Math.random){
  if(now<r.last)return;
  const from=Math.max(now-elapsed,r.last),d=date(now),start=d*day-offset;
  function add(ms){
   const before=Math.floor(r.ms/step);
   r.ms=Math.min(step*4,r.ms+Math.max(0,ms));
   for(let i=before;i<Math.floor(r.ms/step);i++){
    const value=2+Math.floor(roll()*9);
    r.items.push({id:++r.seq,day:r.day,index:i+1,value});
   }
  }
  if(d>r.day){
   if(d===r.day+1)add(start-from);
   r.ms=0;r.day=d;
  }
  add(now-Math.max(start,from));r.last=now;
 }
 function claim(c,r){
  const paid={...c.giftDays},pending=r.items.filter(x=>x.id>(c.giftTaken||0)&&x.index>(paid[x.day]||0));
  if(!pending.length)return c;
  for(const x of pending)paid[x.day]=Math.max(paid[x.day]||0,x.index);
  return {...c,giftTaken:pending.at(-1).id,giftDays:paid,giftTickets:(c.giftTickets||0)+pending.reduce((v,x)=>v+x.value,0)};
 }
 function attendance(c,r){
  const elapsed=Math.min(4*step,Math.max(0,r.ms||0)),reached=Math.floor(elapsed/step);
  const pending=r.items.filter(x=>x.day===r.day),older=r.items.filter(x=>x.day<r.day);
  const legacy=c.giftDays===undefined&&c.giftTaken>0?Math.max(0,reached-pending.length):0;
  const received=Math.min(4,Math.max(0,c.giftDays?.[r.day]||legacy));
  return {elapsed,reached,received,pending,older,total:r.items.reduce((sum,x)=>sum+x.value,0),complete:received===4};
 }
 // Welcome entitlement is independent of the selected career; QA never receives it.
 function welcomeAvailable(c,mode,records=[],info={}){
  if(c?.qaScenario||c?.welcomeBundle===1||records.some(x=>x.welcomeBundle===1))return false;
  if(mode==="cloud")return info.welcomePending===true;
  if(mode!=="local")return false;
  try{return localStorage.getItem("fe.welcome.received.v1")!=="1"}catch{return false}
 }
 function giftView(c,r,status,welcome){
  const a=attendance(c,r),next=a.reached<4?a.reached+1:0;
  return {attendance:a,welcome:!!welcome,ready:r.items.length,showAttendance:!!next||r.items.length>0,next,showWeekend:status.weekend&&!status.weekendPaid,showBurning:status.games<20,burningGoal:status.games<10?10:20};
 }
 const hash=id=>Array.from(id).reduce((h,x)=>(h*31+x.charCodeAt(0))>>>0,17);
 function terms(c,p){

  const existing=c.contracts?.[p.id],joined=p.specialOrigin==="pack"||!!p.collection||c.signings?.some(x=>x.player.id===p.id);
  const wage=Math.max(150,Math.round((p.overall-45)**2*0.075)*10);
  const mind=root.FIFOSMindset.info(c,p),years=existing?.years??(joined?3:1+hash(p.id)%5);
  const demand=10*Math.ceil(wage/10*(1.1+(65-mind.trust)/250+(65-mind.satisfaction)/350+(p.age<25?.06:0)+(c.unrest?.[p.id]?.level||0)*.06));
  return {years,wage:existing?.wage||wage,demand,expired:years<=0||existing?.expired===true,renewed:years>0&&(existing?.renewedSeason===c.season||!!existing&&!c.seasonCarry&&existing.renewedSeason===undefined)};
 }
 function contractDiscipline(c){
  const out={...c.discipline};
  for(const [id,entry] of Object.entries(out))if(entry?.contractExpired){const {contractExpired,...rest}=entry;out[id]=rest;}
  for(const [id,entry] of Object.entries(c.contracts||{}))if(entry?.expired||entry?.years===0)out[id]={...out[id],contractExpired:true};
  return out;
 }
 function contractReview(c,team){
  const rows=team.players.map(p=>({player:p,term:terms(c,p)}));
  const expired=rows.filter(x=>x.term.expired),due=rows.filter(x=>x.term.years===1&&!x.term.renewed);
  return {expired,due,show:expired.length>0||(!c.settledContracts&&(c.round===1||due.length>=5))};
 }
 function fee(wage,years){return Math.round(wage*(years+2)/5)}
 // Sum rounded fees per player, just as renewMany does when charging.
 function estimate(rows,years,balance){
  const total=rows.reduce((n,r)=>n+fee(r.offer,years),0);
  const delta=rows.reduce((n,r)=>n+r.offer-r.wage,0);
  const invalid=![1,2,3,4,5].includes(years)||!Number.isSafeInteger(total)||rows.some(r=>!Number.isSafeInteger(r.offer)||r.offer<1);
  const reason=!rows.length?"선수를 선택하세요.":invalid?"연봉을 1 EP 이상의 정수로 입력하세요.":rows.some(r=>r.offer<r.demand)?"희망 연봉 이상으로 제안하세요.":total>balance?"계약금이 부족합니다.":"";
  return {total,delta,invalid,after:balance-total,reason};
 }
 function charge(c,id,years,wage){
  const cost=fee(wage,years);
  if(!Number.isSafeInteger(cost)||cost<1||cost>root.FIFOSEnhancement.ledger(c).balance)throw Error("보유 EP가 부족합니다. 계약금 "+cost+" EP가 필요합니다.");
  return {...c,contractPayments:[...(c.contractPayments||[]),{id,years,cost,season:c.season}]};
 }
 function renew(c,team,id,years,offer){
  const p=team.players.find(p=>p.id===id),t=p&&terms(c,p);
  if((c.settledContracts&&!c.contracts?.[id]?.expired)||!t||t.renewed||![1,2,3,4,5].includes(years)||!Number.isSafeInteger(offer)||offer<=0)throw Error("계약 조건을 확인하세요.");
  if(offer<t.demand)throw Error("선수가 제안을 거절했습니다. 희망 연봉은 "+t.demand+" EP입니다.");
  const next={...charge(c,id,years,offer),contracts:{...c.contracts,[id]:{years,wage:offer,renewedSeason:c.season}}};return {...next,discipline:contractDiscipline(next)};
 }
 function renewMany(c,team,ids,years){
  if(!ids.length||new Set(ids).size!==ids.length)throw Error("선수 선택을 확인하세요.");
  return ids.reduce((next,id)=>{
   const p=team.players.find(q=>q.id===id);
   if(!p)throw Error("등록 선수를 확인하세요.");
   return renew(next,team,id,years,terms(c,p).demand);
  },c);
 }
 function settle(c,raw){
  if(!c.completedSeason||c.settledContracts)throw Error("시즌 종료 후 정산할 수 있습니다.");
  const R=root.FIFOSRoster,team=R.withTeam(c,raw);
  let next={...c,settledContracts:true,freeAgents:[...(c.freeAgents||[])],contracts:{...c.contracts}};
  for(const p of team.players){
   const t=terms(c,p);
   if(!t)continue;
   if(t.expired){next.contracts[p.id]={expired:true,years:0,wage:t.wage};continue;}
   if(t.renewed){next.contracts[p.id]={years:t.years,wage:t.wage,renewedSeason:c.season};continue;}
   if(t.years>1){next.contracts[p.id]={years:t.years-1,wage:t.wage};continue;}
   if(R.withTeam(next,raw).players.length<=18||p.position==="GK"&&R.withTeam(next,raw).players.filter(q=>q.position==="GK").length<=2){
    next.contracts[p.id]={expired:true,years:0,wage:t.wage};continue;
   }
   let moved;
   try{moved=R.returnToCards(next,raw,p.id);}catch(e){if(!/대체 가능한 선수가 없습니다|카드 반환 후에도|선발 구성|선발 명단/.test(e.message))throw e;next.contracts[p.id]={expired:true,years:0,wage:t.wage};continue;}
   if(p.specialOrigin==="pack"){
    next={...moved,contracts:{...moved.contracts,[p.id]:{expired:true,years:0,wage:t.wage}}};
   }else next={...moved,cardArchive:next.cardArchive,freeAgents:[...next.freeAgents,moved.cardArchive.at(-1)]};
   if(next.office?.active?.id===p.id)next.office={...next.office,active:null};
  }
  return {...next,discipline:contractDiscipline(next)};
 }
 // Match the season rollover's fitness and discipline reset without writing a save.
 function settlementPreview(c,raw,advance=false){
  const source=advance?{...c,fitness:{},discipline:{}}:c;
  const roster=root.FIFOSRoster;
  const before=roster.withTeam(source,raw).players;
  const after=source.settledContracts?source:settle(source,raw);
  const remaining=new Set(roster.withTeam(after,raw).players.map(p=>p.id));
  const changes=source.settledContracts?[]:before.filter(p=>{
   const t=terms(source,p);return t.years===1&&!t.renewed;
  }).map(player=>({player,status:remaining.has(player.id)?"protected":player.specialOrigin==="pack"?"card":"fa"}));
  return {total:remaining.size,changes};
 }
 function sign(c,id){
  const p=c.freeAgents?.find(x=>x.id===id);if(!p)throw Error("계약할 수 없는 선수입니다.");
  return {...charge(c,id,2,terms(c,p).demand),freeAgents:c.freeAgents.filter(x=>x.id!==id),contracts:{...c.contracts,[id]:{years:2,wage:terms(c,p).demand,renewedSeason:c.season}}};
 }
 root.ClubDesk={contractDiscipline,contractReview,giftView,welcomeAvailable,settlementPreview,estimate,renewMany,fee,settle,sign,step,date,load,key,advance,claim,attendance,terms,renew};
})(globalThis);

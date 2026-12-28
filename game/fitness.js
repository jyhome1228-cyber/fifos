"use strict";
(function(root){
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),round=n=>Math.round(n*100)/100;
 const RECOVERY=20,MIN_START=55,MIN_IN_MATCH=35;
 function value(map,id){const n=map&&Object.hasOwn(map,id)?map[id]:100;return Number.isFinite(n)?clamp(n,MIN_IN_MATCH,100):100;}
 function factor(n){return clamp(1-Math.max(0,90-n)*.0015,.92,1);}
 function label(n){return n>=90?"최상":n>=80?"좋음":n>=68?"보통":n>=55?"피로":"매우 피로";}
 function drain(p,detail,tactic){if(p.position==="GK"||p.role==="GK"){
   const stamina=Number.isFinite(p.stats?.stamina)?p.stats.stamina:75;
   return clamp(6+(75-stamina)*.04,4.5,8)*(root.FIFOSPlayerTraits?.drain(p)??1)/90;
  }
  const phy=Number.isFinite(p.stats?.physical)?p.stats.physical:p.overall||70;
  const stamina=Number.isFinite(p.stats?.stamina)?p.stats.stamina:phy;
  let total=20+(75-phy)*.06+(75-stamina)*.16;
  total+=detail?.pressing==="high"?5:detail?.pressing==="low"?-3:0;total+=detail?.tempo==="fast"?4:detail?.tempo==="slow"?-2:0;total+=tactic==="ultraAttacking"?4:tactic==="ultraDefensive"?-2:tactic==="attacking"?1.5:tactic==="defensive"?-.5:0;
  if(detail?.approach==="counter")total+=1.6;
  if(/^(LB|RB|LWB|RWB)$/.test(p.position))total+=detail?.fullbacks==="overlap"?3.5:detail?.fullbacks==="stay"?-1.5:0;
  if(p.tacticalRole==="box"||p.tacticalRole==="overlap")total+=3;
  return clamp(total,12,34)*(root.FIFOSPlayerTraits?.drain(p)??1)/90;
 }
 function model(team,base,detail,tactic){const by=new Map(team.players.map(p=>[p.id,p]));return team.startingXI.map(id=>{const p=by.get(id);if(!p)throw Error("체력 선수 데이터 오류");return {id,start:value(base,id),rate:Math.round(drain(p,detail,tactic)*10000)/10000};});}
 function remaining(p,minutes){return clamp((Math.round(p.start*10000)-Math.round(p.rate*10000)*minutes)/10000,MIN_IN_MATCH,100);}
 function at(model,minutes,incidents=[],after=0){return Object.fromEntries(model.map(p=>[p.id,remaining(p,root.FIFOSDiscipline.activeMinutes(incidents,p.id,after,minutes))]));}
 function records(model,minutes,incidents=[],after=0){return model.map(p=>{const n=root.FIFOSDiscipline.activeMinutes(incidents,p.id,after,minutes);return {id:p.id,start:round(p.start),end:round(remaining(p,n)),minutes:n};}).filter(p=>p.minutes>0);}
 function merge(old,model,minutes,incidents=[],after=0){const m=new Map((old||[]).map(p=>[p.id,{...p}]));for(const p of records(model,minutes,incidents,after)){const prior=m.get(p.id);m.set(p.id,prior?{id:p.id,start:prior.start,end:p.end,minutes:prior.minutes+p.minutes}:p);}return [...m.values()];}
 function recover(previous,teams,fixtures,roundNumber){const end=new Map();for(const f of fixtures){if(f.round!==roundNumber)continue;for(const p of [...(f.report?.fitness?.home||[]),...(f.report?.fitness?.away||[])])end.set(p.id,p.end);}
  const next={};for(const t of teams)for(const p of t.players){const n=Math.round(clamp((end.has(p.id)?end.get(p.id):value(previous,p.id))+RECOVERY*(root.FIFOSPlayerTraits?.recovery(p)??1),MIN_START,100));if(n<100)next[p.id]=n;}return next;
 }
 root.FIFOSFitness={RECOVERY,MIN_START,MIN_IN_MATCH,value,factor,label,drain,model,at,records,merge,recover};
})(globalThis);

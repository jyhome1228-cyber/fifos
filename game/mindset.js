"use strict";
(function(root){
 const types=[
  ["야망형","출전 시간에 민감",1,1,1.5],
  ["충성형","감독 신뢰가 쉽게 떨어지지 않음",1,.5,.8],
  ["승부사형","승패에 따라 사기가 크게 변함",1.6,1,1],
  ["성실형","결장해도 만족도가 천천히 하락",.8,1,.5],
  ["리더형","연패에도 사기가 안정적",.5,1,1]
 ];
 function seed(id){
  let n=2166136261;
  for(const ch of id)n=Math.imul(n^ch.charCodeAt(0),16777619);
  return n>>>0;
 }
 const limit=v=>Math.round(Math.min(100,Math.max(0,v)));
 function info(c,p){
  const n=seed(p.id),type=n%types.length,[name,trait]=types[type];
  const saved=c.mindset?.[p.id];
  const morale=limit(saved?.morale??(52+(n>>>5)%34));
  const trust=limit(saved?.trust??(54+(n>>>12)%31));
  const satisfaction=limit(saved?.satisfaction??(50+(n>>>19)%36));
  const issue=c.unrest?.[p.id]?.level||0;
  const effect=Math.max(-4,Math.min(4,Math.round((morale*.45+trust*.25+satisfaction*.30-65)/10)))-[0,0,1,2,3][issue];
  return {name,trait,type,issue,morale,trust,satisfaction,effect,reason:saved?.reason||"시즌 기본 상태"};
 }
 // Transient adjustments only. Cards, training and enhancement retain their original values.
 function matchTeam(c,t){
  if(t.id!==c.clubId)return t;
  return {...t,players:t.players.map(p=>{
   const delta=info(c,p).effect;
   if(!delta)return p;
   const stats={...p.stats};
   for(const k of ["shooting","passing","dribbling","defending","positioning","reflexes","handling","kicking","diving"]){
    if(Number.isFinite(stats[k]))stats[k]=Math.max(1,Math.min(109,stats[k]+delta));
   }
   return {...p,stats};
  })};
 }
 function settle(before,after,f,team,key){
  if(!team||!f?.report||before.mindsetLast===key||before.matchRewards?.[key]||!Number.isInteger(f.homeGoals)||!Number.isInteger(f.awayGoals))return after;
  const side=f.home===before.clubId?"home":f.away===before.clubId?"away":null;
  if(!side)return after;
  const rated=f.report.ratings?.[side],rows=rated?.length?rated:f.report.fitness?.[side];
  if(!rows?.length)return after;
  const minutes=new Map(rows.map(r=>Array.isArray(r)?[r[0],r[2]]:[r.id,r.minutes]));
  const result=f.penaltyWinner?(f.penaltyWinner===before.clubId?1:-1):Math.sign((f.homeGoals-f.awayGoals)*(side==="home"?1:-1));
  const mindset={...before.mindset};
  for(const p of team.players){
   const m=info(before,p),[, ,feeling,loyalty,ambition]=types[m.type];
   const mins=minutes.get(p.id)||0;
   if(!mins&&root.FIFOSDiscipline?.blocked(before.discipline,p.id))continue;
   const regular=team.startingXI.includes(p.id);
   const expectation=regular?65:p.age<=23?20:32;
   const time=mins>=60?5:mins>=expectation?3:mins>=20?1:mins?0:regular?-6:p.age<=23?-2:-3;
   const traits=root.FIFOSPlayerTraits,loss=(amount,key)=>amount<0?amount*(traits?.mood(p,key)??1):amount;
   const change=(v,amount)=>limit(v+amount+(65-v)*.08);
   mindset[p.id]={
    morale:change(m.morale,loss(result*4*feeling+(mins>=60?1:mins?0:-1),"morale")),
    trust:change(m.trust,loss(mins>=60?2:mins?1:(regular?-3:-1)*loyalty,"trust")),
    satisfaction:change(m.satisfaction,loss(time*(time<0?ambition:1),"ambition")),
    reason:(result>0?"승리":result<0?"패배":"무승부")+" · "+(mins?mins+"분 출전":"미출전")
   };
  }
  return {...after,mindset,mindsetLast:key};
 }
 root.FIFOSMindset={info,matchTeam,settle};
})(globalThis);

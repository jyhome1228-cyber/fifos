"use strict";
(function(root){
 const MAX_REMOVALS=2, YELLOW_LIMIT=5;
 const status=(state,id)=>state?.[id]||{}, blocked=(state,id)=>status(state,id).contractExpired===true||(status(state,id).injury||0)>0||(status(state,id).ban||0)>0;
 function label(state,id){const s=status(state,id);return [s.contractExpired?"계약 만료 · 출전 불가":"",s.injury>0?"부상 "+s.injury+"경기":"",s.ban>0?"정지 "+s.ban+"경기":"",s.yellows>0?"경고 "+s.yellows+"/"+YELLOW_LIMIT:""].filter(Boolean).join(" · ")||"출전 가능";}
 function eligible(team,state){return {...team,players:team.players.filter(p=>!blocked(state,p.id))};}
 function plan(team,previous,state,fitness){
  const L=root.FIFOSLineup,t=eligible(team,state),by=new Map(t.players.map(p=>[p.id,p]));
  if(!previous){if(!team.startingXI.some(id=>blocked(state,id)))return L.defaultPlan(t);previous=L.defaultPlan(team);}
  const formation=Object.hasOwn(L.F,previous.formation)?previous.formation:"4-3-3",slots=L.slots(formation),ids=Array(11).fill(null),used=new Set();
  for(let i=0;i<slots.length;i++){const id=previous.ids?.[i];if(!used.has(id)&&L.fit(by.get(id),slots[i].position)){ids[i]=id;used.add(id);}}
  // Preserve all eligible starters; pick a fit replacement only for vacant positions.
  const vacant=slots.map((slot,i)=>({slot,i})).filter(x=>!ids[x.i]).sort((a,b)=>Number(b.slot.position==="GK")-Number(a.slot.position==="GK"));
  for(const {slot,i} of vacant){
   const candidates=t.players.filter(p=>!used.has(p.id)&&L.fit(p,slot.position)).sort((a,b)=>{
    const strength=p=>p.overall*L.fit(p,slot.position)*(fitness&&root.FIFOSFitness?root.FIFOSFitness.factor(root.FIFOSFitness.value(fitness,p.id)):1);
    return strength(b)-strength(a)||a.id.localeCompare(b.id);
   });
   if(!candidates.length)return L.auto(t,formation,null,false,fitness);
   ids[i]=candidates[0].id;used.add(ids[i]);
  }
  const targetBench=Math.min(L.BENCH,previous.bench?.length??L.BENCH);
  const bench=(previous.bench||[]).filter(id=>by.has(id)&&!used.has(id)).slice(0,targetBench);
  for(const p of t.players.slice().sort((a,b)=>b.overall-a.overall||a.id.localeCompare(b.id)))if(bench.length<targetBench&&!used.has(p.id)&&!bench.includes(p.id))bench.push(p.id);
  try{return L.validate(t,{formation,ids,bench,...(previous.roles&&previous.formation===formation?{roles:[...previous.roles]}:{})});}catch{return L.auto(t,formation,null,false,fitness);}
 }
 function restoreAfterMatch(team,before,after){
  const L=root.FIFOSLineup,pending={...(before.injuryReturns||{})},roster=new Map(team.players.map(p=>[p.id,p]));
  let previous;
  try{previous=plan(team,before.lineup,before.discipline,before.fitness);}catch{return after;}
  const slots=L.slots(previous.formation);
  // Record the position of a newly injured starting player, not an injured substitute.
  for(let i=0;i<previous.ids.length;i++){
   const id=previous.ids[i],old=status(before.discipline,id),now=status(after.discipline,id);
   if(!old.injury&&now.injury>0&&!pending[id])pending[id]={formation:previous.formation,index:i,position:slots[i].position};
  }
  let next;
  try{next=plan(team,after.lineup||previous,after.discipline,after.fitness);}catch{return {...after,injuryReturns:pending};}
  const available=eligible(team,after.discipline),positions=L.slots(next.formation);
  for(const [id,spot] of Object.entries(pending)){
   if(!roster.has(id)){delete pending[id];continue;}
   if(blocked(after.discipline,id))continue;
   if(next.ids.includes(id)){delete pending[id];continue;}
   const p=roster.get(id),index=spot.formation===next.formation&&positions[spot.index]?.position===spot.position?spot.index:positions.findIndex(s=>s.position===spot.position);
   if(index<0||!L.fit(p,positions[index].position)){delete pending[id];continue;}
   try{next=L.assign(available,next,index,id);delete pending[id];}catch{/* keep pending until a legal line-up is available */}
  }
  return {...after,lineup:next,injuryReturns:pending};
 }
 function removed(events,id,minute){return (events||[]).some(e=>e.playerId===id&&e.minute<=minute&&(e.type==="red"||e.type==="injury"));}
 function activeMinutes(events,id,after,minutes){const e=(events||[]).find(e=>e.playerId===id&&(e.type==="red"||e.type==="injury"));return e?Math.max(0,Math.min(minutes,e.minute-after)):minutes;}
 // One called foul can carry one disciplinary outcome. Injury is physical, independent of referee.
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 function tendencies(policy){
  const v=k=>Number.isFinite(policy?.[k])?clamp(policy[k],0,100):50;
  return {strictness:v("strictness"),warning:v("warning"),foul:v("foul")};
 }
 function counts(events,side){
  const list=(events||[]).filter(e=>e.side===side);
  return {fouls:list.filter(e=>e.foul===true||e.type==="foul").length,yellow:list.filter(e=>e.type==="yellow"||e.type==="red"&&e.reason==="second-yellow").length,red:list.filter(e=>e.type==="red").length};
 }
 function incidents(team,model,detail,tactic,seed,side,after,prior=[],policy=null,injuryOnly=false){
  const F=root.FIFOSFitness,events=prior.slice(),players=team.startingXI.map(id=>team.players.find(p=>p.id===id)).filter(p=>p&&p.position!=="GK"&&p.role!=="GK"),traits=tendencies(policy);
  const strict=.72+traits.strictness*.0056,call=.70+traits.foul*.006,card=.62+traits.warning*.0076;
  const pressure=detail.pressing==="high"?1.20:detail.pressing==="low"?.82:1,approach=tactic==="attacking"?1.06:tactic==="defensive"?.98:1;
  for(let minute=after+1;minute<=90;minute++){
   const active=players.filter(p=>!removed(events,p.id,minute-1));if(!active.length)break;
   const rng=root.FIFOSMatch.rng(seed+"|discipline|"+side+"|"+minute),roll=rng(),pool=active.filter(p=>!events.some(e=>e.playerId===p.id&&e.type==="yellow")||rng()<.25),choices=pool.length?pool:active,p=choices[Math.floor(rng()*choices.length)],f=F.value(F.at(model,minute-after-1,events,after),p.id),canRemove=events.filter(e=>e.type==="red"||e.type==="injury").length<MAX_REMOVALS;
   const base={minute,side,playerId:p.id,playerName:p.nameKo||p.name};
   // Separate stream: stricter officiating does not independently generate more injuries.
   const injuryRng=root.FIFOSMatch.rng(seed+"|physical-injury|"+side+"|"+minute);
   if(canRemove&&injuryRng()<.0012*(f<55?1.8:f<65?1.4:1)*pressure*(detail.tempo==="fast"?1.12:1)*(root.FIFOSPlayerTraits?.injury(p)??1)){const r=injuryRng();events.push({...base,type:"injury",games:r<.76?1:r<.97?2:4});continue;}
   if(injuryOnly)continue;
   const chance=clamp(.125*pressure*approach*strict*call*(f<65?1.12:1)*(root.FIFOSPlayerTraits?.foul(p)??1),.045,.26);
   if(roll>=chance)continue;
   const called={...base,foul:true},severityRng=root.FIFOSMatch.rng(seed+"|foul-severity|"+side+"|"+minute),severity=severityRng(),booked=events.some(e=>e.playerId===p.id&&e.type==="yellow");
   // A straight red is rare and a second yellow always removes the player.
   const direct=clamp(.0024*strict*card,.001,.007),yellow=clamp(.157*strict*card*(root.FIFOSPlayerTraits?.foul(p)??1),.07,.31);
   if(canRemove&&severity<direct)events.push({...called,type:"red",reason:"direct",games:2});
   else if(severity<direct+yellow&&!booked)events.push({...called,type:"yellow"});
   else if(severity<direct+yellow&&booked&&canRemove)events.push({...called,type:"red",reason:"second-yellow",games:1});
   else events.push({...called,type:"foul"});
  }return events;
 }
 function diagnosis(e){
  const types=e.games>=4?["무릎 인대 손상","햄스트링 파열"]:e.games>=2?["발목 염좌","허벅지 근육 손상"]:["종아리 타박상","허벅지 타박상"];
  return types[e.minute%2]||types[0];
 }
 function medical(s){
  if(!s?.injury)return s?.returned?"재활 완료":"";
  const phase=s.injury===1?"복귀 훈련":s.injury===s.duration?"치료 중":"재활 중";
  return (s.diagnosis||"부상")+" · "+phase+" · "+s.injury+"경기 결장";
 }
 // Cup matches advance only the participating squad's injury clock.
 function cupRecovery(previous,team,fixture){
  const next={...previous},ids=new Set(team.players.map(p=>p.id));
  const events=(fixture.report?.incidents||[]).filter(e=>e.type==="injury"&&ids.has(e.playerId));
  const recovered=recover(previous,[team],[{round:1,report:{incidents:events}}],1);
  for(const id of ids){
   const old=status(previous,id),n={...recovered[id],ban:old.ban||0,yellows:old.yellows||0};
   if(n.contractExpired||n.injury||n.returned||n.ban||n.yellows)next[id]=n;else delete next[id];
  }
  return next;
 }
 function recover(previous,teams,fixtures,round){const next={};for(const t of teams)for(const p of t.players){const s=status(previous,p.id),n={injury:Math.max(0,(s.injury||0)-1),ban:Math.max(0,(s.ban||0)-1),yellows:s.yellows||0,...(s.contractExpired?{contractExpired:true}:{})};if(s.injury){
   n.duration=s.duration||s.injury;n.diagnosis=s.diagnosis||"부상";
   if(!n.injury)n.returned=true;
  }
  if(n.contractExpired||n.returned||n.injury||n.ban||n.yellows)next[p.id]=n;}
 for(const f of fixtures.filter(f=>f.round===round))for(const e of f.report?.incidents||[]){if(e.type==="foul")continue;const n=next[e.playerId]||{injury:0,ban:0,yellows:0};if(e.type==="injury"&&e.games>=n.injury)Object.assign(n,{injury:e.games,duration:e.games,diagnosis:diagnosis(e),returned:false});if(e.type==="red")n.ban=Math.max(n.ban,e.games);if(e.type==="yellow"){n.yellows++;if(n.yellows>=YELLOW_LIMIT){n.yellows=0;n.ban=Math.max(n.ban,1);}}next[e.playerId]=n;}return next;}
 root.FIFOSDiscipline={YELLOW_LIMIT,MAX_REMOVALS,blocked,label,eligible,plan,restoreAfterMatch,removed,activeMinutes,incidents,counts,tendencies,diagnosis,medical,cupRecovery,recover};
})(globalThis);

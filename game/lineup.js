"use strict";
(function(root){
 const F={
 "4-3-3":[["GK"],["LB","CB","CB","RB"],["CM","CDM","CM"],["LW","ST","RW"]],
 "4-4-2":[["GK"],["LB","CB","CB","RB"],["LM","CM","CM","RM"],["ST","ST"]],
 "4-2-3-1":[["GK"],["LB","CB","CB","RB"],["CDM","CDM"],["LW","CAM","RW"],["ST"]],
 "3-5-2":[["GK"],["CB","CB","CB"],["LM","CM","CDM","CM","RM"],["ST","ST"]],
 "5-3-2":[["GK"],["LB","CB","CB","CB","RB"],["CM","CDM","CM"],["ST","ST"]],
 "3-4-3":[["GK"],["CB","CB","CB"],["LM","CM","CM","RM"],["LW","ST","RW"]],
 "4-1-2-3":[["GK"],["LB","CB","CB","RB"],["CDM"],["CM","CM"],["LW","ST","RW"]],
 "4-2-1-3":[["GK"],["LB","CB","CB","RB"],["CDM","CDM"],["CAM"],["LW","ST","RW"]],
 "4-1-4-1":[["GK"],["LB","CB","CB","RB"],["CDM"],["LM","CM","CM","RM"],["ST"]],
 "4-1-2-1-2":[["GK"],["LB","CB","CB","RB"],["CDM"],["CM","CM"],["CAM"],["ST","ST"]],
 "4-2-2-2":[["GK"],["LB","CB","CB","RB"],["CDM","CDM"],["CAM","CAM"],["ST","ST"]],
 "4-4-1-1":[["GK"],["LB","CB","CB","RB"],["LM","CM","CM","RM"],["CF"],["ST"]],
 "4-5-1":[["GK"],["LB","CB","CB","RB"],["LM","CM","CDM","CM","RM"],["ST"]],
 "3-4-1-2":[["GK"],["CB","CB","CB"],["LM","CM","CM","RM"],["CAM"],["ST","ST"]],
 "3-4-2-1":[["GK"],["CB","CB","CB"],["LM","CM","CM","RM"],["CAM","CAM"],["ST"]],
 "5-4-1":[["GK"],["LWB","CB","CB","CB","RWB"],["LM","CM","CM","RM"],["ST"]],
 "5-2-3":[["GK"],["LWB","CB","CB","CB","RWB"],["CM","CM"],["LW","ST","RW"]],
 "5-2-1-2":[["GK"],["LWB","CB","CB","CB","RWB"],["CM","CM"],["CAM"],["ST","ST"]]
 };
 const BENCH=7;
 const WIDE=new Set(["LW","RW","LM","RM"]),WIDE_BACK=new Set(["LB","RB","LWB","RWB"]);
 const LEGACY=new Set(["4-3-3","4-4-2","4-2-3-1","3-5-2","5-3-2","3-4-3"]);
 const lines=[["CB","SW","LB","RB","LWB","RWB"],["CDM","DM","CM","CAM","AM","LM","RM"],["ST","CF","LF","RF","LW","RW"]];
 const near=[["LB","LWB","LM"],["RB","RWB","RM"],["LM","LW"],["RM","RW"],["CB","CDM","DM"],["CAM","AM","CF","ST"],["CM","CDM","DM","CAM","AM"]];
 // Role instructions belong to the tactical slot, not the player's permanent position.
 const ROLES={
 GK:{normal:["일반 골키퍼","골문 방어 중심"],sweep:["전진형 골키퍼","전진 수비와 빌드업 지원"]},
 CB:{normal:["중앙 수비수","수비 안정 유지"],build:["빌드업 수비수","후방 패스 전개 강화"]},
 LB:{normal:["수비형 풀백","측면 수비 안정"],overlap:["공격형 풀백","측면 공격 가담, 수비 공간 증가"]},
 RB:{normal:["수비형 풀백","측면 수비 안정"],overlap:["공격형 풀백","측면 공격 가담, 수비 공간 증가"]},
 CDM:{normal:["수비형 미드필더","중앙 수비 보호"],deep:["후방 플레이메이커","후방 연계와 점유율 강화"]},
 CM:{normal:["중앙 미드필더","공수 연결"],box:["박스 투 박스","공격 가담과 활동량, 후반 부담"],play:["플레이메이커","패스 전개와 기회 창출"]},
 CAM:{normal:["공격형 미드필더","공격 연결"],play:["플레이메이커","패스 전개와 기회 창출"]},
 LW:{normal:["윙어","측면 공격"],inside:["인사이드 포워드","중앙 침투 및 슈팅 증가"]},
 RW:{normal:["윙어","측면 공격"],inside:["인사이드 포워드","중앙 침투 및 슈팅 증가"]},
 LM:{normal:["측면 미드필더","측면 공수 연결"],overlap:["공격형 측면 미드필더","측면 공격 지원"]},
 RM:{normal:["측면 미드필더","측면 공수 연결"],overlap:["공격형 측면 미드필더","측면 공격 지원"]},
 ST:{normal:["골잡이","득점 집중"],target:["타깃형 공격수","몸싸움 및 득점 기회 지원"],link:["연계형 공격수","중앙 연계와 동료 득점 기회 지원"]}
 };
 const roleOptions=position=>ROLES[position]||ROLES[({LWB:"LB",RWB:"RB",CF:"ST"})[position]]||{normal:["기본 역할","균형 잡힌 플레이"]};
 const roleAt=(plan,i)=>plan.roles?.[i]||"normal";
 const keeper=p=>p.position==="GK"||p.role==="GK";
 function slots(formation){if(!Object.hasOwn(F,formation))throw Error("알 수 없는 포메이션입니다.");return F[formation].flatMap((row,r)=>row.map((position,i)=>({id:r+"-"+i,position,row:r,index:i})));}
 function pitchSlot(formation,slot){
  const shape=F[formation],r=slot.row,n=shape[r].length;
  const depth=r===0?4.5:22+(r-1)*52/Math.max(1,shape.length-2);
  if(LEGACY.has(formation))return {depth,lane:n===1?34:8+slot.index*52/(n-1),roleRow:r};
  const flank=WIDE.has(slot.position)||WIDE_BACK.has(slot.position),wideRow=shape[r].some(p=>WIDE.has(p)||WIDE_BACK.has(p));
  const span=wideRow?52:n===2?21:n===3?30:38;
  const lane=n===1?34:34-span/2+slot.index*span/(n-1);
  const roleRow=slot.position==="GK"?0:lines[0].includes(slot.position)?1:/^(ST|CF|LW|RW|CAM)$/.test(slot.position)?3:2;
  return {depth,lane:flank?(slot.position[0]==="L"?8:60):lane,roleRow};
 }
 function fit(p,position){if(!p||typeof position!=="string")return 0;if(keeper(p)||position==="GK")return keeper(p)&&position==="GK"?1:0;if(p.position===position)return 1;
 // Adjacent wide roles and mirrored flanks are tactically interchangeable.
 // A tiny soft factor keeps the natural role preferred in automatic selection
 // without losing a displayed OVR/stat point on ordinary players.
 const fromSide=p.position?.[0],toSide=position[0];
 if(WIDE.has(p.position)&&WIDE.has(position))return fromSide===toSide?.998:p.position.slice(1)===position.slice(1)?.997:.995;
 if(WIDE_BACK.has(p.position)&&WIDE_BACK.has(position))return fromSide===toSide?.998:p.position.slice(1)===position.slice(1)?.997:.995;
 if(Array.isArray(p.secondaryPositions)&&p.secondaryPositions.includes(position))return .99;const from=lines.findIndex(g=>g.includes(p.position)),to=lines.findIndex(g=>g.includes(position));if(from<0||to<0)return .95;if(from===to||near.some(g=>g.includes(p.position)&&g.includes(position)))return .98;if(Math.abs(from-to)===1)return .95;return .84;}
 function fitLabel(n){return n===1?"주 포지션":n>=.995?"측면 호환":n===.99?"보조 포지션":n===.98?"유사 포지션":n===.95?"전환 가능":n>0?"포지션 부적합":"배치 불가";}
 const ovr=p=>Number.isFinite(p.overall)?Math.max(1,Math.min(109,p.overall)):50;
 function optimal(players,ss,fitness){if(players.length<ss.length)throw Error("선수단 인원이 부족합니다.");const full=(1<<ss.length)-1,dp=new Float64Array(full+1),paths=Array(full+1);dp.fill(-Infinity);dp[0]=0;
 for(const p of players){for(let mask=full;mask>=0;mask--){if(!Number.isFinite(dp[mask]))continue;for(let i=0;i<ss.length;i++){if(mask&(1<<i))continue;const f=fit(p,ss[i].position);if(!f)continue;const next=mask|(1<<i),score=dp[mask]+ovr(p)*f*(fitness?root.FIFOSFitness.factor(root.FIFOSFitness.value(fitness,p.id)):1);if(score>dp[next]+1e-8){dp[next]=score;paths[next]={prev:paths[mask],i,id:p.id};}}}}
 if(!Number.isFinite(dp[full]))throw Error("골키퍼와 필드 선수 구성이 부족합니다.");const ids=Array(ss.length);for(let node=paths[full];node;node=node.prev)ids[node.i]=node.id;return ids;}
 function fillBench(team,ids,preferred=[]){const available=team.players.filter(p=>!ids.includes(p.id)),b=[];for(const id of preferred)if(available.some(p=>p.id===id)&&!b.includes(id)&&b.length<BENCH)b.push(id);const reserveKeeper=available.find(p=>keeper(p));if(reserveKeeper&&!b.some(id=>keeper(available.find(p=>p.id===id)))&&b.length<BENCH)b.push(reserveKeeper.id);for(const p of available.slice().sort((a,b)=>ovr(b)-ovr(a)||a.id.localeCompare(b.id)))if(!b.includes(p.id)&&b.length<BENCH)b.push(p.id);return b;}
 function validate(team,plan){if(!plan||!Object.hasOwn(F,plan.formation)||!Array.isArray(plan.ids)||plan.ids.length!==11||new Set(plan.ids).size!==11||!Array.isArray(plan.bench)||plan.bench.length>BENCH||new Set(plan.bench).size!==plan.bench.length)throw Error("선발 및 후보 구성 오류");const ss=slots(plan.formation),by=new Map(team.players.map(p=>[p.id,p]));if(plan.ids.some((id,i)=>!fit(by.get(id),ss[i].position))||plan.bench.some(id=>!by.has(id)||plan.ids.includes(id)))throw Error("선수 배치가 유효하지 않습니다.");if(plan.roles!==undefined&&(!Array.isArray(plan.roles)||plan.roles.length!==ss.length||plan.roles.some((r,i)=>typeof r!=="string"||!Object.hasOwn(roleOptions(ss[i].position),r))))throw Error("선수 역할 구성 오류");return plan;}
 function setRole(team,plan,index,role){validate(team,plan);const ss=slots(plan.formation);if(!Number.isInteger(index)||!ss[index]||!Object.hasOwn(roleOptions(ss[index].position),role))throw Error("선택할 수 없는 역할입니다.");if(roleAt(plan,index)===role)return plan;const roles=ss.map((_,i)=>roleAt(plan,i));roles[index]=role;return validate(team,{...plan,roles});}
 function defaultPlan(team){const formation=Object.hasOwn(F,team.formation)?team.formation:"4-3-3",selected=(team.startingXI||[]).map(id=>team.players.find(p=>p.id===id)).filter(Boolean),ids=optimal(selected.length===11&&new Set(selected.map(p=>p.id)).size===11?selected:team.players,slots(formation));return validate(team,{formation,ids,bench:fillBench(team,ids)});}
 function auto(team,formation,previous,retain=false,fitness){const old=previous?validate(team,previous):null,players=retain&&old?old.ids.map(id=>team.players.find(p=>p.id===id)):team.players,ids=optimal(players,slots(formation),fitness);return validate(team,{formation,ids,bench:fillBench(team,ids,old?.bench),...(old?.formation===formation&&old.roles?{roles:[...old.roles]}:{})});}
 function assign(team,plan,index,id){validate(team,plan);const ss=slots(plan.formation),p=team.players.find(x=>x.id===id);if(!Number.isInteger(index)||index<0||index>=ss.length||!fit(p,ss[index].position))throw Error("이 포지션에는 배치할 수 없습니다.");const ids=[...plan.ids],old=ids[index],other=ids.indexOf(id);if(other===index)return plan;if(other>=0){if(!fit(team.players.find(x=>x.id===old),ss[other].position))throw Error("두 선수의 포지션 교환이 불가능합니다.");ids[other]=old;}ids[index]=id;const bench=plan.bench.map(x=>x===id?old:x);return validate(team,{...plan,ids,bench});}
 function toggleBench(team,plan,id){validate(team,plan);if(plan.ids.includes(id)||!team.players.some(p=>p.id===id))throw Error("선발 선수는 후보에 중복 등록할 수 없습니다.");const b=plan.bench.includes(id)?plan.bench.filter(x=>x!==id):[...plan.bench,id];if(b.length>BENCH)throw Error("후보는 최대 7명까지 등록할 수 있습니다.");return validate(team,{...plan,bench:b});}
 // Shared roster editor: choose exactly one destination without duplicating or losing a player.
 function move(team,plan,id,target){
  validate(team,plan);const p=team.players.find(x=>x.id===id);if(!p)throw Error("출전 가능한 선수를 선택하세요.");if(typeof target!=="string")throw Error("배치할 위치를 선택하세요.");
  const from=plan.ids.indexOf(id),benchIndex=plan.bench.indexOf(id);
  if(/^start:\d+$/.test(target))return assign(team,plan,Number(target.slice(6)),id);
  // A starter leaving the XI must have a compatible replacement; the selected
  // player moves to the intended group rather than being silently swapped back.
  const demotion=/^(reserve|bench):replace:(.+)$/.exec(target);
  if(demotion){
   if(from<0)throw Error("선발 선수만 교체할 수 있습니다.");
   const [,group,replacement]=demotion,sub=team.players.find(x=>x.id===replacement),position=slots(plan.formation)[from].position;
   if(!sub||plan.ids.includes(replacement)||!fit(sub,position))throw Error("해당 포지션에 들어갈 수 있는 교체 선수를 선택하세요.");
   const ids=[...plan.ids],bench=plan.bench.filter(x=>x!==replacement);ids[from]=replacement;
   if(group==="bench"){if(bench.length>=BENCH)throw Error("후보 명단이 가득 찼습니다.");bench.push(id);}
   return validate(team,{...plan,ids,bench});
  }
  if(target==="reserve"){if(benchIndex<0)throw Error("후보 선수만 예비로 이동할 수 있습니다.");return toggleBench(team,plan,id);}
  if(target==="bench:add"){if(benchIndex>=0||from>=0)throw Error("예비 선수만 후보에 추가할 수 있습니다.");return toggleBench(team,plan,id);}
  if(target.startsWith("bench:")){
   const dest=target.slice(6),i=plan.bench.indexOf(dest);if(i<0)throw Error("교환할 후보 선수를 선택하세요.");
   if(dest===id)return plan;
   if(from>=0)return assign(team,plan,from,dest);
   const bench=[...plan.bench];bench[i]=id;if(benchIndex>=0)bench[benchIndex]=dest;return validate(team,{...plan,bench});
  }
  throw Error("배치할 위치를 선택하세요.");
 }
 function destinations(team,plan,id){
  validate(team,plan);const p=team.players.find(x=>x.id===id);if(!p)return [];
  const by=new Map(team.players.map(x=>[x.id,x])),ss=slots(plan.formation),from=plan.ids.indexOf(id),bi=plan.bench.indexOf(id),out=[];
  for(let i=0;i<ss.length;i++){if(i!==from&&fit(p,ss[i].position)>0&&(from<0||fit(by.get(plan.ids[i]),ss[from].position)>0))out.push({value:"start:"+i,kind:"start",position:ss[i].position,player:by.get(plan.ids[i]),fit:fit(p,ss[i].position)});}
  for(const other of plan.bench){if(other!==id&&(from<0||fit(by.get(other),ss[from].position)>0))out.push({value:"bench:"+other,kind:"bench",player:by.get(other)});}
  if(from<0&&bi<0&&plan.bench.length<BENCH)out.push({value:"bench:add",kind:"add"});
  if(bi>=0)out.push({value:"reserve",kind:"reserve"});
  return out;
 }
 // Group-specific choices power the three roster buttons and list every legal
 // target, sorted by role fit rather than choosing a player behind the user's back.
 function groupOptions(team,plan,id,group){
  validate(team,plan);const p=team.players.find(x=>x.id===id);if(!p)return [];
  const from=plan.ids.indexOf(id),bi=plan.bench.indexOf(id),current=from>=0?"start":bi>=0?"bench":"reserve";
  if(current===group)return [];
  const routes=destinations(team,plan,id);
  if(group==="start")return routes.filter(d=>d.kind==="start").sort((a,b)=>b.fit-a.fit||a.player.overall-b.player.overall||a.value.localeCompare(b.value));
  if(group==="bench"){
   const direct=routes.find(d=>d.kind==="add");if(direct)return [direct];
   const swap=routes.filter(d=>d.kind==="bench").sort((a,b)=>Number(b.player.position===p.position)-Number(a.player.position===p.position)||a.player.overall-b.player.overall);
   if(from>=0&&plan.bench.length<BENCH){const position=slots(plan.formation)[from].position;
    return [...team.players.filter(x=>!plan.ids.includes(x.id)&&!plan.bench.includes(x.id)&&fit(x,position)>0).map(x=>({value:"bench:replace:"+x.id,kind:"replace",position,player:x,fit:fit(x,position)})).sort((a,b)=>b.fit-a.fit||b.player.overall-a.player.overall),...swap];}
   return swap;
  }
  if(group==="reserve"){
   if(bi>=0)return [{value:"reserve",kind:"reserve"}];
   if(from>=0){const position=slots(plan.formation)[from].position;return team.players.filter(x=>!plan.ids.includes(x.id)&&fit(x,position)>0).map(x=>({value:"reserve:replace:"+x.id,kind:"replace",position,player:x,fit:fit(x,position)})).sort((a,b)=>b.fit-a.fit||b.player.overall-a.player.overall);}
  }
  return [];
 }
 function metrics(team,plan){validate(team,plan);const ss=slots(plan.formation),players=plan.ids.map(id=>team.players.find(p=>p.id===id));return {raw:Math.round(players.reduce((s,p)=>s+ovr(p),0)/11*10)/10,effective:Math.round(players.reduce((s,p,i)=>s+ovr(p)*fit(p,ss[i].position),0)/11*10)/10,poor:players.filter((p,i)=>fit(p,ss[i].position)<.9).length};}
 function apply(team,plan){validate(team,plan);const ss=slots(plan.formation),mapped=new Map(plan.ids.map((id,i)=>[id,{position:ss[i].position,tacticalRole:roleAt(plan,i)}]));return {...team,formation:plan.formation,startingXI:[...plan.ids],matchBench:[...plan.bench],players:team.players.map(p=>{if(!mapped.has(p.id))return p;const {position,tacticalRole}=mapped.get(p.id),factor=fit(p,position);return {...p,naturalPosition:p.position,position,tacticalRole,positionFit:factor,overall:Math.max(1,Math.round(ovr(p)*factor)),stats:Object.fromEntries(Object.entries(p.stats||{}).map(([k,v])=>[k,Number.isFinite(v)?Math.max(1,p.storyTraitProjected!=null&&p.storyTraitProjected===root.FIFOSPlayerTraits?.VERSION?Math.round(v*factor*10)/10:Math.round(v*factor)):v]))};})};}
 root.FIFOSLineup={F,BENCH,pitchSlot,ROLES,roleOptions,roleAt,setRole,slots,fit,fitLabel,fillBench,defaultPlan,auto,assign,toggleBench,move,destinations,groupOptions,validate,metrics,apply};
})(globalThis);

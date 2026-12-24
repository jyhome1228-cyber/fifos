"use strict";
(function(root){
 const F={
 "4-3-3":[["GK"],["LB","CB","CB","RB"],["CM","CDM","CM"],["LW","ST","RW"]],
 "4-4-2":[["GK"],["LB","CB","CB","RB"],["LM","CM","CM","RM"],["ST","ST"]],
 "4-2-3-1":[["GK"],["LB","CB","CB","RB"],["CDM","CDM"],["LW","CAM","RW"],["ST"]],
 "3-5-2":[["GK"],["CB","CB","CB"],["LM","CM","CDM","CM","RM"],["ST","ST"]],
 "5-3-2":[["GK"],["LB","CB","CB","CB","RB"],["CM","CDM","CM"],["ST","ST"]],
 "3-4-3":[["GK"],["CB","CB","CB"],["LM","CM","CM","RM"],["LW","ST","RW"]]
 };
 const BENCH=7;
 const families=[["CB","SW"],["LB","LWB","LM","LW"],["RB","RWB","RM","RW"],["CDM","DM","CM","CAM","AM"],["ST","CF","LF","RF"]];
 const keeper=p=>p.position==="GK"||p.role==="GK";
 function slots(formation){if(!Object.hasOwn(F,formation))throw Error("알 수 없는 포메이션입니다.");return F[formation].flatMap((row,r)=>row.map((position,i)=>({id:r+"-"+i,position,row:r,index:i})));}
 function fit(p,position){if(!p||typeof position!=="string")return 0;if(keeper(p)||position==="GK")return keeper(p)&&position==="GK"?1:0;if(p.position===position)return 1;if(Array.isArray(p.secondaryPositions)&&p.secondaryPositions.includes(position))return .97;if(families.some(g=>g.includes(p.position)&&g.includes(position)))return .9;return .76;}
 function fitLabel(n){return n===1?"주 포지션":n===.97?"보조 포지션":n===.9?"유사 포지션":n>0?"포지션 부적합":"배치 불가";}
 const ovr=p=>Number.isFinite(p.overall)?Math.max(1,Math.min(99,p.overall)):50;
 function optimal(players,ss){if(players.length<ss.length)throw Error("선수단 인원이 부족합니다.");const full=(1<<ss.length)-1,dp=new Float64Array(full+1),paths=Array(full+1);dp.fill(-Infinity);dp[0]=0;
 for(const p of players){for(let mask=full;mask>=0;mask--){if(!Number.isFinite(dp[mask]))continue;for(let i=0;i<ss.length;i++){if(mask&(1<<i))continue;const f=fit(p,ss[i].position);if(!f)continue;const next=mask|(1<<i),score=dp[mask]+ovr(p)*f;if(score>dp[next]+1e-8){dp[next]=score;paths[next]={prev:paths[mask],i,id:p.id};}}}}
 if(!Number.isFinite(dp[full]))throw Error("골키퍼와 필드 선수 구성이 부족합니다.");const ids=Array(ss.length);for(let node=paths[full];node;node=node.prev)ids[node.i]=node.id;return ids;}
 function fillBench(team,ids,preferred=[]){const available=team.players.filter(p=>!ids.includes(p.id)),b=[];for(const id of preferred)if(available.some(p=>p.id===id)&&!b.includes(id)&&b.length<BENCH)b.push(id);const reserveKeeper=available.find(p=>keeper(p));if(reserveKeeper&&!b.some(id=>keeper(available.find(p=>p.id===id)))&&b.length<BENCH)b.push(reserveKeeper.id);for(const p of available.slice().sort((a,b)=>ovr(b)-ovr(a)||a.id.localeCompare(b.id)))if(!b.includes(p.id)&&b.length<BENCH)b.push(p.id);return b;}
 function validate(team,plan){if(!plan||!Object.hasOwn(F,plan.formation)||!Array.isArray(plan.ids)||plan.ids.length!==11||new Set(plan.ids).size!==11||!Array.isArray(plan.bench)||plan.bench.length>BENCH||new Set(plan.bench).size!==plan.bench.length)throw Error("선발 및 후보 구성 오류");const ss=slots(plan.formation),by=new Map(team.players.map(p=>[p.id,p]));if(plan.ids.some((id,i)=>!fit(by.get(id),ss[i].position))||plan.bench.some(id=>!by.has(id)||plan.ids.includes(id)))throw Error("선수 배치가 유효하지 않습니다.");return plan;}
 function defaultPlan(team){const formation=Object.hasOwn(F,team.formation)?team.formation:"4-3-3",selected=(team.startingXI||[]).map(id=>team.players.find(p=>p.id===id)).filter(Boolean),ids=optimal(selected.length===11&&new Set(selected.map(p=>p.id)).size===11?selected:team.players,slots(formation));return validate(team,{formation,ids,bench:fillBench(team,ids)});}
 function auto(team,formation,previous,retain=false){const old=previous?validate(team,previous):null,players=retain&&old?old.ids.map(id=>team.players.find(p=>p.id===id)):team.players,ids=optimal(players,slots(formation));return validate(team,{formation,ids,bench:fillBench(team,ids,old?.bench)});}
 function assign(team,plan,index,id){validate(team,plan);const ss=slots(plan.formation),p=team.players.find(x=>x.id===id);if(!Number.isInteger(index)||index<0||index>=ss.length||!fit(p,ss[index].position))throw Error("이 포지션에는 배치할 수 없습니다.");const ids=[...plan.ids],old=ids[index],other=ids.indexOf(id);if(other===index)return plan;if(other>=0){if(!fit(team.players.find(x=>x.id===old),ss[other].position))throw Error("두 선수의 포지션 교환이 불가능합니다.");ids[other]=old;}ids[index]=id;const bench=plan.bench.map(x=>x===id?old:x);return validate(team,{formation:plan.formation,ids,bench});}
 function toggleBench(team,plan,id){validate(team,plan);if(plan.ids.includes(id)||!team.players.some(p=>p.id===id))throw Error("선발 선수는 후보에 중복 등록할 수 없습니다.");const b=plan.bench.includes(id)?plan.bench.filter(x=>x!==id):[...plan.bench,id];if(b.length>BENCH)throw Error("후보는 최대 7명까지 등록할 수 있습니다.");return validate(team,{...plan,bench:b});}
 function metrics(team,plan){validate(team,plan);const ss=slots(plan.formation),players=plan.ids.map(id=>team.players.find(p=>p.id===id));return {raw:Math.round(players.reduce((s,p)=>s+ovr(p),0)/11*10)/10,effective:Math.round(players.reduce((s,p,i)=>s+ovr(p)*fit(p,ss[i].position),0)/11*10)/10,poor:players.filter((p,i)=>fit(p,ss[i].position)<.9).length};}
 function apply(team,plan){validate(team,plan);const ss=slots(plan.formation),mapped=new Map(plan.ids.map((id,i)=>[id,ss[i].position]));return {...team,formation:plan.formation,startingXI:[...plan.ids],matchBench:[...plan.bench],players:team.players.map(p=>{if(!mapped.has(p.id))return p;const position=mapped.get(p.id),factor=fit(p,position);return {...p,naturalPosition:p.position,position,positionFit:factor,overall:Math.max(1,Math.round(ovr(p)*factor)),stats:Object.fromEntries(Object.entries(p.stats||{}).map(([k,v])=>[k,Number.isFinite(v)?Math.max(1,Math.round(v*factor)):v]))};})};}
 root.FIFOSLineup={F,BENCH,slots,fit,fitLabel,defaultPlan,auto,assign,toggleBench,validate,metrics,apply};
})(globalThis);

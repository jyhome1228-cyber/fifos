"use strict";
(function(root){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),year=s=>Number(String(s).slice(0,4))||2026;
 const hash=s=>{let h=2166136261;for(const ch of String(s))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;};
 const read=c=>({version:1,anchor:year(c?.season),intakes:{},promoted:[],agents:{},leaders:{},receipts:{},aiBudget:{},...c?.careerDevelopment});
 const write=(c,d)=>({...c,careerDevelopment:d});
 const peaks={GK:[29,33],CB:[28,31],FB:[25,28],MID:[26,30],ATT:[25,28]};
 const group=p=>p.position==="GK"?"GK":p.position==="CB"?"CB":/^(LB|RB|LWB|RWB)$/.test(p.position)?"FB":/^(CM|CDM|CAM|DM|AM)$/.test(p.position)?"MID":"ATT";
 function peak(p){const [a,b]=peaks[group(p)],offset=hash(p.id+"peak")%3-1;return [a+offset,b+offset];}
 function ageOffset(p,age){const [first,last]=peak(p),base=Number(age)||25;
  // Early development is earned via minutes and training. Ageing adds a small
  // mature-season physical/technical change, never erases existing allocations.
  return base>last?-(base-last)*.8-Math.max(0,base-last-3)*.45:base<first?-(first-base)*.30:0;
 }
 function project(c,p){if(!c?.careerDevelopment||!p||p.specialOrigin==="pack"||p.collection)return p;
  const y=year(c.season),d=read(c),last=p.lifecycleYear??d.anchor,years=Math.max(0,y-last);if(!years)return p;
  const age=Number(p.age)||25,nextAge=age+years,shift=Math.round(ageOffset(p,nextAge))-Math.round(ageOffset(p,age)),phys=nextAge>peak(p)[1]?Math.round(Math.max(0,nextAge-peak(p)[1])-Math.max(0,age-peak(p)[1])):0;
  const adjust=stats=>Object.fromEntries(Object.entries(stats||{}).map(([k,v])=>[k,Number.isFinite(v)?clamp(v+shift-(["pace","stamina","physical","reflexes"].includes(k)?phys:0)+(["leadership","positioning"].includes(k)&&shift<0?Math.min(1,-shift):0),1,109):v]));
  return {...p,age:nextAge,overall:clamp(p.overall+shift,1,109),stats:adjust(p.stats),...(p.growthBaseStats?{growthBaseStats:adjust(p.growthBaseStats),growthBaseOverall:clamp(p.growthBaseOverall+shift,1,109)}:{}),...(p.baseStats?{baseStats:adjust(p.baseStats),baseOverall:clamp(p.baseOverall+shift,1,109)}:{}),lifecycleYear:y};
 }
 // Forecast only the additional development PT path. Do not predict
 // star upgrades, arbitrary fixed OVR gains, or force a player's future.
 // Use recent league reports (including zero-minute matches) when available.
 function curve(c,p){
  const [first,last]=peak(p),age=Number(p.age)||25,ageState=age<first?"성장기":age<=last?"전성기":"노쇠기";
  const D=root.FIFOSDevelopment,G=root.FIFOSGrowth,target=D?.potential(p)??p.overall;
  const trained=G?.overallProgress(p,c.growth?.allocations?.[p.id]||{}),base=trained?.overall??p.overall,count=Math.max(1,trained?.count||Object.keys(p.stats||{}).length);
  const schedule=(c.fixtures||[]).filter(f=>f.home===c.clubId||f.away===c.clubId),seasonGames=schedule.length>=18&&schedule.length<=46?schedule.length:34;
  const sample=[];
  for(const f of schedule.filter(f=>Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals)&&f.report).slice(-8)){
   const side=f.home===c.clubId?"home":"away",rated=f.report.ratings?.[side],fit=f.report.fitness?.[side];
   const rows=Array.isArray(rated)&&rated.length?rated:Array.isArray(fit)&&fit.length?fit:null;if(!rows)continue;
   const row=rows.find(r=>(Array.isArray(r)?r[0]:r.id)===p.id),minutes=Array.isArray(row)?row[2]:row?.minutes;
   sample.push(clamp(Number(minutes)||0,0,90));
  }
  const plan=D?.read(c),focused=!!plan?.focus.includes(p.id);
  const history=(plan?.history?.[p.id]||[]).filter(r=>r.season===c.season&&r.competition==="league").slice(-8);
  const observed=sample.length>=3,minutes=observed?sample.reduce((n,v)=>n+v,0)/sample.length:45;
  const practice=focused?(history.length>=3?history.filter(r=>r.trained).length/history.length:.75):0;
  let rating=base,carry=trained?.remainder||0;
  const series=[{age,overall:rating}];
  for(let i=1;i<=6;i++){
   const a=age+i-1,rate=D?.growthRate(c,{...p,age:a})?.rate??1,threshold=a<=23?135:a<=27?210:300;
   const pt=seasonGames*rate*(minutes/threshold+practice*.5);
   const gain=Math.min(Math.max(0,target-rating),Math.floor((carry+pt)/count));carry=(carry+pt)%count;
   // Ageing affects the underlying rating; the estimated gain cannot be
   // credited before the next season or remove saved growth allocations.
   rating=clamp(rating+gain+Math.round(ageOffset(p,a+1))-Math.round(ageOffset(p,a)),1,109);
   series.push({age:a+1,overall:rating});
  }
  return {first,last,ageState,target,series,minutes:Math.round(minutes),sample:sample.length,observed,practice:Math.round(practice*100),seasonGames};
 }
 const names=[["Elliot","엘리엇"],["Noah","노아"],["Luca","루카"],["Felix","펠릭스"],["Milan","밀란"],["Jules","쥘"],["Theo","테오"],["Adam","아담"],["Oscar","오스카"],["Leon","레온"],["Rafael","라파엘"],["Nico","니코"]];
 const surnames=[["Hale","헤일"],["Dawson","도슨"],["Voss","포스"],["Reed","리드"],["Meyer","마이어"],["Bennett","베넷"],["Moreau","모로"],["Fischer","피셔"],["Lind","린드"],["Costa","코스타"],["Berg","베르크"],["Lane","레인"]];
 function intake(c,t){const d=read(c);if(d.intakes[c.season])return d.intakes[c.season];
  const base=hash(c.id+"|"+t.id+"|"+c.season),rank=t.players.reduce((n,p)=>n+p.overall,0)/Math.max(1,t.players.length),positions=["GK","CB","CM","ST","LB","RW","RB","CAM"].slice(0,root.FIFOSLegacy?.candidateCount(c)||6);
  return positions.map((position,i)=>{const h=hash(base+"|"+i),age=16+h%3,overall=clamp(Math.round(rank-15+(h>>>7)%9),42,76),first=names[h%names.length],last=surnames[(h>>>12)%surnames.length],id="YTH-"+t.id+"-"+year(c.season)+"-"+(i+1),stats={};
   const keys=position==="GK"?["diving","handling","kicking","reflexes","positioning","leadership","stamina"]:["pace","shooting","passing","dribbling","defending","physical","stamina","leadership"];
   for(const [j,k] of keys.entries())stats[k]=clamp(overall+((h>>>(j*3%24))%11)-5+(k==="leadership"?-8:0),35,90);
   const potential=i===base%positions.length?clamp(88+(h>>>16)%9,overall,96):clamp(overall+12+(h>>>16)%16,overall,94);
   return {id,clubId:t.id,name:first[0]+" "+last[0],nameKo:first[1]+" "+last[1],position,age,overall,stats,potential,academy:true,academyYear:year(c.season),lifecycleYear:year(c.season),nationality:t.players.find(p=>p.nationality)?.nationality||"England",heightCm:position==="GK"?185+h%10:168+h%19,weightKg:62+h%17,preferredFoot:h%5===0?"Left":"Right",status:"candidate",sessions:0};});
 }
 function openIntake(c,t){if(t.id!==c.clubId)throw Error("소속 구단의 아카데미만 관리할 수 있습니다.");const d=read(c);return d.intakes[c.season]?c:write(c,{...d,intakes:{...d.intakes,[c.season]:intake(c,t)}});}
 function promote(c,t,id){c=openIntake(c,t);const d=read(c),rows=d.intakes[c.season],p=rows.find(p=>p.id===id);if(!p||p.status!=="candidate"||p.sessions<(root.FIFOSLegacy?.observation(c)||2)||t.players.length>=35||c.completedSeason)throw Error("필요한 관찰을 마친 유망주를 등록할 수 있습니다. 선수단 최대 35명.");
  if(rows.filter(q=>q.status==="promoted").length>=3||t.players.some(q=>q.id===id))throw Error("시즌당 최대 3명까지 승격할 수 있습니다.");
  const used=new Set([...t.players,...d.promoted,...(c.freeAgents||[]),...(c.cardArchive||[])].map(q=>q.shirtNumber)),shirtNumber=Array.from({length:99},(_,i)=>i+1).find(n=>!used.has(n));if(!shirtNumber)throw Error("등번호가 없습니다.");
  const {status,sessions,...player}=p;player.shirtNumber=shirtNumber;
  return write({...c,contracts:{...c.contracts,[id]:{years:3,wage:Math.max(150,Math.round((p.overall-45)**2*.075)*10),renewedSeason:c.season}}},{...d,promoted:[...d.promoted,player],intakes:{...d.intakes,[c.season]:rows.map(q=>q.id===id?{...q,status:"promoted"}:q)}});
 }
 function academyPlayers(c){return read(c).promoted;}
 function leadership(c,t,ids){const eligible=t.players.filter(p=>(!ids||ids.includes(p.id))&&!root.FIFOSDiscipline?.blocked(c.discipline,p.id));const score=p=>clamp(Math.round((p.stats?.leadership??65)*.7+Math.min(100,p.age*2.8)*.3),0,100);
  const ranked=eligible.slice().sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id)),d=read(c),captain=ranked.find(p=>p.id===d.leaders.captain)||ranked.find(p=>p.id===d.leaders.vice)||ranked[0],vice=ranked.find(p=>p.id===d.leaders.vice&&p.id!==captain?.id)||ranked.find(p=>p.id!==captain?.id);
  return {captain,vice,ranked,score,bonus:captain?clamp((score(captain)-65)*.025,0,.75):0};
 }
 function appoint(c,t,id,role){if(t.id!==c.clubId||!["captain","vice"].includes(role)||!t.players.some(p=>p.id===id))throw Error("등록 선수와 역할을 확인하세요.");const d=read(c),leaders={...d.leaders,[role]:id};if(leaders.captain===leaders.vice)delete leaders[role==="captain"?"vice":"captain"];return write(c,{...d,leaders});}
 function agentTerms(c,p){const t=root.ClubDesk.terms(c,p),m=root.FIFOSMindset.info(c,p),preferred=p.age>=32?1:p.age>=29?2:p.age<=22?4:3;return {preferred,demand:t.demand,minimum:t.demand,style:m.type===0||m.issue>=2?"조건 중시":m.type===1?"구단 충성":"균형형",term:t};}
 function offer(c,t,id,years,wage){const p=t.players.find(p=>p.id===id);if(t.id!==c.clubId||!p||!Number.isInteger(years)||years<1||years>5||!Number.isSafeInteger(wage)||wage<1||wage>999999)throw Error("계약 기간과 연봉을 확인하세요.");const a=agentTerms(c,p),d=read(c),old=d.agents[id];if(a.term.renewed||c.settledContracts&&!a.term.expired)throw Error("이번 시즌 재계약할 수 없습니다.");
  const required=Math.ceil(a.minimum*(1+Math.abs(years-a.preferred)*.025)/10)*10,tries=old?.season===c.season?(old.tries||0)+1:1;
  if(tries>3&&old?.status==="counter"&&wage<old.wage)throw Error("에이전트 최종 조건을 수락하거나 더 높은 금액을 제안하세요.");
  const finalWage=Math.max(required,wage);return write(c,{...d,agents:{...d.agents,[id]:{id,season:c.season,years,wage:finalWage,offered:wage,tries,status:wage>=required?"accepted":"counter"}}});
 }
 function accept(c,t,id){const d=read(c),a=d.agents[id];if(!a||a.season!==c.season||!["accepted","counter"].includes(a.status))throw Error("유효한 에이전트 제안이 없습니다.");const next=root.ClubDesk.renew(c,t,id,a.years,a.wage);return write(next,{...d,agents:{...d.agents,[id]:{...a,status:"signed"}}});}
 function policy(t){const style=root.FIFOSAI?.coachProfile(t)?.style||"균형형";return {style,young:hash(t.id+"transfer")%3===0,position:style==="전진 압박"?"CM":style==="측면 공격"?"RW":style==="역습"?"ST":"CB"};}
 function aiTransfer(c,league,key,matchRound){if(!league||c.completedSeason)return c;const d=read(c),round=Number(matchRound);if(!Number.isFinite(round)||round%4!==0)return c;
  const R=root.FIFOSRoster,L=root.FIFOSLineup,teams=league.teams.filter(t=>t.id!==c.clubId).map(t=>R.withTeam(c,t));if(teams.length<2)return c;
  const index=hash(c.id+"|"+key)%teams.length,buyer=teams[index],strategy=policy(buyer);if(buyer.players.length>=32)return c;
  const positions=[strategy.position,"CB","CM","ST","LB","RB","RW","LW","GK"],current=pos=>Math.max(40,...buyer.players.filter(p=>L.fit(p,pos)>=.95).map(p=>p.overall)),target=positions.sort((a,b)=>current(a)-current(b)-(a===strategy.position?3:0)+(b===strategy.position?3:0))[0];
  const funds=id=>d.aiBudget[id]??(2400+hash(id+"budget")%4000),budget=funds(buyer.id),candidates=[];
  if(teams.every(t=>t.players.length<=20)){
   const deals=R.aiExchange(c,teams,index,round,funds);
   if(!deals.length)return c;
   const [out,incoming]=deals,net=incoming.fee-out.fee;
   const aiBudget={...d.aiBudget,[incoming.buyer]:funds(incoming.buyer)-net,[incoming.seller]:funds(incoming.seller)+net};
   return write({...c,leagueDeals:[...(c.leagueDeals||[]),...deals]},{...d,aiBudget});
  }
  for(const seller of teams){if(seller.id===buyer.id||seller.players.length<=20)continue;
   for(const p of seller.players){if(p.loanOrigin||p.academy||p.specialOrigin||seller.startingXI.includes(p.id)||L.fit(p,target)<.95||p.overall<current(target)-2||seller.players.filter(q=>q.position===p.position).length<2||c.bids?.[p.id]||c.signings?.some(x=>x.player.id===p.id)||c.sales?.some(x=>x.player.id===p.id)||c.leagueDeals?.some(x=>x.player.id===p.id)||root.FIFOSSquadDevelopment?.active(c,p.id))continue;
    const fee=R.aiTransferFee(p);if(fee>budget)continue;
    const merit=p.overall-current(target)+(strategy.young?Math.max(0,24-p.age)*.6:Math.max(0,p.age-24)*.15)-fee/2200;candidates.push({p,seller,fee,merit});}}
  candidates.sort((a,b)=>b.merit-a.merit||a.p.id.localeCompare(b.p.id));const x=candidates[0];if(!x)return c;
  const number=Array.from({length:99},(_,i)=>i+1).find(n=>!buyer.players.some(p=>p.shirtNumber===n));if(!number)return c;
  return write({...c,leagueDeals:[...(c.leagueDeals||[]),{seller:x.seller.id,buyer:buyer.id,player:{...x.p,clubId:buyer.id,shirtNumber:number},fee:x.fee,week:c.market?.week||0,round,strategy:strategy.young?"유망주 영입":"포지션 보강",position:target}]},{...d,aiBudget:{...d.aiBudget,[buyer.id]:budget-x.fee,[x.seller.id]:funds(x.seller.id)+x.fee}});
 }
 function settle(c,t,league,key,fixture){if(!fixture?.report||!key||t?.id!==c.clubId||read(c).receipts[key]||String(key).includes("|cup|"))return c;
  c=openIntake(c,t);const d=read(c),rows=d.intakes[c.season].map(p=>p.status==="candidate"?{...p,sessions:(p.sessions||0)+1}:p);
  c=write(c,{...d,intakes:{...d.intakes,[c.season]:rows},receipts:{...d.receipts,[key]:1}});return aiTransfer(c,league,key,fixture.round);
 }
 function rollover(c,next){const d=read(c);return write(next,{...d,agents:{},aiBudget:Object.fromEntries(Object.entries(d.aiBudget).map(([k,v])=>[k,Math.min(14000,v+1800)]))});}
 root.FIFOSCareerDevelopment={read,project,curve,intake,openIntake,promote,academyPlayers,leadership,appoint,agentTerms,offer,accept,policy,aiTransfer,settle,rollover};
})(globalThis);

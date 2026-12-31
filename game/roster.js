"use strict";
(function(root){
 // Registered recruits belong to the career, never the shared league catalog.
 let specialCatalog=new Map(),dutchCatalog=new Map();
 function setCatalog(players,dutchPlayers=[]){specialCatalog=new Map((players||[]).map(p=>[p.id,p]));dutchCatalog=new Map(dutchPlayers.map(p=>[p.id,p]));}
 // Refresh identity fields from the current card catalog without mutating old saves,
 // earned cards, their OVR/stats, shirt numbers, training or match history.
 const fields=["name","nameKo","nationality","age","birthDate","heightCm","weightKg","preferredFoot","profileEra","face","collectionName"];
 function refreshProfile(p){const source=specialCatalog.get(p.id)||dutchCatalog.get(p.id);if(!source)return p;return {...p,...Object.fromEntries(( /^(?:PACK-)?NED1-/.test(p.id)?[...fields,"portrait","portraitQA"]:fields).filter(key=>source[key]!==undefined).map(key=>[key,source[key]]))};}
 function recruits(career){
  const list=career?.recruits??[];
  if(!Array.isArray(list)||new Set(list.map(p=>p?.id)).size!==list.length||list.some(p=>!p||p.specialOrigin!=="pack"||typeof p.id!=="string"||!career.specialPacks?.owned?.includes(p.id)||!Number.isFinite(p.overall)||!p.stats))throw Error("등록 선수 데이터 오류");
  return list;
 }
 function archived(career){
  const list=career?.cardArchive??[];
  if(!Array.isArray(list)||new Set(list.map(p=>p?.id)).size!==list.length||list.some(p=>!p||typeof p.id!=="string"||!p.stats||!Number.isFinite(p.overall)))throw Error("카드 보관 데이터 오류");
  return list;
 }
 function clubCards(career){return archived(career).filter(p=>p.specialOrigin!=="pack");}
 function effective(career,p){const growth=root.FIFOSGrowth,trained=growth?.hasAllocations(career)?growth.apply(career,p):p;return root.FIFOSEnhancement?.player(career,trained)||trained;}
 function baseTeam(career,team){
  if(!team||!career)return team;
  team=root.FIFOSJourney?.snapshot(career,team)||team;
  if(team.id!==career.clubId){
   for(const d of career.leagueDeals||[]){
    if(d.seller===team.id&&team.players.some(p=>p.id===d.player.id))team={...team,players:team.players.filter(p=>p.id!==d.player.id),startingXI:team.startingXI.map(id=>id===d.player.id?d.cover:id)};
    if(d.buyer===team.id&&!team.players.some(p=>p.id===d.player.id)){
     const players=[...team.players,d.player];
     const startingXI=team.startingXI.map(id=>id===d.replaces?d.player.id:id);
     team={...team,players,startingXI};
    }
   }
   const departures=new Set((root.FIFOSPlayerPacks?.activeSignings(career)||career.signings||[]).filter(x=>x.seller===team.id).map(x=>x.player.id));
   if(departures.size){
    const players=team.players.filter(p=>!departures.has(p.id));
    const startingXI=team.startingXI.some(id=>departures.has(id))?root.FIFOSLineup.defaultPlan({...team,players}).ids:team.startingXI;
    team={...team,players,startingXI};
   }
   const incoming=(root.FIFOSPlayerPacks?.activeSales(career)||career.sales||[]).filter(s=>s.buyer===team.id&&!team.players.some(p=>p.id===s.player.id));
   return incoming.length?{...team,players:[...team.players,...incoming.map(s=>root.FIFOSDevelopment?.withPortrait(s.player)||s.player)]}:team;
  }
  const academy=root.FIFOSCareerDevelopment?.academyPlayers(career)||[];if(academy.length)team={...team,players:[...team.players,...academy.filter(p=>!team.players.some(q=>q.id===p.id))]};
  const bought=(root.FIFOSPlayerPacks?.activeSignings(career)||career.signings||[]).map(x=>root.FIFOSDevelopment?.withPortrait(x.player)||x.player);
  if(bought.length)team={...team,players:[...team.players.filter(p=>!bought.some(q=>q.id===p.id)),...bought]};
  const list=recruits(career),enhance=root.FIFOSEnhancement,log=enhance?.ledger(career),growth=root.FIFOSGrowth,growthLog=growth?.hasAllocations(career)?growth.ledger(career):null;const stored=new Set([...(career.freeAgents||[]).map(p=>p.id),...clubCards(career).map(p=>p.id),...(career.sales||[]).map(s=>s.player.id)]);if(!list.length&&!log?.stars?.size&&!log?.levels.size&&!growthLog&&!stored.size&&!career.hiddenSkills)return team;
  const ids=new Set(list.map(p=>p.id)),players=[...team.players.filter(p=>!ids.has(p.id)&&!stored.has(p.id)),...list.map(refreshProfile)];
  return {...team,...(stored.size?{startingXI:career.lineup?.ids||team.startingXI.filter(id=>!stored.has(id))}:{}),players:players.map(p=>{const trained=growthLog?growth.apply(career,p,growthLog):p;const player=log?enhance.player(career,trained,log):trained;
   const fixed=root.ForzaHidden?.signature(player),slots=career.hiddenSkills?.players?.[p.id]?.slots;
   if(!fixed&&!slots)return player;
   return {...player,matchSkills:fixed?[fixed,slots?.[1]].filter(Boolean):slots.slice(0,2).filter(Boolean)};})};
 }
 function withTeam(career,team){let t=baseTeam(career,team);if(!t||!career)return t;if(t.players.some(p=>/^(?:PACK-)?NED1-/.test(p.id)&&(dutchCatalog.has(p.id)||specialCatalog.has(p.id))))t={...t,players:t.players.map(p=>/^(?:PACK-)?NED1-/.test(p.id)?refreshProfile(p):p)};t=root.FIFOSSquadDevelopment?.roster(career,t)||t;if(t.id!==career.clubId&&career.journey?.clubs?.[t.id]&&root.FIFOSGrowth?.hasAllocations(career)){const log=root.FIFOSGrowth.ledger(career);t={...t,players:t.players.map(p=>root.FIFOSGrowth.apply(career,p,log))};}if(career.careerDevelopment&&root.FIFOSCareerDevelopment)t={...t,players:t.players.map(p=>root.FIFOSCareerDevelopment.project(career,p))};if(career.journey&&root.FIFOSJourney)t={...t,players:t.players.map(p=>root.FIFOSJourney.project(career,p))};return t;}
 function withLeague(career,league){
  if(league&&(career?.journey||career?.careerDevelopment&&root.FIFOSCareerDevelopment))return {...league,teams:league.teams.map(t=>withTeam(career,t))};
  if(league&&career&&Object.keys(root.FIFOSSquadDevelopment?.read(career).loans||{}).length)return {...league,teams:league.teams.map(t=>withTeam(career,t))};
  if(league&&career&&league.id!==career.leagueId&&(career.signings?.some(x=>league.teams.some(t=>t.id===x.seller))||career.sales?.some(x=>league.teams.some(t=>t.id===x.buyer))||career.leagueDeals?.some(x=>league.teams.some(t=>t.id===x.seller||t.id===x.buyer))))return {...league,teams:league.teams.map(t=>withTeam(career,t))};
  if(!league||league.id!==career?.leagueId||(!career.hiddenSkills&&!career.leagueDeals?.length&&!career.freeAgents?.length&&!career.signings?.length&&!career.sales?.length&&!recruits(career).length&&!clubCards(career).length&&!career.starAttempts?.length&&!root.FIFOSEnhancement?.ledger(career).levels.size&&!root.FIFOSGrowth?.hasAllocations(career)))return league;
  return {...league,teams:league.teams.map(t=>withTeam(career,t))};
 }
 function register(career,players,team,id){
  if(!team||team.id!==career.clubId)throw Error("현재 구단을 찾을 수 없습니다.");
  if(career.sales?.some(s=>s.player.id===id))throw Error("이미 이적한 선수입니다.");
  const archive=archived(career),stored=archive.find(p=>p.id===id),list=recruits(career),roster=withTeam(career,team);
  if(roster.players.some(x=>x.id.replace(/^PACK-/,"")===id.replace(/^PACK-/,"")))throw Error("이미 선수단에 등록된 선수입니다.");
  const lineup=root.FIFOSDiscipline.plan(roster,career.lineup,career.discipline,career.fitness);
  const cardArchive=archive.filter(p=>p.id!==id);
  if(stored&&stored.specialOrigin!=="pack"){
   if(!team.players.some(p=>p.id===id)&&!career.signings?.some(x=>x.player.id===id))throw Error("현재 구단 카드가 아닙니다.");
   return {...career,lineup,cardArchive};
  }
  const log=root.FIFOSPlayerPacks.ledger(career,players),p=players.find(x=>x.id===id);
  if(!p||!root.FIFOSPlayerPacks.cardCopies(career,log).some(x=>x.playerId===id&&x.state==="storage"))throw Error("획득한 보관 카드만 등록할 수 있습니다.");
  // Preserve the shirt numbers of all original club players, even stored ones.
  const used=new Set([...team.players,...roster.players,...(career.freeAgents||[]),...cardArchive].map(x=>x.shirtNumber));
  const number=stored?.shirtNumber!=null&&!used.has(stored.shirtNumber)?stored.shirtNumber:Array.from({length:99},(_,i)=>i+1).find(n=>!used.has(n))??null;
  const source=stored?refreshProfile(stored):p,player={...source,stats:{...source.stats},face:{...source.face},secondaryPositions:[...(source.secondaryPositions||[])],shirtNumber:number,specialOrigin:"pack",registeredRound:stored?.registeredRound??career.round};
  const next={...career,lineup,cardArchive,recruits:[...list,player]};
  if(!root.ClubDesk)return next;
  const terms=root.ClubDesk.terms(career,player);
  if(career.contracts?.[id]?.expired)return root.ClubDesk.renew(next,{players:[player]},id,3,terms.demand);
  return career.contracts?.[id]?next:{...next,contracts:{...career.contracts,[id]:{years:3,wage:terms.wage,renewedSeason:null}}};
 }
 function registerMany(career,players,team,ids){
  if(!Array.isArray(ids)||ids.length<1||ids.length>10||ids.some(id=>typeof id!=="string"||!id)||new Set(ids.map(id=>id.replace(/^PACK-/,""))).size!==ids.length)throw Error("서로 다른 선수 1~10명을 선택하세요.");
  // Build the full new career first; callers commit once, or not at all.
  return ids.reduce((next,id)=>register(next,players,team,id),career);
 }
 // Office state belongs to this spell at the club. Keep the match and
 // transfer ledgers intact and return the original save if nothing changed.
 function reconcileOffice(career,players){
  const o=career.office,u=career.unrest;
  if(!players?.length||(!o&&!u))return career;
  const ids=new Set(players.map(p=>p.id));
  const prune=map=>map&&Object.keys(map).some(id=>!ids.has(id))
   ?Object.fromEntries(Object.entries(map).filter(([id])=>ids.has(id))):map;
  const unrest=prune(u),misses=prune(o?.misses);
  const active=o?.active&&!ids.has(o.active.id)?null:o?.active;
  const history=o?.history?.filter(h=>ids.has(h.id));
  const changed=active!==o?.active||history?.length!==o?.history?.length||misses!==o?.misses;
  if(!changed&&unrest===u)return career;
  return {...career,...(changed?{office:{...o,active,history:history||[],misses}}:{}),
   ...(unrest!==u?{unrest}:{})};
 }
 function returnToCards(career,team,id){
  if(!team||team.id!==career.clubId)throw Error("현재 구단을 찾을 수 없습니다.");
  const roster=withTeam(career,team),list=recruits(career),archive=archived(career),raw=list.find(p=>p.id===id)||career.signings?.find(x=>x.player.id===id)?.player||root.FIFOSCareerDevelopment?.academyPlayers(career).find(p=>p.id===id)||team.players.find(p=>p.id===id);
  if(!raw||archive.some(p=>p.id===id)||!roster.players.some(p=>p.id===id))throw Error("등록된 선수만 카드로 반환할 수 있습니다.");
  const remaining={...roster,players:roster.players.filter(p=>p.id!==id)},L=root.FIFOSLineup,D=root.FIFOSDiscipline,plan=D.plan(roster,career.lineup,career.discipline,career.fitness);
  if(remaining.players.length<18||remaining.players.filter(p=>p.position==="GK").length<2)throw Error("카드 반환 후에도 선수 18명과 골키퍼 2명이 필요합니다.");
  const eligible=D.eligible(remaining,career.discipline),ids=[...plan.ids],bench=plan.bench.filter(x=>x!==id),slot=ids.indexOf(id);
  const rank=(position,ps)=>ps.filter(p=>L.fit(p,position)>0).sort((a,b)=>b.overall*L.fit(b,position)-a.overall*L.fit(a,position)||a.id.localeCompare(b.id));
  if(slot>=0){
   const position=L.slots(plan.formation)[slot].position,candidate=rank(position,eligible.players.filter(p=>!ids.includes(p.id)))[0];
   if(!candidate)throw Error("대체 가능한 선수가 없습니다. 먼저 선발 명단을 변경하세요.");
   ids[slot]=candidate.id;const i=bench.indexOf(candidate.id);if(i>=0)bench.splice(i,1);
  }
  // Keep the previous bench size when a reserve is available.
  for(const p of eligible.players.slice().sort((a,b)=>b.overall-a.overall||a.id.localeCompare(b.id)))if(bench.length<plan.bench.length&&!ids.includes(p.id)&&!bench.includes(p.id))bench.push(p.id);
  const adjusted=L.validate(eligible,{...plan,ids,bench});
  const market=career.market?{...career.market,offers:{...career.market.offers},list:{...career.market.list}}:null;
  if(market){delete market.offers[id];delete market.list[id];}
  return {...reconcileOffice(career,remaining.players),...(market?{market}:{}),lineup:adjusted,recruits:list.filter(p=>p.id!==id),cardArchive:[...archive,{...raw}]};
 }
 function offerRound(c,league,key){
  if(!league||c.market?.last===key)return c;
  const own=withTeam(c,league.teams.find(t=>t.id===c.clubId));
  if(!own)return c;
  const market={...c.market,last:key,week:(c.market?.week||0)+1,offers:{}};
  for(const p of own.players){
   const id=p.id,old=c.market?.offers?.[id];
   if(old&&old.until>=market.week){market.offers[id]=old;continue;}
   if(old||market.wait?.[id]>=market.week||!(c.unrest?.[id]?.level===4||market.list?.[id]))continue;
   const rivals=league.teams.filter(t=>t.id!==own.id).map(t=>{
    const roster=withTeam(c,t),group=roster.players.filter(q=>q.position===p.position);
    return {id:t.id,need:p.overall-Math.max(45,...group.map(q=>q.overall))-group.length*2};
   }).sort((a,b)=>b.need-a.need);
   if(!rivals.length)continue;
   const buyer=rivals[(market.week-1)%Math.min(3,rivals.length)];
   const fee=Math.max(500,Math.round((p.overall-45)**2*3/50)*50);
   market.offers[id]={buyer:buyer.id,fee,until:market.week+2,limit:buyer.need>=0?15:5};
  }
  const bids=Object.fromEntries(Object.entries(c.bids||{}).filter(([,o])=>o.until>market.week));
  return {...c,market,bids};
 }
 function trade(c,league,id,action,world){
  const own=league.teams.find(t=>t.id===c.clubId),p=withTeam(c,own)?.players.find(x=>x.id===id);
  if(!p)throw Error("현재 선수단을 확인하세요.");
  const m={week:0,...c.market,offers:{...c.market?.offers},list:{...c.market?.list},wait:{...c.market?.wait}};
  const o=m.offers[id];
  if(action==="list"||action==="unlist"){
   if(o)throw Error("진행 중인 제안을 먼저 확인하세요.");
   if(action==="list")m.list[id]=true;else delete m.list[id];
  }else{
   if(!o||o.until<m.week)throw Error("유효한 제안이 없습니다.");
   if(action==="reject"){delete m.offers[id];m.wait[id]=m.week+2;}
   else if(["5","15"].includes(action)&&!o.final){
    const raise=Math.min(Number(action),o.limit);
    m.offers[id]={...o,final:true,counter:raise<Number(action),fee:Math.round(o.fee*(100+raise)/100)};
   }else if(action==="accept"){
    const buyer=withTeam(c,(world||[league]).flatMap(l=>l.teams).find(t=>t.id===o.buyer));
    if(!buyer||buyer.id===c.clubId||buyer.players.some(q=>q.id===id))throw Error("영입 구단을 확인하세요.");
    const next=returnToCards(c,own,id);
    next.cardArchive=next.cardArchive.filter(q=>q.id!==id);
    const number=Array.from({length:99},(_,i)=>i+1).find(n=>!buyer.players.some(q=>q.shirtNumber===n));
    if(!number)throw Error("상대 구단에 빈 등번호가 없습니다.");
    next.sales=[...(c.sales||[]),{buyer:buyer.id,fee:o.fee,week:m.week,player:{...p,shirtNumber:number,clubId:buyer.id}}];
    delete m.offers[id];delete m.list[id];
    return {...next,market:m};
   }else throw Error("이미 협상이 끝난 제안입니다.");
  }
  return {...c,market:m};
 }
 const LEGEND_MARKET="LEGEND-MARKET";
 function marketHash(value){
  let h=2166136261;
  for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}
  h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);return (h^(h>>>16))>>>0;
 }
 function marketLegend(c,players,team){
  if(!c||!team||team.id!==c.clubId||!Array.isArray(players))return null;
  const week=c.market?.week||0,key=c.id+"|"+c.season+"|"+week;
  // One roll per market week. Opening, filtering, reloading, and new device
  // sessions do not reroll it. A purchase consumes this week's listing.
  if(marketHash(key+"|appearance")%100!==0||(c.signings||[]).some(x=>x.marketKey===key))return null;
  const blocked=new Set([...(c.specialPacks?.owned||[]),...team.players.map(p=>p.id),...(c.signings||[]).map(x=>x.player.id),...(c.sales||[]).map(x=>x.player.id),...(c.recruits||[]).map(p=>p.id),...archived(c).map(p=>p.id),...(c.freeAgents||[]).map(p=>p.id)]);
  const pool=players.filter(p=>root.FIFOSPlayerPacks.isLegend(p)&&!blocked.has(p.id)).sort((a,b)=>a.id.localeCompare(b.id));
  if(!pool.length)return null;
  return {key,week,player:pool[marketHash(key+"|player")%pool.length],fee:20000+100*(marketHash(key+"|price")%101)};
 }
 function signMarketLegend(c,players,team,id,key,fee){
  // Finish the one-time legacy migration before recording a new signing,
  // including on a fresh career that has not yet been reopened.
  c=root.FIFOSPlayerPacks.recallLegends(c,team);
  const offer=marketLegend(c,players,team);
  if(!offer||offer.player.id!==id||offer.key!==key||offer.fee!==fee)throw Error("레전드 영입 기회가 종료되었습니다.");
  if(root.FIFOSEnhancement.ledger(c).balance<offer.fee)throw Error("보유 EP가 부족합니다.");
  const roster=withTeam(c,team),used=new Set([...team.players,...roster.players,...archived(c),...(c.freeAgents||[])].map(p=>p.shirtNumber));
  const shirtNumber=Array.from({length:99},(_,i)=>i+1).find(n=>!used.has(n));
  if(!shirtNumber||roster.players.some(p=>p.id===id))throw Error("선수단에 등록할 수 없습니다.");
  const raw=offer.player,player={...raw,stats:{...raw.stats},face:{...raw.face},secondaryPositions:[...(raw.secondaryPositions||[])],clubId:c.clubId,shirtNumber,specialOrigin:"market",registeredRound:c.round};
  return {...c,lineup:root.FIFOSDiscipline.plan(roster,c.lineup,c.discipline,c.fitness),...(root.ClubDesk?{contracts:{...c.contracts,[id]:{years:3,wage:root.ClubDesk.terms(c,player).wage,renewedSeason:null}}}:{}),
   signings:[...(c.signings||[]),{seller:LEGEND_MARKET,fee:offer.fee,player,week:offer.week,marketKey:offer.key,season:c.season}]};
 }
 function quote(c,t,p){
  if(!p||!t||t.id===c.clubId||root.FIFOSSquadDevelopment?.active(c,p.id)||c.sales?.some(x=>x.player.id===p.id)||c.signings?.some(x=>x.player.id===p.id))return null;
  const starter=t.startingXI.includes(p.id);
  const base=p.age<=23&&root.FIFOSLegacy?root.FIFOSLegacy.value(p):Math.max(500,Math.round((p.overall-45)**2*3/50)*50);
  const price=Math.ceil(base*(starter?1.55:1.35)/10)*10;
  const unavailable=t.players.length<=18||(p.position==="GK"&&t.players.filter(q=>q.position==="GK").length<=2);
  // Starters command a premium. Reserves with cover are easier to release.
  const cover=t.players.filter(x=>x.position===p.position&&x.id!==p.id).length;
  const minimum=Math.round(price*(starter?(cover>=2 ? .90:.93):(cover>=2 ? .80:.85)));
  return {price,starter,unavailable,minimum};
 }
 const aiTransferFee=p=>Math.max(300,Math.round((p.overall-45)**2*2.2/25)*25);
 // At the 18-player floor a sale needs a replacement in the same transaction.
 // Reuse the two existing transfer records so saves and team snapshots replay both legs.
 function aiExchange(c,teams,offset,round,funds){
  const clubs=teams.filter(t=>t.id!==c.clubId&&t.players.length>=18);
  const moved=new Set([...(c.leagueDeals||[]),...(c.sales||[]),...(c.signings||[])].map(d=>d.player.id));
  const eligible=p=>p.position!=="GK"&&!p.loanOrigin&&!p.academy&&!p.specialOrigin&&!moved.has(p.id)&&!c.bids?.[p.id]&&!root.FIFOSSquadDevelopment?.active(c,p.id);
  const reserves=clubs.flatMap(seller=>seller.players.filter(p=>!seller.startingXI.includes(p.id)&&eligible(p)).map(p=>({seller,p})));
  const leg=(from,to,p,other,fee)=>({seller:from.id,buyer:to.id,player:{...p,clubId:to.id,shirtNumber:other.shirtNumber},
   cover:other.id,replaces:other.id,fee,round,week:c.market?.week||0,strategy:"동일 포지션 맞교환",position:p.position});
  for(let i=0;i<clubs.length;i++){
   const buyer=clubs[(i+offset)%clubs.length];
   const starters=buyer.players.filter(p=>buyer.startingXI.includes(p.id)&&eligible(p)).sort((a,b)=>a.overall-b.overall);
   for(const weak of starters){
    const credit=aiTransferFee(weak);
    for(const {seller,p} of reserves){
     if(seller===buyer||p.position!==weak.position)continue;
     const gain=p.overall-weak.overall;
     if(gain<1||gain>12)continue;
     const fee=aiTransferFee(p);
     if(fee<credit||fee-credit>funds(buyer.id))continue;
     return [leg(buyer,seller,weak,p,credit),leg(seller,buyer,p,weak,fee)];
    }
   }
  }
  return [];
 }
 // Stable across re-opening the dialog and saved negotiations.
 function negotiation(c,own,t,p,teams,years,week=c.market?.week||0){
  const q=quote(c,t,p);
  const rating=x=>Math.round(x.strength?.rating||70);
  const gap=rating(own)-rating(t);
  let seed=0;
  for(const ch of p.id+":"+c.season+":"+Math.floor(week/3))seed=(Math.imul(seed,31)+ch.charCodeAt(0))>>>0;
  const options=teams.filter(x=>x.id!==own.id&&x.id!==t.id&&Math.abs(rating(x)-p.overall)<=9);
  const rival=options.length&&seed%100<(p.overall>=80?42:24)?options[seed%options.length]:null;
  const rivalFee=rival?Math.round(q.price*(.9+(seed%9)/100)):0;
  const willing=Math.max(10,Math.min(95,55+gap*2+(q.starter?-9:10)+(seed%25)-12));
  const preferred=p.age>=31?2:p.age<24?4:3;
  const base=root.ClubDesk.terms(c,p).wage;
  const rivalWage=rival?Math.ceil(base*(1+(rating(rival)-rating(own))/200+(seed%10)/100)):0;
  const demand=Math.ceil(base*(1+(55-willing)/220+Math.abs(years-preferred)*.05));
  return {willing,preferred,rival:rival?.nameKo,rivalFee,rivalWage,minimum:Math.max(q.minimum,rivalFee),wage:Math.max(demand,rivalWage),gap};
 }
 // One quote per seller and three-match window. A higher price can only
 // improve the outcome. Reopening, withdrawing or typing the same fee cannot reroll it.
 const bidSteps=Object.freeze([50,60,70,80,90,100]);
 const acceptance=[5,15,30,45,65,100];
 function bidChance(price,minimum,amount){
  if(amount>=minimum)return 100;
  if(amount<Math.round(price*.5))return 0;
  for(let i=1;i<bidSteps.length;i++){
   const upper=Math.round(price*bidSteps[i]/100);
   if(amount<upper){
    const lower=Math.round(price*bidSteps[i-1]/100);
    return Math.round(acceptance[i-1]+(acceptance[i]-acceptance[i-1])*(amount-lower)/(upper-lower));
   }
  }
  return 100;
 }
 function acceptsBid(c,seller,id,week,chance){
  const key=["bid",c.id,c.clubId,c.season,Math.floor(week/3),seller,id].join("|");
  return marketHash(key)/4294967296*100<chance;
 }
 function bid(c,league,seller,id,action,world=[league],input={}){
  const raw=world.find(l=>l.teams.some(t=>t.id===seller))?.teams.find(t=>t.id===seller),own=league.teams.find(t=>t.id===c.clubId);
  if(!raw?.players?.length||!own||league.id!==c.leagueId)throw Error("소속 리그를 확인하세요.");
  const t=withTeam(c,raw),p=t.players.find(q=>q.id===id),q=quote(c,t,p);
  const bids={...c.bids},old=bids[id],week=c.market?.week||0;
  if(action==="cancel"){delete bids[id];return {...c,bids};}
  if(!q||q.unavailable)throw Error("상대 구단에서 판매할 수 없는 선수입니다.");
  const balance=root.FIFOSEnhancement.ledger(c).balance;
  const terms=negotiation(c,own,t,p,league.teams,input.years||3,old?.opened??week);
  if((bidSteps.some(n=>String(n)===action)&&!old)||action==="offer"){
   const amount=action==="offer"?input.fee:Math.round(q.price*Number(action)/100);
   if(!Number.isSafeInteger(amount)||amount<1)throw Error("이적료를 1 EP 이상 정수로 입력하세요.");
   if(balance<amount)throw Error("보유 EP가 부족합니다.");
   const floor=terms.minimum,chance=bidChance(q.price,floor,amount);
   const accepted=acceptsBid(c,seller,id,old?.opened??week,chance);
   bids[id]={seller,amount,fee:accepted?amount:Math.round((q.price+floor)/2),opened:old?.opened??week,until:old?.until??week+3};
   return {...c,bids};
  }
  if(!old||old.seller!==seller||old.until<=week)throw Error("협상 기한이 끝났습니다.");
  if(action==="counter"&&old.fee>old.amount&&!old.final){
   const amount=Math.min(old.fee,Math.max(terms.minimum,old.amount));
   if(balance<amount)throw Error("보유 EP가 부족합니다.");
   bids[id]={...old,amount,fee:amount,final:true};
   return {...c,bids};
  }
  if(action!=="sign"||!Number.isSafeInteger(old.fee)||old.fee<1||balance<old.fee)throw Error("계약 금액과 보유 EP를 확인하세요.");
  const {years,wage}=input;
  if(!Number.isInteger(years)||years<1||years>5||!Number.isSafeInteger(wage)||wage<1||wage>999999)throw Error("계약은 1~5시즌, 연봉은 1~999,999 EP로 입력하세요.");
  if(wage<terms.wage)throw Error("선수가 "+years+"시즌 계약에 연봉 "+terms.wage.toLocaleString()+" EP를 요청했습니다.");
  const roster=withTeam(c,own);
  const used=new Set([...roster.players,...archived(c),...(c.freeAgents||[])].map(x=>x.shirtNumber));
  const shirtNumber=Array.from({length:99},(_,i)=>i+1).find(n=>!used.has(n));
  if(!shirtNumber||roster.players.some(x=>x.id===id))throw Error("선수단에 등록할 수 없습니다.");
  const player={...p,clubId:c.clubId,shirtNumber,registeredRound:c.round};
  delete bids[id];
  const signings=[...(c.signings||[]),{seller,fee:old.fee,player,week,years,wage}];
  let development=c.development;
  if(development?.shortlist?.length||development?.reports?.[id]?.status==="pending"){
   const cleaned=root.FIFOSDevelopment?.read({development,signings});
   if(cleaned)development={...development,shortlist:cleaned.shortlist,reports:cleaned.reports};
   else{
    const reports={...development.reports};
    if(reports[id]?.status==="pending")delete reports[id];
    development={...development,shortlist:(development.shortlist||[]).filter(x=>x!==id),reports};
   }
  }
  return {...c,bids,signings,...(development?{development}:{}),...(root.ClubDesk?{contracts:{...c.contracts,[id]:{years,wage,renewedSeason:null}}}:{}),lineup:root.FIFOSDiscipline.plan(roster,c.lineup,c.discipline,c.fitness)};
 }
 root.FIFOSRoster={baseTeam,reconcileOffice,LEGEND_MARKET,marketLegend,signMarketLegend,negotiation,bidSteps,bidChance,bid,quote,aiTransferFee,aiExchange,offerRound,trade,recruits,withTeam,withLeague,register,registerMany,returnToCards,archived,clubCards,effective,setCatalog};
})(globalThis);

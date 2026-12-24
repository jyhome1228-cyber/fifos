"use strict";
(function(root){
 // Registered recruits belong to the career, never the shared league catalog.
 let specialCatalog=new Map();
 function setCatalog(players){specialCatalog=new Map((players||[]).map(p=>[p.id,p]));}
 // Refresh identity fields from the current card catalog without mutating old saves,
 // earned cards, their OVR/stats, shirt numbers, training or match history.
 const fields=["name","nameKo","nationality","age","birthDate","heightCm","weightKg","preferredFoot","profileEra","face","collectionName"];
 function refreshProfile(p){const source=specialCatalog.get(p.id);if(!source)return p;return {...p,...Object.fromEntries(fields.filter(key=>source[key]!==undefined).map(key=>[key,source[key]]))};}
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
 function withTeam(career,team){
  if(!team||team.id!==career?.clubId)return team;
  const list=recruits(career),enhance=root.FIFOSEnhancement,log=enhance?.ledger(career),growth=root.FIFOSGrowth,growthLog=growth?.hasAllocations(career)?growth.ledger(career):null;const stored=new Set(clubCards(career).map(p=>p.id));if(!list.length&&!log?.levels.size&&!growthLog&&!stored.size)return team;
  const ids=new Set(list.map(p=>p.id)),players=[...team.players.filter(p=>!ids.has(p.id)&&!stored.has(p.id)),...list.map(refreshProfile)];
  return {...team,...(stored.size?{startingXI:career.lineup?.ids||team.startingXI.filter(id=>!stored.has(id))}:{}),players:players.map(p=>{const trained=growthLog?growth.apply(career,p,growthLog):p;return log?enhance.player(career,trained,log):trained;})};
 }
 function withLeague(career,league){
  if(!league||league.id!==career?.leagueId||(!recruits(career).length&&!clubCards(career).length&&!root.FIFOSEnhancement?.ledger(career).levels.size&&!root.FIFOSGrowth?.hasAllocations(career)))return league;
  return {...league,teams:league.teams.map(t=>withTeam(career,t))};
 }
 function register(career,players,team,id){
  if(!team||team.id!==career.clubId)throw Error("현재 구단을 찾을 수 없습니다.");
  const archive=archived(career),stored=archive.find(p=>p.id===id),list=recruits(career),roster=withTeam(career,team);
  if(roster.players.some(x=>x.id===id))throw Error("이미 선수단에 등록된 선수입니다.");
  const lineup=root.FIFOSDiscipline.plan(roster,career.lineup,career.discipline,career.fitness);
  const cardArchive=archive.filter(p=>p.id!==id);
  if(stored&&stored.specialOrigin!=="pack"){
   if(!team.players.some(p=>p.id===id))throw Error("현재 구단 카드가 아닙니다.");
   return {...career,lineup,cardArchive};
  }
  const log=root.FIFOSPlayerPacks.ledger(career,players),p=players.find(x=>x.id===id);
  if(!p||!log.owned.includes(id))throw Error("획득한 선수만 등록할 수 있습니다.");
  // Preserve the shirt numbers of all original club players, even stored ones.
  const used=new Set([...team.players,...roster.players].map(x=>x.shirtNumber));
  const number=stored?.shirtNumber!=null&&!used.has(stored.shirtNumber)?stored.shirtNumber:Array.from({length:99},(_,i)=>i+1).find(n=>!used.has(n))??null;
  const source=stored?refreshProfile(stored):p,player={...source,stats:{...source.stats},face:{...source.face},secondaryPositions:[...(source.secondaryPositions||[])],shirtNumber:number,specialOrigin:"pack",registeredRound:stored?.registeredRound??career.round};
  return {...career,lineup,cardArchive,recruits:[...list,player]};
 }
 function returnToCards(career,team,id){
  if(!team||team.id!==career.clubId)throw Error("현재 구단을 찾을 수 없습니다.");
  const roster=withTeam(career,team),list=recruits(career),archive=archived(career),raw=list.find(p=>p.id===id)||team.players.find(p=>p.id===id);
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
  return {...career,lineup:adjusted,recruits:list.filter(p=>p.id!==id),cardArchive:[...archive,{...raw}]};
 }
 root.FIFOSRoster={recruits,withTeam,withLeague,register,returnToCards,archived,clubCards,effective,setCatalog};
})(globalThis);

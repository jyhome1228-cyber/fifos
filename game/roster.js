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
 function withTeam(career,team){
  if(!team||team.id!==career?.clubId)return team;
  const list=recruits(career),enhance=root.FIFOSEnhancement,log=enhance?.ledger(career),growth=root.FIFOSGrowth,growthLog=growth?.hasAllocations(career)?growth.ledger(career):null;if(!list.length&&!log?.levels.size&&!growthLog)return team;
  const ids=new Set(list.map(p=>p.id)),players=[...team.players.filter(p=>!ids.has(p.id)),...list.map(refreshProfile)];
  return {...team,players:players.map(p=>{const trained=growthLog?growth.apply(career,p,growthLog):p;return log?enhance.player(career,trained,log):trained;})};
 }
 function withLeague(career,league){
  if(!league||league.id!==career?.leagueId||(!recruits(career).length&&!root.FIFOSEnhancement?.ledger(career).levels.size&&!root.FIFOSGrowth?.hasAllocations(career)))return league;
  return {...league,teams:league.teams.map(t=>withTeam(career,t))};
 }
 function register(career,players,team,id){
  if(!team||team.id!==career.clubId)throw Error("현재 구단을 찾을 수 없습니다.");
  const log=root.FIFOSPlayerPacks.ledger(career,players),list=recruits(career),p=players.find(x=>x.id===id);
  if(!p||!log.owned.includes(id))throw Error("획득한 선수만 등록할 수 있습니다.");
  const roster=withTeam(career,team);
  if(roster.players.some(x=>x.id===id))throw Error("이미 선수단에 등록된 선수입니다.");
  const used=new Set(roster.players.map(x=>x.shirtNumber));
  const number=Array.from({length:99},(_,i)=>i+1).find(n=>!used.has(n))??null;
  const player={...p,stats:{...p.stats},face:{...p.face},secondaryPositions:[...(p.secondaryPositions||[])],shirtNumber:number,specialOrigin:"pack",registeredRound:career.round};
  // Resolve the effective match squad BEFORE adding the recruit (including suspension/injury replacements).
  // The newcomer must never participate in an automatic XI or bench fill during registration.
  const lineup=root.FIFOSDiscipline.plan(roster,career.lineup,career.discipline,career.fitness);
  return {...career,lineup,recruits:[...list,player]};
 }
 root.FIFOSRoster={recruits,withTeam,withLeague,register,setCatalog};
})(globalThis);

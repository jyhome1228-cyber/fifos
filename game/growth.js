"use strict";
(function(root){
 // FORZA ELEVEN: one base point per level, plus a limited talent bonus; no passive stat increase.
 const VERSION=1,CAP=109,KEYS=["pace","shooting","passing","dribbling","defending","physical","diving","handling","kicking","reflexes","positioning","stamina","leadership"];
 const hash=id=>{let n=2166136261;for(const ch of String(id)){n^=ch.charCodeAt(0);n=Math.imul(n,16777619);}return n>>>0;};
 const legacyRequired=(id,level)=>5+(hash(id)%3+level-1)%3;
 const ratings=new Map();
 const tier=ovr=>ovr>=90?7:ovr>=70?5:3;
 function rating(c,id){const direct=ratings.get(id)??ratings.get(String(id).replace(/^PACK-/,""));if(Number.isFinite(direct))return direct;const p=[...(c?.careerDevelopment?.promoted||[]),...(c?.recruits||[]),...(c?.cardArchive||[]),...(c?.freeAgents||[]),...(c?.signings||[]).map(x=>x.player),...(c?.sales||[]).map(x=>x.player),...(c?.leagueDeals||[]).map(x=>x.player),...Object.values(c?.journey?.clubs||{}).flatMap(x=>x.players||[]),...(c?.journey?.history||[]).flatMap(h=>[...(h.archive?.freeAgents||[]),...(h.archive?.cardArchive||[]),...(h.archive?.recruits||[]),...(h.archive?.signings||[]).map(x=>x.player),...(h.archive?.careerDevelopment?.promoted||[])])].find(x=>x?.id===id);return p?.growthBaseOverall??p?.baseOverall??p?.overall;}
 const required=(id,level,c)=>Number.isFinite(rating(c,id))?tier(rating(c,id)):legacyRequired(id,level);
 // Separate real minutes from the matchday-squad growth benefit. The legacy
 // seasonCarry.appearances field remains the growth-credit total; it must never
 // be interpreted as actual appearances after a season rollover.
 function participation(c){
  if(c.growthParticipationContext){
   const x=c.growthParticipationContext;
   return {credits:{...x.credits},played:{...x.played},seasonPlayed:{...x.seasonPlayed},complete:!!x.complete};
  }
  const prev=c.seasonCarry||{},credits=Object.assign(Object.create(null),prev.appearances||{}),
   played=Object.assign(Object.create(null),prev.actualAppearances||{}),seasonPlayed=Object.create(null),seen=new Set();
  const complete=prev.actualAppearancesComplete!==false&&(!!prev.actualAppearances||!(prev.matches>0||Object.keys(prev.appearances||{}).length));
  const managed=new Map((root.FIFOSJourney?.managed(c)||[]).map(x=>[x.f,x.club]));
  const add=(f,scope)=>{
   if(!f||!Number.isInteger(f.homeGoals)||f.homeGoals<0||!Number.isInteger(f.awayGoals)||f.awayGoals<0||!f.report)return;
   const club=scope==="league"?(managed.get(f)||(!c.journey?.history?.length?c.clubId:null)):(f.report.growthBench?.clubId||c.clubId);const side=f.home===club?"home":f.away===club?"away":null;if(!side)return;
   const key=[scope,f.round,f.id||"",f.home,f.away].join("|");if(seen.has(key))return;seen.add(key);
   const rated=f.report.ratings?.[side],fit=f.report.fitness?.[side];
   const rows=Array.isArray(rated)&&rated.length?rated.map(r=>Array.isArray(r)?{id:r[0],minutes:r[2]}:r):Array.isArray(fit)?fit:[];
   const actual=new Set(rows.filter(r=>typeof r?.id==="string"&&Number.isFinite(r.minutes)&&r.minutes>0).map(r=>r.id));
   for(const id of actual){played[id]=(played[id]||0)+1;seasonPlayed[id]=(seasonPlayed[id]||0)+1;}
   const eligible=new Set(actual),bench=f.report.growthBench;
   if(bench?.clubId===club&&Array.isArray(bench.ids)){
    for(const id of bench.ids)if(typeof id==="string"&&id)eligible.add(id);
   }
   for(const id of eligible)credits[id]=(credits[id]||0)+1;
  };
  for(const f of c.fixtures||[])add(f,"league");
  if(c.crownCup?.season===c.season)for(const r of c.crownCup.rounds||[])for(const f of r.fixtures||[])add(f,"cup:"+r.round);
  for(const f of Object.values(c.extraMatches||{}))add(f,"extra");
  // Older transient cup contexts contained only the growth credits.
  return {credits:c.growthAppearanceContext?{...c.growthAppearanceContext}:credits,played,seasonPlayed,complete};
 }
 function appearances(c){return participation(c).played;}
 function matchCredits(c){return participation(c).credits;}
 function progress(id,n,needFor=level=>required(id,level)){
  let level=1,remaining=Math.max(0,Math.floor(Number(n)||0)),need=needFor(level);
  while(remaining>=need){remaining-=need;level++;need=needFor(level);}
  return {level,earned:level-1,played:remaining,need,appearances:n||0};
 }
 // Existing saves retain earned levels and unfinished appearance credit. On the
 // first save after upgrade, freeze that checkpoint before applying new matches.
 function checkpoint(c,id,n){
  if(!Number.isFinite(rating(c,id)))return null;
  const old=progress(id,n,level=>legacyRequired(id,level)),need=required(id,1,c);
  return {at:Math.max(0,Math.floor(Number(n)||0)),earned:old.earned+Math.floor(old.played/need),played:old.played%need};
 }
 function baseProgress(c,id,n){
  const need=required(id,1,c);
  if(!Number.isFinite(rating(c,id)))return progress(id,n);
  const saved=c.growthRules?.version===2?c.growthRules.players?.[id]:checkpoint(c,id,n);
  const elapsed=Math.max(0,Math.floor(Number(n)||0)-(saved?.at||0))+(saved?.played||0);
  const earned=(saved?.earned||0)+Math.floor(elapsed/need);
  return {level:earned+1,earned,played:elapsed%need,need,appearances:n||0};
 }
 // Use the original league data, never enhanced OVR or the advancing season age.
 let pool=[],activeCareer=()=>null;
 const previews=new Map();
 const labels={prospect:"유망주",local:"로컬보이",hidden:"히든스타플레이어"};
 function configureTraits(leagues,current){
  const all=leagues.flatMap(l=>l.teams.flatMap(t=>t.players));ratings.clear();for(const p of all)ratings.set(p.id,p.overall);
  pool=all.filter(p=>p.overall>=60&&p.overall<80);
  activeCareer=current;previews.clear();
 }
 function drawTraits(id){
  const result={};
  for(const p of pool){
   const roll=hash("talent1|"+id+"|"+p.id)%100;
   const key=roll<3?"hidden":p.age===20&&roll<28?"prospect":p.age>=25&&p.age<=32&&roll<18?"local":null;
   if(key)result[p.id]=key;
  }
  return result;
 }
 function traits(c){
  if(c?.talents)return c.talents.players;
  if(!c?.id||!pool.length)return {};
  if(!previews.has(c.id)){
   if(previews.size>=6)previews.delete(previews.keys().next().value);
   previews.set(c.id,drawTraits(c.id));
  }
  return previews.get(c.id);
 }
 function trait(c,id){
  const key=traits(c)[String(id).replace(/^PACK-/,"")];
  return Object.hasOwn(labels,key)?key:null;
 }
 function snapshot(c){
  if(!pool.length)return;
  const baseline={};
  for(const [id,n] of Object.entries(matchCredits(c))){
   if(trait(c,id)&&n>0)baseline[id]=baseProgress(c,id,n).earned;
  }
  return {version:1,players:{...traits(c)},baseline};
 }
 function initialize(c,previous=c){
  if(!c.talents&&pool.length)c.talents=previous.talents||snapshot(previous);
  if(!c.growthRules&&ratings.size){
   if(previous.growthRules)c.growthRules=previous.growthRules;
   else{const players={};for(const [id,n] of Object.entries(matchCredits(previous))){const p=checkpoint(previous,id,n);if(p)players[id]=p;}c.growthRules={version:2,players};}
  }
 }
 function earnedProgress(c,id,n){
  const p=baseProgress(c,id,n),key=trait(c,id);
  const start=c.talents?(c.talents.baseline[id]??0):p.earned;
  const bonus=key?Math.max(0,Math.min(12,p.earned-start)):0;
  const developmentBonus=root.FIFOSDevelopment?.bonus(c,id)||0;
  return {...p,trait:key,label:labels[key]||"",bonus,developmentBonus,nextPoints:key&&bonus<12?2:1,earned:p.earned+bonus+developmentBonus};
 }
 function badge(id,c=activeCareer()){
  const key=trait(c,id);
  return key?'<span class="fe-talent '+key+'" title="'+labels[key]+'">'+labels[key]+'</span>':"";
 }
 function hasAllocations(c){return !!Object.keys(c?.growth?.allocations||{}).length;}
 function ledger(c){
  const participationLog=participation(c),counts=participationLog.credits,records=c.growth?.allocations??{};
  if(!records||typeof records!=="object"||Array.isArray(records))throw Error("성장 포인트 기록 오류");
  const allocations=Object.create(null);
  for(const [id,stats] of Object.entries(records)){
   if(!id||!stats||typeof stats!=="object"||Array.isArray(stats))throw Error("성장 포인트 기록 오류");
   const entries=Object.entries(stats);if(entries.some(([k,v])=>!KEYS.includes(k)||!Number.isInteger(v)||v<1))throw Error("성장 능력치 기록 오류");
   if(entries.reduce((a,[,v])=>a+v,0)>earnedProgress(c,id,counts[id]).earned)throw Error("성장 포인트 초과 사용");
   allocations[id]=Object.fromEntries(entries);
  }
  return {counts,allocations,participation:participationLog};
 }
 function info(c,id,log=ledger(c)){
  const a=log.allocations[id]||{},spent=Object.values(a).reduce((n,v)=>n+v,0),p=earnedProgress(c,id,log.counts[id]);
  const records=log.participation||participation(c);
  return {...p,appearances:records.played[id]||0,seasonAppearances:records.seasonPlayed[id]||0,appearancesComplete:records.complete,growthMatches:p.appearances,spent,points:p.earned-spent,allocations:{...a}};
 }
 // Original OVR is a catalog rating, often weighted by position. Preserve it;
 // training adds one OVR for each full point gained in the mean of existing,
 // trainable attributes. Count only actual increases after the stat cap.
 function trainingBase(p){
  const star=p.starLevel||0;
  const raw=p.growthBaseStats??p.baseStats??Object.fromEntries(Object.entries(p.stats||{}).map(([k,v])=>[k,Number.isFinite(v)?v-star:v]));
  const ovr=p.growthBaseOverall??p.baseOverall??(p.overall-star);
  return {raw,ovr};
 }
 const trainedValue=(v,n)=>Number.isFinite(v)&&Number.isSafeInteger(n)&&n>0?Math.max(v,Math.min(CAP,v+n)):v;
 function overallProgress(p,a={}){
  const {raw,ovr}=trainingBase(p),keys=KEYS.filter(k=>Number.isFinite(raw[k]));
  const stats=Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,KEYS.includes(k)?trainedValue(v,a[k]):v]));
  const count=keys.length,delta=keys.reduce((sum,k)=>sum+stats[k]-raw[k],0);
  const gain=count&&Number.isFinite(ovr)?Math.min(Math.max(0,CAP-ovr),Math.floor(delta/count)):0;
  const overall=Number.isFinite(ovr)?ovr+gain:ovr;
  const remainder=count?delta%count:0,needed=count-remainder;
  const room=keys.reduce((sum,k)=>sum+Math.max(0,CAP-stats[k]),0);
  const next=count&&Number.isFinite(overall)&&overall<CAP&&room>=needed?needed:null;
  return {overall,gain,count,delta,remainder,next,stats};
 }
 function apply(c,p,log=ledger(c)){
  const a=log.allocations[p.id];if(!a||!Object.keys(a).length)return p;
  const signature="ovr1|"+KEYS.filter(k=>a[k]).map(k=>k+":"+a[k]).join("|");
  if(p.growthSignature===signature)return p; // repeated roster construction cannot stack points.
  const {raw,ovr}=trainingBase(p),trained=overallProgress(p,a);
  const {baseStats,baseOverall,enhancementLevel,starLevel,...rest}=p;
  // Enhancement and star bonuses are applied once, after the trained base.
  return {...rest,overall:trained.overall,stats:trained.stats,growthBaseStats:{...raw},growthBaseOverall:ovr,growthSignature:signature};
 }
 function spend(c,rawTeam,id,key){
  if(!KEYS.includes(key))throw Error("올바른 선수와 능력치를 선택하세요.");
  return spendMany(c,rawTeam,id,{[key]:1});
 }
 function spendMany(c,rawTeam,id,updates){
  if(!rawTeam||rawTeam.id!==c.clubId)throw Error("올바른 선수와 능력치를 선택하세요.");
  const entries=Object.entries(updates);
  if(!entries.length||entries.some(([k,n])=>!KEYS.includes(k)||!Number.isSafeInteger(n)||n<1))throw Error("배분할 능력치와 포인트를 확인하세요.");
  const log=ledger(c),g=info(c,id,log),team=root.FIFOSRoster?.withTeam(c,rawTeam)||rawTeam,p=team.players.find(x=>x.id===id);
  if(!p)throw Error("등록된 내 구단 선수만 성장할 수 있습니다.");
  if(g.points<1)throw Error("사용 가능한 성장 포인트가 없습니다.");
  if(entries.reduce((total,[,n])=>total+n,0)>g.points)throw Error("사용 가능한 성장 포인트가 부족합니다.");
  const allocations={...g.allocations};
  for(const [key,n] of entries){
   if(!Number.isFinite(p.stats?.[key]))throw Error("선수에게 없는 능력치입니다.");
   if(p.stats[key]+n>CAP)throw Error("최대 능력치를 초과합니다.");
   allocations[key]=(allocations[key]||0)+n;
  }
  return {...c,growth:{version:VERSION,allocations:{...log.allocations,[id]:allocations}}};
 }
 root.FIFOSGrowth={configureTraits,initialize,trait,badge,spendMany,VERSION,CAP,KEYS,required,appearances,matchCredits,participation,progress,hasAllocations,ledger,info,overallProgress,apply,spend};
})(globalThis);

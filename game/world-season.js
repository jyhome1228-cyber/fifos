"use strict";
(function(root){
 const core=root.FIFOSCore,comp=root.FIFOSCompetitions;
 const scored=f=>Number.isInteger(f.homeGoals)&&f.homeGoals>=0&&Number.isInteger(f.awayGoals)&&f.awayGoals>=0;
 const fingerprint=s=>{let x=2166136261;for(const c of String(s)){x=Math.imul(x^c.charCodeAt(0),16777619)}return x>>>0;};
 function rng(seed){let x=fingerprint(seed)||1;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};}
 function yearAfter(season){const y=Number(season.slice(0,4))+1;return y+"/"+String((y+1)%100).padStart(2,"0");}
 function membership(world){return Object.fromEntries(world.map(l=>[l.id,l.teams.map(t=>t.id)]));}
 function leagues(c,base){
  if(!c?.worldMembership)return base;
  const by=new Map(base.flatMap(l=>l.teams.map(t=>[t.id,t]))),seen=new Set();
  const out=base.map(l=>{
   const nation=l.id.slice(0,3),newNation=["ESP","NED"].includes(nation)&&!Object.keys(c.worldMembership).some(id=>id.startsWith(nation));
   // Add only newly released lower divisions to a pre-expansion membership.
   const newLowerTier=["FRA3","FRA4","ITA3","ITA4","GER3","GER4"].includes(l.id)&&!Object.hasOwn(c.worldMembership,l.id);
   const ids=c.worldMembership[l.id]??(newNation||newLowerTier?l.teams.map(t=>t.id):undefined);
   if(!Array.isArray(ids)||ids.length!==l.teams.length)throw Error("시즌 리그 구단 수 오류: "+l.id);
   const teams=ids.map(id=>{const t=by.get(id);if(!t||seen.has(id)||!l.id.startsWith(id.slice(0,3)))throw Error("시즌 구단 배정 오류: "+id);seen.add(id);return t;});
   return {...l,teams,ready:teams.every(t=>t.players?.length>=11&&t.startingXI?.length===11)};
  });
  if(seen.size!==by.size)throw Error("시즌 구단 누락");
  return out;
 }
 function strength(t){const by=new Map(t.players.map(p=>[p.id,p.overall]));const ovrs=t.startingXI.map(id=>by.get(id)).filter(Number.isFinite);return ovrs.length?ovrs.reduce((a,b)=>a+b,0)/ovrs.length:65;}
 function seasonOutlook(c,l){
  if(!l||l.id!==c.leagueId)throw Error("개막 리그가 일치하지 않습니다.");
  const teams=l.teams,n=teams.length;
  const ratings=teams.map(t=>c.worldStrengths?.[t.id]??strength(t));
  const own=teams.findIndex(t=>t.id===c.clubId);
  if(own<0)throw Error("소속 구단을 찾을 수 없습니다.");
  const prediction=1+ratings.filter(x=>x>ratings[own]).length;
  const goals=[...new Set([1,comp.leagueRules(l.id).automatic||4,Math.floor(n/2),Math.floor(n*.75)])].filter(x=>x>0&&x<=n).sort((a,b)=>a-b);
  const recommended=goals.find(x=>x>=prediction)??goals.at(-1);
  const opener=c.fixtures.find(f=>f.round===1&&(f.home===c.clubId||f.away===c.clubId));
  const editable=!!opener&&!c.completedSeason&&c.round===1&&!c.fixtures.some(f=>scored(f)&&(f.home===c.clubId||f.away===c.clubId));
  return {prediction,goals,recommended,opener,editable};
 }
 function setSeasonGoal(c,l,target){
  const {prediction,goals,editable}=seasonOutlook(c,l);
  if(!editable||!goals.includes(target))throw Error("목표는 리그 개막전 전에만 선택할 수 있습니다.");
  return {...c,seasonGoal:{season:c.season,league:c.leagueId,target,prediction}};
 }
 function goals(lambda,rand){let p=1,k=0;const stop=Math.exp(-lambda);do{k++;p*=rand();}while(p>stop&&k<11);return k-1;}
 function score(seed,f,rating){
  const rand=rng(seed+"|"+f.home+"|"+f.away+"|"+f.round),delta=(rating.get(f.home)-rating.get(f.away))*.057;
  const clamp=v=>Math.max(.25,Math.min(3.8,v));
  const result={...f,homeGoals:goals(clamp(1.48+delta),rand),awayGoals:goals(clamp(1.15-delta),rand)};
  return backgroundTime(result,rand,1.48+delta,1.15-delta);
 }
 // Background leagues use a deterministic lightweight score simulation. The user's
 // division always uses its actual stored match-engine results, never regenerated.
 function backgroundTime(f,rand,h=1.48,a=1.15){
  if(!root.FIFOSAI)return f;
  const addedTime={},events=[],incidents=[],reviews=[],subs=[];
  for(let j=0;j<f.homeGoals+f.awayGoals;j++)events.push({type:"goal",minute:1+Math.floor(rand()*90)});
  for(const end of [45,90]){
   const minute=end-5;
   for(let i=0;i<14;i++)if(rand()<.63)incidents.push({type:"foul",minute});
   if(rand()<.22)incidents.push({type:"injury",minute});
   if(rand()<.06)incidents.push({type:"red",minute});
   if(rand()<.24)reviews.push({type:"var",minute});
   for(let i=0;i<10;i++)if(rand()<(end===45?.03:.68))subs.push({type:"sub",minute});
   const info=root.FIFOSAI.addedTimeFor(end,events,incidents,reviews,subs);
   addedTime[end===45?"first":"second"]=info;info.goals=[];
   for(let n=1;n<=info.minutes;n++)for(const side of ["home","away"])if(rand()<Math.max(.25,Math.min(3.8,side==="home"?h:a))/90){f[side+"Goals"]++;info.goals.push({side,minute:end,stoppageMinute:n});}
  }
  return {...f,addedTime};
 }
 function fixtures(c,l,full=false){
  if(l.id===c.leagueId)return c.fixtures;
  const all=core.schedule(l.teams.map(t=>t.id)),max=Math.max(...all.map(f=>f.round)),ownMax=Math.max(...c.fixtures.map(f=>f.round));
  const done=full?max:Math.min(max,Math.floor(max*Math.max(0,c.round-1)/ownMax));
  const rating=new Map(l.teams.map(t=>[t.id,c.worldStrengths?.[t.id]??strength(t)]));
  return all.map(f=>f.round<=done?score(c.id+"|"+c.season+"|"+l.id,f,rating):f);
 }
 function rank(ids,fs,seed){
  const rows=comp.standings(ids,fs);
  // Exact four-column ties: head-to-head points, goal difference, then a seeded draw.
  const same=(a,b)=>a.points===b.points&&a.gd===b.gd&&a.gf===b.gf&&a.w===b.w;
  for(let i=0;i<rows.length;){let j=i+1;while(j<rows.length&&same(rows[i],rows[j]))j++;
   if(j-i>1){const group=rows.slice(i,j),gids=group.map(r=>r.id),mini=comp.standings(gids,fs.filter(f=>gids.includes(f.home)&&gids.includes(f.away))),m=new Map(mini.map(r=>[r.id,r]));
    group.sort((a,b)=>m.get(b.id).points-m.get(a.id).points||m.get(b.id).gd-m.get(a.id).gd||fingerprint(seed+"|"+a.id)-fingerprint(seed+"|"+b.id)||a.id.localeCompare(b.id));rows.splice(i,group.length,...group);}
   i=j;
  }
  return rows.map((r,i)=>({...r,rank:i+1}));
 }
 function table(c,l,full=false){return rank(l.teams.map(t=>t.id),fixtures(c,l,full),c.id+"|"+c.season+"|"+l.id);}
 // Derive the finished league reward from exactly the same final tie-breaker as the table.
 function leagueRewardResult(c){
  if(!c.completedSeason||!c.fixtures?.length||!c.fixtures.every(scored))return null;
  const ids=[...new Set(c.fixtures.flatMap(f=>[f.home,f.away]))];
  if(!ids.includes(c.clubId))return null;
  const row=rank(ids,c.fixtures,c.id+"|"+c.season+"|"+c.leagueId).find(r=>r.id===c.clubId);
  if(!row)return null;
  const rules=comp.leagueRules(c.leagueId);
  const playoff=Object.values(c.extraMatches||{}).find(f=>f.competition==="PO"&&f.lower===c.leagueId&&f.away===c.clubId&&scored(f));
  const winner=playoff&&(playoff.tieWinner||playoff.penaltyWinner||(playoff.homeGoals>playoff.awayGoals?playoff.home:playoff.awayGoals>playoff.homeGoals?playoff.away:null));
  return {season:c.season,league:c.leagueId,rank:row.rank,promoted:row.rank<=rules.automatic||winner===c.clubId};
 }

 // Use the same final league tie-breaker as the season table, and require the
 // full regular-season schedule rather than a temporary first/fourth place.
 function specialEligibility(c,record,history,maxRank){
  const requirement=maxRank===1?"정규 리그 최종 우승 (1위)":"정규 리그 최종 4위 이내";
  const events=(history||[]).filter(h=>!h.clubId||h.clubId===c?.clubId);
  const validRecord=record&&record.clubId===c?.clubId?record:null;
  const current=validRecord?.season===c?.season?validRecord:null;
  const used=!!current||events.some(h=>h.season===c?.season);
  if(used)return {canEnter:false,status:current?.status||"used",rank:null,requirement,reason:"이번 시즌 참가 기회를 사용했습니다."};
  if(!c?.season)return {canEnter:false,status:"pending",rank:null,requirement,reason:"정규 리그 종료 후 참가 자격이 확정됩니다."};
  const result=(row,season,league)=>{
   if(!row||!Number.isInteger(row.rank)||row.rank<1)throw Error("missing club");
   const prior=season!==c.season,base={rank:row.rank,qualificationSeason:season,qualificationLeague:league,requirement};
   const prefix=prior?season+" 시즌 최종 ":"최종 ";
   if(row.rank>maxRank)return {...base,canEnter:false,status:"ineligible",reason:prefix+row.rank+"위 · 참가 조건 미달"};
   // A ticket belongs to the qualifying regular season, not the season in
   // which the special tournament happens to be opened. Old records predate
   // the carry-over rule and therefore used their own season's ticket.
   if([validRecord,...events].some(h=>h&&(h.qualificationSeason||h.season)===season))
    return {...base,canEnter:false,status:"previous-used",reason:prefix+row.rank+"위 · 해당 시즌 참가 기회 사용 완료"};
   return {...base,canEnter:true,status:"eligible",reason:prefix+row.rank+"위 · 참가 자격 획득"};
  };
  if(c.completedSeason){
   try{
    const ids=c.worldMembership?.[c.leagueId]||[...new Set((c.fixtures||[]).flatMap(f=>[f.home,f.away]))];
    if(ids.length<2||!ids.includes(c.clubId))throw Error("invalid league");
    comp.rankingComplete(ids,c.fixtures);
    return result(rank(ids,c.fixtures,c.id+"|"+c.season+"|"+c.leagueId).find(r=>r.id===c.clubId),c.season,c.leagueId);
   }catch{return {canEnter:false,status:"pending",rank:null,requirement,reason:"정규 리그 전체 성적이 확정되어야 합니다."};}
  }
  // After promotion the current division no longer contains the old table.
  // Look up the immediately previous completed season in its archived division.
  const archived=(c.seasonHistory||[]).slice().reverse().find(h=>typeof h.season==="string"&&/^[0-9]{4}[/][0-9]{2}$/.test(h.season)&&yearAfter(h.season)===c.season);
  if(archived){
   const league=archived.ownLeague,table=archived.tables?.[league],row=Array.isArray(table)?table.find(r=>r.id===c.clubId):null;
   if(row&&Number.isInteger(row.rank)&&row.rank>=1&&row.rank<=table.length){
    return result(row,archived.season,league);
   }
  }
  return {canEnter:false,status:"pending",rank:null,requirement,reason:"정규 리그 종료 후 참가 자격이 확정됩니다."};
 }

 // All extra fixtures have stable season-scoped IDs and use the same stored results
 // as the live match engine. AI-only games are reproducible on reload.
 function penalties(c,f){if(f.leg===1)return f;
 if(f.leg===2){
  const h=f.homeGoals+f.firstAway,a=f.awayGoals+f.firstHome;
  f={...f,aggregate:[h,a]};
  if(h!==a)return {...f,tieWinner:h>a?f.home:f.away};
 }else if(f.homeGoals!==f.awayGoals)return f;const rand=rng(c.id+"|"+c.season+"|PK|"+f.id+"|"+f.home+"|"+f.away);let h=0,a=0,kicks=[];const kick=()=>{const k=rand()<.76;kicks.push(k);return +k};for(let i=0;i<5;i++){h+=kick();if(h>a+5-i||a>h+4-i)break;a+=kick();if(Math.abs(h-a)>4-i)break;}while(h===a){h+=kick();a+=kick();}return {...f,tieWinner:h>a?f.home:f.away,kicks,shootout:h+"–"+a,penaltyWinner:h>a?f.home:f.away};}
 const own=(c,f)=>[f.home,f.away].includes(c.clubId);
 const ratings=(c,teams)=>new Map(teams.map(t=>[t.id,c.worldStrengths?.[t.id]??strength(root.FIFOSRoster?.withTeam(c,t)||t)]));
 function resolve(c,f,rating,knockout,enabled){
  const saved=c.extraMatches?.[f.id];
  if(saved){if(!own(c,f)||!scored(saved)||saved.home!==f.home||saved.away!==f.away)throw Error("대회 경기 저장 오류");return {...f,...saved};}
  if(!enabled||own(c,f))return f;
  const result=score(c.id+"|"+c.season+"|"+f.id,f,rating);
  return knockout?penalties(c,result):result;
 }
 function pair(c,f,rating,enabled,secondDue,all){
  const first=resolve(c,{...f,leg:1,cup:f.cup+" 1차전",knockout:false},rating,false,enabled);
  all.push(first);
  if(!scored(first))return null;
  const last=resolve(c,{...f,id:f.id+"-L2",round:f.round+10,leagueRound:secondDue,home:f.away,away:f.home,leg:2,cup:f.cup+" 2차전",firstHome:first.homeGoals,firstAway:first.awayGoals},rating,true,enabled&&(!secondDue||c.round>=secondDue));
  all.push({...last,winner:last.tieWinner,penalties:!!last.penaltyWinner});
  return last.tieWinner;
 }
 function playoff(c,l,rows,upper,top){
  const matches=[],rating=ratings(c,l.teams.concat(upper.teams));
  for(let i=0;i<2;i++){
   const home=top.at(-3-i).id,away=rows[3-i].id;
   const f=resolve(c,{id:"SURV-"+l.id+"-"+i,home,away,round:201+i,cup:"단판 결정전",competition:"PO",knockout:true,upper:upper.id,lower:l.id},rating,true,true);
   const winner=scored(f)?f.penaltyWinner||(f.homeGoals>f.awayGoals?home:away):null;
   matches.push({...f,winner,penalties:!!f.penaltyWinner});
  }
  return {matches,due:matches.find(f=>own(c,f)&&!scored(f))||null};
 }
 function promotion(c,base){
  if(!c.completedSeason||!c.fixtures.every(scored))return null;
  const world=leagues(c,base),matches=[];
  for(const upper of world){
   const lower=world.find(l=>l.id===upper.id.slice(0,3)+(Number(upper.id.slice(3))+1));
   if(!lower||![upper.id,lower.id].includes(c.leagueId))continue;
   matches.push(...playoff(c,lower,table(c,lower,true),upper,table(c,upper,true)).matches);
  }
  return {matches,due:matches.find(f=>own(c,f)&&!scored(f))||null};
 }
 const stages={CEC:[4,8,12,17,22,27],CONF:[4,8,12,22,27]};
 function europe(c,base){
  const prior=(c.seasonHistory||[]).at(-1),out={};
  if(!prior?.europe)return out;
  const rating=ratings(c,base.flatMap(l=>l.teams));
  for(const [type,meta] of Object.entries(comp.EU)){
   const ids=prior.europe[type]||[];if(!ids.length)continue;
   const entries=ids.map(id=>({clubId:id,country:id.slice(0,3),place:prior.tables[id.slice(0,3)+"1"].find(r=>r.id===id).rank}));
   const draw=comp.europeanDraw(type,entries,c.season),expanded=draw.knockout===16,groupDays=draw.groups[0].teamIds.length>=5?5:3,dates=groupDays===5?[3,6,9,12,15,18,22,26,30]:expanded?[4,8,12,14,18,22,26]:stages[type],due=[],rounds=[];
   const wrap=(f,label,idx,ko)=>({...f,id:type+"-"+(ko?"K"+idx+"-":"G-")+f.id,round:300+(type==="CONF"?20:0)+idx,cup:label,competition:type,knockout:ko,leagueRound:dates[idx]});
   for(const g of draw.groups)g.fixtures=g.fixtures.map(f=>resolve(c,wrap(f,"조별리그 "+f.round+"차전",f.round-1,false),rating,false,c.round>=dates[f.round-1]));
   const groupFixtures=draw.groups.flatMap(g=>g.fixtures);due.push(...groupFixtures.filter(f=>own(c,f)&&!scored(f)&&c.round>=f.leagueRound));
   let champion=null;
   if(groupFixtures.every(scored)){
    const ranked=draw.groups.map(g=>rank(g.teamIds,g.fixtures,c.season+"|"+type+"|"+g.id));
    const qualify=ranked.flatMap(r=>r.slice(0,expanded?4:2));
    if(!expanded&&type==="CEC")qualify.push(...ranked.map(r=>r[2]).sort((a,b)=>b.points-a.points||b.gd-a.gd||b.gf-a.gf||b.w-a.w||fingerprint(c.season+"|"+a.id)-fingerprint(c.season+"|"+b.id)).slice(0,2));
    let ko=comp.cupDraw(qualify.map(r=>r.id),c.season+"|"+type);
    if(expanded){
      const fixtures=[];
      for(let k=0;k<4;k++)for(let j=0;j<2;j++)fixtures.push({id:"R1-"+(fixtures.length+1),home:ranked[k][j].id,away:ranked[(k+1)%4][3-j].id});
      ko={...ko,fixtures};
    }
    for(let idx=groupDays;idx<dates.length;idx++){
     const label=ko.fixtures.length===1?"결승":ko.fixtures.length*2+"강";
     // Keep completed two-leg finals in old careers. An outstanding return
     // fixture becomes the single final, without importing the prior score.
     const final=ko.fixtures.length===1,baseFinal=final&&wrap(ko.fixtures[0],label,idx,true);
     const oldFirst=final&&c.extraMatches?.[baseFinal.id]?.leg===1;
     const last=oldFirst&&c.extraMatches?.[baseFinal.id+"-L2"];
     if(expanded&&(!final||last?.leg===2)){
      const legs=[];
      for(const f of ko.fixtures)pair(c,wrap(f,label,idx,true),rating,c.round>=dates[idx],dates[idx]+2,legs);
      for(const n of [1,2]){
       const fixtures=legs.filter(f=>f.leg===n);
       if(fixtures.length)rounds.push({label:label+" "+n+"차전",fixtures});
      }
      due.push(...legs.filter(f=>own(c,f)&&!scored(f)&&c.round>=f.leagueRound));
      if(legs.length!==ko.fixtures.length*2||!legs.every(scored))break;
      ko=comp.advanceCup({...ko,fixtures:legs.filter(f=>f.leg===2)},c.season+"|"+type);
      if(ko.champion){champion=ko.champion;break;}
      continue;
     }
     const fixtures=ko.fixtures.map(f=>{
      const single=oldFirst?{...baseFinal,id:baseFinal.id+"-L2",home:f.away,away:f.home,round:baseFinal.round+10}:wrap(f,label,idx,true);
      return resolve(c,single,rating,true,c.round>=dates[idx]);
     });
     rounds.push({label,fixtures});due.push(...fixtures.filter(f=>own(c,f)&&!scored(f)&&c.round>=f.leagueRound));
     if(!fixtures.every(scored))break;
     ko=comp.advanceCup({...ko,fixtures},c.season+"|"+type);if(ko.champion){champion=ko.champion;break;}
    }
   }
   out[type]={...draw,rounds,champion,due,qualified:ids.includes(c.clubId)};
  }
  return out;
 }
 function extraDue(c,base){return Object.values(europe(c,base)).flatMap(t=>t.due).sort((a,b)=>a.leagueRound-b.leagueRound)[0]||promotion(c,base)?.due||null;}
 function storeExtra(c,base,f){
  const pending=extraDue(c,base);
  if(!pending||pending.id!==f.id||pending.home!==f.home||pending.away!==f.away||!scored(f))throw Error("진행할 대회 경기와 결과가 일치하지 않습니다.");
  // Match output provides scores/report only; the pending fixture owns the
  // stage, first-leg result, round and knockout status. Never trust a stale
  // aggregate or winner supplied by the simulator or an earlier leg.
  const {id,home,away,round,leagueRound,competition,cup,leg,knockout,firstHome,firstAway,upper,lower,aggregate,tieWinner,winner,penaltyWinner,kicks,shootout,...result}=f;
  const game={...pending,...result};
  const final=pending.knockout?penalties(c,game):game;
  return {...c,extraMatches:{...c.extraMatches,[pending.id]:final}};
 }
 function europeArchive(c,base){const clean=({report,kicks,...f})=>f;return Object.fromEntries(Object.entries(europe(c,base)).map(([k,t])=>[k,{...t,due:[],groups:t.groups.map(g=>({...g,fixtures:g.fixtures.map(clean)})),rounds:t.rounds.map(r=>({...r,fixtures:r.fixtures.map(clean)}))}]));}
 // Use the archived divisions and results, even after the club has moved.
 function seasonRecord(result,id){
  const league=result.ownLeague,row=result.tables?.[league]?.find(x=>x.id===id);
  if(!row)return null;
  const next=result.newLeague||league,up=Number(next.slice(3))<Number(league.slice(3)),down=Number(next.slice(3))>Number(league.slice(3));
  const playoff=Object.values(result.playoffs||{}).flat().find(f=>f.home===id||f.away===id);
  const ticket=Object.keys(result.europe||{}).find(k=>result.europe[k].includes(id));
  const outcome=up?(playoff?"플레이오프 승격":"자동 승격"):down?(playoff?"플레이오프 강등":"자동 강등"):playoff?(playoff.home===id?"플레이오프 잔류":"승격 실패 · 잔류"):"잔류";
  const title=row.rank===1?(up?"리그 우승 · 자동 승격":"리그 우승"):outcome;
  const trophies=row.rank===1?[league]:[],cups=[];
  function cup(key,rounds,champion){
   const last=(rounds||[]).slice().reverse().find(r=>r.fixtures?.some(f=>[f.home,f.away].includes(id)&&scored(f)));
   if(!last)return;
   const f=last.fixtures.find(f=>[f.home,f.away].includes(id)&&scored(f));
   const label=last.label||f.cup||last.roundName||"컵 경기";
   const finalLabel=/(?:^|\s)결승(?:전)?(?:\s|$)/.test(label);
   const final=last.fixtures.length===1&&f.leg!==1&&!last.byes?.length&&
    (finalLabel||(label==="컵 경기"&&[f.home,f.away].includes(champion)));
   const winner=champion||f.tieWinner||f.penaltyWinner||(f.homeGoals===f.awayGoals?null:f.homeGoals>f.awayGoals?f.home:f.away);
   const won=final&&winner===id;
   if(won)trophies.push(key);
   cups.push({key,stage:won?"우승":final&&winner?"준우승":label.replace(/ [12]차전$/,""),final:final&&winner?f:null});
  }
  cup(league.slice(0,3)+"-CUP",result.domestic,result.domesticChampion);
  for(const [key,t] of Object.entries(result.continental||{})){
   if(t.groups?.some(g=>g.teamIds.includes(id))&&!t.rounds?.some(r=>r.fixtures.some(f=>[f.home,f.away].includes(id))))cups.push({key,stage:"조별리그",final:null});
   else cup(key,t.rounds,t.champion);
  }
  return {row,league,next,up,down,playoff,ticket,title,trophies,cups,season:result.season};
 }
 function complete(c,base){
  if(!c.completedSeason||!c.fixtures.every(scored))throw Error("정규 리그를 모두 마쳐야 합니다.");
  if(extraDue(c,base))throw Error("남은 승강 플레이오프 또는 유럽 대항전 경기를 먼저 완료하세요.");
  const world=leagues(c,base),by=new Map(world.map(l=>[l.id,l])),tables={},moves=[],playoffs={};
  for(const l of world){const fs=fixtures(c,l,true);comp.rankingComplete(l.teams.map(t=>t.id),fs);tables[l.id]=rank(l.teams.map(t=>t.id),fs,c.id+"|"+c.season+"|"+l.id);}
  for(const upper of world){const lower=by.get(upper.id.slice(0,3)+(Number(upper.id.slice(3))+1));if(!lower)continue;
   const ru=comp.leagueRules(upper.id),rl=comp.leagueRules(lower.id),po=playoff(c,lower,tables[lower.id],upper,tables[upper.id]);playoffs[lower.id]=po.matches.map(({report,kicks,...f})=>f);
   const swaps=po.matches.filter(f=>f.winner===f.away),up=tables[lower.id].slice(0,rl.automatic).map(r=>r.id).concat(swaps.map(f=>f.away)),down=tables[upper.id].slice(-ru.relegation).map(r=>r.id).concat(swaps.map(f=>f.home));
   if(up.length!==down.length||!up.length)throw Error("승강 규정 불일치: "+upper.id);
   for(const id of up)moves.push({id,from:lower.id,to:upper.id});
   for(const id of down)moves.push({id,from:upper.id,to:lower.id});
  }
  if(new Set(moves.map(m=>m.id)).size!==moves.length)throw Error("구단 중복 이동");
  const next=membership(world);
  for(const l of world)next[l.id]=next[l.id].filter(id=>!moves.some(m=>m.id===id));
  for(const m of moves)next[m.to].push(m.id);
  const ownMove=moves.find(m=>m.id===c.clubId),newLeague=ownMove?.to||c.leagueId;
  const europe={CEC:[],CONF:[]};
  for(const l of world.filter(l=>l.id.endsWith("1")))for(const [k,places] of [["CEC",[1,2,3,4]],["CONF",[5,6,7,8]]])for(const p of places)europe[k].push(tables[l.id][p-1].id);
  leagues({...c,worldMembership:next},base);
  return {leagueResults:Object.fromEntries(world.map(l=>[l.id,fixtures(c,l,true).map(f=>[f.round,f.home,f.away,f.homeGoals,f.awayGoals,(f.report?.addedTime||f.addedTime)?.first?.minutes,(f.report?.addedTime||f.addedTime)?.second?.minutes])])),transfers:["sales","signings","leagueDeals"].flatMap(k=>(c[k]||[]).slice(c.transferStart?.[k]||0).map(d=>({...d,seller:d.seller||(k==="sales"?c.clubId:null),buyer:d.buyer||(k==="signings"?c.clubId:null)}))).map(d=>({playerId:d.player?.id,seller:d.seller,buyer:d.buyer,amount:d.fee??d.amount})),domesticChampion:c.crownCup?.champion,domestic:c.crownCup?.rounds?.map(r=>({...r,fixtures:r.fixtures.map(({report,kicks,...f})=>f)})),season:c.season,tables,moves,playoffs,europe,ownLeague:c.leagueId,newLeague,next,continental:europeArchive(c,base)};
 }
 function carry(c){
  const managed=root.FIFOSJourney?.managed(c)||c.fixtures.filter(f=>scored(f)&&[f.home,f.away].includes(c.clubId)).map(f=>({f,club:c.clubId})),own=managed.map(x=>x.f),
   cup=Object.entries(c.matchRewards||{}).filter(([k,r])=>k.startsWith(c.season+"|cup|")&&(r.ticket===1||r.careerMatch===true));
  const prev=c.seasonCarry||{},mgr=root.FIFOSPlayerPacks?.managerProgress(c,undefined,true),participation=root.FIFOSGrowth?.participation(c);
  const creditedTickets=(prev.ticketMatches??prev.matches??0)+own.length+cup.filter(([,r])=>r.ticket===1).length;
  return {matches:(prev.matches||0)+own.length+cup.length,ticketMatches:creditedTickets,ep:(prev.ep||0)+managed.reduce((n,{f,club})=>n+300+(f.home===club?f.homeGoals>f.awayGoals:f.awayGoals>f.homeGoals)*150,0)+cup.reduce((n,[,r])=>n+(r.ep||0),0),
   managerMatches:mgr?.played??((prev.managerMatches||0)+own.length+cup.length),
   managerXP:mgr?.xp??((prev.managerXP||0)+own.length+cup.length),
   appearances:participation?.credits||prev.appearances||{},
   actualAppearances:participation?.played||prev.actualAppearances||{},actualAppearancesComplete:participation?.complete??false};
 }
 function advance(c,base,archiveExtra={}){
  const result=complete(c,base),raw=base.flatMap(l=>l.teams).find(t=>t.id===c.clubId);
  let closed=root.FIFOSSquadDevelopment?.returnAll(c)||c;
  // Archive still-open tournaments before changing seasons; preserve earned receipts.
  for(const api of [root.FIFOSLegendaryLeague,root.FIFOSStarChallengerLeague]){
   if(api?.current(closed)?.status==="active")closed=api.withdraw(closed,"season-ended");
  }
  let settled={...closed,fitness:{},discipline:{}};
  if(root.ClubDesk&&!c.settledContracts)settled=root.ClubDesk.settle(settled,raw);
  const {next,...history}=result;
  const managed=root.FIFOSJourney?.managed(c);
  // The club at settlement and manager-only league record remain available
  // even when the manager later accepts an appointment at a different team.
  const managedStats=managed?.reduce((a,{f,club})=>{const home=f.home===club,gf=home?f.homeGoals:f.awayGoals,ga=home?f.awayGoals:f.homeGoals;if(!scored(f))return a;a.gf+=gf;a.ga+=ga;if(gf>ga)a.w++;else if(gf<ga)a.l++;else a.d++;return a;},{w:0,d:0,l:0,gf:0,ga:0});
  let out={...settled,seasonGoal:null,quickLeft:0,transferStart:Object.fromEntries(["sales","signings","leagueDeals"].map(k=>[k,c[k]?.length||0])),worldMembership:next,franceCupExpanded:true,italyCupTierCount:4,germanyCupTierCount:4,season:yearAfter(c.season),leagueId:result.newLeague,round:1,completedSeason:false,settledContracts:false,seasonCarry:carry(c),seasonHistory:[...(c.seasonHistory||[]),{...history,...archiveExtra,clubId:c.clubId,...(managedStats?{managedStats}:{}),seasonGoal:c.seasonGoal||null}],fixtures:core.schedule(next[result.newLeague]),fitness:{},discipline:{},bids:{},market:{week:c.market?.week||0,list:{...settled.market?.list},offers:{},wait:{}},latestRound:null,crownCup:null,extraMatches:{}};
  if(root.FIFOSCareerDevelopment)out=root.FIFOSCareerDevelopment.rollover(c,out);
  if(root.FIFOSJourney)out=root.FIFOSJourney.rollover(c,out);
  if(root.ClubDesk)out.discipline=root.ClubDesk.contractDiscipline(out);
  // Keep contracts, EP, cards, training, registered squad and transfer history.
  out.worldStrengths=Object.fromEntries(base.flatMap(l=>l.teams.map(t=>[t.id,strength(root.FIFOSRoster?.withTeam(out,t)||t)])));
  if(root.FIFOSReferees)out.fixtures=out.fixtures.map(f=>root.FIFOSReferees.attach(out,f));
  return out;
 }
 root.FIFOSWorldSeason={specialEligibility,leagueRewardResult,seasonOutlook,setSeasonGoal,seasonRecord,backgroundTime,penalties,membership,leagues,fixtures,table,complete,advance,yearAfter,promotion,europe,extraDue,storeExtra};
})(globalThis);

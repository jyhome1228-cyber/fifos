"use strict";
(function(root){
 const core=root.FIFOSCore,comp=root.FIFOSCompetitions;
 const scored=f=>Number.isInteger(f.homeGoals)&&Number.isInteger(f.awayGoals);
 const fingerprint=s=>{let x=2166136261;for(const c of String(s)){x=Math.imul(x^c.charCodeAt(0),16777619)}return x>>>0;};
 function rng(seed){let x=fingerprint(seed)||1;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};}
 function yearAfter(season){const y=Number(season.slice(0,4))+1;return y+"/"+String((y+1)%100).padStart(2,"0");}
 function membership(world){return Object.fromEntries(world.map(l=>[l.id,l.teams.map(t=>t.id)]));}
 function leagues(c,base){
  if(!c?.worldMembership)return base;
  const by=new Map(base.flatMap(l=>l.teams.map(t=>[t.id,t]))),seen=new Set();
  const out=base.map(l=>{
   const ids=c.worldMembership[l.id];
   if(!Array.isArray(ids)||ids.length!==l.teams.length)throw Error("시즌 리그 구단 수 오류: "+l.id);
   const teams=ids.map(id=>{const t=by.get(id);if(!t||seen.has(id)||!l.id.startsWith(id.slice(0,3)))throw Error("시즌 구단 배정 오류: "+id);seen.add(id);return t;});
   return {...l,teams,ready:teams.every(t=>t.players?.length>=11&&t.startingXI?.length===11)};
  });
  if(seen.size!==by.size)throw Error("시즌 구단 누락");
  return out;
 }
 function strength(t){const by=new Map(t.players.map(p=>[p.id,p.overall]));const ovrs=t.startingXI.map(id=>by.get(id)).filter(Number.isFinite);return ovrs.length?ovrs.reduce((a,b)=>a+b,0)/ovrs.length:65;}
 function goals(lambda,rand){let p=1,k=0;const stop=Math.exp(-lambda);do{k++;p*=rand();}while(p>stop&&k<11);return k-1;}
 function score(seed,f,rating){
  const rand=rng(seed+"|"+f.home+"|"+f.away+"|"+f.round),delta=(rating.get(f.home)-rating.get(f.away))*.057;
  const clamp=v=>Math.max(.25,Math.min(3.8,v));
  return {...f,homeGoals:goals(clamp(1.48+delta),rand),awayGoals:goals(clamp(1.15-delta),rand)};
 }
 // Background leagues use a deterministic lightweight score simulation. The user's
 // division always uses its actual stored match-engine results, never regenerated.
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
 function playoff(c,l,rows){
  const rules=comp.leagueRules(l.id),q=rules.playoff.map(p=>rows[p-1].id),rating=new Map(l.teams.map(t=>[t.id,strength(root.FIFOSRoster?.withTeam(c,t)||t)])),matches=[];
  function play(a,b,round){const f=score(c.id+"|"+c.season+"|PO|"+l.id,{home:a,away:b,round},rating);const win=f.homeGoals>f.awayGoals?a:f.homeGoals<f.awayGoals?b:rng(c.id+"|"+c.season+"|PO|pen|"+l.id+"|"+a+"|"+b)()<.5?a:b;matches.push({...f,winner:win,penalties:f.homeGoals===f.awayGoals});return win;}
  if(!q.length)return {matches,winner:null};
  const a=play(q[0],q[3],1),b=play(q[1],q[2],2);return {matches,winner:play(a,b,3)};
 }
 function complete(c,base){
  if(!c.completedSeason||!c.fixtures.every(scored))throw Error("정규 리그를 모두 마쳐야 합니다.");
  const world=leagues(c,base),by=new Map(world.map(l=>[l.id,l])),tables={},moves=[],playoffs={};
  for(const l of world){const fs=fixtures(c,l,true);comp.rankingComplete(l.teams.map(t=>t.id),fs);tables[l.id]=rank(l.teams.map(t=>t.id),fs,c.id+"|"+c.season+"|"+l.id);}
  for(const upper of world){const lower=by.get(upper.id.slice(0,3)+(Number(upper.id.slice(3))+1));if(!lower)continue;
   const ru=comp.leagueRules(upper.id),rl=comp.leagueRules(lower.id),po=playoff(c,lower,tables[lower.id]);playoffs[lower.id]=po.matches;
   const up=tables[lower.id].slice(0,rl.automatic).map(r=>r.id).concat(po.winner?[po.winner]:[]),down=tables[upper.id].slice(-ru.relegation).map(r=>r.id);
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
  for(const l of world.filter(l=>l.id.endsWith("1")))for(const [k,places] of [["CEC",[1,2,3]],["CONF",[4,5]]])for(const p of places)europe[k].push(tables[l.id][p-1].id);
  leagues({...c,worldMembership:next},base);
  return {season:c.season,tables,moves,playoffs,europe,ownLeague:c.leagueId,newLeague,next};
 }
 function carry(c){
  const own=c.fixtures.filter(f=>scored(f)&&[f.home,f.away].includes(c.clubId)),
   cup=Object.entries(c.matchRewards||{}).filter(([k,r])=>k.startsWith(c.season+"|cup|")&&r.ticket===1);
  const prev=c.seasonCarry||{},mgr=root.FIFOSPlayerPacks?.managerProgress(c,undefined,true);
  return {matches:(prev.matches||0)+own.length+cup.length,ep:(prev.ep||0)+own.reduce((n,f)=>n+300+(f.home===c.clubId?f.homeGoals>f.awayGoals:f.awayGoals>f.homeGoals)*150,0)+cup.reduce((n,[,r])=>n+(r.ep||0),0),
   managerMatches:mgr?.played??((prev.managerMatches||0)+own.length+cup.length),
   managerXP:mgr?.xp??((prev.managerXP||0)+own.length+cup.length),
   appearances:root.FIFOSGrowth?.appearances(c)||prev.appearances||{}};
 }
 function advance(c,base,archiveExtra={}){
  const result=complete(c,base),raw=base.flatMap(l=>l.teams).find(t=>t.id===c.clubId);
  let settled={...c,fitness:{},discipline:{}};
  if(root.ClubDesk&&!c.settledContracts)settled=root.ClubDesk.settle(settled,raw);
  const {next,...history}=result;
  const out={...settled,worldMembership:next,season:yearAfter(c.season),leagueId:result.newLeague,round:1,completedSeason:false,settledContracts:false,seasonCarry:carry(c),seasonHistory:[...(c.seasonHistory||[]),{...history,...archiveExtra}],fixtures:core.schedule(next[result.newLeague]),fitness:{},discipline:{},bids:{},latestRound:null,crownCup:null};
  // Keep contracts, EP, cards, training, registered squad and transfer history.
  out.worldStrengths=Object.fromEntries(base.flatMap(l=>l.teams.map(t=>[t.id,strength(root.FIFOSRoster?.withTeam(out,t)||t)])));
  if(root.FIFOSReferees)out.fixtures=out.fixtures.map(f=>root.FIFOSReferees.attach(out,f));
  return out;
 }
 root.FIFOSWorldSeason={membership,leagues,fixtures,table,complete,advance,yearAfter};
})(globalThis);

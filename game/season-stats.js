"use strict";
(function(root){
 const METRICS={goals:"득점",assists:"도움",rating:"평균 평점",cleanSheets:"무실점(GK)",mom:"MOM",saves:"선방",appearances:"출전",minutes:"출전 시간",shots:"슈팅"};
 const round2=n=>Math.round(n*100)/100;
 function isRated(f){return f.report?.ratings?.version===1&&Array.isArray(f.report.ratings.home)&&f.report.ratings.home.length>0&&Array.isArray(f.report.ratings.away)&&f.report.ratings.away.length>0;}
 function summarize(career,league,round=null,clubId=null){
  if(root.FIFOSRoster)league=root.FIFOSRoster.withLeague(career,league);
  if(career.leagueId!==league.id)throw Error("리그 기록 불일치");
  const all=career.fixtures.filter(f=>round===null||f.round===round),played=all.filter(root.FIFOSMatch.played),rated=played.filter(isRated),map=new Map(),catalog=new Map();
  for(const team of league.teams)for(const p of team.players||[])catalog.set(p.id,{id:p.id,teamId:team.id,name:p.nameKo||p.name||p.id,age:root.FORZAPlayerProfiles?root.FORZAPlayerProfiles.profileAge(p,root.FORZAPlayerProfiles.profileDate(career,league)):Number.isFinite(p.age)?p.age:null,position:p.position});
  for(const p of root.FIFOSRoster?.archived(career)||[])if(!catalog.has(p.id))catalog.set(p.id,{id:p.id,teamId:career.clubId,name:p.nameKo||p.name||p.id,age:root.FORZAPlayerProfiles?root.FORZAPlayerProfiles.profileAge(p,root.FORZAPlayerProfiles.profileDate(career,league)):Number.isFinite(p.age)?p.age:null,position:p.position});
  const rounds=[...new Set(rated.map(f=>f.round))].sort((a,b)=>a-b),playedRounds=[...new Set(played.map(f=>f.round))].sort((a,b)=>a-b),completeRounds=playedRounds.filter(n=>{const list=all.filter(f=>f.round===n);return list.length>0&&list.every(f=>root.FIFOSMatch.played(f)&&isRated(f));});
  for(const f of rated)for(const side of ["home","away"]){if(clubId&&f[side]!==clubId)continue;const other=side==="home"?"away":"home";
   for(const p of root.FIFOSRatings.rows(f.report,side)){if(p.minutes<=0)continue;const meta=catalog.get(p.id)||{id:p.id,teamId:f[side],name:p.id,age:null,position:p.position};
    let row=map.get(p.id);if(!row){row={...meta,appearances:0,minutes:0,ratingTotal:0,goals:0,assists:0,shots:0,onTarget:0,saves:0,cleanSheets:0,mom:0,yellow:0,red:0,positions:{}};map.set(p.id,row);}
    row.appearances++;row.minutes+=p.minutes;row.ratingTotal+=Math.round(p.rating*10);for(const k of ["goals","assists","shots","onTarget","saves","yellow","red"])row[k]+=p[k]||0;
    if(p.position==="GK"&&p.minutes>=60&&f[other+"Goals"]===0)row.cleanSheets++;
    if(f.report.ratings.mom?.id===p.id&&f.report.ratings.mom?.side===side)row.mom++;
    row.positions[p.position]=(row.positions[p.position]||0)+p.minutes;
   }
  }
  const players=[...map.values()].map(p=>({...p,rating:round2(p.ratingTotal/10/p.appearances),position:Object.entries(p.positions).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0]?.[0]||p.position}));
  const minApps=Math.max(1,Math.ceil(rounds.length/2)),minMinutes=round===null?45*minApps:20,qualifies=p=>p.appearances>=minApps&&p.minutes>=minMinutes;
  return {players,round,played:played.length,rated:rated.length,total:all.length,rounds,playedRounds,completeRounds,complete:all.length>0&&rated.length===all.length,minApps,minMinutes,qualifies};
 }
 function order(a,b){return b.rating-a.rating||b.goals-a.goals||b.assists-a.assists||b.mom-a.mom||b.minutes-a.minutes||a.id.localeCompare(b.id);}
 function leaderboard(summary,key,clubId=null){if(!Object.hasOwn(METRICS,key))throw Error("기록 기준 오류");
  let list=summary.players.filter(p=>!clubId||p.teamId===clubId);
  if(key==="rating")list=list.filter(summary.qualifies);else if(key==="cleanSheets"||key==="saves")list=list.filter(p=>p.position==="GK"&&p[key]>0);else list=list.filter(p=>p[key]>0);
  list.sort((a,b)=>b[key]-a[key]||order(a,b));let prev=null,rank=0;return list.map((p,i)=>{if(i===0||p[key]!==prev)rank=i+1;prev=p[key];return {...p,rank};});
 }
 function bestXI(summary){const quotas=[["GK",1],["DEF",4],["MID",3],["ATT",3]],used=new Set();return quotas.map(([group,count])=>({group,players:Array.from({length:count},()=>{const p=summary.players.filter(p=>!used.has(p.id)&&summary.qualifies(p)&&root.FIFOSRatings.group(p.position)===group).sort(order)[0];if(!p)return null;used.add(p.id);return p;})}));}
 function awards(summary){const shared=key=>{const list=leaderboard(summary,key);return list.filter(p=>p.rank===1);},qualified=summary.players.filter(summary.qualifies).sort(order),young=qualified.filter(p=>p.age!==null&&p.age<=21);
  return {final:summary.round===null&&summary.complete,categories:[{key:"goals",label:"득점왕",players:shared("goals")},{key:"assists",label:"도움왕",players:shared("assists")},{key:"rating",label:"올해의 선수",players:qualified.slice(0,1)},{key:"cleanSheets",label:"골든 글러브",players:shared("cleanSheets")},{key:"mom",label:"최다 MOM",players:shared("mom")},{key:"rating",label:"올해의 U21 선수",players:young.slice(0,1)}],xi:bestXI(summary)};
 }
 // Keep only our side's league performances, even for players who transfer mid-season.
 function clubSeason(c,l){
  const fixtures=c.fixtures.filter(f=>f.home===c.clubId||f.away===c.clubId);
  const own=summarize({...c,fixtures},l,null,c.clubId);
  return {played:own.played,rated:own.rated,players:own.players.map(({id,name,position,appearances,minutes,goals,assists,mom,cleanSheets,ratingTotal})=>
   ({id,name,position,appearances,minutes,goals,assists,mom,cleanSheets,ratingTotal}))};
 }
 function podium(summary){
  const a=awards(summary);
  if(!a.final)return {awards:[],bestXI:[]};
  return {
   awards:a.categories.map(x=>({label:x.label,players:x.players.map(p=>({id:p.id,name:p.name,teamId:p.teamId,value:p[x.key]}))})),
   bestXI:a.xi.map(({group,players})=>({group,players:players.map(p=>p&&({id:p.id,name:p.name,teamId:p.teamId,position:p.position,rating:p.rating}))}))
  };
 }
 function archive(c,l,summary=summarize(c,l)){
  return {clubStats:clubSeason(c,l),...podium(summary)};
 }
 function careerBook(c,l,summary=summarize(c,l)){
  const now={season:c.season,ownLeague:l.id,...(summary.complete?archive(c,l,summary):{clubStats:clubSeason(c,l)})};
  const history=[now,...(c.seasonHistory||[]).slice().reverse()],players=new Map(),boots=[];
  let missing=0,unrated=0;
  for(const h of history){
   const winners=h.awards?.find(a=>a.label==="득점왕")?.players||[];
   if(winners.length)boots.push({season:h.season,league:h.ownLeague,winners});
   if(!h.clubStats){missing++;continue}
   unrated+=h.clubStats.played-h.clubStats.rated;
   for(const p of h.clubStats.players){
    if(!players.has(p.id))players.set(p.id,{id:p.id,name:p.name,position:p.position,seasons:[]});
    const total=players.get(p.id);
    total.seasons.push({...p,season:h.season,league:h.ownLeague});
    for(const k of ["appearances","minutes","goals","assists","mom","cleanSheets","ratingTotal"])total[k]=(total[k]||0)+p[k];
    total.rating=round2(total.ratingTotal/10/total.appearances);
   }
  }
  return {players:[...players.values()],boots,missing,unrated};
 }
 root.FIFOSSeasonStats={podium,archive,careerBook,METRICS,isRated,summarize,leaderboard,bestXI,awards};
})(globalThis);

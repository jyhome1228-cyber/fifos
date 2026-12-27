"use strict";
(function(root){
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const hash=s=>{let h=2166136261;for(const ch of String(s))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;};
 const sameLine=(a,b)=>root.FIFOSRatings?root.FIFOSRatings.group(a.position)===root.FIFOSRatings.group(b.position):a.position===b.position;
 const mentorScore=(c,p)=>Number.isFinite(p.stats?.leadership)?p.stats.leadership:clamp(Math.round(60+(p.age-28)*1.5+(p.overall-65)*.25+(root.FIFOSMindset?.info(c,p).type===4?5:0)),0,100);
 const read=c=>({version:1,games:0,minutes:{},mentors:{},loans:{},returns:[],receipts:{},...c?.squadDevelopment});
 const active=(c,id)=>read(c).loans[id]?.status==="active"?read(c).loans[id]:null;
 const write=(c,d)=>({...c,squadDevelopment:d});
 function competition(c,t,p,plan){const d=read(c),rows=d.minutes[p.id]||[],mins=rows.reduce((n,r)=>n+r.minutes,0),starts=rows.filter(r=>r.started).length;
  const L=root.FIFOSLineup,slots=L.slots(plan.formation),index=slots.findIndex((s,i)=>plan.ids[i]===p.id),positions=slots.filter(s=>sameLine(p,s)&&L.fit(p,s.position)>=.95);
  const fit=q=>Math.max(0,...positions.map(s=>L.fit(q,s.position))),rank=t.players.filter(q=>sameLine(q,p)&&fit(q)>=.95&&!root.FIFOSDiscipline?.blocked(c.discipline,q.id)).map(q=>({id:q.id,name:q.nameKo||q.name,score:Math.round(q.overall*fit(q)*(root.FIFOSFitness?.factor(root.FIFOSFitness.value(c.fitness,q.id))??1)),starter:plan.ids.includes(q.id)})).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  const role=t.startingXI.includes(p.id)||rank.filter(q=>q.id!==p.id&&q.score>(rank.find(r=>r.id===p.id)?.score||p.overall)).length===0?"regular":p.age<=23?"prospect":"rotation";
  const goal=role==="regular"?65:role==="rotation"?32:20,avg=rows.length?Math.round(mins/rows.length):null,shortfall=avg===null?0:Math.max(0,goal-avg);
  return {rows,mins,starts,avg,goal,shortfall,role,rank:rank.findIndex(q=>q.id===p.id)+1,rivals:rank.filter(q=>q.id!==p.id).slice(0,3),starter:index>=0};
 }
 function mentorOptions(c,t,p){if(p.age>23||active(c,p.id))return [];const d=read(c);return t.players.filter(q=>q.id!==p.id&&q.age>=30&&sameLine(q,p)&&!active(c,q.id)&&!root.FIFOSDiscipline?.blocked(c.discipline,q.id)&&mentorScore(c,q)>=65&&Object.values(d.mentors).filter(m=>m.id===q.id&&m.youth!==p.id).length<2).sort((a,b)=>mentorScore(c,b)-mentorScore(c,a)).slice(0,4);}
 function mentor(c,t,id,veteran){const p=t.players.find(p=>p.id===id),d=read(c),mentors={...d.mentors};if(t.id!==c.clubId||!p)throw Error("등록된 선수만 멘토링할 수 있습니다.");
  if(veteran==="off"){delete mentors[id];return write(c,{...d,mentors});}
  const q=mentorOptions(c,t,p).find(q=>q.id===veteran);if(!q)throw Error("동일 포지션군의 30세 이상 멘토 적합도 65 이상 선수로 지정하세요.");
  mentors[id]={id:q.id,youth:id,name:q.nameKo||q.name,boost:clamp(.04+(mentorScore(c,q)-65)*.002,.04,.10),sessions:mentors[id]?.id===q.id?mentors[id].sessions||0:0};return write(c,{...d,mentors});}
 function mentorBoost(c,p){const m=read(c).mentors[p.id];if(!m||active(c,p.id)||active(c,m.id)||c.sales?.some(x=>x.player.id===p.id)||c.freeAgents?.some(x=>x.id===p.id)||c.sales?.some(x=>x.player.id===m.id)||c.freeAgents?.some(x=>x.id===m.id)||c.cardArchive?.some(x=>x.id===m.id)||root.FIFOSDiscipline?.blocked(c.discipline,m.id)||(root.FIFOSFitness?.value(c.fitness,m.id)??100)<60)return 0;return clamp(m.boost||0,0,.10);}
 function loanOptions(c,t,p,league){if(!p||p.age>23||active(c,p.id)||root.FIFOSDiscipline?.blocked(c.discipline,p.id)||p.specialOrigin==="pack"||t.players.length<=18||p.position==="GK"&&t.players.filter(q=>q.position==="GK").length<=2||c.office?.active?.id===p.id||c.market?.offers?.[p.id]||c.market?.list?.[p.id]||Object.keys(read(c).loans).length>=3)return [];
  const L=root.FIFOSLineup;return (league?.teams||[]).filter(q=>q.id!==t.id&&q.players.length>=18&&!q.players.some(x=>x.id===p.id)).map(q=>{const competitors=q.players.filter(x=>sameLine(x,p)&&L.fit(x,p.position)>=.95);const rank=1+competitors.filter(x=>x.overall*L.fit(x,p.position)>p.overall+1).length;return {id:q.id,name:q.nameKo||q.name,rank,minutes:rank<=1?74:rank===2?53:rank===3?36:22};}).sort((a,b)=>a.rank-b.rank||a.id.localeCompare(b.id)).slice(0,3);}
 function loan(c,t,id,league,destination){const p=t.players.find(p=>p.id===id),option=loanOptions(c,t,p,league).find(q=>q.id===destination);if(t.id!==c.clubId||!option)throw Error("임대 가능 선수와 구단을 확인하세요.");
  const d=read(c),remaining={...t,players:t.players.filter(q=>q.id!==id)},plan=root.FIFOSDiscipline.plan(remaining,c.lineup||root.FIFOSLineup.defaultPlan(t),c.discipline,c.fitness);
  const team=league.teams.find(q=>q.id===destination),shirtNumber=Array.from({length:99},(_,i)=>i+1).find(n=>!team.players.some(q=>q.shirtNumber===n));if(!shirtNumber)throw Error("임대 구단에 등번호가 없습니다.");
  const D=root.FIFOSDevelopment,dev=D.read(c),plans={...dev.plans};delete plans[id];
  const {matchSkills,growthSignature,...base}=p;const player={...base,clubId:destination,shirtNumber,loanOrigin:c.clubId};
  return write({...c,lineup:plan,development:{...dev,plans,focus:dev.focus.filter(x=>x!==id)}},{...d,loans:{...d.loans,[id]:{status:"active",id,clubId:destination,clubName:option.name,player,expected:option.minutes,season:c.season,startRound:c.round,games:0,minutes:0,points:0,remaining:6,history:[]}}});}
 function recall(c,id,reason="감독 복귀 요청"){const d=read(c),r=d.loans[id];if(!r)throw Error("임대 중인 선수가 아닙니다.");const loans={...d.loans};delete loans[id];return write(c,{...d,loans,returns:[{...r,status:"returned",reason,returnSeason:c.season,returnRound:c.round},...d.returns].slice(0,12)});}
 function returnAll(c){for(const id of Object.keys(read(c).loans))c=recall(c,id,"시즌 종료 복귀");return c;}
 function roster(c,t){const d=read(c),loans=Object.values(d.loans);if(!loans.length)return t;
  if(t.id===c.clubId){const ids=new Set(loans.map(r=>r.id)),players=t.players.filter(p=>!ids.has(p.id));if(players.length===t.players.length)return t;return {...t,players,startingXI:t.startingXI.filter(id=>!ids.has(id))};}
  const incoming=loans.filter(r=>r.clubId===t.id&&!t.players.some(p=>p.id===r.id));if(!incoming.length)return t;
  return {...t,players:[...t.players,...incoming.map(r=>root.FIFOSGrowth?.apply(c,r.player)||r.player)]};}
 function actualMinutes(f,club,id){const side=f?.home===club?"home":f?.away===club?"away":null;if(!side||!f.report)return null;const rows=f.report.ratings?.[side]?.length?f.report.ratings[side]:f.report.fitness?.[side];if(!Array.isArray(rows))return null;const row=rows.find(r=>(Array.isArray(r)?r[0]:r.id)===id);return row?clamp(Number(Array.isArray(row)?row[2]:row.minutes)||0,0,120):0;}
 function settle(before,c,f,team,key,starters){if(!f?.report||!key||!team||read(c).receipts[key])return c;
  const d=read(c),minutes={...d.minutes},mentors={...d.mentors},loans={...d.loans},league=!String(key).includes("|cup|"),side=f.home===c.clubId?"home":"away";
  for(const p of team.players){if(root.FIFOSDiscipline?.blocked(before.discipline,p.id))continue;const mins=actualMinutes(f,c.clubId,p.id);if(mins===null)continue;minutes[p.id]=[...(minutes[p.id]||[]),{key,minutes:mins,started:starters?.includes(p.id)||false}].slice(-5);}
  // Remove mentors who left the club, without discarding the youth's past records.
  const ownIds=new Set(team.players.map(p=>p.id));for(const [id,m] of Object.entries(mentors)){if(!ownIds.has(m.id)||!ownIds.has(id)&&!loans[id]){delete mentors[id];continue;}if(league&&ownIds.has(id)&&mentorBoost(before,{id})&&!root.FIFOSDiscipline?.blocked(c.discipline,id)&&(root.FIFOSFitness?.value(c.fitness,id)??100)>=60&&root.FIFOSDevelopment.read(before).focus.includes(id))mentors[id]={...m,sessions:(m.sessions||0)+1};}
  let next=write(c,{...d,games:d.games+1,minutes,mentors,loans,receipts:{...d.receipts,[key]:1}});
  if(!league)return next;
  const D=root.FIFOSDevelopment,dev=D.read(next),points={...dev.points},remainder={...dev.minutes},history={...dev.history};
  for(const [id,r] of Object.entries(loans)){
   const fixture=c.fixtures.find(x=>x.round===f.round&&[x.home,x.away].includes(r.clubId)&&Number.isInteger(x.homeGoals)&&Number.isInteger(x.awayGoals));
   if(!fixture)continue;const observed=actualMinutes(fixture,r.clubId,id);const n=hash(c.id+"|"+key+"|"+id)%100;
   const played=observed??(n<12?0:clamp(r.expected+(n%29)-14,12,90));const p=r.player,rate=D.growthRate(next,p).rate;
   const cur=(remainder[id]||0)+played*rate,threshold=(p.age<=23?135:210),pt=D.trainingRating(next,p)<D.potential(p)?Math.floor(cur/threshold):0;
   if(pt)points[id]=(points[id]||0)+pt;remainder[id]=pt||D.trainingRating(next,p)<D.potential(p)?Math.round((cur-pt*threshold)*100)/100:0;
   const row={key,season:c.season,round:f.round,competition:"loan",minutes:played,matchPT:pt,trainingPT:0,auto:0,rate,trust:D.growthRate(next,p).trust,personality:D.growthRate(next,p).name,trained:false,ovr:D.trainingRating(next,p),delta:0};
   history[id]=[...(history[id]||[]),row].slice(-8);loans[id]={...r,games:r.games+1,minutes:r.minutes+played,points:r.points+pt,remaining:r.remaining-1,history:[...r.history,{round:f.round,minutes:played,pt,observed:observed!==null}].slice(-6)};
  }
  next={...next,development:{...dev,points,minutes:remainder,history},squadDevelopment:{...next.squadDevelopment,loans}};
  for(const [id,r] of Object.entries(loans))if(r.remaining<=0||c.completedSeason||f.round>=Math.max(...c.fixtures.map(x=>x.round)))next=recall(next,id,r.remaining<=0?"임대 기간 종료":"시즌 종료 복귀");
  return next;
 }
 root.FIFOSSquadDevelopment={read,active,competition,mentorScore,mentorOptions,mentor,mentorBoost,loanOptions,loan,recall,returnAll,roster,settle};
})(globalThis);

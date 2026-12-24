"use strict";
(function(root){
 const SPEEDS=[1,2,4],DURATION=90,MAX_SUBS=5,MAX_WINDOWS=3;
 const blank=()=>({goals:0,shots:0,onTarget:0,xg:0});
 const round=n=>Math.round(n*100)/100;
 function snapshot(fixture,minute){
  if(!Number.isInteger(minute)||minute<0||minute>DURATION||!Array.isArray(fixture?.report?.timeline))throw Error("중계 데이터 오류");
  const home=blank(),away=blank(),events=[];
  for(const e of fixture.report.timeline){if(e.minute>minute)break;if(e.side!=="home"&&e.side!=="away")throw Error("경기 팀 오류");const s=e.side==="home"?home:away;s.shots++;s.goals+=e.type==="goal"?1:0;s.onTarget+=e.type==="miss"?0:1;s.xg+=e.xg;events.push(e);}
  home.xg=round(home.xg);away.xg=round(away.xg);
  // At full time the exact final rounded values use the original engine summation order.
  if(minute===DURATION){for(const [s,final,goals] of [[home,fixture.report.home,fixture.homeGoals],[away,fixture.report.away,fixture.awayGoals]]){if(s.goals!==goals||s.shots!==final.shots||s.onTarget!==final.onTarget||Math.abs(s.xg-final.xg)>.011)throw Error("경기 기록 불일치");s.xg=final.xg;}}
  return {minute,home,away,events,incidents:(fixture.report.incidents||[]).filter(e=>e.minute<=minute),latest:events.at(-1)||null};
 }
 function create(previous,league,tactic){
  const next=root.FIFOSMatch.advanceRound(previous,league,tactic),fixture=next.fixtures.find(f=>f.round===previous.round&&(f.home===previous.clubId||f.away===previous.clubId));
  if(!fixture)throw Error("중계할 경기가 없습니다.");snapshot(fixture,DURATION);
  const ownHome=fixture.home===previous.clubId,team=league.teams.find(t=>t.id===previous.clubId),opponent=root.FIFOSMatch.prepareTeam(league.teams.find(t=>t.id===(ownHome?fixture.away:fixture.home)),previous),plan=next.lineup,detail=next.detailTactics;
  const F=root.FIFOSFitness,own=root.FIFOSLineup.apply(team,plan),home=ownHome?own:opponent,away=ownHome?opponent:own,base=previous.fitness||{},homeModel=F.model(home,base,fixture.report.homeDetails,fixture.report.homeTactic),awayModel=F.model(away,base,fixture.report.awayDetails,fixture.report.awayTactic);
  return {previous,next,fixture,league,fitnessPhase:{minute:0,base,homeModel,awayModel,completedHome:[],completedAway:[]},minute:0,speed:1,paused:false,halftime:false,finished:false,saveError:"",team,opponent,ownHome,plan,tactic,detail,changes:[],windows:[],subCount:0,phases:[{minute:0,homePos:fixture.report.home.possession}],selectedOut:null,selectedIn:null,actionError:""};
 }
 function fitnessAt(s){const F=root.FIFOSFitness,p=s.fitnessPhase,elapsed=s.minute-p.minute;return {...p.base,...F.at(p.homeModel,elapsed,s.fixture.report.incidents,p.minute),...F.at(p.awayModel,elapsed,s.fixture.report.incidents,p.minute)};}
 function editable(s){if(!s||!s.paused||s.finished||s.minute>=DURATION)throw Error("경기를 일시정지한 후 변경하세요.");}
 function canSub(s){return !s.finished&&s.paused&&s.minute>0&&s.subCount<MAX_SUBS&&s.plan.bench.length>0&&(s.minute===45||s.windows.includes(s.minute)||s.windows.length<MAX_WINDOWS);}
 function recalculate(s,plan,tactic,detail,change){
  const m=s.minute,old=s.fixture,L=root.FIFOSLineup,own=L.apply(s.team,plan),home=s.ownHome?own:s.opponent,away=s.ownHome?s.opponent:own,seed=s.previous.id+"|"+s.previous.season+"|"+old.round+"|"+old.home+"|"+old.away;
  const F=root.FIFOSFitness,phase=s.fitnessPhase,base=fitnessAt(s),elapsed=m-phase.minute,prior=(old.report.incidents||[]).filter(e=>e.minute<=m),completedHome=F.merge(phase.completedHome,phase.homeModel,elapsed,prior,phase.minute),completedAway=F.merge(phase.completedAway,phase.awayModel,elapsed,prior,phase.minute);
  const result=root.FIFOSMatch.simulate(home,away,{seed,afterMinute:m,homeFitness:base,awayFitness:base,priorHome:prior.filter(e=>e.side==='home'),priorAway:prior.filter(e=>e.side==='away'),homeTactic:s.ownHome?tactic:old.report.homeTactic,awayTactic:s.ownHome?old.report.awayTactic:tactic,homeDetails:s.ownHome?detail:old.report.homeDetails,awayDetails:s.ownHome?old.report.awayDetails:detail});
  const timeline=[...old.report.timeline.filter(e=>e.minute<=m),...result.report.timeline],phases=[...s.phases.filter(p=>p.minute<m),{minute:m,homePos:result.report.home.possession}];
  const possessions=[...old.report.possessions.slice(0,m),...result.report.possessions],pos=Math.round(possessions.reduce((sum,n)=>sum+n,0)/90),homeModel=F.model(home,base,result.report.homeDetails,result.report.homeTactic),awayModel=F.model(away,base,result.report.awayDetails,result.report.awayTactic),fitness={home:F.merge(completedHome,homeModel,90-m,result.report.incidents,m),away:F.merge(completedAway,awayModel,90-m,result.report.incidents,m)};
  const summary=side=>{const shots=timeline.filter(e=>e.side===side);return {goals:shots.filter(e=>e.type==="goal").length,shots:shots.length,onTarget:shots.filter(e=>e.type!=="miss").length,xg:round(shots.reduce((v,e)=>v+e.xg,0)),possession:side==="home"?pos:100-pos};};
  const h=summary("home"),a=summary("away"),{goals:homeGoals,...homeStats}=h,{goals:awayGoals,...awayStats}=a,changes=[...s.changes,change];
  const fixture={...old,homeGoals,awayGoals,report:{...old.report,home:homeStats,away:awayStats,events:timeline.filter(e=>e.type==="goal"||e.type==="save").map(e=>({...e,xg:round(e.xg)})),timeline,possessions,fitness,incidents:result.report.incidents,changes,finalHomeXI:result.report.homeXI,finalAwayXI:result.report.awayXI,finalHomeTactic:result.report.homeTactic,finalAwayTactic:result.report.awayTactic,finalHomeDetails:result.report.homeDetails,finalAwayDetails:result.report.awayDetails}};
  snapshot(fixture,DURATION);
  const fixtures=s.next.fixtures.map(f=>f.round===old.round&&f.home===old.home&&f.away===old.away?fixture:f),next={...s.next,fixtures,fitness:F.recover(s.previous.fitness,s.league.teams,fixtures,old.round),discipline:root.FIFOSDiscipline.recover(s.previous.discipline,s.league.teams,fixtures,old.round)};
  Object.assign(s,{plan,tactic,detail,fixture,next,changes,phases,fitnessPhase:{minute:m,base,homeModel,awayModel,completedHome,completedAway}});
 }
 function substitute(s,index,id){editable(s);if(!canSub(s))throw Error("교체 가능 횟수 또는 후보 명단을 확인하세요.");const L=root.FIFOSLineup,ss=L.slots(s.plan.formation),p=s.team.players.find(p=>p.id===id);if(!Number.isInteger(index)||!ss[index]||!s.plan.bench.includes(id)||!L.fit(p,ss[index].position))throw Error("해당 위치에 교체할 수 없습니다.");
  const ids=[...s.plan.ids],out=ids[index];if((s.fixture.report.incidents||[]).some(e=>e.type==='red'&&e.playerId===out&&e.minute<=s.minute))throw Error('퇴장 선수는 교체할 수 없습니다.');const outPlayer=s.team.players.find(p=>p.id===out);ids[index]=id;const plan=L.validate(s.team,{...s.plan,ids,bench:s.plan.bench.filter(x=>x!==id)});
  recalculate(s,plan,s.tactic,s.detail,{minute:s.minute,type:"sub",out,in:id,outName:outPlayer.nameKo||outPlayer.name,inName:p.nameKo||p.name,position:ss[index].position});
  s.subCount++;if(s.minute!==45&&!s.windows.includes(s.minute))s.windows.push(s.minute);s.selectedOut=null;s.selectedIn=null;return s;
 }
 function setTactics(s,tactic,detail){editable(s);if(!Object.hasOwn(root.FIFOSMatch.TACTICS,tactic))throw Error("팀 전술 오류");const d=root.FIFOSTactics.normalize(detail);if(s.tactic===tactic&&JSON.stringify(s.detail)===JSON.stringify(d))return s;recalculate(s,s.plan,tactic,d,{minute:s.minute,type:"tactics",tactic,detail:d});return s;}
 function tick(session){if(session.paused||session.finished)return session;session.minute=Math.min(DURATION,session.minute+1);if(session.minute===45&&!session.halftime){session.halftime=true;session.paused=true;}if((session.fixture.report.incidents||[]).some(e=>e.minute===session.minute&&e.side===(session.ownHome?'home':'away')&&(e.type==='injury'||e.type==='red')))session.paused=true;if(session.minute===DURATION){session.finished=true;session.paused=true;}return session;}
 function finish(session){session.minute=DURATION;session.finished=true;session.paused=true;return session;}
 root.FIFOSLive={SPEEDS,DURATION,MAX_SUBS,MAX_WINDOWS,snapshot,create,tick,finish,fitnessAt,canSub,substitute,setTactics};
})(globalThis);

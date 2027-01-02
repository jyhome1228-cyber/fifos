"use strict";
(function(root){
 const SPEEDS=[1.5,2,4],DURATION=90,MAX_SUBS=5,MAX_WINDOWS=3;
 const blank=()=>({goals:0,shots:0,onTarget:0,xg:0});
 const round=n=>Math.round(n*100)/100;
 function snapshot(fixture,minute){
  if(!Number.isInteger(minute)||minute<0||minute>DURATION||!Array.isArray(fixture?.report?.timeline))throw Error("중계 데이터 오류");
  const home=blank(),away=blank(),events=[];
  for(const e of fixture.report.timeline){if(e.minute>minute)break;if(e.side!=="home"&&e.side!=="away")throw Error("경기 팀 오류");const s=e.side==="home"?home:away;s.shots++;s.goals+=e.type==="goal"?1:0;s.onTarget+=e.type==="miss"?0:1;s.xg+=e.xg;events.push(e);}
  home.xg=round(home.xg);away.xg=round(away.xg);
  const incidents=(fixture.report.incidents||[]).filter(e=>e.minute<=minute),decisions=(fixture.report.decisions||[]).filter(e=>e.minute<=minute);
  if(Array.isArray(fixture.report.decisions))for(const side of ["home","away"]){const t=side==="home"?home:away;t.penalties=events.filter(e=>e.side===side&&e.restart==="penalty").length;t.varReviews=decisions.filter(e=>e.side===side&&e.type==="var").length;if(Number.isInteger(fixture.report[side]?.offsides))t.offsides=root.FIFOSMatch.offsideCount(decisions,side);if(Number.isInteger(fixture.report[side]?.freeKicks))t.freeKicks=decisions.filter(e=>e.side===side&&e.type==="freekick").length;if(Number.isInteger(fixture.report[side]?.corners))t.corners=decisions.filter(e=>e.side===side&&e.type==="corner").length;}
  if(Array.isArray(fixture.report.spatialMetrics))for(const side of ["home","away"]){const t=side==="home"?home:away;for(const key of ["passes","completedPasses","interceptions","tackles"])t[key]=fixture.report.spatialMetrics.slice(0,minute).reduce((sum,m)=>sum+(m[side]?.[key]||0),0);}
  if(Number.isInteger(fixture.report.home?.fouls)){Object.assign(home,root.FIFOSDiscipline.counts(incidents,"home"));Object.assign(away,root.FIFOSDiscipline.counts(incidents,"away"));}
  // At full time the exact final rounded values use the original engine summation order.
  if(minute===DURATION){for(const [s,final,goals] of [[home,fixture.report.home,fixture.homeGoals],[away,fixture.report.away,fixture.awayGoals]]){if(s.goals!==goals||s.shots!==final.shots||s.onTarget!==final.onTarget||Math.abs(s.xg-final.xg)>.011)throw Error("경기 기록 불일치");s.xg=final.xg;if(Number.isInteger(final.penalties)&&(s.penalties!==final.penalties||s.varReviews!==final.varReviews))throw Error("페널티킥 판정 기록 불일치");if(Number.isInteger(final.freeKicks)&&s.freeKicks!==final.freeKicks)throw Error("프리킥 기록 불일치");if(Number.isInteger(final.corners)&&s.corners!==final.corners)throw Error("코너킥 기록 불일치");if(Number.isInteger(final.fouls)&&["fouls","yellow","red"].some(k=>s[k]!==final[k]))throw Error("심판 판정 기록 불일치");}}
  return {minute,home,away,events,incidents,decisions,latest:events.at(-1)||null};
 }
 function create(previous,league,tactic,quick=false,interactive=false,weather=null,options={}){
  if(root.FIFOSRoster)league=root.FIFOSRoster.withLeague(previous,league);
  // Second-tier league fixtures only. Keep the catalog and saved roster intact.
  if(/^(ENG|GER|FRA|ITA|ESP)2$/.test(previous.leagueId)&&league.teams.length>2){
   const f=previous.fixtures.find(x=>x.round===previous.round&&[x.home,x.away].includes(previous.clubId));
   if(f&&!f.competition&&!f.cup){
    const opponent=f.home===previous.clubId?f.away:f.home;
    league={...league,teams:league.teams.map(t=>t.id!==opponent?t:{...t,players:t.players.map(p=>({...p,stats:Object.fromEntries(Object.entries(p.stats||{}).map(([key,v])=>[key,Number.isFinite(v)?Math.min(99,v+({defending:4,physical:3,positioning:4,reflexes:3,handling:3,passing:2,stamina:2}[key]||0)):v]))}))})};
   }
  }
  if(previous.setPieceTakers)league={...league,teams:league.teams.map(t=>t.id===previous.clubId?{...t,setPieceTakers:{...previous.setPieceTakers}}:t)};
  if(weather){
   const f=previous.fixtures.find(x=>x.round===previous.round&&[x.home,x.away].includes(previous.clubId));
   league={...league,teams:league.teams.map(t=>t.id===f?.home?{...t,surfaceWeather:weather.kind}:t)};
  }
  let captured=null;
  const advance=interactive?root.FIFOSMatch.advanceRoundAsync:root.FIFOSMatch.advanceRound;
  // The preview only needs our completed fixture. Keep the remaining
  // round private until all the other results and recovery are ready.
  // Show the actual opening XIs before simulating. The result and the
  // frame buffer stay private until the whole round is ready.
  if(interactive&&!quick&&options.instant){
   const f=previous.fixtures.find(x=>x.round===previous.round&&[x.home,x.away].includes(previous.clubId));
   if(!f)throw Error("진행할 경기가 없습니다.");
   const team=league.teams.find(t=>t.id===previous.clubId),ownHome=f.home===team.id;
   const opponent=league.teams.find(t=>t.id===(ownHome?f.away:f.home));
   const plan=root.FIFOSDiscipline.plan(team,previous.lineup,previous.discipline,previous.fitness);
   const ai=root.FIFOSAI.prepare(opponent,previous),other=ai.plan,detail=root.FIFOSTactics.normalize(previous.detailTactics),report={};
   for(const side of ["home","away"]){
    const own=(side==="home")===ownHome,xi=own?plan:other,slots=root.FIFOSLineup.slots(xi.formation);
    report[side+"Formation"]=xi.formation;
    report[side+"Tactic"]=own?tactic:ai.tactic;
    report[side+"Details"]=own?detail:ai.detail;
    report[side+"XI"]=xi.ids.map((id,i)=>({id,position:slots[i].position}));
   }
   const fixture={...(root.FIFOSReferees?.attach(previous,f)||f),report};
   const s={previous,league,weather,team,opponent,opponentBench:other.bench,ownHome,fixture,plan,tactic,detail,initialPlan:plan,initialTactic:tactic,initialDetail:detail,minute:0,paused:true,
    frames:[],opening:true,next:null};
   const capture=run=>{captured=run;};
   // If kickoff is deferred, finish the other fixtures before allocating
   // the replay. The old eager-preview behavior remains opt-in.
   capture.preview=!options.defer;
   capture.cancelled=()=>s.cancelled;
   // On a lightweight preview, neither the league round nor large replay
   // buffers are generated until the user commits to kickoff.
   s.prepareRound=()=>{
    if(s.roundReady)return s.roundReady;
    const paint=new Promise(resolve=>root.requestAnimationFrame?root.requestAnimationFrame(()=>setTimeout(resolve,0)):resolve());
    s.roundReady=paint.then(async()=>{
     if(s.cancelled)return;
     const next=await advance(previous,league,tactic,capture);
     if(s.cancelled)return;
     Object.assign(s,assemble(next),{paused:true,opening:false});
    }).catch(error=>{s.roundError=error;}).finally(()=>{captured=null;});
    return s.roundReady;
   };
   if(!options.defer)s.prepareRound();
   return s;
  }
  if(interactive&&!quick&&options.preview){
   return new Promise((resolve,reject)=>{
    let session,ready;
    const capture=(run,draft)=>{
     captured=run;
     session=assemble(draft);
     session.next=null;
     session.roundReady=ready;
     resolve(session);
    };
    capture.preview=true;
    capture.cancelled=()=>session?.cancelled;
    ready=Promise.resolve().then(()=>advance(previous,league,tactic,capture)).then(next=>{
     if(!session)throw Error("중계할 경기가 없습니다.");
     if(!session.cancelled)session.next=next;
    }).catch(err=>{
     if(!session)reject(err);
     else session.roundError=err;
    });
   });
  }
  const capture=run=>{captured=run;};
  capture.traceOnly=quick;
  const ownCapture=quick&&!options.traceOnly?null:capture;
  const result=interactive&&quick&&root.FIFOSMatch.quickRound?root.FIFOSMatch.quickRound(previous,league,tactic,ownCapture,options.progress):advance(previous,league,tactic,ownCapture);
  return interactive?result.then(assemble):assemble(result);
  function assemble(next){
   const fixture=next.fixtures.find(f=>f.round===previous.round&&(f.home===previous.clubId||f.away===previous.clubId));
   if(!fixture)throw Error("중계할 경기가 없습니다.");snapshot(fixture,DURATION);
   const ownHome=fixture.home===previous.clubId,team=league.teams.find(t=>t.id===previous.clubId),opponent=league.teams.find(t=>t.id===(ownHome?fixture.away:fixture.home)),plan=next.lineup,detail=next.detailTactics,home=ownHome?team:opponent,away=ownHome?opponent:team;
   // runAsync starts the tactical worker on the first live change. Avoid
   // duplicating the engine heap during stadium and player texture decode.
   const initial=quick?{trace:captured?.trace||[],frames:[]}:captured||root.FIFOSAI.run(home,away,previous,fixture,plan,tactic,detail,[],true);
   return {previous,next,fixture,league,weather,trace:initial.trace,frames:initial.frames,initialPlan:plan,initialTactic:tactic,initialDetail:detail,actions:[],minute:0,speed:1.5,paused:false,halftime:false,finished:false,saveError:"",team,opponent,ownHome,plan,tactic,detail,changes:[],windows:[],subCount:0,selectedOut:null,selectedIn:null,actionError:""};
  }
 }
 function fitnessAt(s){return root.FIFOSAI.at(s.trace,s.fixture.report.incidents,s.minute);}
 function commandStep(s){
  const count=s.fixture.report.addedTime?.[s.minute===45?"first":s.minute===90?"second":""]?.minutes;
  if(!count||s.halftimeBreak||s.spatialProgress==null||s.spatialProgress>=1)return 0;
  const k=root.FIFOSSpatial.STEPS;
  return Math.min(count*k,Math.max(1,Math.floor(((count+1)*s.spatialProgress-1)*k+1e-7)+1));
 }
 const windowKey=s=>commandStep(s)?s.minute+"+"+Math.ceil(commandStep(s)/root.FIFOSSpatial.STEPS):s.minute;
 function subWindowCost(s){
  const key=windowKey(s);
  return key===45||s.windows.includes(key)?0:1;
 }
 function editable(s){if(!s||!s.paused||s.finished||s.minute>=DURATION&&!commandStep(s))throw Error("경기를 일시정지한 후 변경하세요.");}
 function subReason(s){
  if(s.finished||s.minute>=DURATION&&!commandStep(s))return "경기가 종료되어 교체할 수 없습니다.";
  if(!s.paused)return "경기를 일시정지해 주세요.";
  if(s.minute===0)return "킥오프 후 교체할 수 있습니다.";
  if(s.subCount>=MAX_SUBS)return "교체 인원 "+MAX_SUBS+"명을 모두 사용했습니다.";
  if(!s.plan.bench.length)return "출전 가능한 후보가 없습니다.";
  if(subWindowCost(s)&&s.windows.length>=MAX_WINDOWS)return "교체 기회 "+MAX_WINDOWS+"회를 모두 사용했습니다."+(s.minute<=45?" 하프타임에는 교체할 수 있습니다.":"");
  return "";
 }
 function canSub(s){return !subReason(s);}
 function recalculate(s,plan,tactic,detail,change,cooperative=false,onProgress){
  const step=commandStep(s);if(step)change={...change,at:s.spatialProgress,stoppageMinute:Math.ceil(step/root.FIFOSSpatial.STEPS)};const m=s.minute,old=s.fixture,F=root.FIFOSFitness,home=s.ownHome?s.team:s.opponent,away=s.ownHome?s.opponent:s.team,actions=[...s.actions,{step,minute:m,plan,tactic,detail,change}],result=root.FIFOSAI[cooperative?"runAsync":"run"](home,away,s.previous,old,s.initialPlan,s.initialTactic,s.initialDetail,actions,!s.quick,s.frames,cooperative?onProgress:undefined,s.previewControl);
  return cooperative?result.then(commit):commit(result);
  function commit(run){
  if(s.fixture!==old||s.minute!==m||s.finished)throw Error("경기 상태가 변경되었습니다.");
  const fixture={...old,...run.result};
  const before=snapshot(old,step?m-1:m),after=snapshot(fixture,step?m-1:m);if(JSON.stringify(before)!==JSON.stringify(after))throw Error("지난 경기 기록 변경 감지");
  snapshot(fixture,DURATION);
  const fixtures=s.next.fixtures.map(f=>f.round===old.round&&f.home===old.home&&f.away===old.away?fixture:f),next={...s.next,fixtures,fitness:F.recover(s.previous.fitness,s.league.teams,fixtures,old.round),discipline:root.FIFOSDiscipline.recover(s.previous.discipline,s.league.teams,fixtures,old.round)};
  Object.assign(s,{plan,tactic,detail,fixture,next,actions,changes:actions.map(e=>e.change),trace:run.trace,frames:run.frames});
  return s;
  }
 }
 function forStorage(s){if(!s.finished)throw Error("경기 종료 후 저장할 수 있습니다.");return {...s.next,fixtures:s.next.fixtures.map(f=>{if(f.round!==s.previous.round||f.home===s.previous.clubId||f.away===s.previous.clubId||!f.report)return f;const {timeline,possessions,spatialMetrics,...report}=f.report;if(report.addedTime)report.addedTime=Object.fromEntries(Object.entries(report.addedTime).map(([k,{metricSamples,possessionSamples,...info}])=>[k,info]));return {...f,report:{...report,incidents:(report.incidents||[]).filter(e=>e.type!=="foul")}};})};}
 function replacement(s,index,id){editable(s);if(!canSub(s))throw Error("교체 가능 횟수 또는 후보 명단을 확인하세요.");const L=root.FIFOSLineup,ss=L.slots(s.plan.formation),p=s.team.players.find(p=>p.id===id);if(!Number.isInteger(index)||!ss[index]||!s.plan.bench.includes(id)||!L.fit(p,ss[index].position))throw Error("해당 위치에 교체할 수 없습니다.");
  const ids=[...s.plan.ids],out=ids[index],incidents=s.fixture.report.incidents||[],progress=s.spatialProgress??1;
  // Keep both players in the contact through the whistle. Do not reveal
  // the card during the half-second between the incident and the call.
  if(incidents.some(e=>e.violentConduct&&e.minute===s.minute&&e.contactAt<=progress&&progress<e.at&&
    (e.playerId===out||e.victimId===out)))throw Error("경합 판정이 끝난 뒤에 교체할 수 있습니다.");
  if(incidents.some(e=>e.type==="red"&&e.playerId===out&&(e.minute<s.minute||e.minute===s.minute&&(e.at??0)<=progress)))throw Error("퇴장 선수는 교체할 수 없습니다.");
  const outPlayer=s.team.players.find(p=>p.id===out);ids[index]=id;const plan=L.validate(s.team,{...s.plan,ids,bench:s.plan.bench.filter(x=>x!==id)});
  return {plan,change:{minute:s.minute,type:"sub",out,in:id,outName:outPlayer.nameKo||outPlayer.name,inName:p.nameKo||p.name,position:ss[index].position}};
 }
 // Only a draft for two changes at one regulation boundary. No replay,
 // fixture, window or career is published until the second change validates.
 function stageReplacement(s,index,id){
  const minute=s.minute;
  if(minute<=0||minute>=90||minute===45||minute%5)throw Error("교체 시점을 확인하세요.");
  const {plan,change}=replacement(s,index,id);
  const action={minute,step:0,plan,change,tactic:s.tactic,detail:s.detail};
  return {...s,plan,paused:true,spatialProgress:1,selectedOut:null,selectedIn:null,subCount:s.subCount+1,
   windows:subWindowCost(s)?[...s.windows,minute]:s.windows.slice(),actions:[...s.actions,action]};
 }
 function substitute(s,index,id,cooperative=false,onProgress){
  const {plan,change}=replacement(s,index,id);
  const result=recalculate(s,plan,s.tactic,s.detail,change,cooperative,onProgress);
  return cooperative?result.then(applied):applied();
  function applied(){
  s.subCount++;if(subWindowCost(s))s.windows.push(windowKey(s));s.selectedOut=null;s.selectedIn=null;return s;
  }
 }
 function setTactics(s,tactic,detail,cooperative=false,onProgress){editable(s);if(!Object.hasOwn(root.FIFOSMatch.TACTICS,tactic))throw Error("팀 전술 오류");const d=root.FIFOSTactics.normalize(detail);if(s.tactic===tactic&&JSON.stringify(s.detail)===JSON.stringify(d))return s;return recalculate(s,s.plan,tactic,d,{minute:s.minute,type:"tactics",tactic,detail:d},cooperative,onProgress);}
 // Stage both actions on a copy. They take effect after the same complete
 // minute, so nothing from a tactics-only replay would be shown.
 async function planTacticalSub(s,minute,tactic,detail,index,id,onProgress){
  if(!Object.hasOwn(root.FIFOSMatch.TACTICS,tactic)||minute%5||minute<=0||minute===45||minute>=90)
   throw Error("전술 교체 시점을 확인하세요.");
  const d=root.FIFOSTactics.normalize(detail);
  const action={minute,step:0,plan:s.plan,tactic,detail:d,change:{minute,type:"tactics",tactic,detail:d}};
  const draft={...s,paused:true,minute,spatialProgress:1,windows:s.windows.slice(),
   actions:[...s.actions,action],tactic,detail:d};
  await substitute(draft,index,id,true,onProgress);
  return draft;
 }
 function tick(session){if(session.paused||session.finished)return session;session.minute=Math.min(DURATION,session.minute+1);if(session.minute===45&&!session.halftime){session.halftime=true;if(!session.frames?.length)session.paused=true;}if(!session.frames?.length&&(session.fixture.report.incidents||[]).some(e=>e.minute===session.minute&&e.side===(session.ownHome?"home":"away")&&(e.type==="injury"||e.type==="red")))session.paused=true;if(session.minute===DURATION){session.finished=true;session.paused=true;}return session;}
 function finish(session){session.minute=DURATION;session.finished=true;session.paused=true;return session;}
 root.FIFOSLive={SPEEDS,DURATION,MAX_SUBS,MAX_WINDOWS,snapshot,create,tick,finish,fitnessAt,forStorage,subWindowCost,subReason,canSub,substitute,stageReplacement,setTactics,planTacticalSub};
})(globalThis);

"use strict";
(function(root){
 const STYLES=[
 {name:"전진 압박",tactic:"attacking",detail:{pressing:"high",line:"high",tempo:"fast",passing:"mixed",width:"normal"}},
 {name:"점유율 축구",tactic:"balanced",detail:{pressing:"normal",line:"normal",passing:"short",width:"wide",tempo:"slow"}},
 {name:"역습",tactic:"defensive",detail:{pressing:"low",line:"deep",passing:"direct",width:"normal",tempo:"fast"}},
 {name:"균형형",tactic:"balanced",detail:{pressing:"normal",line:"normal",passing:"mixed",width:"normal",tempo:"normal"}},
 {name:"측면 공격",tactic:"attacking",detail:{pressing:"normal",line:"normal",passing:"direct",width:"wide",tempo:"normal"}}
 ];
 const checkpoints=[30,45,60,75,82],round=n=>Math.round(n*100)/100;
 // A return leg's goals are stored in the first leg's reversed venue order.
 function scoreOffset(fixture){
  return fixture?.leg===2&&Number.isInteger(fixture.firstHome)&&fixture.firstHome>=0&&Number.isInteger(fixture.firstAway)&&fixture.firstAway>=0?
   {home:fixture.firstAway,away:fixture.firstHome}:{home:0,away:0};
 }
 function style(team){let h=2166136261;for(const c of team.id){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return STYLES[(h>>>0)%STYLES.length];}
 // Stable, independent AI manager profiles. The opening tactical shape
 // stays the same; different coaches react to observed match pressure differently.
 function coachProfile(team){
  const st=style(team);let h=2166136261;for(const c of team.id+"|coach7"){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}
  const n=h>>>0,index=STYLES.indexOf(st),bases=[[83,70,78],[52,76,63],[35,58,57],[58,62,65],[73,69,70]][index],vary=(v,k)=>Math.max(20,Math.min(95,v+((n>>>k)%13)-6));
  const risk=vary(bases[0],0),adapt=vary(bases[1],8),rotation=vary(bases[2],16);
  return {id:"coach-"+team.id,name:team.managerName||team.coachName||((team.nameKo||team.name||team.id)+" 감독"),style:st.name,risk,adapt,rotation,description:["전방 압박과 빠른 회수","짧은 패스와 점유율 확보","후방 안정 후 빠른 역습","균형 유지와 경기 흐름 대응","측면 공간과 공격 폭 활용"][index]};
 }
 function prepare(team,career){const L=root.FIFOSLineup,F=root.FIFOSFitness,D=root.FIFOSDiscipline,st=style(team),available=D.eligible(team,career.discipline).players,formation=Object.hasOwn(L.F,team.formation)?team.formation:"4-3-3",slots=L.slots(formation),ids=[],used=new Set();
  const rank=(p,pos)=>p.overall*L.fit(p,pos)*F.factor(F.value(career.fitness,p.id))+(F.value(career.fitness,p.id)-100)*.13;
  for(const s of slots){const options=available.filter(p=>!used.has(p.id)&&L.fit(p,s.position)>0).sort((a,b)=>rank(b,s.position)-rank(a,s.position)||a.id.localeCompare(b.id));if(!options.length)throw Error("AI 선발 구성 불가: "+team.id);ids.push(options[0].id);used.add(options[0].id);}
  const rest=available.filter(p=>!used.has(p.id)).sort((a,b)=>b.overall-a.overall||a.id.localeCompare(b.id)),gk=rest.find(p=>p.position==="GK"),bench=[...(gk?[gk.id]:[]),...rest.filter(p=>p!==gk).map(p=>p.id)].slice(0,L.BENCH);
  const plan=L.validate(team,{formation,ids,bench});return {team,plan,tactic:st.tactic,detail:root.FIFOSTactics.normalize(st.detail),coach:st.name,coachProfile:coachProfile(team),ai:true,subs:0,windows:[]};
 }
 function user(team,plan,tactic,detail){return {team,plan,tactic,detail:root.FIFOSTactics.normalize(detail),ai:false,subs:0,windows:[]};}
 function decide(state,m,score,base,incidents,side,observed){if(!state.ai)return [];const L=root.FIFOSLineup,F=root.FIFOSFitness,D=root.FIFOSDiscipline,changes=[],by=new Map(state.team.players.map(p=>[p.id,p])),slots=L.slots(state.plan.formation),own=score[side],opp=score[side==="home"?"away":"home"],prior=incidents.filter(e=>e.side===side),isWindow=m===45||state.windows.includes(m)||state.windows.length<3;
  const coach=state.coachProfile||coachProfile(state.team);
  if(checkpoints.includes(m)&&(m!==30||Math.abs(own-opp)>=3)){let tactic=state.tactic,detail={...state.detail};if(own<opp){tactic="attacking";detail={...detail,tempo:"fast",pressing:"high"};if(coach.risk<42&&m===45&&opp-own===1){tactic="balanced";detail.passing="direct";detail.pressing="normal";}}else if(own>opp&&m>=60){tactic="defensive";detail={...detail,tempo:"slow",pressing:"low",line:"deep"};}else if(own===opp){const st=style(state.team);tactic=st.tactic;detail={...st.detail};if(m>=75&&st.tactic!=="defensive"){tactic="attacking";detail.tempo="fast";}}
   let reason=own<opp?"추격":own>opp?"리드 보호":"경기 흐름 대응";
   // React exclusively to completed match observations, not future events.
   if(observed){const rival=side==="home"?"away":"home",recent=observed.timeline.filter(e=>e.minute>m-15&&e.minute<=m),xg=side=>recent.filter(e=>e.side===side).reduce((sum,e)=>sum+(e.xg||0),0),pos=observed.possessions.slice(Math.max(0,m-15),m),share=pos.length?pos.reduce((n,v)=>n+(side==="home"?v:100-v),0)/pos.length:50,condition=state.plan.ids.reduce((sum,id)=>sum+F.value(base,id),0)/11;
    // Observe an applied instruction for several completed minutes.
    // Respond only to its measurable effect, with score and fitness first.
    const order=observed.changes?.findLast(e=>!e.ai&&e.side===rival&&e.type==="tactics"&&e.minute<m);
    const start=Math.max(m-12,order?.minute??m);
    const rows=observed.spatialMetrics?.slice(start,m)||[];
    const reading=own===opp&&m<82&&condition>=72&&rows.length>=Math.round(12-coach.adapt*.07);
    const count=key=>rows.reduce((sum,row)=>sum+(row[rival]?.[key]||0),0);
    if(own>=opp&&xg(rival)>xg(side)+(.35+(65-coach.adapt)*.003)){detail.line="deep";detail.fullbacks="stay";reason="상대 위험 기회 차단";}
    else if(reading&&count("overlapPasses")>=2){
     detail.width="wide";detail.fullbacks="stay";reason="반복되는 측면 침투 차단";
    }else if(reading&&count("interceptions")>=4&&share<46){
     detail.passing="direct";detail.tempo="fast";reason="패스 차단에 대응해 압박 우회";
    }else if(own<=opp&&share<42+(coach.adapt-65)*.07&&condition>=72){detail.pressing="high";detail.passing="short";reason="점유율 회복 · 전방 압박";}
    else if(own<=opp&&recent.filter(e=>e.side===side).length<=2&&condition>=72){detail.width="wide";detail.tempo="fast";reason="공격 기회 부족 · 측면 활용";}
    else if(condition<72&&detail.pressing==="high"){detail.pressing="normal";reason="체력 저하 · 압박 조절";}
   }
   // A badly trailing coach stops exposing the entire back line. An
   // emphatic lead also lets the winning side control the pace earlier.
   if(m>=30&&opp-own>=3){tactic="balanced";detail={...detail,line:"deep",fullbacks:"stay",pressing:"normal",tempo:"normal"};reason="대량 실점 방지 · 수비 정비";}
   else if(m>=30&&own-opp>=3){tactic="defensive";detail={...detail,line:"deep",fullbacks:"stay",pressing:"low",tempo:"slow"};reason="큰 점수차 관리";}
   // One final tactical window. More bodies join an urgent chase only
   // if the deficit is recoverable and the squad can sustain the press.
   // First-leg managers stay more cautious; aggregate scores are used in leg 2.
   if(m===82&&Math.abs(own-opp)<=2){
    const condition=state.plan.ids.reduce((sum,id)=>sum+F.value(base,id),0)/11;
    if(own<opp&&observed?.firstLeg!==true){
     tactic=coach.risk>=60||opp-own===2?"ultraAttacking":"attacking";
     detail={...detail,tempo:"fast",pressing:condition>=70?"high":"normal",line:condition>=70?"high":"normal",passing:"direct",fullbacks:condition>=70?"overlap":"normal"};
     reason=opp-own===1?"막판 동점골 추격":"막판 2골 추격";
    }else if(own>opp){
     tactic="defensive";detail={...detail,tempo:"slow",line:"deep",pressing:"low",fullbacks:"stay"};
     reason="막판 리드 보호 · 역습 대비";
    }else if(own===opp&&coach.risk>=70&&condition>=72&&observed?.firstLeg!==true){
     tactic="attacking";detail={...detail,tempo:"fast",passing:"direct",pressing:"normal",width:"wide"};
     reason="막판 결승골 기회 모색";
    }
   }
   detail=root.FIFOSTactics.normalize(detail);
   if(tactic!==state.tactic||JSON.stringify(detail)!==JSON.stringify(state.detail)){state.tactic=tactic;state.detail=detail;changes.push({minute:m,side,ai:true,type:"tactics",tactic,detail:{...detail},reason,coachId:coach.id});}
  }
  if(!isWindow)return changes;const ids=[...state.plan.ids],bench=[...state.plan.bench];let made=0;
  for(let k=0;k<2&&state.subs<5;k++){
   const options=ids.map((id,i)=>{const p=by.get(id),red=prior.some(e=>e.playerId===id&&e.type==="red"),inj=prior.some(e=>e.playerId===id&&e.type==="injury"),fit=F.value(base,id);return {id,i,p,inj,fit,red};}).filter(x=>!x.red&&(x.inj||(checkpoints.includes(m)&&m>=60&&x.fit<76+(coach.rotation-65)*.06&&x.p.position!=="GK"))).sort((a,b)=>Number(b.inj)-Number(a.inj)||a.fit-b.fit||a.i-b.i);
   let chosen=null;for(const x of options){const pos=slots[x.i].position,candidate=bench.map(id=>by.get(id)).filter(p=>L.fit(p,pos)>0).sort((a,b)=>(b.overall*L.fit(b,pos)*F.factor(F.value(base,b.id)))-(a.overall*L.fit(a,pos)*F.factor(F.value(base,a.id)))||a.id.localeCompare(b.id))[0];if(candidate&&(x.inj||F.value(base,candidate.id)>=x.fit+8&&candidate.overall*L.fit(candidate,pos)>=x.p.overall*L.fit(x.p,pos)-12)){chosen={...x,candidate,pos};break;}}
   if(!chosen)break;const {id,i,p,candidate,pos,inj}=chosen;ids[i]=candidate.id;bench.splice(bench.indexOf(candidate.id),1);state.subs++;made++;changes.push({minute:m,side,ai:true,type:"sub",out:id,in:candidate.id,outName:p.nameKo||p.name,inName:candidate.nameKo||candidate.name,position:pos,reason:inj?"부상 교체":"체력 관리"});
  }
  if(made){state.plan=L.validate(state.team,{...state.plan,ids,bench});if(m!==45&&!state.windows.includes(m))state.windows.push(m);}
  return changes;
 }
 // Announce a minimum allowance from completed regulation play only.
 // Minutes are deterministic for a fixture and reflect actual football interruptions.
 function addedTimeFor(boundary,events=[],incidents=[],decisions=[],changes=[]){
  const start=boundary-45,inHalf=e=>e.minute>start&&e.minute<=boundary&&!e.stoppageMinute;
  const reasons={base:35,goals:events.filter(e=>inHalf(e)&&e.type==="goal").length*25,
   injuries:incidents.filter(e=>inHalf(e)&&e.type==="injury").length*90,
   redCards:incidents.filter(e=>inHalf(e)&&e.type==="red").length*35,
   fouls:incidents.filter(e=>inHalf(e)&&(e.type==="foul"||e.foul)).length*6,
   varReviews:decisions.filter(e=>inHalf(e)&&e.type==="var").length*65,
   substitutions:changes.filter(e=>inHalf(e)&&e.minute!==45&&e.type==="sub").length*30};
  const seconds=Object.values(reasons).reduce((a,b)=>a+b,0);
  return {minutes:Math.min(boundary===45?8:10,Math.max(1,Math.ceil(seconds/60))),seconds,reasons};
 }
 // Both entry points drain the same seeded simulation. Yield between
 // simulated minutes, never in the middle of a ball contact.
 function run(...args){
  const iter=runSteps(...args);let r;
  do{r=iter.next();}while(!r.done);
  return r.value;
 }
 // One preloaded, idle-expiring simulator per game tab. Never send the live
 // replay to it: reading 'players' would expand every packed position.
 const source=root.document?.currentScript?.src;
 let worker=null,workerEpoch=0,previewId=0,busy=false,idle,busyTask=null,releasePending=false,retirePending=false;
 // A second match often starts before V8 has time to optimise a fresh
 // worker. Only retain the idle interpreter, never the old match data.
 let parked=false;
 function leavePage(){if(parked&&!busy)retire();}
 function visibilityChanged(){if(root.document?.hidden)leavePage();}
 function unpark(){
  if(!parked)return;
  parked=false;
  root.removeEventListener?.("pagehide",leavePage);
  root.document?.removeEventListener?.("visibilitychange",visibilityChanged);
 }
 function retire(){
  unpark();
  clearTimeout(idle);
  if(worker){
   worker.onerror=worker.onmessageerror=worker.onmessage=null;
   worker.terminate();worker=null;
  }
  releasePending=retirePending=false;
 }
 function releaseOrderCache(end3D=false){
  // Keeping an empty worker alive also retains its simulation heap. Free
  // the entire isolate before the next stadium and season save overlap.
  // Wait for any outstanding reply, even when a second cleanup is queued.
  if(!worker)return;
  if(end3D)retirePending=true;
  if(busy){releasePending=true;return;}
  if(retirePending)return retire();
  releasePending=false;
  try{worker.postMessage({releaseReplays:true});}catch{retire();}
 }
 function finishOrderTask(){
  worker.onmessage=worker.onmessageerror=null;worker.onerror=retire;
  idle=setTimeout(retire,60000);busy=false;
  // A pending forecast can outlive the final whistle. Drain its cache
  // before returning the worker to the next queued instruction.
  if(releasePending)releaseOrderCache();
 }
 // Teardown may race the last preview. Let its promise finish so a
 // committed order never hangs or starts a fallback on the UI thread.
 function releaseOrders(frames,finished=false){
  // An explicit shutdown has no frame owner. Defer it until the last
  // packet is validated, including preview cancellation. A missing
  // frame argument from a stale session must not close the next match.
  if(arguments.length===0)return releaseOrderCache(true);
  if(!frames)return;
  replaySegments.delete(frames);
  const current=worker;
  if(!current)return;
  if(!busy){
   if(finished&&!parked&&!root.document?.hidden){
    // Messages on this channel are FIFO. Clear both preview branches
    // before another fixture can post work, even with an identical seed.
    try{
     current.postMessage({clearReplays:true});
     parked=true;
     root.addEventListener?.("pagehide",leavePage);
     root.document?.addEventListener?.("visibilitychange",visibilityChanged);
     clearTimeout(idle);idle=setTimeout(retire,15000);
     return;
    }catch{/* A disconnected worker must be replaced. */}
   }
   retire();return;
  }
  const close=()=>{if(worker===current&&!busy)retire();};
  busyTask?.then(close,close);
 }
 function warmOrders(){
  unpark();
  if(worker){
   if(!busy){clearTimeout(idle);idle=setTimeout(retire,60000);}
   return;
  }
  if(!source||!root.Worker||!root.structuredClone)return;
  try{
   worker=new Worker(new URL("order-worker.js?v=live08-live07b-pacing8b-motion6-24-story16-quick16-orders5-contact",source));
   workerEpoch++;
   worker.onerror=retire;
   const versions={};
   for(const script of root.document.scripts)if(script.src){
    const url=new URL(script.src);
    versions[url.pathname.split("/").pop()]=url.search;
   }
   worker.postMessage({versions});
   idle=setTimeout(retire,60000);
  }catch{retire();}
 }
 function canPreviewOrder(){
  if(busy)return false;
  warmOrders();
  return !!worker;
 }
 // A manual order and an automatic change may share one boundary.
 // Both leave the same verified prefix intact, including its last minute.
 function extendsReplay(previous,actions){
  const n=previous.length,first=actions[n],second=actions[n+1];
  const pair=actions.length===n+2&&(first.change?.type==="tactics"||first.change?.type==="sub")&&second.change?.type==="sub"&&
   !first.step&&!second.step&&first.minute===second.minute;
  return (actions.length===n+1||pair)&&previous.every((a,i)=>a===actions[i]);
 }
 // The simulation can only select players from these two squads. A career
 // may include fitness for hundreds of other players. Keep their values
 // once in the tab, not in each worker checkpoint and progress message.
 function orderFitness(home,away,fitness){
  if(!fitness||!home.players||!away.players)return;
  if(Object.keys(fitness).length<=home.players.length+away.players.length)return;
  const initial={...fitness},ids=new Set([...home.players,...away.players].map(p=>String(p.id)));
  const squad=values=>Object.fromEntries(Object.keys(values).filter(id=>ids.has(id)).map(id=>[id,values[id]]));
  function expand(trace){
   // Keep public trace maps complete and independently writable. Most of
   // the checkpoints in a progress message are superseded before use.
   for(const row of trace)for(const key of ["base","endBase"]){
    const local=row[key];if(!local)continue;
    const store=value=>Object.defineProperty(row,key,{value,writable:true,configurable:true,enumerable:true});
    Object.defineProperty(row,key,{enumerable:true,configurable:true,set:store,get(){
     const all={...initial,...local};store(all);return all;
    }});
   }
  }
  return {squad,expand};
 }
 // Worker packets arrive much faster than live playback can consume
 // them. Validate the packed frames immediately, but install the player
 // accessors only for the minutes that the camera or replay actually reads.
 // A subsequent order can replace the rest without expanding it at all.
 function stageOrderMinute(frames,index,minute){
  if(!Array.isArray(minute)||!minute.length)throw Error("Empty replay minute");
  for(const sample of minute){
   if(!sample?.players?.motion)throw Error("Missing replay positions");
  }
  // A progress replay, the final result and later orders may all share
  // this minute. Decode once, but replace only the slot that was read.
  let packed=true;
  function store(value){Object.defineProperty(this,index,{configurable:true,enumerable:true,writable:true,value});}
  Object.defineProperty(frames,index,{
   configurable:true,enumerable:true,
   get(){
    if(packed){
     for(const sample of minute)root.FIFOSSpatial.restoreSample(sample);
     packed=false;
    }
    store.call(this,minute);
    return minute;
   },
   set:store
  });
 }
 // Avoid invoking every lazy minute getter when extending a live replay.
 // Descriptors are copied at the same index. Replacing one replay's
 // slot later does not change its siblings or retain their full arrays.
 function copyOrderMinutes(target,source,from,to){
  for(let i=from;i<to;i++){
   const slot=Object.getOwnPropertyDescriptor(source,i);
   if(slot?.get)Object.defineProperty(target,i,slot);
   else target[i]=source[i];
  }
  return target;
 }
 function background(args){
  const [home,away,career,fixture,plan,tactic,detail,actions,,previous,onProgress,preview]=args;
  // Keep historical seasons, transfer records and scouting data off the
  // input thread. Only the match, morale and tactical models read this state.
  const orderCareer={};
  for(const key of ["id","season","round","clubId","leagueId","fitness","discipline","mindset","unrest","rolePractice","tacticalProgress","lineup","detailTactics"])orderCareer[key]=career[key];
  const fitness=orderFitness(home,away,career.fitness);
  if(fitness)orderCareer.fitness=fitness.squad(career.fitness);
  // These dictionaries are read only by player ID. Never clone the
  // league's entire disciplinary history into a match or its previews.
  if(home.players&&away.players){
   const players=[...home.players,...away.players];
   for(const key of ["discipline","mindset","unrest"]){
    const records=career[key];
    if(records)orderCareer[key]=Object.fromEntries(players.filter(p=>Object.hasOwn(records,p.id)).map(p=>[p.id,records[p.id]]));
   }
  }
  // Settlement receipts do not affect familiarity, cohesion or role levels.
  if(career.rolePractice)orderCareer.rolePractice={levels:career.rolePractice.levels};
  if(career.tacticalProgress){
   const {cohesion,styles,lastXI}=career.tacticalProgress;
   orderCareer.tacticalProgress={cohesion,styles,lastXI};
  }
  if(career.careerDevelopment)orderCareer.careerDevelopment={leaders:career.careerDevelopment.leaders};
  const prior=replaySegments.get(previous);
  const last=actions.at(-1),played=last.minute-(last.step?1:0);
  const reusable=prior?.career===career&&prior.plan===plan&&prior.tactic===tactic&&prior.detail===detail&&
   extendsReplay(prior.actions,actions);
  // A replay built locally only needs its completed checkpoints copied once.
  // Subsequent orders reference snapshots held by this worker instance.
  const cacheKey=reusable&&prior.workerEpoch===workerEpoch?prior.cacheKey:undefined;
  const segments=reusable&&prior.segments?new Map():null;
  if(segments)for(const [start,s] of prior.segments){
   if(start>=played)continue;
   const prefix=segmentThrough(s,start,Math.min(s.until,played));
   if(fitness&&prefix?.half)prefix.half={...prefix.half,base:fitness.squad(prefix.half.base)};
   if(prefix)segments.set(start,prefix);
  }
  busy=true;clearTimeout(idle);
  return new Promise((resolve,reject)=>{
   let settled=false;
   const fail=()=>{if(settled)return;settled=true;clearTimeout(timer);retire();busy=false;reject(Error("Tactical worker unavailable"));};
   // A single 90-minute structured clone used to block input while the
   // browser reconstructed thousands of samples at once. Admit only
   // contiguous chunks and keep the previous replay live until commit.
   // Measure inactivity, not full-match compute time. An unresponsive
   // forecast must not occupy the command queue for another 12 seconds.
   let timer,cursor=played,aborting=false;
   const activity=()=>{
    if(aborting)return;
    clearTimeout(timer);timer=setTimeout(fail,4000);
   };
   activity();
   const restored=[];
   let prefixSnapshot;
   const validPrefix=result=>{
    const snapshot=root.FIFOSLive?.snapshot;
    return played===0||!snapshot||!fixture.report||
     (prefixSnapshot??=JSON.stringify(snapshot(fixture,played)))===JSON.stringify(snapshot(result,played));
   };
   worker.onerror=worker.onmessageerror=fail;
   worker.onmessage=async({data})=>{
    if(settled)return;
    try{
     if(data.aborted&&preview&&data.aborted===preview.id){
      clearTimeout(timer);settled=true;
      finishOrderTask();
      reject(Error("Superseded forecast"));return;
     }
     if(data.computing===true){activity();return;}
     if(data.batch){
      if(data.start!==cursor||!data.batch.length||cursor+data.batch.length>previous.length)return fail();
      for(const minute of data.batch)stageOrderMinute(restored,cursor++,minute);
      // The next checkpoint can still be computing after an early batch.
      activity();
      return;
     }
     if(data.progress){
      const {through,result,trace}=data.progress;
      if(!onProgress||through!==cursor||through<=played||through>=previous.length)return fail();
      // Keep the report's optional stat flags and all already-played frames.
      result.report={...fixture.report,...result.report};
      if(!validPrefix(result))return fail();
      fitness?.expand(trace);
      const frames=copyOrderMinutes(new Array(through),previous,0,played);
      copyOrderMinutes(frames,restored,played,through);
      onProgress({through,result,trace,frames});
      return;
     }
     if(!data.run)return fail();
     const {run}=data;
     if(data.streamed){
      if(cursor!==previous.length)return fail();
      run.frames=restored;
     }
     // A worker with stale scripts must never rewrite an already played event.
     // Reject it and recompute cooperatively before the live commit guard.
     if(!validPrefix(run.result))return fail();
     fitness?.expand(run.trace);
     copyOrderMinutes(run.frames,previous,0,played);
     // Stop the worker deadline once a valid reply arrives. Rebuild the
     // packed samples in short slices before publishing the new replay.
     clearTimeout(timer);
     worker.onerror=worker.onmessageerror=worker.onmessage=null;
     let deadline=performance.now()+3;
     for(let i=cursor;i<run.frames.length;i++){
      for(const sample of run.frames[i])root.FIFOSSpatial.restoreSample(sample);
      if(i+1<run.frames.length&&performance.now()>=deadline){
       if(root.scheduler?.yield)await root.scheduler.yield();
       else await new Promise(resolve=>setTimeout(resolve,0));
       deadline=performance.now()+3;
      }
     }
     replaySegments.set(run.frames,{seed:data.seed,career,plan,tactic,detail,actions:actions.slice(),segments:data.segments,cacheKey:data.cacheKey,workerEpoch});
     settled=true;finishOrderTask();resolve(run);
    }catch{fail();}
   };
   try{
    if(preview){
     const owner=worker,id=preview.id=++previewId;
     preview.abort=()=>{
      if(settled||aborting||owner!==worker)return;
      aborting=true;
      clearTimeout(timer);timer=setTimeout(fail,1200);
      try{owner.postMessage({abortPreview:id});}catch{fail();}
     };
    }
    worker.postMessage({heartbeat:true,args:[home,away,orderCareer,{...fixture,report:undefined},plan,tactic,detail,actions,true,new Array(previous.length)],segments,cacheKey,prefix:prior?.actions.length,previewId:preview?.id,seed:prior?.seed,progress:typeof onProgress==="function"});
   }catch{fail();}
  });
 }
 function simulateOrder(data,onFrames){
  const iter=orderSteps(data,onFrames);
  for(;;){const step=iter.next();if(step.done)return step.value;}
 }
 function* orderSteps({args,segments,seed,progress,prefix},onFrames){
  const [,,career,,plan,tactic,detail,actions,,placeholder]=args;
  if(segments)replaySegments.set(placeholder,{seed,career,plan,tactic,detail,actions:actions.slice(0,prefix??-1),segments});
  const result=yield* runSteps(...args,onFrames,progress),cache=replaySegments.get(result.frames);
  return {run:result,seed:cache.seed,segments:cache.segments};
 }
 async function runAsync(...args){
  if(args[8]&&args[9]&&args[7]?.length){
   // A speculative substitution may still own the worker. Wait off the
   // main thread rather than running a second spatial simulation on it.
   while(busyTask){const prior=busyTask;try{await prior;}catch{}if(busyTask===prior)break;}
   const preview=args[11];
   if(preview?.cancelled)throw Error("Superseded forecast");
   if(!busy){
    warmOrders();
    if(worker){
     const job=background(args);busyTask=job;
     try{return await job;}catch(error){
      // A replaced forecast is never an instruction to simulate locally.
      if(preview?.cancelled)throw error;
     }
     finally{if(busyTask===job)busyTask=null;}
    }
   }
  }
  // The optional UI callback is only for validated worker messages.
  const iter=runSteps(...args.slice(0,10));
  // Let the button feedback paint before starting the first live segment.
  if(args[9]&&root.scheduler?.yield)await root.scheduler.yield();
  // Keep computation independent of vsync. Message tasks also avoid
  // nested timer clamping on browsers without scheduler.yield.
  const port=!root.scheduler?.yield&&root.MessageChannel?new root.MessageChannel():null;
  try{
  let start=performance.now();
  for(;;){
   if(args[11]?.cancelled)throw Error("Superseded forecast");
   const r=iter.next();
   if(r.done)return r.value;
   if(performance.now()-start>=(args[9]?4:7)){
    if(root.scheduler?.yield)await root.scheduler.yield();
    else if(port)await new Promise(resolve=>{port.port1.onmessage=()=>resolve();port.port2.postMessage(0);});
    else await new Promise(resolve=>setTimeout(resolve,0));
    start=performance.now();
   }
  }
  }finally{port?.port1.close();port?.port2.close();}
 }
 // Key by the live replay, never by a club or score. Only completed
 // segments are reusable. Keep snapshots isolated from added-time mutations.
 const replaySegments=new WeakMap();
 // Intermediate checkpoints are private inputs to the next spatial
 // segment. roles() rebuilds skill, lineup, tactical and fitness data
 // from the new teams. Keep the movement and mental state it inherits,
 // including the old slot used to position an incoming substitute.
 function orderCheckpoint(world,packed=false){
  // Only the running player's numeric channels change every tick. Store
  // them together without rounding, constructing role objects only when
  // a new command actually branches at this minute. Optional moves stay
  // separate and keep their exact null / undefined / object semantics.
  const values=new Float64Array(world.players.length*19),sheets=[];
  let i=0;
  for(const p of world.players){
   values[i++]=p.x;values[i++]=p.y;values[i++]=p.vx;values[i++]=p.vy;
   values[i++]=p.tx;values[i++]=p.ty;values[i++]=p.errorAt;values[i++]=p.think;
   values[i++]=p.drive;values[i++]=p.hold;values[i++]=p.burstUntil;
   values[i++]=p.burstSide;values[i++]=p.burstStart;values[i++]=p.cutOffset;
   values[i++]=p.evade;values[i++]=p.duelCount;values[i++]=p.runIn;
   values[i++]=p.shotCount;values[i++]=p.lastShot;
   sheets.push([p.id,p.side,p.index,p.subAt,p.mental,p.styleReads,p.slipUntil,
    p.knock,p.roll,p.duel,p.duelRead,p.duelTrail,p.shieldExit,p.firstTouch]);
  }
  // Slice the mutable graph once. The motion buffer is already private.
  const copy=structuredClone({...world,players:sheets,metrics:undefined,markTargets:undefined,
   matchup:undefined,oppositionOrders:undefined});
  copy.orderMotion=values;
  return packed?copy:resumeOrderWorld(copy);
 }
 function resumeOrderWorld(copy){
  if(!copy?.orderMotion)return copy;
  const values=copy.orderMotion;
  let i=0;
  copy.players=copy.players.map(([id,side,index,subAt,mental,styleReads,slipUntil,
   knock,roll,duel,duelRead,duelTrail,shieldExit,firstTouch])=>({
   id,side,index,subAt,x:values[i++],y:values[i++],vx:values[i++],vy:values[i++],
   tx:values[i++],ty:values[i++],mental,styleReads,errorAt:values[i++],think:values[i++],
   drive:values[i++],slipUntil,hold:values[i++],burstUntil:values[i++],
   burstSide:values[i++],burstStart:values[i++],knock,roll,
   cutOffset:values[i++],evade:values[i++],duel,duelRead,duelTrail,shieldExit,
   duelCount:values[i++],firstTouch,runIn:values[i++],shotCount:values[i++],lastShot:values[i++]
  }));
  delete copy.orderMotion;
  return copy;
 }
 // The report is mutable during added time, while roles, matchup and
 // metrics in the end-of-segment world will all be rebuilt on resume.
 function checkpointResult(result){
  if(!result.spatialState?.players)return structuredClone({...result,frames:[]});
  const data=structuredClone({...result,frames:[],spatialState:undefined});
  data.spatialState=orderCheckpoint(result.spatialState,true);
  return data;
 }
 // A cached report can be mutated by added time and ratings. Its world is
 // separately packed and immutable. Keep that reference until simulation
 // actually resumes, skipping every superseded checkpoint in the prefix.
 function readCheckpoint(data){
  if(!data.spatialState?.orderMotion)return structuredClone(data);
  const result=structuredClone({...data,spatialState:undefined});
  result.spatialState=data.spatialState;
  return result;
 }
 function writableWorld(state){
  return state?.orderMotion?resumeOrderWorld(structuredClone(state)):state;
 }
 // A tactical instruction can end a segment before the next AI decision.
 // Ship only the requested world, never a whole archive of minute states.
 function segmentThrough(segment,start,end){
  if(!segment||segment.until<end)return null;
  const {data,half}=segment;
  if(data.endMinute<=end)return {until:end,data,half};
  const world=segment.worlds?.get(end),report=data.report;
  // Scheduled injuries are visible to the referee during a segment. A new
  // end before an injury changes that input and needs a fresh simulation.
  if(!world||report.incidents.some(e=>e.type==="injury"&&e.minute>end))return null;
  const elapsed=end-start,played=e=>e.minute<=end;
  return {until:end,data:{...data,endMinute:end,spatialState:world,report:{...report,
   timeline:report.timeline.filter(played),decisions:report.decisions.filter(played),
   incidents:report.incidents.filter(played),possessions:report.possessions.slice(0,elapsed),
   spatialMetrics:report.spatialMetrics.slice(0,elapsed)}}};
 }
 // Draw once per fixture, independent of the event stream and later substitutions.
 function matchForm(home,away,hPlan,aPlan,seed,fixture){
  const random=root.FIFOSMatch.rng(seed+"|underdog-v1"),roll=random();

  const rating=(team,plan)=>{
   const xi=root.FIFOSMatch.profile(root.FIFOSLineup.apply(team,plan));
   return .3*xi.attack+.3*xi.control+.3*xi.defense+.1*xi.keeper;
  };
  const gap=rating(home,hPlan)-rating(away,aPlan),diff=Math.abs(gap);
  const chance=Math.max(.025,.09-Math.max(0,diff-8)*.004);
  const rivals=(a,b)=>a.rivalries?.some(r=>r.opponentTeamId===b.id);
  const context={rivalry:!!(rivals(home,away)||rivals(away,home)),neutral:!!(fixture.neutral||fixture.neutralVenue),
   underdog:diff<5?null:gap<0?"home":"away",complacent:null};
  // Use a separate band of the same draw so a relaxed favourite and
  // the existing underdog form boost can never stack in a fixture.
  if(!context.underdog||roll>=chance){
   if(context.underdog&&roll<chance*1.6)context.complacent=gap<0?"away":"home";
   return [home,away,context];
  }
  // A cohesive midfield creates openings. Finishing and goalkeeper quality
  // remain largely dependent on the squad, so a lead is still vulnerable.
  const lift=Math.min(19,diff+3+random()*3+Math.min(2,Math.max(0,diff-8)*.45));
  const improve=team=>({...team,players:team.players.map(p=>{
   if(p.position==="GK"||p.role==="GK")return p;
   const stats={...p.stats};
   for(const [key,weight] of Object.entries({passing:1.08,dribbling:1,defending:.87,physical:.8,pace:.53,shooting:.35})){
    const base=stats[key]??p.overall;
    if(Number.isFinite(base))stats[key]=Math.min(109,Math.round(base+lift*weight));
   }
   return {...p,stats};
  })});
  return gap<0?[improve(home),away,context]:[home,improve(away),context];
 }
 function* runSteps(home,away,career,fixture,userPlan,tactic,detail,actions=[],captureFrames=false,playedFrames=null,onFrames=null,progress=false){
  if(root.FIFOSMindset){
   home=root.FIFOSMindset.matchTeam(career,home);
   away=root.FIFOSMindset.matchTeam(career,away);
  }
  const seed=career.id+"|"+career.season+"|"+fixture.round+"|"+fixture.home+"|"+fixture.away,traits=root.FIFOSPlayerTraits;
  if(traits){const important=traits.important(fixture,home,away);home=traits.projectTeam(home,seed,important);away=traits.projectTeam(away,seed,important);}
  const L=root.FIFOSLineup,F=root.FIFOSFitness,M=root.FIFOSMatch,homeState=home.id===career.clubId?user(home,userPlan,tactic,detail):prepare(home,career),awayState=away.id===career.clubId?user(away,userPlan,tactic,detail):prepare(away,career);
  let matchContext;
  [home,away,matchContext]=matchForm(home,away,homeState.plan,awayState.plan,seed,fixture);
  const weather=home.surfaceWeather;
  const refereePolicy=root.FIFOSReferees?.policy(career,fixture)||null;
  let base={...(career.fitness||{})},minute=0,timeline=[],decisions=[],incidents=[],possessions=[],homeRecords=[],awayRecords=[],changes=[],trace=[],initial=null,final=null,spatialState=null,frames=[],spatialMetrics=[],addedTime={},roleMinutes={home:new Map(),away:new Map()};
  const spatial=!!root.FIFOSSpatial;
  const ownMatch=home.id===career.clubId||away.id===career.clubId;
  const eliteLeague=career.leagueId?career.leagueId==="ENG1"&&!fixture.cup&&!fixture.competition:home.id.startsWith("ENG1-")&&away.id.startsWith("ENG1-");
  // The XI, role mastery and leadership stay fixed between instructions.
  // Fatigue, discipline and positioning are still evaluated on every segment.
  const selections=new Map();
  function applied(team,state){
   const {plan,tactic,detail}=state,old=selections.get(state);
   if(old&&old.team===team&&old.plan===plan&&old.tactic===tactic&&old.detail===detail)return old.lineup;
   let lineup=L.apply(team,plan);
   if(!state.ai){
    const leader=career.careerDevelopment&&root.FIFOSCareerDevelopment?.leadership(career,lineup,plan.ids);
    const tacticalContext=root.FIFOSTactics.context(career,plan,tactic,detail);
    if(leader)tacticalContext.bonus+=leader.bonus;
    lineup={...lineup,players:lineup.players.map(p=>({...p,roleMastery:root.FIFOSTactics.roleLevel(career,p.id,p.position,p.tacticalRole)})),tacticalContext};
   }
   selections.set(state,{team,plan,tactic,detail,lineup});
   return lineup;
  }
  const pending=actions.filter(e=>!e.step);const score=()=>({home:timeline.filter(e=>e.type==="goal"&&e.side==="home").length,away:timeline.filter(e=>e.type==="goal"&&e.side==="away").length});
  const offset=scoreOffset(fixture),firstLeg=fixture.leg===1;
  const standing=()=>{const s=score();return {home:s.home+offset.home,away:s.away+offset.away};};
  function applyUser(m){while(pending.length&&pending[0].minute===m){const e=pending.shift(),s=homeState.ai?awayState:homeState;s.plan=e.plan;s.tactic=e.tactic;s.detail=e.detail;changes.push({...e.change,side:homeState.ai?"away":"home",ai:false});}}
  // Kickoff changes affect future only, while retaining the original chosen formation in report.
  // Retain complete packets from the same live session. A command in
  // stoppage time must rebuild its whole 45/90 packet, including added time.
  const last=actions.at(-1);
  const played=captureFrames&&playedFrames&&last?Math.min(playedFrames.length,last.minute-(last.step?1:0)):0;
  // Stop short of stoppage time. Only the completed segment has all of its
  // appended samples and normalized event timestamps.
  const limit=played<45?44:89;
  const first=Math.min(played+2,limit),second=Math.min(played+6,limit);
  // At 4x, six game minutes cover only 4.5s. If the worker is still
  // simulating the tail, replenish the playable prefix before it runs
  // dry. Keep normal orders on two packets and never cross a stoppage.
  const elapsedOrder=typeof progress==="function"?progress:null;
  let refillAt=1500;
  // The initial replay can receive its first command anywhere. Later
  // orders keep a rolling window to bound copying on every recalculation.
  // Beyond it, the ordinary AI checkpoints still cover completed segments.
  const archiveUntil=playedFrames?Math.min(played+20,89):89;
  const prior=replaySegments.get(playedFrames);
  const reusable=prior&&prior.seed===seed&&prior.career===career&&prior.tactic===tactic&&
   prior.plan===userPlan&&prior.detail===detail&&extendsReplay(prior.actions,actions);
  const segments=new Map();
  if(spatial&&captureFrames&&typeof structuredClone==="function")
   replaySegments.set(frames,{seed,career,tactic,plan:userPlan,detail,actions:actions.slice(),segments});
  while(minute<90){
   if(minute>0){const situation=standing(),observed={timeline,possessions,firstLeg,spatialMetrics,changes};changes.push(...decide(homeState,minute,situation,base,incidents,"home",observed),...decide(awayState,minute,situation,base,incidents,"away",observed));}
   applyUser(minute);
   const h=applied(home,homeState),a=applied(away,awayState),hm=F.model(h,base,homeState.detail,homeState.tactic),am=F.model(a,base,awayState.detail,awayState.tactic),
   endMinute=Math.min(90,...checkpoints.filter(x=>x>minute),...(pending.length?[pending[0].minute]:[])),
   reuse=endMinute<=played,
   options={seed,weather,refereePolicy,eliteLeague,scoreOffset:offset,firstLeg,matchContext,afterMinute:minute,spatial,trackAnalysis:ownMatch,endMinute,spatialState,captureFrames:captureFrames&&!reuse,homeAI:homeState.ai,awayAI:awayState.ai,homeFitness:base,awayFitness:base,homeTactic:homeState.tactic,awayTactic:awayState.tactic,homeDetails:homeState.detail,awayDetails:awayState.detail,priorHome:incidents.filter(e=>e.side==="home"),priorAway:incidents.filter(e=>e.side==="away")};
   // Each command, AI checkpoint and injury can split a match segment.
   // Truncating after 12 entries forced late orders to simulate already
   // played minutes. Keep one entry per distinct regulation start (0–89);
   // added time stays in its packet and future worlds still roll off.
   const save=segments.size<90&&replaySegments.has(frames);
   const worlds=save&&!reuse&&minute<archiveUntil?new Map():null;
   const stream=progress&&onFrames&&captureFrames&&!reuse&&minute<(elapsedOrder?limit:second);
   if(worlds||stream){
    options.onOrderMinute=part=>{
     const through=part.minute;
     if(worlds&&part.world&&through<endMinute&&through<=archiveUntil)worlds.set(through,orderCheckpoint(part.world,true));
     if(!stream||through>limit)return;
     if(through!==first&&through!==second){
      if(!elapsedOrder||through<=second||through!==limit&&(through-second)%4)return;
      const elapsed=elapsedOrder();
      if(elapsed<refillAt)return;
      refillAt=elapsed+2200;
     }
     const shots=timeline.concat(part.timeline);
     const goals=side=>shots.filter(e=>e.type==="goal"&&e.side===side).length;
     const report={timeline:shots,decisions:decisions.concat(part.decisions),possessions:possessions.concat(part.possessions),
      incidents:part.incidents.filter(e=>e.minute<=through).sort((a,b)=>a.minute-b.minute||(a.at??0)-(b.at??0)),
      spatialMetrics:spatialMetrics.concat(part.teamMetrics),addedTime,changes};
     const partial={minute,end:through,base,homeModel:hm,awayModel:am,homeTactic:homeState.tactic,awayTactic:awayState.tactic};
     onFrames(frames.concat(part.frames),{through,trace:[...trace,partial],result:{homeGoals:goals("home"),awayGoals:goals("away"),report}},part.frames);
    };
   }
   const cached=reuse&&reusable&&segmentThrough(prior.segments?.get(minute),minute,endMinute);
   if(!cached&&spatial)options.spatialState=writableWorld(spatialState);
   const r=cached?readCheckpoint(cached.data):spatial?yield* M.spatialSteps(h,a,options):M.simulate(h,a,options);
   const entry=save&&(cached||{until:endMinute,worlds,data:checkpointResult(r)});
   if(entry)segments.set(minute,entry);
   if(!initial)initial=r.report;final=r.report;
   const next=r.endMinute??Math.min(90,...checkpoints.filter(x=>x>minute),...(pending.length?[pending[0].minute]:[]),...r.report.incidents.filter(e=>e.minute>minute&&e.type==="injury"&&(e.side==="home"?homeState.ai:awayState.ai)).map(e=>e.minute));
   if(next<=minute)throw Error("AI 경기 구간 오류");
   if(spatial){spatialState=r.spatialState;spatialMetrics.push(...(r.report.spatialMetrics||[]));if(captureFrames)frames.push(...(reuse?playedFrames.slice(minute,next):r.frames));}
   const elapsed=next-minute,prefix=r.report.incidents.filter(e=>e.minute<=next);timeline.push(...r.report.timeline.filter(e=>e.minute<=next));decisions.push(...(r.report.decisions||[]).filter(e=>e.minute<=next));possessions.push(...r.report.possessions.slice(0,elapsed));incidents=prefix;
   trace.push({minute,end:next,base,homeModel:hm,awayModel:am,homeTactic:homeState.tactic,awayTactic:awayState.tactic});
   if(ownMatch)for(const [side,sideState,model] of [["home",homeState,hm],["away",awayState,am]])if(!sideState.ai){
    const slots=L.slots(sideState.plan.formation),by=new Map(sideState.plan.ids.map((id,i)=>[id,{position:slots[i].position,role:L.roleAt(sideState.plan,i)}]));
    for(const v of F.records(model,elapsed,incidents,minute)){const info=by.get(v.id);if(!info)continue;const key=[v.id,info.position,info.role].join("|"),old=roleMinutes[side].get(key)||{id:v.id,...info,minutes:0};old.minutes+=v.minutes;roleMinutes[side].set(key,old);}
   }
   homeRecords=F.merge(homeRecords,hm,elapsed,incidents,minute);awayRecords=F.merge(awayRecords,am,elapsed,incidents,minute);
   base={...base,...F.at(hm,elapsed,incidents,minute),...F.at(am,elapsed,incidents,minute)};minute=next;
   if(minute===45&&cached?.half){
    // Carry the exact normalized stoppage events, fatigue and world across
    // later instructions. The active simulation must own its mutable copy.
    const half=readCheckpoint(cached.half);
    ({timeline,decisions,incidents,base,homeRecords,awayRecords,spatialState}=half);
    spatialMetrics[44]=half.metrics;possessions[44]=half.possession;
    addedTime.first=half.info;trace.at(-1).endBase={...base};
   }else if(spatial&&(minute===45||minute===90)){
    spatialState=writableWorld(spatialState);
    const info=addedTimeFor(minute,timeline,incidents,decisions,changes),span=1+info.minutes,idx=minute-1;
    addedTime[minute===45?"first":"second"]=info;
    // Keep the public event minute at 45/90 for legacy saves. Each packet
    // holds the regulation minute plus independently simulated added minutes.
    const normalize=(e,n)=>({...e,at:(n+(e.at??0))/span,...(e.contactAt!=null?{contactAt:(n+e.contactAt)/span}:{}),...(n?{stoppageMinute:n}:{})});
    timeline=timeline.map(e=>e.minute===minute?normalize(e,0):e);
    decisions=decisions.map(e=>e.minute===minute?normalize(e,0):e);
    incidents=incidents.map(e=>e.minute===minute?normalize(e,0):e);
    let posSum=possessions[idx];info.possessionSamples=[possessions[idx]];info.metricSamples=[{home:{...spatialMetrics[idx].home},away:{...spatialMetrics[idx].away}}];
    const commands=new Map();
    for(const e of actions)if(e.minute===minute&&e.step){
     if(!commands.has(e.step))commands.set(e.step,[]);
     commands.get(e.step).push(e);
    }
    for(let n=1;n<=info.minutes;n++){
     const prior=new Set(incidents),extra=yield* root.FIFOSSpatial.runSteps(applied(home,homeState),applied(away,awayState),{
      trackAnalysis:ownMatch,eliteLeague,scoreOffset:offset,firstLeg,matchContext,
      weather,commandAt:commands.size?i=>{
       const batch=commands.get((n-1)*root.FIFOSSpatial.STEPS+i);
       if(!batch)return;
       const side=homeState.ai?"away":"home",state=homeState.ai?awayState:homeState;
       for(const e of batch){
        if(e.change.type==="sub"&&minute===90){
         const records=side==="home"?homeRecords:awayRecords;
         const start=F.value(base,e.change.in);
         records.push({id:e.change.in,start,end:start,minutes:1});
        }
        Object.assign(state,{plan:e.plan,tactic:e.tactic,detail:e.detail});changes.push({...e.change,side,ai:false});}
       const team=applied(side==="home"?home:away,state);
       final={...final,[side+"XI"]:team.startingXI.map((id,j)=>({id,position:L.slots(team.formation)[j].position,role:team.players.find(p=>p.id===id)?.tacticalRole||"normal"})),[side+"Tactic"]:state.tactic,[side+"Details"]:state.detail};
       return {team,side,base,tactic:state.tactic,detail:state.detail};
      }:undefined,seed:seed+"|added|"+minute+"|"+n,afterMinute:minute-1,endMinute:minute,
      homeFitness:base,awayFitness:base,homeTactic:homeState.tactic,awayTactic:awayState.tactic,homeDetails:homeState.detail,awayDetails:awayState.detail,
      incidents,previous:spatialState,captureFrames:captureFrames&&!reuse,refereePolicy,addedMinute:n});
     spatialState=extra.world;
     timeline.push(...extra.timeline.map(e=>normalize(e,n)));
     decisions.push(...extra.decisions.map(e=>normalize(e,n)));
     incidents.push(...extra.incidents.filter(e=>!prior.has(e)).map(e=>normalize(e,n)));
     posSum+=extra.possessions[0];info.possessionSamples.push(extra.possessions[0]);
     const metrics=extra.teamMetrics[0];
     if(metrics.network){const nw=spatialMetrics[idx].network??={home:[],away:[]};for(const side of ["home","away"])nw[side].push(...metrics.network[side]);}
     if(metrics.heat){const h=spatialMetrics[idx].heat??={home:"",away:""};for(const side of ["home","away"])h[side]+=metrics.heat[side];}
     if(metrics.playerHeat){const ph=spatialMetrics[idx].playerHeat??={home:[],away:[]};for(const side of ["home","away"])ph[side].push(...metrics.playerHeat[side]);}
     if(metrics.orders){const o=spatialMetrics[idx].orders??={home:{},away:{}};for(const side of ["home","away"])for(const [k,v] of Object.entries(metrics.orders[side]))o[side][k]=(o[side][k]||0)+v;}
     if(metrics.defensiveActions)(spatialMetrics[idx].defensiveActions??=[]).push(...metrics.defensiveActions);
     if(metrics.activations)spatialMetrics[idx].activations=[...(spatialMetrics[idx].activations||[]),...metrics.activations];
     info.metricSamples.push({home:metrics.home,away:metrics.away});for(const side of ["home","away"])for(const key of Object.keys(metrics[side]))spatialMetrics[idx][side][key]=(spatialMetrics[idx][side][key]||0)+metrics[side][key];
     // Transfer the extra minute's private samples without invoking the lazy players getter.
     if(captureFrames&&!reuse)for(let j=1;j<extra.frames[0].length;j++){
      const sample=extra.frames[0][j];
      sample.step+=n*root.FIFOSSpatial.STEPS;
      frames[idx].push(sample);
     }
     // Additional live movement consumes stamina, but official appearance
     // minutes remain the conventional maximum of 90.
     for(const player of spatialState.players){if(!Number.isFinite(player.fatigue))continue;base[player.id]=player.fatigue;const record=(player.side==="home"?homeRecords:awayRecords).find(p=>p.id===player.id);if(record)record.end=round(player.fatigue);}
    }
    possessions[idx]=Math.round(posSum/span);trace.at(-1).endBase={...base};
    // Commands within stoppage can change lineups mid-packet. Re-run these
    // uncommon packets so the normal command and bench logic stays intact.
    if(entry&&minute===45&&!actions.some(e=>e.minute===45&&e.step)){
     entry.half=structuredClone({timeline,decisions,incidents,base,homeRecords,awayRecords,
      metrics:spatialMetrics[idx],possession:possessions[idx],info});
     entry.half.spatialState=orderCheckpoint(spatialState,true);
    }
   }
   // Stoppage time must finish appending samples before transfer.
   if(captureFrames&&!reuse&&onFrames)onFrames(frames);
  }
  const weight=i=>1+(i===44?(addedTime.first?.minutes||0):i===89?(addedTime.second?.minutes||0):0),pos=Math.round(possessions.reduce((s,v,i)=>s+v*weight(i),0)/(90+(addedTime.first?.minutes||0)+(addedTime.second?.minutes||0))),summary=side=>{const t=timeline.filter(e=>e.side===side);return {shots:t.length,onTarget:t.filter(e=>e.type!=="miss").length,xg:round(t.reduce((s,e)=>s+e.xg,0)),possession:side==="home"?pos:100-pos,penalties:t.filter(e=>e.restart==="penalty").length,varReviews:decisions.filter(e=>e.side===side&&e.type==="var").length,...root.FIFOSDiscipline.counts(incidents,side)};},goals=score();
  const report={...initial,home:summary("home"),away:summary("away"),timeline,decisions,possessions,incidents,events:timeline.filter(e=>e.type==="goal"||e.type==="save").map(e=>({...e,xg:round(e.xg)})),fitness:{home:homeRecords,away:awayRecords},changes,finalHomeXI:final.homeXI,finalAwayXI:final.awayXI,finalHomeTactic:final.homeTactic,finalAwayTactic:final.awayTactic,finalHomeDetails:final.homeDetails,finalAwayDetails:final.awayDetails,homeCoach:homeState.coach||"사용자 감독",awayCoach:awayState.coach||"사용자 감독"};if(spatial){report.addedTime=addedTime;report.spatialMetrics=spatialMetrics;for(const side of ["home","away"]){report[side].offsides=M.offsideCount(decisions,side);report[side].freeKicks=decisions.filter(e=>e.side===side&&e.type==="freekick").length;report[side].corners=decisions.filter(e=>e.side===side&&e.type==="corner").length;}for(const side of ["home","away"])for(const key of ["passes","completedPasses","interceptions","tackles"])report[side][key]=spatialMetrics.reduce((sum,m)=>sum+(m[side]?.[key]||0),0);}// Keep the original matchday bench even after a tactical replay or substitution.
  if(userPlan&&(home.id===career.clubId||away.id===career.clubId)){
   report.coachProfiles={home:homeState.coachProfile||null,away:awayState.coachProfile||null};
   report.roleMinutes={home:[...roleMinutes.home.values()],away:[...roleMinutes.away.values()]};
   report.growthBench={clubId:career.clubId,ids:[...(userPlan.bench||[])]};
  }
  report.ratings=root.FIFOSRatings.evaluate(report);return {result:{homeGoals:goals.home,awayGoals:goals.away,report},trace,frames};
 }
 function at(trace,incidents,m){const p=trace.findLast(x=>x.minute<=m)||trace[0],F=root.FIFOSFitness,n=Math.min(m,p.end)-p.minute;if(m===p.end&&p.endBase)return {...p.endBase};return {...p.base,...F.at(p.homeModel,n,incidents,p.minute),...F.at(p.awayModel,n,incidents,p.minute)};}
 root.FIFOSAI={releaseOrders,canPreviewOrder,warmOrders,releaseOrderCache,simulateOrder,orderSteps,style,coachProfile,prepare,run,runSteps,runAsync,at,addedTimeFor,scoreOffset};
})(globalThis);


"use strict";
(function(root){
 const VERSION=12,TACTICS={
 ultraDefensive:{name:"극수비",description:"리드 보호 · 깊은 수비, 공격 기회 감소",attack:-1.45,guard:1.55,control:-.45},
 defensive:{name:"수비",description:"수비 집중으로 상대 기회를 줄이되 공격 기회도 감소",attack:-0.75,guard:1,control:-0.2},
 balanced:{name:"균형",description:"공격과 수비의 균형을 유지",attack:0,guard:0,control:0},
 attacking:{name:"공격",description:"슈팅 기회를 늘리되 상대 역습 공간도 증가",attack:1,guard:-0.75,control:0.25},
 ultraAttacking:{name:"극공격",description:"총공세 · 전진과 슈팅 증가, 뒷공간과 체력 위험",attack:1.65,guard:-1.45,control:-.12}
 };
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const avg=a=>a.reduce((s,n)=>s+n,0)/Math.max(1,a.length);
 const round=n=>Math.round(n*100)/100;
 function rng(seed){let h=2166136261;for(const c of String(seed)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}let x=h>>>0||1;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967296}}
 function stat(p,k){const n=p.stats?.[k];return Number.isFinite(n)?clamp(n,1,109):Number.isFinite(p.overall)?clamp(p.overall,1,109):50;}
 function meanStat(players,weights){return avg(players.map(p=>Object.entries(weights).reduce((s,[k,w])=>s+stat(p,k)*w,0)));}
 // A spatial segment needs the validated XI for its lineup report.
 // Team averages belong to the statistical match and pre-match model.
 function selection(t){if(!t?.players||!Array.isArray(t.startingXI)||t.startingXI.length!==11||new Set(t.startingXI).size!==11)throw Error("유효한 선발 XI가 필요합니다.");const xi=t.startingXI.map(id=>t.players.find(p=>p.id===id));if(xi.some(p=>!p))throw Error("선발 선수 데이터 누락");const keep=xi.filter(p=>p.position==="GK"||p.role==="GK");if(keep.length!==1)throw Error("선발 골키퍼 1명이 필요합니다.");return {xi,keep};}
 function profile(t){const {xi,keep}=selection(t);const field=xi.filter(p=>p!==keep[0]),pick=re=>{const a=field.filter(p=>re.test(p.position));return a.length?a:field};const forwards=pick(/^(ST|CF|LW|RW|LF|RF)$/),mid=pick(/^(CM|CDM|CAM|DM|AM|LM|RM)$/),backs=pick(/^(CB|LB|RB|LWB|RWB|SW)$/);const keeper=meanStat(keep,{diving:.28,handling:.2,reflexes:.32,positioning:.2});return {xi,field,forwards,mid,backs,keep,workrate:meanStat(field,{physical:.7,pace:.3}),passing:meanStat(mid,{passing:.8,dribbling:.2}),backPace:meanStat(backs,{pace:1}),forwardPace:meanStat(forwards,{pace:1}),widePlayers:field.filter(p=>/^(LW|RW|LM|RM|LWB|RWB)$/.test(p.position)).length,attack:.75*meanStat(forwards,{shooting:.56,dribbling:.22,pace:.15,physical:.07})+.25*meanStat(mid,{passing:.5,shooting:.25,dribbling:.25}),control:.78*meanStat(mid,{passing:.57,dribbling:.23,physical:.2})+.22*meanStat(field,{passing:.85,physical:.15}),defense:.72*meanStat(backs,{defending:.61,physical:.24,pace:.15})+.28*meanStat(mid,{defending:.62,physical:.26,pace:.12}),keeper};}
 // Small role-specific tradeoffs, bounded at team level; no role reduces permanent OVR.
 function fitSummary(team,detail,tactic){const f=root.FIFOSTactics.teamFit(team,detail,tactic);return {role:f.role,style:f.style};}
 function roleEffects(profile){const e={attack:0,guard:0,control:0,quality:0,lateRisk:0};for(const p of profile.xi){const k=p.tacticalRole||"normal";let scale=1;const suitability=clamp(.8+(root.FIFOSTactics.roleFit(p,p.position,k).score-72)*.014,.45,1.15);switch(k){
 case "sweep":scale=clamp(stat(p,"kicking")/80,.65,1.2);e.control+=.14*scale*suitability;e.guard-=.03;break;
 case "build":scale=clamp(stat(p,"passing")/80,.65,1.2);e.control+=.14*scale*suitability;e.attack+=.04*scale*suitability;e.guard-=.03;break;
 case "overlap":scale=clamp((stat(p,"pace")+stat(p,"passing"))/160,.65,1.2);e.attack+=.16*scale*suitability;e.guard-=.09;e.lateRisk+=.02;break;
 case "deep":scale=clamp(stat(p,"passing")/80,.65,1.2);e.control+=.18*scale*suitability;e.quality+=.015*scale*suitability;e.guard-=.04;break;
 case "box":scale=clamp(stat(p,"physical")/80,.65,1.2);e.attack+=.13*scale*suitability;e.guard+=.08*scale*suitability;e.lateRisk+=.035;break;
 case "play":scale=clamp(stat(p,"passing")/80,.65,1.2);e.control+=.13*scale*suitability;e.quality+=.018*scale*suitability;break;
 case "inside":scale=clamp((stat(p,"shooting")+stat(p,"dribbling"))/160,.65,1.2);e.attack+=.12*scale*suitability;e.quality+=.012*scale*suitability;e.guard-=.025;break;
 case "target":scale=clamp(stat(p,"physical")/80,.65,1.2);e.quality+=.018*scale*suitability;e.control-=.04;break;
 case "link":scale=clamp(stat(p,"passing")/80,.65,1.2);e.control+=.13*scale*suitability;e.quality+=.012*scale*suitability;break;
 }}return {attack:clamp(e.attack,-.5,.55),guard:clamp(e.guard,-.35,.35),control:clamp(e.control,-.5,.55),quality:clamp(e.quality,-.05,.07),lateRisk:clamp(e.lateRisk,0,.12)};}
 function combine(base,role,style){return {attack:base.attack+role.attack+style.attack,guard:base.guard+role.guard+style.guard,control:base.control+role.control+style.control,quality:clamp(base.quality+role.quality,-.2,.2),lateRisk:clamp(base.lateRisk+role.lateRisk,-.05,.40)};}
 function adjusted(p,map,incidents=[],minute=0){const F=root.FIFOSFitness,avgFactor=players=>avg(players.map(x=>F.factor(F.value(map,x.id)))),forward=avgFactor(p.forwards),mid=avgFactor(p.mid),back=avgFactor(p.backs),field=avgFactor(p.field);const active=p.field.filter(x=>!root.FIFOSDiscipline.removed(incidents,x.id,minute)),missing=p.field.length-active.length;return {...p,field:active,fitness:map,attack:p.attack*(.75*forward+.25*mid)*Math.pow(.90,missing),control:p.control*(.78*mid+.22*field)*Math.pow(.93,missing),defense:p.defense*(.72*back+.28*mid)*Math.pow(.90,missing),keeper:p.keeper*avgFactor(p.keep)};}
 function poisson(mean,random){const limit=Math.exp(-mean);let k=0,p=1;do{k++;p*=Math.max(random(),1e-12)}while(p>limit&&k<60);return k-1;}
 function scorer(p,random){const weights=p.field.map(x=>{const pos=x.position,m=/^(ST|CF|LF|RF)$/.test(pos)?4:/^(LW|RW|CAM|AM)$/.test(pos)?2.1:/^(CM|LM|RM)$/.test(pos)?1.25:.34;const bias={inside:1.18,target:1.12,link:.88,box:1.10,overlap:1.07};return m*Math.pow(stat(x,"shooting")/60,2)*(bias[x.tacticalRole]||1)*root.FIFOSFitness.factor(root.FIFOSFitness.value(p.fitness,x.id))});let v=random()*weights.reduce((s,n)=>s+n,0);for(let i=0;i<weights.length;i++){v-=weights[i];if(v<=0)return p.field[i]}return p.field.at(-1);}
 function assist(p,scorerId,random){if(random()<.26)return null;const candidates=p.field.filter(x=>x.id!==scorerId);if(!candidates.length)return null;const weights=candidates.map(x=>Math.pow(stat(x,'passing')/65,2)*( /^(CM|CAM|CDM|LM|RM|LW|RW|AM|DM)$/.test(x.position)?2:1));let v=random()*weights.reduce((a,b)=>a+b,0);for(let i=0;i<weights.length;i++){v-=weights[i];if(v<=0)return candidates[i].id;}return candidates.at(-1).id;}
 // A called foul near the box may require a location review. The original foul/card remains valid
 // even when VAR changes the restart to a free kick outside the area. Independent RNG preserves open play.
 function penaltyDecision(own,opp,minute,side,seed,oppInc,ownInc,policy){
  const foul=oppInc.find(e=>e.minute===minute&&(e.foul===true||e.type==="foul"));if(!foul)return null;
  const active=own.field.filter(p=>!root.FIFOSDiscipline.removed(ownInc,p.id,minute));if(!active.length)return null;
  const offender=opp.xi.find(p=>p.id===foul.playerId),defender=/^(CB|LB|RB|LWB|RWB|SW)$/.test(offender?.position||"");
  const random=rng(seed+"|box-foul|"+side+"|"+minute),strict=clamp((policy?.strictness??50)/100,0,1);
  if(random()>(defender?.040:.019)*(0.85+0.3*strict))return null;
  const reviewed=random()<.65,overturned=reviewed&&random()<.26,id=side+"-"+minute+"-pk";
  const ability=p=>Number.isFinite(p.stats?.penalties)?stat(p,"penalties"):stat(p,"shooting");
  const taker=active.slice().sort((a,b)=>ability(b)-ability(a)||a.id.localeCompare(b.id))[0],keeper=opp.keep[0];
  const common={minute,side,decisionId:id,playerId:taker.id,playerName:taker.nameKo||taker.name,offenderId:foul.playerId};
  const decisions=reviewed?[{...common,type:"var",subject:"penalty",result:overturned?"overturned":"confirmed"}]:[];
  if(overturned)return {decisions,shot:null};
  decisions.push({...common,type:"penalty"});
  const q=clamp(.76+(ability(taker)-opp.keeper)*.0025,.60,.88),roll=random();
  const type=roll<q?"goal":random()<.78?"save":"miss";
  return {decisions,shot:{...common,type,restart:"penalty",assistId:null,keeperId:keeper.id,xg:q}};
 }
 function playSide(own,opp,a,b,possessions,home,seed,side,afterMinute,ownModel,oppModel,ownInc,oppInc,policy){const F=root.FIFOSFitness,calls=events=>new Set(events.filter(e=>e.foul===true||e.type==="foul").map(e=>e.minute)),ownCalls=calls(ownInc),oppCalls=calls(oppInc);let goals=0,onTarget=0,xg=0,shots=0;const events=[],timeline=[],decisions=[];for(let minute=afterMinute+1;minute<=90;minute++){const o=adjusted(own,F.at(ownModel,minute-afterMinute-1,ownInc,afterMinute),ownInc,minute-1),p=adjusted(opp,F.at(oppModel,minute-afterMinute-1,oppInc,afterMinute),oppInc,minute-1),possession=possessions[minute-afterMinute-1],adv=o.attack-(.75*p.defense+.25*p.keeper);const mean=clamp(11.7+adv*.18+(possession-50)*.105+a.attack*2-b.guard*1.6+(home?.75:0),4.3,23)*(ownCalls.has(minute)?.78:1)*(oppCalls.has(minute)?1.14:1),quality=clamp(.077*Math.exp(adv*.024)*(1+a.attack*.07-b.guard*.075)*(1+a.quality)*(home?1.055:1),.045,.27),random=rng(seed+"|"+side+"|"+minute),count=poisson(mean/90,random);
 const pk=penaltyDecision(o,p,minute,side,seed,oppInc,ownInc,policy);
 if(pk){decisions.push(...pk.decisions);if(pk.shot){const e=pk.shot;shots++;onTarget+=e.type==="miss"?0:1;goals+=e.type==="goal"?1:0;xg+=e.xg;timeline.push(e);if(e.type!=="miss")events.push({...e,xg:round(e.xg)});}}
 for(let i=0;i<count;i++){shots++;const qBase=clamp(quality*(.45+random()*1.1),.022,.48),roll=random(),q=clamp(qBase*(minute>65?1+b.lateRisk*.5:1),.022,.48);xg+=q;const target=roll<q+(1-q)*clamp(.26+adv*.002,.12,.39);if(target)onTarget++;const attribution=rng(seed+"|player-event|"+side+"|"+minute+"|"+i);let event={minute,side,type:target?"on-target":"miss",xg:q};if(roll<q){goals++;const player=scorer(o,random);event={minute,side,type:"goal",playerId:player.id,playerName:player.nameKo||player.name,assistId:assist(o,player.id,attribution),keeperId:p.keep[0].id,xg:q};events.push({...event,xg:round(q)});}else if(target&&q>=.16&&random()<.32){const player=scorer(o,random);event={minute,side,type:"save",playerId:player.id,playerName:player.nameKo||player.name,keeperId:p.keep[0].id,xg:q};events.push({...event,xg:round(q)});}else{const player=scorer(o,attribution);event.playerId=player.id;event.playerName=player.nameKo||player.name;if(target)event.keeperId=p.keep[0].id;}timeline.push(event);}}return {goals,shots,onTarget,xg:round(xg),possession:Math.round(avg(possessions)||50),events,timeline,decisions};}
 // A disallowed goal has no score or shot, but its offside still counts.
 function offsideCount(decisions,side){
  return decisions.filter(d=>d.side===side&&(d.type==="offside"||
   d.type==="var"&&d.subject==="goal"&&d.reason==="offside"&&d.result==="overturned")).length;
 }
 function simulateSpatial(...args){
  const iter=spatialSteps(...args);let r;
  do{r=iter.next();}while(!r.done);
  return r.value;
 }
 function* spatialSteps(home,away,opts){
  const traits=root.FIFOSPlayerTraits;if(traits){const seed=opts.seed||home.id+"|"+away.id,important=traits.important(opts,home,away);home=traits.projectTeam(home,seed,important);away=traits.projectTeam(away,seed,important);}
  const hs=opts.homeTactic||"balanced",as=opts.awayTactic||"balanced",after=opts.afterMinute??0,seed=opts.seed||home.id+"|"+away.id,F=root.FIFOSFitness,D=root.FIFOSDiscipline,T=root.FIFOSTactics,
   hd=T.normalize(opts.homeDetails),ad=T.normalize(opts.awayDetails),h=selection(home),a=selection(away),hm=F.model(home,opts.homeFitness,hd,hs),am=F.model(away,opts.awayFitness,ad,as),
   hi=D.incidents(home,hm,hd,hs,seed,"home",after,opts.priorHome||[],opts.refereePolicy,true),ai=D.incidents(away,am,ad,as,seed,"away",after,opts.priorAway||[],opts.refereePolicy,true);
  const end=Math.min(opts.endMinute??90,...hi.filter(e=>opts.homeAI&&e.type==="injury"&&e.minute>after).map(e=>e.minute),...ai.filter(e=>opts.awayAI&&e.type==="injury"&&e.minute>after).map(e=>e.minute));
  const planned=[...hi,...ai].filter(e=>e.minute<=end).sort((a,b)=>a.minute-b.minute);
  const r=yield* root.FIFOSSpatial.runSteps(home,away,{...opts,seed,homeTactic:hs,awayTactic:as,homeDetails:hd,awayDetails:ad,afterMinute:after,endMinute:end,incidents:planned,previous:opts.spatialState}),timeline=r.timeline,possessions=r.possessions,incidents=r.incidents,decisions=r.decisions,
   pos=Math.round(avg(possessions)||50),summary=side=>{const t=timeline.filter(e=>e.side===side);return {shots:t.length,onTarget:t.filter(e=>e.type!=="miss").length,xg:round(t.reduce((v,e)=>v+e.xg,0)),possession:side==="home"?pos:100-pos,penalties:t.filter(e=>e.restart==="penalty").length,freeKicks:decisions.filter(e=>e.side===side&&e.type==="freekick").length,offsides:offsideCount(decisions,side),corners:decisions.filter(e=>e.side===side&&e.type==="corner").length,varReviews:decisions.filter(e=>e.side===side&&e.type==="var").length,...D.counts(incidents,side)};};
  return {homeGoals:timeline.filter(e=>e.side==="home"&&e.type==="goal").length,awayGoals:timeline.filter(e=>e.side==="away"&&e.type==="goal").length,endMinute:end,spatialState:r.world,frames:r.frames,
   report:{version:13,engine:"spatial-v1",spatialMetrics:r.teamMetrics,officiating:opts.refereePolicy||null,homeTactic:hs,awayTactic:as,homeDetails:hd,awayDetails:ad,tacticalFit:{home:fitSummary(home,hd,hs),away:fitSummary(away,ad,as)},homeFormation:home.formation||"미정",awayFormation:away.formation||"미정",homeXI:h.xi.map(p=>({id:p.id,position:p.position,role:p.tacticalRole||"normal",roleFit:root.FIFOSTactics.roleFit(p,p.position,p.tacticalRole||"normal").score})),awayXI:a.xi.map(p=>({id:p.id,position:p.position,role:p.tacticalRole||"normal",roleFit:root.FIFOSTactics.roleFit(p,p.position,p.tacticalRole||"normal").score})),home:summary("home"),away:summary("away"),events:timeline.filter(e=>e.type==="goal"||e.type==="save").map(e=>({...e,xg:round(e.xg)})),timeline,decisions,possessions,incidents,fitness:{home:F.records(hm,end-after,incidents,after),away:F.records(am,end-after,incidents,after)}}};
 }
 function simulate(home,away,opts={}){if(opts.spatial&&root.FIFOSSpatial)return simulateSpatial(home,away,opts);const traits=root.FIFOSPlayerTraits;if(traits){const seed=opts.seed||home.id+"|"+away.id,important=traits.important(opts,home,away);home=traits.projectTeam(home,seed,important);away=traits.projectTeam(away,seed,important);}const hs=opts.homeTactic||"balanced",as=opts.awayTactic||"balanced";const after=opts.afterMinute??0;if(!Number.isInteger(after)||after<0||after>90||!Object.hasOwn(TACTICS,hs)||!Object.hasOwn(TACTICS,as)||home.id===away.id)throw Error("경기 설정 오류");const h=profile(home),a=profile(away),details=root.FIFOSTactics,hd=details.normalize(opts.homeDetails),ad=details.normalize(opts.awayDetails),he=details.effects(h,a,hd,ad),ae=details.effects(a,h,ad,hd),hm=combine(he,roleEffects(h),TACTICS[hs]),am=combine(ae,roleEffects(a),TACTICS[as]),seed=opts.seed||home.id+"|"+away.id,random=rng(seed),noise=(random()-.5)*10,F=root.FIFOSFitness,homeModel=F.model(home,opts.homeFitness,hd,hs),awayModel=F.model(away,opts.awayFitness,ad,as),D=root.FIFOSDiscipline,homeInc=D.incidents(home,homeModel,hd,hs,seed,'home',after,opts.priorHome||[],opts.refereePolicy),awayInc=D.incidents(away,awayModel,ad,as,seed,'away',after,opts.priorAway||[],opts.refereePolicy),possessions=Array.from({length:90-after},(_,i)=>clamp(Math.round(51.5+(adjusted(h,F.at(homeModel,i,homeInc,after),homeInc,i+after).control-adjusted(a,F.at(awayModel,i,awayInc,after),awayInc,i+after).control)*.42+(hm.control-am.control)*5+noise),29,71)),hr=playSide(h,a,hm,am,possessions,true,seed,"home",after,homeModel,awayModel,homeInc,awayInc,opts.refereePolicy),ar=playSide(a,h,am,hm,possessions.map(n=>100-n),false,seed,"away",after,awayModel,homeModel,awayInc,homeInc,opts.refereePolicy);ar.possession=100-hr.possession;const eventOrder=(a,b)=>a.minute-b.minute||Number(b.restart==="penalty")-Number(a.restart==="penalty"),events=[...hr.events,...ar.events].sort(eventOrder),timeline=[...hr.timeline,...ar.timeline].sort(eventOrder);const clean=r=>({shots:r.shots,onTarget:r.onTarget,xg:r.xg,possession:r.possession});return {homeGoals:hr.goals,awayGoals:ar.goals,report:{version:VERSION,officiating:opts.refereePolicy||null,homeTactic:hs,awayTactic:as,homeDetails:hd,awayDetails:ad,tacticalFit:{home:fitSummary(home,hd,hs),away:fitSummary(away,ad,as)},homeFormation:home.formation||"미정",awayFormation:away.formation||"미정",homeXI:h.xi.map(p=>({id:p.id,position:p.position,role:p.tacticalRole||"normal",roleFit:root.FIFOSTactics.roleFit(p,p.position,p.tacticalRole||"normal").score})),awayXI:a.xi.map(p=>({id:p.id,position:p.position,role:p.tacticalRole||"normal",roleFit:root.FIFOSTactics.roleFit(p,p.position,p.tacticalRole||"normal").score})),home:{...clean(hr),...D.counts(homeInc,"home")},away:{...clean(ar),...D.counts(awayInc,"away")},events,timeline,decisions:[...hr.decisions,...ar.decisions].sort((a,b)=>a.minute-b.minute),possessions,incidents:[...homeInc,...awayInc].sort((a,b)=>a.minute-b.minute),fitness:{home:F.records(homeModel,90-after,homeInc,after),away:F.records(awayModel,90-after,awayInc,after)}}};}
 function played(f){return Number.isInteger(f.homeGoals)&&f.homeGoals>=0&&Number.isInteger(f.awayGoals)&&f.awayGoals>=0;}
 function prepareTeam(team,career){const D=root.FIFOSDiscipline;return team.startingXI.some(id=>D.blocked(career.discipline,id))?root.FIFOSLineup.apply(team,D.plan(team,null,career.discipline,career.fitness)):team;}
 function* roundSteps(career,league,tactic="balanced",captureOwn=null,options={}){if(!options.prepared&&root.FIFOSRoster)league=root.FIFOSRoster.withLeague(career,league);if(!TACTICS[tactic]||!league?.ready||career.leagueId!==league.id||!league.teams.some(t=>t.id===career.clubId))throw Error("진행할 수 없는 리그 또는 전술입니다.");const round=career.round;if(!Number.isInteger(round)||round<1)throw Error("라운드 상태 오류");const next=career.fixtures.filter(f=>f.round===round),by=new Map(league.teams.map(t=>[t.id,t]));if(!next.length)throw Error("정규 리그 시즌이 종료되었습니다.");if(next.length*2!==by.size||new Set(next.flatMap(f=>[f.home,f.away])).size!==by.size||next.some(f=>played(f)||f.homeGoals!=null||f.awayGoals!=null||!by.has(f.home)||!by.has(f.away)))throw Error("중복 경기 또는 손상된 대진입니다.");if(career.fixtures.some(f=>f.round<round&&!played(f)||f.round>round&&(f.homeGoals!=null||f.awayGoals!=null)))throw Error("라운드 진행 순서가 올바르지 않습니다.");
 const own=by.get(career.clubId),lineup=root.FIFOSDiscipline.plan(own,career.lineup,career.discipline,career.fitness);const detailTactics=root.FIFOSTactics.normalize(career.detailTactics);
 // Keep fixture slots and seeds stable. Allocate the replay only after
 // finishing the other simulations so their scratch data can be collected.
 const fixtures=career.fixtures.slice(),order=[];
 for(let i=0;i<fixtures.length;i++)if(fixtures[i].round===round)order.push(i);
 if(captureOwn){
  const index=order.findIndex(i=>fixtures[i].home===career.clubId||fixtures[i].away===career.clubId);
  if(index>=0){
   const [ownIndex]=order.splice(index,1);
   if(captureOwn.preview)order.unshift(ownIndex);
   else order.push(ownIndex);
  }
 }
 // Drain the same seeded iterator for sync and async play. Short slices
 // keep the loading screen responsive even within a single long fixture.
 function* simulate(...args){
  if(root.FIFOSAI.runSteps)return yield* root.FIFOSAI.runSteps(...args);
  return root.FIFOSAI.run(...args);
 }
 let done=0;options.progress?.(done,order.length);
 for(const i of order){
  if(captureOwn?.cancelled?.())return null;
  const f=fixtures[i];
  const assigned=root.FIFOSReferees?.attach(career,f)||f;const own=[f.home,f.away].includes(career.clubId),run=yield* simulate(by.get(f.home),by.get(f.away),career,f,lineup,tactic,detailTactics,[],!!captureOwn&&own&&!captureOwn.traceOnly);
  fixtures[i]={...assigned,...run.result};
  if(own&&captureOwn)captureOwn(run,{fixtures,lineup,detailTactics});
  options.progress?.(++done,order.length);yield;
 }
 return {...career,round:round+1,tactic,lineup,detailTactics,fitness:root.FIFOSFitness.recover(career.fitness,league.teams,fixtures,round),discipline:root.FIFOSDiscipline.recover(career.discipline,league.teams,fixtures,round),latestRound:round,completedSeason:!fixtures.some(f=>f.round>round),fixtures};}
 // Same fixture order and seeds for offline and interactive play.
 function advanceRound(...args){
  const steps=roundSteps(...args);
  let result;
  do{result=steps.next();}while(!result.done);
  return result.value;
 }
 // Quick match has no replay buffer. Run the same seeded round on a single
 // worker, returning only new fixture results (not the entire old save).
 const workerSource=root.document?.currentScript?.src;
 async function quickRound(career,league,tactic,captureOwn,progress){
  const prepared=root.FIFOSRoster?.withLeague(career,league)||league;
  const fallback=()=>advanceRoundAsync(career,prepared,tactic,captureOwn,{prepared:true,progress});
  if(!workerSource||!root.Worker)return fallback();
  let worker;
  try{
   const result=await new Promise((resolve,reject)=>{
    let timer;
    const fail=()=>{clearTimeout(timer);reject(Error("Quick worker unavailable"));};
    const deadline=()=>{clearTimeout(timer);timer=setTimeout(fail,45000);};
    try{
     worker=new Worker(new URL("quick-worker.js?v=quick16a",workerSource));
     worker.onerror=worker.onmessageerror=fail;deadline();
     const versions={};
     for(const script of root.document.scripts)if(script.src){
      const url=new URL(script.src);versions[url.pathname.split("/").pop()]=url.search;
     }
     worker.onmessage=({data})=>{
      if(data.progress){deadline();progress?.(...data.progress);return;}
      clearTimeout(timer);
      if(data.error||!data.next)return fail();
      const {fixtures,...patch}=data.next;
      const expected=career.fixtures.filter(f=>f.round===career.round);
      if(patch.round!==career.round+1||fixtures.length!==expected.length||
       expected.some(f=>!fixtures.some(n=>n.round===f.round&&n.home===f.home&&n.away===f.away&&played(n))))return fail();
      const by=new Map(fixtures.map(f=>[f.home+"|"+f.away,f]));
      if(captureOwn)captureOwn({trace:data.trace||[],frames:[]});
      resolve({...career,...patch,fixtures:career.fixtures.map(f=>f.round===career.round?by.get(f.home+"|"+f.away):f)});
     };
     worker.postMessage({versions,career,league:prepared,tactic,trace:!!captureOwn});
    }catch{fail();}
   });
   return result;
  }catch{return fallback();}
  finally{worker?.terminate();}
 }
 async function advanceRoundAsync(...args){
  const steps=roundSteps(...args),captureOwn=args[3];
  const port=!root.scheduler?.yield&&root.MessageChannel?new root.MessageChannel():null;
  let result;
  try{
  let deadline=performance.now()+8,slices=0;
  while(true){
   if(captureOwn?.cancelled?.()){steps.return();return null;}
   if((result=steps.next()).done)break;
   if(performance.now()<deadline)continue;
   if(root.scheduler?.yield)await root.scheduler.yield();
   // Chained channel tasks can starve timers for an entire fixture.
   // Periodically yield to the timer queue, except in throttled tabs.
   else if(port&&(++slices%4||root.document?.hidden))await new Promise(resolve=>{port.port1.onmessage=resolve;port.port2.postMessage(0);});
   else await new Promise(resolve=>setTimeout(resolve,0));
   deadline=performance.now()+8;
  }
  return result.value;
  }finally{port?.port1.close();port?.port2.close();}
 }
 root.FIFOSMatch={VERSION,offsideCount,TACTICS,profile,roleEffects,rng,simulate,spatialSteps,played,prepareTeam,advanceRound,advanceRoundAsync,quickRound};
})(globalThis);

"use strict";
(function(root){
 const GROUPS={
 pressing:{label:"압박 강도",options:{low:["낮게","체력 부담과 압박 공간 감소, 상대 빌드업 허용"],normal:["보통","일반적인 압박과 수비 균형"],high:["높게","공 탈취·점유율 증가, 후반 체력 부담"]}},
 line:{label:"수비 라인",options:{deep:["낮게","뒷공간 보호, 전진 전개 감소"],normal:["보통","균형 잡힌 수비 위치"],high:["높게","전진 압박 강화, 빠른 역습에 취약"]}},
 passing:{label:"패스 방식",options:{short:["짧게","점유율과 연계 강화, 직접 공격 감소"],mixed:["혼합","짧은 패스와 직접 전개 혼합"],direct:["직접","빠른 전개와 슈팅 증가, 점유율 감소"]}},
 width:{label:"공격 폭",options:{narrow:["좁게","중앙 밀도 및 수비 집중, 측면 기회 감소"],normal:["보통","중앙과 측면 전개 균형"],wide:["넓게","측면 활용과 기회 확대, 중앙 수비 공간 증가"]}},
 tempo:{label:"경기 템포",options:{slow:["느리게","점유율과 안정성 증가, 슈팅 빈도 감소"],normal:["보통","일반적인 경기 속도"],fast:["빠르게","슈팅 빈도 증가, 후반 체력 부담"]}},
 direction:{label:"공격 방향",options:{left:["왼쪽","왼쪽 전개 우선"],center:["중앙","중앙 연계 우선"],right:["오른쪽","오른쪽 전개 우선"],free:["자유","공간에 따라 전개 방향 선택"]}},
 approach:{label:"공격 방식",options:{possession:["점유율","짧은 연계와 볼 유지"],mixed:["균형","상황에 따른 전개"],counter:["역습","공 탈취 후 빠른 전진"]}},
 fullbacks:{label:"풀백 가담",options:{stay:["수비 유지","풀백을 후방에 유지"],normal:["균형","상황에 따라 가담"],overlap:["오버래핑","측면 지원, 뒷공간과 체력 부담"]}}
 };
 const DEFAULT={pressing:"normal",line:"normal",passing:"mixed",width:"normal",tempo:"normal",direction:"free",approach:"mixed",fullbacks:"normal"};
 // Keep mentality separate from approach so existing saves and AI tactics remain compatible.
 const COUNTER_TACTIC="defensive",COUNTER_DETAIL=Object.freeze({...DEFAULT,line:"deep",passing:"direct",tempo:"fast",approach:"counter",fullbacks:"stay"});
 function counterPreset(){return {tactic:COUNTER_TACTIC,detail:{...COUNTER_DETAIL}};}
 function isCounterPreset(tactic,detail){const d=normalize(detail);return tactic===COUNTER_TACTIC&&Object.keys(COUNTER_DETAIL).every(k=>d[k]===COUNTER_DETAIL[k]);}
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 function normalize(value){if(value===undefined||value===null)return {...DEFAULT};if(typeof value!=="object"||Array.isArray(value))throw Error("세부 전술 설정 오류");const result={};for(const [k,g] of Object.entries(GROUPS)){const v=value[k]??DEFAULT[k];if(!Object.hasOwn(g.options,v))throw Error(g.label+" 설정 오류");result[k]=v;}const orders=opposition(value.opposition);if(Object.keys(orders).length)result.opposition=orders;return result;}
 function effects(own,opp,tactic,other){const d=normalize(tactic),o=normalize(other),a={attack:0,guard:0,control:0,quality:0,lateRisk:0};
 const physical=Number.isFinite(own.workrate)?own.workrate:70,passing=Number.isFinite(own.passing)?own.passing:70,oppPassing=Number.isFinite(opp.passing)?opp.passing:70,backPace=Number.isFinite(own.backPace)?own.backPace:70,oppPace=Number.isFinite(opp.forwardPace)?opp.forwardPace:70,forwardPace=Number.isFinite(own.forwardPace)?own.forwardPace:70,wide=Number.isFinite(own.widePlayers)?own.widePlayers:2;
 if(d.pressing==="high"){const efficiency=clamp((physical-oppPassing+12)/24,-.4,1);a.attack+=.18+.12*efficiency;a.control+=.2+.12*efficiency;a.guard+=.13+.2*efficiency;a.lateRisk+=clamp(.10+(78-physical)*.0025,.04,.18);}
 if(d.pressing==="low"){a.attack-=.25;a.control-=.18;a.guard-=.12;a.lateRisk-=.025;}
 if(d.line==="high"){a.control+=.16;a.attack+=.16;a.guard+=clamp((backPace-oppPace)/35,-.34,.17);if(o.passing==="direct")a.guard-=.28;}
 if(d.line==="deep"){a.attack-=.26;a.control-=.13;a.guard+=.26;if(o.passing==="direct")a.guard+=.09;}
 if(d.passing==="short"){a.control+=.34+clamp((passing-70)*.008,-.15,.13);a.attack-=.14;a.quality+=clamp((passing-67)*.002,-.025,.045);if(o.pressing==="high"){a.control-=clamp((opp.workrate-passing+8)*.012,0,.25);a.quality-=.025;}}
 if(d.passing==="direct"){a.control-=.3;a.attack+=.24+clamp((forwardPace-70)*.012,-.1,.25);a.quality-=.025;if(o.line==="high"){a.quality+=.08;a.attack+=.22;}}
 if(d.width==="wide"){a.attack+=.15+Math.min(wide,4)*.07;a.guard-=.15;a.quality+=wide>=2?.025:-.045;if(o.width==="narrow")a.quality+=.04;}
 if(d.width==="narrow"){a.control+=.12;a.guard+=.13;a.attack-=.10;if(o.width==="wide")a.guard-=.12;}
 if(d.tempo==="fast"){a.attack+=.48;a.control-=.13;a.quality+=clamp((passing-78)*.004,-.07,.04);a.lateRisk+=clamp(.085+(78-physical)*.002,.035,.16);}
 if(d.tempo==="slow"){a.attack-=.38;a.control+=.19;a.quality+=.027;a.lateRisk-=.03;}
 if(d.direction!=="free"){a.control-=.035;a.quality+=d.direction==="center"?clamp((passing-70)*.0015,-.04,.03):wide>=2?.025:-.035;}
 if(d.approach==="possession"){a.control+=.24;a.attack-=.14;a.quality+=.012;}
 if(d.approach==="counter"){a.control-=.20;a.attack+=.18+clamp((forwardPace-70)*.007,-.12,.12);if(o.line==="high")a.quality+=.045;}
 if(d.fullbacks==="stay"){a.guard+=.16;a.attack-=.14;}
 if(d.fullbacks==="overlap"){a.attack+=.19;a.guard-=.18;a.lateRisk+=.04;}
 if(d.pressing==="high"&&d.tempo==="fast")a.lateRisk+=.045;
 return {...a,lateRisk:clamp(a.lateRisk,-.05,.38),quality:clamp(a.quality,-.2,.2)};}
 // Role suitability is evaluated against the player's own ability level, not
 // against a top-division threshold. Natural position is still a separate constraint.
 const attributes={pace:"스피드",passing:"패스",shooting:"슈팅",dribbling:"드리블",defending:"수비",physical:"피지컬",stamina:"지구력",leadership:"리더십",diving:"다이빙",handling:"핸들링",reflexes:"반사신경",positioning:"위치선정",kicking:"킥"};
 const roles={sweep:{kicking:.4,positioning:.35,reflexes:.25},build:{passing:.5,defending:.3,leadership:.2},overlap:{pace:.38,stamina:.32,passing:.3},deep:{passing:.5,defending:.3,leadership:.2},box:{stamina:.4,physical:.25,passing:.2,defending:.15},play:{passing:.55,dribbling:.3,leadership:.15},inside:{shooting:.45,dribbling:.35,pace:.2},target:{physical:.50,shooting:.35,passing:.15},link:{passing:.43,dribbling:.27,shooting:.3}};
 const normal={GK:{reflexes:.4,handling:.3,positioning:.3},CB:{defending:.6,physical:.25,pace:.15},FB:{defending:.4,pace:.35,stamina:.25},DM:{defending:.45,passing:.3,physical:.25},CM:{passing:.45,dribbling:.3,stamina:.25},W:{pace:.4,dribbling:.4,passing:.2},ST:{shooting:.60,physical:.2,pace:.2}};
 const group=p=>p==="GK"?"GK":p==="CB"||p==="SW"?"CB":/^(LB|RB|LWB|RWB)$/.test(p)?"FB":/^(CDM|DM)$/.test(p)?"DM":/^(LW|RW|LM|RM)$/.test(p)?"W":/^(ST|CF|LF|RF)$/.test(p)?"ST":"CM";
 const ability=(p,k)=>Number.isFinite(p.stats?.[k])?clamp(p.stats[k],1,109):clamp(p.overall||65,1,109);
 const weighted=(p,w)=>Object.entries(w).reduce((n,[k,v])=>n+ability(p,k)*v,0);
 const label=n=>n>=85?"매우 적합":n>=72?"적합":n>=58?"보통":"부적합";
 function roleFit(p,position=p.position,role=p.tacticalRole||"normal"){
  const allowed=root.FIFOSLineup?.roleOptions(position)||{normal:[]};
  if(!Object.hasOwn(allowed,role))role="normal";
  const weights=roles[role]||normal[group(position)],fit=Number.isFinite(p.positionFit)?p.positionFit:(root.FIFOSLineup?.fit(p,position)??1);
  const score=fit<=0?0:Math.round(clamp((75+(weighted(p,weights)-(p.overall||65))*1.45)*fit,0,99));
  return {score,label:label(score),role,keys:Object.keys(weights),attributes:Object.keys(weights).map(k=>attributes[k]),execution:role==="normal"?0:clamp((score-72)/8,-3.5,3.5)};
 }
 function styleFit(p,position,detail,tactic){
  const d=normalize(detail),g=group(position),req=[];
  const add=(w,weight=1)=>req.push({w,weight});
  if(d.pressing==="high"&&g!=="GK")add({stamina:.5,pace:.25,defending:.25});
  if(d.line==="high"&&["CB","FB","DM"].includes(g))add({pace:.5,defending:.35,physical:.15});
  if(d.passing==="short"||d.approach==="possession")add(g==="GK"?{kicking:1}:{passing:.7,dribbling:.3});
  if(d.passing==="direct"||d.approach==="counter")add(g==="GK"?{kicking:1}:["ST","W"].includes(g)?{pace:.55,shooting:.25,dribbling:.2}:{passing:.7,pace:.3});
  if(d.tempo==="fast"&&g!=="GK")add({stamina:.4,passing:.35,pace:.25});
  if(d.width==="wide"&&["W","FB"].includes(g))add({pace:.4,dribbling:.3,passing:.3});
  if(d.fullbacks==="overlap"&&g==="FB")add(roles.overlap);
  if(tactic==="ultraAttacking"&&g!=="GK")add({stamina:.55,pace:.25,passing:.2});
  if(!req.length)return {score:75,label:label(75),execution:0,keys:[]};
  const quality=req.reduce((n,r)=>n+weighted(p,r.w)*r.weight,0)/req.reduce((n,r)=>n+r.weight,0);
  const fit=Number.isFinite(p.positionFit)?p.positionFit:(root.FIFOSLineup?.fit(p,position)??1);
  const score=Math.round(clamp((75+(quality-(p.overall||65))*1.5)*fit,0,99));
  return {score,label:label(score),execution:clamp((score-72)/12,-2.5,2),keys:[...new Set(req.flatMap(r=>Object.keys(r.w)))]};
 }
 function execution(p,position,role,detail,tactic){
  const r=roleFit(p,position,role),t=styleFit(p,position,detail,tactic);
  const learned=clamp(((p.roleMastery??45)-45)*.025,-.5,1.375);
  const stat=k=>clamp(ability(p,k)+(r.keys.includes(k)?r.execution:0)+(t.keys.includes(k)?t.execution:0)+(r.keys.includes(k)&&["passing","defending","dribbling","positioning","handling","kicking"].includes(k)?learned:0),1,109);
  return {role:r,style:t,stat};
 }
 function teamFit(team,detail,tactic,plan){
  const by=new Map(team.players.map(p=>[p.id,p])),slots=plan&&root.FIFOSLineup.slots(plan.formation);
  const rows=(plan?plan.ids:team.startingXI).map((id,i)=>{const p=by.get(id);if(!p)return null;const position=slots?slots[i].position:p.position,role=plan?root.FIFOSLineup.roleAt(plan,i):p.tacticalRole||"normal";return {id,position,role,roleFit:roleFit(p,position,role).score,styleFit:styleFit(p,position,detail,tactic).score};}).filter(Boolean);
  const mean=k=>Math.round(rows.reduce((n,p)=>n+p[k],0)/Math.max(1,rows.length));
  return {role:mean("roleFit"),style:mean("styleFit"),rows};
 }
 // Matchup signals change decisions, not the final score or player ratings.
 const PRESETS={balanced:{name:"균형 운영",tactic:"balanced",detail:DEFAULT},press:{name:"전진 압박",tactic:"attacking",detail:{...DEFAULT,pressing:"high",line:"high",tempo:"fast"}},counter:{name:"빠른 역습",tactic:COUNTER_TACTIC,detail:COUNTER_DETAIL},possession:{name:"점유율 운영",tactic:"balanced",detail:{...DEFAULT,passing:"short",tempo:"slow",approach:"possession"}},wide:{name:"측면 공략",tactic:"attacking",detail:{...DEFAULT,width:"wide",fullbacks:"overlap"}}};
 function matchup(own,opp,ownDetail,oppDetail){
  const d=normalize(ownDetail),o=normalize(oppDetail),signals=[],m={vertical:0,wide:0,safe:0,score:0,signals};
  const n=(v)=>Number.isFinite(v)?v:70;
  const pace=clamp((n(own.forwardPace)-n(opp.backPace))/24,-.35,.6);
  const work=clamp((n(own.workrate)-n(opp.passing))/28,-.4,.6);
  const add=(key,value,label)=>{m[key]+=value;m.score+=value;signals.push({label,value});};
  if(o.line==="high"&&(d.passing==="direct"||d.approach==="counter"))add("vertical",1.9+pace,"높은 수비 라인 뒤 공간");
  if(o.fullbacks==="overlap"&&d.approach==="counter")add("vertical",1.1+pace*.4,"전진한 풀백 뒤 공간");
  if(o.line==="deep"&&d.passing==="direct")add("vertical",-1.1,"낮은 블록에 직접 패스 제한");
  if(o.width==="narrow"&&d.width==="wide")add("wide",1.8,"좁은 수비의 측면 공간");
  if(o.pressing==="high"){
   if(d.passing==="short")add("safe",-.9+clamp((n(own.passing)-n(opp.workrate))/18,-.5,.5),"짧은 패스에 강한 압박");
   else if(d.passing==="direct")add("vertical",.65+pace*.3,"압박을 넘어가는 전개");
  }
  if(d.pressing==="high"&&o.passing==="short")add("safe",.85+work,"상대 짧은 빌드업 압박");
  if(d.line==="high"&&(o.passing==="direct"||o.approach==="counter"))add("safe",-1.2-pace*.2,"우리 수비 뒷공간 위험");
  if(d.fullbacks==="overlap"&&o.approach==="counter")add("safe",-.8,"풀백 복귀 부담");
  if(d.line==="deep"&&o.passing==="direct")add("safe",.65,"직접 전개 뒷공간 보호");
  for(const k of ["vertical","wide","safe"])m[k]=clamp(m[k],-2.5,3);
  return {...m,score:clamp(m.score,-5,5)};
 }
 function scout(own,opp,detail,otherDetail,tactic,otherTactic){
  const a=root.FIFOSMatch.profile(own),b=root.FIFOSMatch.profile(opp),fit=teamFit(own,detail,tactic),current=matchup(a,b,detail,otherDetail);
  const candidates=Object.entries(PRESETS).map(([id,p])=>{const fit=teamFit(own,p.detail,p.tactic),m=matchup(a,b,p.detail,otherDetail);return {id,...p,fit:fit.style,score:m.score+(fit.style-75)*.065,signals:m.signals};}).sort((x,y)=>y.score-x.score);
  const rows=[["공격",a.attack,b.attack],["중원",a.control,b.control],["수비",a.defense,b.defense],["골키퍼",a.keeper,b.keeper]].map(([label,h,v])=>({label,own:Math.round(h),opp:Math.round(v)}));
  return {rows,current,recommended:candidates[0],candidates,fit:fit.style,opponentDetails:normalize(otherDetail)};
 }
 // Use only completed minutes. Do not display future simulation or infer causation.
 function impact(report,side,minute,changes=report?.changes||[]){
  const orders=changes.filter(c=>c.type==="tactics"&&(!c.side||c.side===side)&&!c.ai&&c.minute<=minute);
  const last=orders.at(-1);if(!last)return null;
  const start=last.minute,prior=orders.at(-2)?.minute??0;
  const length=Math.min(10,start-prior-1,minute-start,(report.possessions||[]).length-start);
  if(length<3)return {minute:start,length:Math.max(0,length)};
  const slice=(lo,hi)=>{const shots=(report.timeline||[]).filter(e=>e.side===side&&e.minute>lo&&e.minute<=hi&&!e.stoppageMinute&&["goal","save","miss"].includes(e.type));const pos=report.possessions.slice(lo,hi);const metrics=(report.spatialMetrics||[]).slice(lo,hi);const conceded=(report.timeline||[]).filter(e=>e.side!==side&&e.minute>lo&&e.minute<=hi&&!e.stoppageMinute&&["goal","save","miss"].includes(e.type));return {goals:shots.filter(e=>e.type==="goal").length,conceded:conceded.filter(e=>e.type==="goal").length,againstXg:Math.round(conceded.reduce((n,e)=>n+(e.xg||0),0)*100)/100,shots:shots.length,xg:Math.round(shots.reduce((n,e)=>n+(e.xg||0),0)*100)/100,possession:Math.round(pos.reduce((n,v)=>n+(side==="home"?v:100-v),0)/Math.max(1,pos.length)),passes:metrics.reduce((n,m)=>n+(m[side]?.completedPasses||0),0),tackles:metrics.reduce((n,m)=>n+(m[side]?.tackles||0),0)};};
  return {minute:start,length,before:slice(start-1-length,start-1),after:slice(start,start+length)};
 }
 // A bounded, validated instruction ledger. Old saves have no instructions.
 const ORDER_LABELS={mark:"집중 마크",press:"강한 압박",foot:"약한 발 유도"};
 function opposition(raw){
  const result={};if(!raw||typeof raw!=="object"||Array.isArray(raw))return result;
  for(const [id,order] of Object.entries(raw).slice(0,24)){
   if(!/^[A-Za-z0-9_-]{1,80}$/.test(id)||["__proto__","constructor","prototype"].includes(id)||!order||typeof order!=="object")continue;
   const v={};for(const key of Object.keys(ORDER_LABELS))if(order[key]===true)v[key]=true;
   if(Object.keys(v).length)result[id]=v;
  }return result;
 }
 function toggleOrder(detail,id,key){if(!Object.hasOwn(ORDER_LABELS,key)||!/^[A-Za-z0-9_-]{1,80}$/.test(id)||["__proto__","constructor","prototype"].includes(id))throw Error("상대 선수 지시 오류");
  const d=normalize(detail),orders=opposition(d.opposition),entry={...orders[id]};entry[key]=!entry[key];orders[id]=entry;return normalize({...d,opposition:orders});
 }
 function withOrders(detail,old){return normalize({...detail,opposition:opposition(old?.opposition)});}
 const tacticalKey=(formation,tactic,detail)=>{const d=normalize(detail);return [formation||"4-3-3",tactic||"balanced",...Object.keys(GROUPS).map(k=>d[k])].join("|");};
 function progress(career){
  const r=career?.tacticalProgress||{},bounded=v=>Number.isFinite(v)?clamp(Math.round(v),0,100):45;
  return {cohesion:bounded(r.cohesion),styles:Object.fromEntries(Object.entries(r.styles||{}).filter(([k])=>k.length<160).slice(-16).map(([k,v])=>[k,bounded(v)])),lastXI:Array.isArray(r.lastXI)?r.lastXI.filter(x=>typeof x==="string").slice(0,11):[],receipts:Array.isArray(r.receipts)?r.receipts.filter(x=>typeof x==="string").slice(-128):[]};
 }
 function context(career,plan,tactic,detail){
  const p=progress(career),key=tacticalKey(plan?.formation,tactic,detail),familiarity=p.styles[key]??45,retained=p.lastXI.length&&plan?.ids?plan.ids.filter(id=>p.lastXI.includes(id)).length:11;
  const cohesion=clamp(p.cohesion-Math.max(0,8-retained)*2,20,100);
  return {familiarity,cohesion,bonus:clamp((familiarity-45)*.014+(cohesion-45)*.014,-.6,1.54)};
 }
 function settleProgress(career,fixture,receipt){
  const r=fixture?.report,side=fixture?.home===career.clubId?"home":fixture?.away===career.clubId?"away":null;
  if(!r||!side||!Array.isArray(r[side+"XI"])||!receipt)return career;
  const p=progress(career);if(p.receipts.includes(receipt))return career;
  const formation=r[side+"Formation"]||career.lineup?.formation,xi=r[side+"XI"].map(x=>x.id).filter(Boolean),changes=(r.changes||[]).filter(c=>c.side===side&&!c.ai&&c.type==="tactics"&&c.minute>=0&&c.minute<=90).sort((a,b)=>a.minute-b.minute);
  let cursor=0,tactic=r[side+"Tactic"],detail=r[side+"Details"],minutes={};
  const credit=end=>{const k=tacticalKey(formation,tactic,detail);minutes[k]=(minutes[k]||0)+Math.max(0,end-cursor);cursor=end;};
  for(const c of changes){credit(c.minute);tactic=c.tactic;detail=c.detail;}credit(90);
  for(const [k,m] of Object.entries(minutes))if(m>=10){const v=p.styles[k]??45;delete p.styles[k];p.styles[k]=clamp(v+Math.max(1,Math.round(m/20)),0,100);}
  const retained=p.lastXI.length?xi.filter(id=>p.lastXI.includes(id)).length:9;
  p.cohesion=clamp(p.cohesion+(retained>=9?3:retained>=7?1:-2),25,100);
  p.lastXI=xi;p.receipts.push(receipt);p.receipts=p.receipts.slice(-128);p.styles=Object.fromEntries(Object.entries(p.styles).slice(-16));return {...career,detailTactics:normalize({...career.detailTactics,opposition:{}}),tacticalProgress:p};
 }
 // Separate career-only training and role practice; never mutate base player attributes.
 const TRAINING={shape:{label:"팀 조직 훈련",desc:"조직력 +4 · 선발 간 호흡 강화",cost:2},passing:{label:"빌드업 훈련",desc:"현재 전술 숙련도 +4 · 패스 전개",cost:2},press:{label:"압박·수비 훈련",desc:"현재 전술 숙련도 +2 · 조직력 +2",cost:3},roles:{label:"개인 역할 훈련",desc:"현재 선발 역할 숙련도 +4",cost:2},recovery:{label:"회복 훈련",desc:"선수단 체력 최대 +7",cost:-7}};
 const roleKey=(id,pos,role)=>[id,pos,role||"normal"].join("|");
 const roleLevel=(career,id,pos,role)=>{const n=career?.rolePractice?.levels?.[roleKey(id,pos,role)];return Number.isFinite(n)?clamp(Math.round(n),0,100):45;};
 function rolePractice(career){const p=career?.rolePractice||{};return {levels:Object.fromEntries(Object.entries(p.levels||{}).filter(([k,v])=>k.length<170&&Number.isFinite(v)).slice(-600).map(([k,v])=>[k,clamp(Math.round(v),0,100)])),receipts:Array.isArray(p.receipts)?p.receipts.filter(x=>typeof x==="string").slice(-128):[]};}
 function creditRole(p,id,pos,role,delta){const k=roleKey(id,pos,role),v=p.levels[k]??45;delete p.levels[k];p.levels[k]=clamp(v+delta,0,100);}
 function weekKey(c){return String(c.season)+"|"+String(c.leagueId)+"|"+String(c.round);}
 function trainingStatus(c){const last=c?.weeklyTraining?.last||null;return {key:weekKey(c),done:!!last&&last.key===weekKey(c),last};}
 function train(c,team,plan,tactic,detail,focus){
  if(!Object.hasOwn(TRAINING,focus)||c.completedSeason||team.id!==c.clubId)throw Error("훈련을 진행할 수 없습니다.");
  if(trainingStatus(c).done)throw Error("이번 매치위크 훈련은 이미 완료했습니다.");
  root.FIFOSLineup.validate(team,plan);const p=progress(c),rp=rolePractice(c),k=tacticalKey(plan.formation,tactic,detail),fit={...c.fitness},item=TRAINING[focus];
  if(focus==="shape"||focus==="press")p.cohesion=clamp(p.cohesion+(focus==="shape"?4:2),25,100);
  if(focus==="passing"||focus==="press"){const v=p.styles[k]??45;delete p.styles[k];p.styles[k]=clamp(v+(focus==="passing"?4:2),0,100);}
  if(focus==="roles")root.FIFOSLineup.slots(plan.formation).forEach((slot,i)=>creditRole(rp,plan.ids[i],slot.position,root.FIFOSLineup.roleAt(plan,i),4));
  for(const player of team.players){if(root.FIFOSDiscipline?.blocked(c.discipline,player.id)&&focus!=="recovery")continue;const v=root.FIFOSFitness.value(fit,player.id);fit[player.id]=clamp(v-item.cost,item.cost>0?35:0,100);}
  p.styles=Object.fromEntries(Object.entries(p.styles).slice(-16));rp.levels=Object.fromEntries(Object.entries(rp.levels).slice(-600));
  return {...c,fitness:fit,tacticalProgress:p,rolePractice:rp,weeklyTraining:{last:{key:weekKey(c),focus,season:c.season,round:c.round}}};
 }
 function settleRoles(c,fixture,receipt){
  const side=fixture.home===c.clubId?"home":fixture.away===c.clubId?"away":null,usage=fixture.report?.roleMinutes?.[side];if(!side||!usage||!receipt)return c;
  const rp=rolePractice(c);if(rp.receipts.includes(receipt))return c;
  for(const row of usage)if(row.minutes>=10)creditRole(rp,row.id,row.position,row.role,Math.max(1,Math.round(row.minutes/25)));
  rp.levels=Object.fromEntries(Object.entries(rp.levels).slice(-600));rp.receipts=[...rp.receipts,receipt].slice(-128);return {...c,rolePractice:rp};
 }
 // Aggregate only successful, actual player-to-player receptions. Coordinates
 // are attacking-direction-normalised and rounded to percentage points.
 function passNetwork(report,side,minute=90){
  const edges=new Map(),nodes=new Map();let total=0;
  const add=(id,x,y,n)=>{const p=nodes.get(id)||{id,x:0,y:0,touches:0};p.x+=x;p.y+=y;p.touches+=n;nodes.set(id,p);};
  for(const m of (report?.spatialMetrics||[]).slice(0,minute))for(const row of m.network?.[side]||[]){
   const [from,to,n,fx,fy,tx,ty]=row;if(!n||from===to)continue;const key=from+"|"+to,e=edges.get(key)||{from,to,count:0};e.count+=n;edges.set(key,e);add(from,fx,fy,n);add(to,tx,ty,n);total+=n;
  }
  return {total,nodes:[...nodes.values()].map(p=>({...p,x:Math.round(p.x/p.touches),y:Math.round(p.y/p.touches)})),edges:[...edges.values()].sort((a,b)=>b.count-a.count||a.from.localeCompare(b.from)||a.to.localeCompare(b.to))};
 }
 // 8 × 5 positional sampling grid, encoded as one character per cell.
 const HEAT_COLS=8,HEAT_ROWS=5,HEAT_ALPHABET="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+/";
 function heatmap(report,side,minute=90){
  const cells=Array(HEAT_COLS*HEAT_ROWS).fill(0);let count=0;
  for(const m of (report?.spatialMetrics||[]).slice(0,Math.max(0,Math.min(90,minute)))){
   const code=m.heat?.[side];if(typeof code!=="string")continue;
   for(let i=0;i<code.length;i++){const v=HEAT_ALPHABET.indexOf(code[i]);if(v>0){cells[i%cells.length]+=v;count+=v;}}
  }
  return {cells,count,cols:HEAT_COLS,rows:HEAT_ROWS};
 }
 // A shot's observed creation path, not a speculative individual blame.
 const CAUSES={penalty:"페널티킥",setpiece:"프리킥·코너킥",rebound:"세컨드볼",header:"크로스·헤딩",breakaway:"수비 라인 돌파 · 1:1",long:"중거리 슈팅",combination:"패스 연계",open:"일반 공격"};
 function shotCause(e){
  if(e.restart==="penalty"||e.chance==="penalty")return "penalty";
  if(["freekick","corner","free-kick"].includes(e.restart)||["free-kick","corner"].includes(e.chance))return "setpiece";
  if(e.secondEffort)return "rebound";
  if(e.header||e.chance==="header"||e.cross)return "header";
  if(e.chance==="one-on-one"||e.shotContext?.through&&e.shotContext.distance<18)return "breakaway";
  if(Number.isFinite(e.shotContext?.distance)&&e.shotContext.distance>=20)return "long";
  if(e.assistId||e.shotContext?.passType)return "combination";
  return "open";
 }
 function goalAnalysis(report,side,minute=90){
  const groups=()=>Object.fromEntries(Object.keys(CAUSES).map(k=>[k,{key:k,label:CAUSES[k],goals:0,shots:0,xg:0,saves:0,misses:0,open:0,near:0,observed:0}]));
  const own=groups(),against=groups(),goals=[];
  for(const e of report?.timeline||[]){
   if(e.minute>minute||!["goal","save","miss","on-target","blocked"].includes(e.type)||!["home","away"].includes(e.side))continue;
   const isOwn=e.side===side,k=shotCause(e),row=(isOwn?own:against)[k];
   row.shots++;row.xg+=Number(e.xg)||0;if(e.type==="goal"){row.goals++;goals.push({minute:e.minute,added:e.stoppageMinute||0,own:isOwn,playerId:e.playerId,name:e.playerName,cause:k,label:CAUSES[k],context:e.shotContext||null,xg:Number(e.xg)||0});}else if(e.type==="save")row.saves++;else if(e.type==="miss"||e.type==="blocked")row.misses++;
   if(e.shotContext){row.observed++;row.open+=+!!e.shotContext.openLane;row.near+=+(e.shotContext.pressure<3);}
  }
  const rows=x=>Object.values(x).map(v=>({...v,xg:Math.round(v.xg*100)/100})).filter(v=>v.shots).sort((a,b)=>b.goals-a.goals||b.xg-a.xg||b.shots-a.shots||a.key.localeCompare(b.key));
  return {own:rows(own),against:rows(against),goals};
 }
 function halftimeAdvice(report,side,detail,condition=82){
  const d=normalize(detail),opp=side==="home"?"away":"home",events=(report?.timeline||[]).filter(e=>e.minute<=45),stats=k=>{const a=events.filter(e=>e.side===k);return {shots:a.length,xg:a.reduce((n,e)=>n+(e.xg||0),0),goals:a.filter(e=>e.type==="goal").length}};
  const own=stats(side),rival=stats(opp),pos=(report?.possessions||[]).slice(0,45),possession=pos.length?Math.round(pos.reduce((n,v)=>n+(side==="home"?v:100-v),0)/pos.length):50;
  const suggestions=[];
  if(condition<74&&d.pressing==="high")suggestions.push({key:"pressing",value:"normal",title:"압박 강도 완화",reason:"전반 체력 소모가 큽니다. 후반 수비 집중력을 보호하세요."});
  if(rival.xg>own.xg+.45&&d.line!=="deep")suggestions.push({key:"line",value:"deep",title:"수비 라인 낮추기",reason:"전반 상대에게 더 많은 득점 기회를 허용했습니다."});
  if(own.shots<=3&&d.width!=="wide")suggestions.push({key:"width",value:"wide",title:"측면 공간 활용",reason:"전반 슈팅 기회가 부족했습니다. 공격 폭을 넓혀보세요."});
  if(possession<44&&d.passing!=="short")suggestions.push({key:"passing",value:"short",title:"짧은 패스 연결",reason:"전반 점유율이 낮습니다. 가까운 지원을 활용하세요."});
  if(own.goals<rival.goals&&condition>=76&&d.tempo!=="fast")suggestions.push({key:"tempo",value:"fast",title:"템포 높이기",reason:"추격이 필요합니다. 체력이 남아 있을 때 전진 전개를 시도하세요."});
  return {own,rival,possession,condition,suggestions:suggestions.slice(0,3)};
 }
 function summary(d){const t=normalize(d);return Object.entries(GROUPS).map(([k,g])=>g.label+" "+g.options[t[k]][0]).join(" · ");}
 root.FIFOSTactics={GROUPS,DEFAULT,normalize,effects,summary,counterPreset,isCounterPreset,roleFit,styleFit,execution,teamFit,PRESETS,matchup,scout,impact,ORDER_LABELS,opposition,toggleOrder,withOrders,progress,context,settleProgress,heatmap,HEAT_COLS,HEAT_ROWS,HEAT_ALPHABET,halftimeAdvice,TRAINING,trainingStatus,train,roleLevel,settleRoles,passNetwork,goalAnalysis,CAUSES};
})(globalThis);

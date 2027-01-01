"use strict";
(function(root){
 const W=1040,H=620,G={left:62,right:978,top:52,bottom:568},clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
 const validColor=c=>typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c);
 const color=t=>validColor(t?.crest?.primaryColor)?t.crest.primaryColor:validColor(t?.primaryColor)?t.primaryColor:"#24486c";
 const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
 function colors(home,away){const h=color(home),a=color(away),distance=Math.hypot(...rgb(h).map((v,i)=>v-rgb(a)[i]));return {home:h,away:distance<100?(rgb(h).reduce((n,v)=>n+v,0)>420?"#172a45":"#f3f6f9"):a};}
 function contrast(c){const [r,g,b]=rgb(c);return .299*r+.587*g+.114*b>155?"#102139":"#ffffff";}
 function seedNumber(s){let n=2166136261;for(const c of String(s)){n^=c.charCodeAt(0);n=Math.imul(n,16777619);}return (n>>>0)/4294967296;}
 function team(s,side){return (side==="home")===s.ownHome?s.team:s.opponent;}
 const venueFor=s=>root.FORZAStadium2D?.profile(team(s,"home"),team(s,"away"),colors(team(s,"home"),team(s,"away")));
 const roleGroup=position=>position==="GK"?"keeper":/^(CB|SW)$/.test(position)?"centreback":/^(LB|RB|LWB|RWB)$/.test(position)?"fullback":/^(CDM|DM)$/.test(position)?"anchor":/^(CM)$/.test(position)?"midfield":/^(CAM|AM)$/.test(position)?"creator":/^(LW|RW|LM|RM)$/.test(position)?"wing":"striker";
 const roleDepth={keeper:.065,centreback:.225,fullback:.265,anchor:.385,midfield:.47,creator:.60,wing:.66,striker:.72};
 const roleMotion={
  keeper:{step:.035,attack:.025,defend:.035},centreback:{step:.075,attack:.12,defend:.27},fullback:{step:.105,attack:.27,defend:.31},
  anchor:{step:.09,attack:.23,defend:.36},midfield:{step:.115,attack:.36,defend:.36},creator:{step:.12,attack:.42,defend:.31},
  wing:{step:.145,attack:.44,defend:.28},striker:{step:.13,attack:.40,defend:.26}
 };
 function instructions(s,side,minute){
  const report=s.fixture.report,latest=(report.changes||[]).filter(c=>c.side===side&&c.type==="tactics"&&c.minute<=minute).at(-1);
  return {...{pressing:"normal",line:"normal",passing:"mixed",width:"normal",tempo:"normal"},...report[side+"Details"],...latest?.detail,
   tactic:latest?.tactic||report[side+"Tactic"]||"balanced"};
 }
 function positions(s,side,minute,sourceMinute=minute){
  const tr=s.trace.findLast(x=>x.minute<=sourceMinute)||s.trace[0],ids=(side==="home"?tr.homeModel:tr.awayModel).map(x=>x.id),
  formation=s.fixture.report[side+"Formation"],slots=root.FIFOSLineup.slots(formation),shape=root.FIFOSLineup.F[formation],dir=(side==="home"?1:-1)*(minute>45?-1:1),t=team(s,side),by=new Map(t.players.map(p=>[p.id,p]));
  const removed=new Set((s.fixture.report.incidents||[]).filter(e=>e.side===side&&e.minute<=sourceMinute&&(e.type==="red"||e.type==="injury")).map(e=>e.playerId));
  const duties=s.fixture.report[side+"XI"]||[],tactics=instructions(s,side,sourceMinute);
  return ids.map((id,i)=>{const p=by.get(id),slot=slots[i];if(!p||!slot||removed.has(id))return null;
   const row=slot.row,group=roleGroup(slot.position),role=duties[i]?.role||"normal",nominal=row===0?.065:.22+(row-1)*(.49/Math.max(1,shape.length-2)),
   anchor=group==="keeper"?.065:lerp(nominal,/^(LM|RM)$/.test(slot.position)?.49:roleDepth[group],.62),x=dir>0?anchor:1-anchor;
   const columns=shape[row].length,flank=/^(LB|RB|LWB|RWB|LW|RW|LM|RM)$/.test(slot.position),
   lane=flank?(/^(LB|LWB|LW|LM)$/.test(slot.position)?.125:.875):columns===1?.5:clamp(.18+slot.index/(columns-1)*.64,.19,.81),
   y=clamp((dir>0?lane:1-lane)+(row===0?0:(seedNumber(id+"lane")-.5)*.020),.075,.925);
   const fitness=(side==="home"?tr.homeModel:tr.awayModel)[i],
   pace=clamp(Number(p.stats?.pace??p.overall??70),35,110),stamina=clamp((fitness?.start??100)-(fitness?.rate??0)*(sourceMinute-tr.minute),35,100);
   return {id,side,own:(side==="home")===s.ownHome,index:i,row,group,role,tactics,tactic:tactics.tactic,pace,stamina,position:slot.position,number:p.shirtNumber??i+1,name:p.nameKo||p.name,x,y,dir};}).filter(Boolean);
 }

 // A visual reconstruction of the observed match, never a second results engine.
 const rand=(s,m,key)=>seedNumber(s.fixture.home+"|"+s.fixture.away+"|"+m+"|"+key);
 const other=side=>side==="home"?"away":"home", depth=(x,dir)=>dir>0?x:1-x, fieldX=(d,dir)=>dir>0?d:1-d;
 const foot=p=>({x:clamp(p.x+p.dir*.013,.012,.988),y:p.y,side:p.side,carrierId:p.id});
 const nearest=(players,x,y)=>players.slice().sort((a,b)=>Math.hypot(a.x-x,(a.y-y)*.75)-Math.hypot(b.x-x,(b.y-y)*.75))[0];
 // Keep visual markers legible at the keyframes. Preserve explicit ball/shot targets
 // and goalkeeper positions; this is presentation only, not the match simulation.
 function spreadPlayers(players,locked=new Set(),min=35,iterations=4){
  const fw=G.right-G.left,fh=G.bottom-G.top;
  for(let pass=0;pass<iterations;pass++)for(let i=0;i<players.length;i++)for(let j=i+1;j<players.length;j++){
   const a=players[i],b=players[j],al=locked.has(a.id)||a.position==="GK",bl=locked.has(b.id)||b.position==="GK";
   if(al&&bl)continue;
   let dx=(b.x-a.x)*fw,dy=(b.y-a.y)*fh,d=Math.hypot(dx,dy);
   if(d>=min)continue;
   if(d<.01){const theta=seedNumber(a.id+"|"+b.id)*Math.PI*2;dx=Math.cos(theta);dy=Math.sin(theta);d=1;}
   const shift=(min-d+.2)/(al||bl?1:2),x=dx/d*shift/fw,y=dy/d*shift/fh;
   if(!al){a.x=clamp(a.x-x,.06,.94);a.y=clamp(a.y-y,.055,.945);}
   if(!bl){b.x=clamp(b.x+x,.06,.94);b.y=clamp(b.y+y,.055,.945);}
  }
  return players;
 }
 // Spatial behaviour is deliberately reconstructed from the report, not used to
 // decide the score. Each slot receives its own bounded movement and job.
 const distance=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*.72);
 function advanceToward(from,to,max){
  if(!from)return to;
  const d=distance(from,to);if(d<.006)return {x:from.x,y:from.y};
  const n=Math.min(1,max/d);return {x:lerp(from.x,to.x,n),y:lerp(from.y,to.y,n)};
 }
 function tacticalShape(base,previous,owner,focus,overrides,minute,mode="build"){
  const old=new Map(previous.map(p=>[p.id,p])),targeted=new Set(Object.keys(overrides)),defending=base.filter(p=>p.side!==owner&&p.group!=="keeper"),
  attacking=base.filter(p=>p.side===owner&&p.group!=="keeper");
  const defenderTactic=defending[0]?.tactics||{},pressRange=defenderTactic.pressing==="high"?.29:defenderTactic.pressing==="low"?.135:.21;
  const candidates=defending.filter(p=>!targeted.has(p.id)).map(p=>({p,dist:distance(old.get(p.id)||p,focus)}))
   .sort((a,b)=>(a.dist+(a.p.group==="centreback"?.045:0))-(b.dist+(b.p.group==="centreback"?.045:0))||a.p.index-b.p.index);
  const primary=candidates.find(v=>v.dist<=pressRange)?.p,cover=candidates.find(v=>v.p.id!==primary?.id&&v.dist<=pressRange+.085)?.p;
  const marked=new Set(),threats=attacking.filter(p=>!targeted.has(p.id)).map(p=>old.get(p.id)||p);
  const result=base.map(p=>{
   const from=old.get(p.id)||p,group=p.group,job=roleMotion[group],own=p.side===owner,ballDepth=depth(focus.x,p.dir),homeDepth=depth(p.x,p.dir),
    ballSide=focus.y<.5?-1:1,lane=p.y<.46?-1:p.y>.54?1:0,nearSide=lane===ballSide,
    line=p.tactics.line==="high"?.045:p.tactics.line==="deep"?-.048:0,
    wide=p.tactics.width==="wide"?1.14:p.tactics.width==="narrow"?.84:1,
    intensity=p.tactics.tactic==="attacking"?.028:p.tactics.tactic==="defensive"?-.032:0,
    chosen=overrides[p.id],individual=seedNumber(p.id+"|"+Math.floor(minute/3)),
    variation=(individual-.5)*.026;
   let d=homeDepth,y=p.y,action="hold";
   if(group==="keeper"){
    d=.052+clamp((ballDepth-.35)*.042,0,.029)+(p.role==="sweep"?.013:0);
    y=clamp(.5+(focus.y-.5)*(own?.12:.28),.37,.63);action="guard";
   }else if(own){
    d=homeDepth+(ballDepth-.45)*job.attack+intensity*(group==="centreback"?.25:1)+line*(group==="centreback"||group==="anchor"?.65:.25);
    y=.5+(p.y-.5)*wide;
    switch(group){
     case "centreback":
      d=clamp(d+variation*.5,.15,.36);y+= (focus.y-.5)*.075;action="hold";break;
     case "fullback":{
      const overlaps=nearSide&&ballDepth>.36&&(p.role==="overlap"||p.tactics.tactic==="attacking"||individual>.65);
      d=clamp(d+(overlaps?.085:nearSide?.008:-.025),.17,overlaps?.67:.44);
      y=nearSide?clamp(y+(focus.y-.5)*.045,.075,.925):lerp(y,.5,.18);action=overlaps?"overlap":"cover";break;}
     case "anchor":
      d=clamp(Math.min(d,ballDepth-.045)+variation,.235,.51);y=lerp(y,focus.y,.15);action="shield";break;
     case "midfield":{
      const runner=(p.role==="box"||individual>.58)&&ballDepth>.38&&nearSide;
      d=clamp(d+(runner?.073:-.018)+variation,.29,.73);y=lerp(y,focus.y,runner?.13:.22);action=runner?"run":"support";break;}
     case "creator":
      d=clamp(Math.min(d+.035,ballDepth+.20)+variation,.38,.81);y=lerp(y,focus.y,.16);action="support";break;
     case "wing":
      d=clamp(d+(nearSide?.043:-.018)+(mode==="counter"?.045:0)+variation,.36,.91);
      y=p.role==="inside"?lerp(y,.5,nearSide?.32:.17):lerp(y,focus.y,nearSide?.09:.045);action=nearSide?"run":"width";break;
     case "striker":
      d=clamp(d+(p.role==="link"?-.065:.035)+(mode==="counter"?.045:0)+variation,.44,.93);
      y=lerp(y,focus.y,.12)+(individual-.5)*.055;action=p.role==="link"?"support":"run";break;
    }
   }else{
    // The block screens the goal; only one man commits, a second covers his lane.
    d=homeDepth+(ballDepth-.50)*job.defend+line+intensity*.35+variation*.45;
    const compression=group==="wing"?.76:group==="fullback"?.86:.88;
    y=.5+(p.y-.5)*compression+(focus.y-.5)*(group==="centreback"?.18:group==="wing"?.29:.23);
    if(group==="centreback"||group==="fullback"){
     d=clamp(d,group==="centreback"?.11:.13,group==="centreback"?.44:.48);
     // A defender checks nearby runners instead of copying the ball carrier.
     const threat=threats.filter(t=>!marked.has(t.id)&&depth(t.x,p.dir)<.63).sort((a,b)=>distance(from,a)-distance(from,b))[0];
     if(threat&&distance(from,threat)<.22){marked.add(threat.id);d=lerp(d,clamp(depth(threat.x,p.dir)-.025,.11,.49),.38);y=lerp(y,threat.y,.38);action="mark";}
    }else if(group==="anchor"){d=clamp(d,.19,.54);action="shield";}
    else if(group==="striker"){d=clamp(d,.40,.83);action="screen";}
    else{d=clamp(d,.24,.81);action="screen";}
    if(p.id===primary?.id){d=clamp(ballDepth-.030,.08,.91);y=focus.y+(from.y<focus.y?-.036:.036);action="press";}
    else if(p.id===cover?.id&&primary){d=clamp(ballDepth-.10,.09,.86);y=focus.y+(from.y<focus.y?-.095:.095);action="cover";}
   }
   const desired={x:fieldX(clamp(d,.045,.95),p.dir),y:clamp(y,.065,.935)};
   const speed=clamp(.75+(p.pace-45)*.009,.75,1.23)*clamp(.80+p.stamina*.002,.87,1)*(p.tactics.tempo==="fast"?1.10:p.tactics.tempo==="slow"?.92:1);
   const maxStep=job.step*speed*(action==="press"?1.34:action==="hold"?.64:1);
   // Holding a zone is an action, too. Don't shuffle every player on every pass.
   const deadZone=action==="guard"?.016:action==="hold"?.045:action==="width"?.034:action==="shield"||action==="screen"?.022:action==="cover"?.017:.009;
   const settled=distance(from,desired)<deadZone;
   return {...p,...(chosen||(settled?{x:from.x,y:from.y}:advanceToward(from,desired,maxStep))),motion:chosen?"actor":settled?"hold":action};
  });
  return spreadPlayers(result,targeted);
 }
 function kickoffPlayers(base,side){
  const players=base.map(p=>({...p,x:fieldX(.065+(depth(p.x,p.dir)-.065)*.57,p.dir)}));
  const starter=nearest(players.filter(p=>p.side===side&&p.position!=="GK"),.5,.5);
  if(starter){starter.x=.5-starter.dir*.013;starter.y=.5;starter.active=true;}
  return {players,starter};
 }
 // Only the opening visual frame changes; the simulation and results are untouched.
 function kickoffFrame(s){
  if(s.frames?.[0]?.length)return spatialFrame(s,1,0);
  const {players,starter}=kickoffPlayers([...positions(s,"home",0),...positions(s,"away",0)],"home");
  return {minute:0,players,ball:{x:.5,y:.5,side:"home",carrierId:starter?.id,height:0},event:null,eventProgress:0,phase:"킥오프 준비",colors:colors(team(s,"home"),team(s,"away")),venue:venueFor(s),trail:null,goal:false};
 }
 function eventPath(s,e){const dir=(e.side==="home"?1:-1)*(e.minute>45?-1:1),r=seedNumber(e.playerId+"|"+e.minute+"|"+e.type),shooter=e.restart==="penalty"?{x:fieldX(.895,dir),y:.5}:{x:fieldX(.79+r*.095,dir),y:.32+r*.36},goalX=fieldX(1.011,dir),goalY=.455+r*.09;
  return {dir,shooter:e.origin||shooter,end:e.end|| (e.type==="goal"?{x:goalX,y:goalY}:e.type==="save"||e.type==="on-target"?{x:fieldX(.963,dir),y:goalY}:{x:goalX,y:r>.5?.68:.32})};
 }
 function createScene(s,minute,event=null,previous=null){
  const m=clamp(minute,0,90),source=event?Math.max(0,m-1):m,base=[...positions(s,"home",m,source),...positions(s,"away",m,source)],sameHalf=previous&&(previous.minute>45)===(m>45);
  const prev=new Map((sameHalf?previous.players:[]).map(p=>[p.id,p])),byId=new Map(base.map(p=>[p.id,p]));
  const possession=s.fixture.report.possessions?.[Math.max(0,m-1)]??50,roll=rand(s,m,"possession"),oldSide=sameHalf?previous.ball.side:null;
  const switchBall=oldSide&&rand(s,m,"transition")<.30;
  const side=event?.side||(oldSide&&!switchBall?oldSide:roll<possession/100?"home":"away"),dir=(side==="home"?1:-1)*(m>45?-1:1),counter=!!(oldSide&&oldSide!==side);
  const out=base.filter(p=>p.side===side&&p.position!=="GK"),opp=base.filter(p=>p.side!==side),initial=base.map(p=>({...p,x:prev.get(p.id)?.x??p.x,y:prev.get(p.id)?.y??p.y}));
  const initialMap=new Map(initial.map(p=>[p.id,p]));
  const current=initialMap.get(sameHalf?previous.ball.carrierId:null),anchor=sameHalf?previous.ball:{x:.5,y:.5};
  const first=current?.side===side?current:nearest(initial.filter(p=>p.side===side&&p.position!=="GK"),anchor.x,anchor.y)||initial.find(p=>p.side===side);
  const stages=[]; let last=initial;
  function layout(owner,focus,overrides={},mode="build"){return tacticalShape(base,last,owner,focus,overrides,m,mode);}
  function add(t,label,players,carrier,ball=null,kind="carry"){
   last=players;const p=carrier&&players.find(x=>x.id===carrier.id);
   stages.push({t,label,players,ball:ball|| (p?foot(p):{x:.5,y:.5,side}),kind});
  }
  function playerAt(p,point){return p?{[p.id]:point}:{};}
  function target(d,y){return {x:fieldX(clamp(d,.07,.94),dir),y:clamp(y,.09,.91)};}
  function choose(exclude,d,y){
   const desired={x:fieldX(d,dir),y},list=last.filter(p=>p.side===side&&p.group!=="keeper"&&!exclude.includes(p.id));
   return nearest(list.length?list:out,desired.x,desired.y)||first;
  }
  function outlet(exclude,point,passer){
   const plan=out[0]?.tactics||{},opposition=last.filter(p=>p.side!==side&&p.group!=="keeper"),at=passer?last.find(p=>p.id===passer.id)||passer:point;
   const candidates=last.filter(p=>p.side===side&&p.group!=="keeper"&&!exclude.includes(p.id)),range=plan.passing==="short"?.22:plan.passing==="direct"?.48:.32;
   const score=p=>distance(p,point)*1.4+Math.max(0,distance(p,at)-range)*1.8+Math.max(0,.075-Math.min(...opposition.map(o=>distance(o,p))))*2.5+(p.group==="centreback"&&depth(point.x,dir)>.55?.08:0);
   const selected=candidates.sort((a,b)=>score(a)-score(b)||a.index-b.index)[0]||choose(exclude,depth(point.x,dir),point.y);
   if(!selected)return {player:first,point};
   // Pass to a reachable runner, not to a predetermined spot that teleports him.
   const lead=advanceToward(selected,point,plan.passing==="direct"?.105:.075);
   return {player:selected,point:{x:clamp(lead.x,.065,.935),y:clamp(lead.y,.065,.935)}};
  }
  const startBall=sameHalf?{...previous.ball}:first?foot(first):{x:.5,y:.5,side};
  add(0,"",initial,current,startBall,"carry");
  const startD=clamp(depth(anchor.x,dir),.09,.86),lane=clamp(anchor.y+(rand(s,m,"lane")-.5)*.18,.15,.85);
  const carrierTarget=target(clamp(startD+(counter?0:.035),.07,.90),counter?anchor.y:lane);
  const startPoint=first?advanceToward(first,carrierTarget,counter?.11:.065):carrierTarget;
  const initialLabel=counter?"역습 전개":startD<.38?"후방 빌드업":"패스 전개";
  add(.17,initialLabel,layout(side,startPoint,playerAt(first,startPoint),counter?"counter":"build"),first,null,counter?"turnover":"carry");
  if(event){
   const path=eventPath(s,event),shooter=byId.get(event.playerId)||choose([], .82,path.shooter.y),assist=byId.get(event.assistId);
   if(event.restart==="penalty"){
    stages.length=0;const keeper=byId.get(event.keeperId)||opp.find(p=>p.position==="GK"),spot=path.shooter,kick={x:spot.x-dir*.029,y:.5},keeperStart={x:fieldX(.994,dir),y:.5};
    const lineup=base.map(p=>p.id===shooter?.id?{...p,...kick}:p.id===keeper?.id?{...p,...keeperStart}:{...p,x:fieldX(Math.min(depth(p.x,dir),.78),dir),y:clamp(p.y,.07,.93)});
    add(0,"페널티킥 준비",lineup,null,{...spot,side},"carry");
    add(.28,"키커와 골키퍼",lineup,null,{...spot,side},"carry");
    const pose=lineup.map(p=>p.id===shooter?.id?{...p,x:spot.x-dir*.012,y:.5}:p);
    add(.58,"페널티킥 슈팅",pose,null,{...spot,side},"carry");
    const outcome=pose.map(p=>p.id===keeper?.id?{...p,x:fieldX(.982,dir),y:event.type==="save"?path.end.y:clamp(path.end.y+(path.end.y>.5?-.12:.12),.29,.71)}:p);
    const ball={...path.end,side:event.type==="save"?other(side):side};
    add(.82,event.type==="goal"?"GOAL! · 페널티킥":event.type==="save"?"페널티킥 선방":"페널티킥 실축",outcome,null,ball,"shot");
    if(event.type==="goal"){
     add(.94,"득점 세리머니",outcome,null,ball,"celebrate");
     const {players:reset,starter}=kickoffPlayers(base,other(side));
     add(1,"킥오프 준비",reset,starter,{x:.5,y:.5,side:other(side),carrierId:starter?.id},"restart");
    }else add(1,event.type==="save"?"골키퍼 선방":"골킥 준비",outcome,null,ball,"carry");
    return withPhysics({minute:m,event,stages,outcomeAt:.82,colors:colors(team(s,"home"),team(s,"away")),venue:venueFor(s),counter:false},base,previous);
   }
   const passer=assist?.side===side&&assist.id!==shooter?.id?assist:choose([shooter?.id,first?.id],.63,path.shooter.y>.5?.29:.71);
   const midfield=target(counter?Math.min(.55,startD+.19):.56, lane>.5?.68:.32),passTarget=target(.68,path.shooter.y>.5?.28:.72);
   const second=outlet([first?.id,shooter?.id,passer?.id],midfield,first);
   const shooterStart=last.find(p=>p.id===shooter?.id)||shooter,runTarget={x:fieldX(.76,dir),y:path.shooter.y};
   const earlyRun=shooterStart?advanceToward(shooterStart,runTarget,.15):runTarget;
   add(.34,initialLabel,layout(side,second.point,{...playerAt(second.player,second.point),...playerAt(shooter,earlyRun)},counter?"counter":"build"),second.player,null,"pass");
   const passerStart=last.find(p=>p.id===passer?.id)||passer,passPoint=passerStart?advanceToward(passerStart,passTarget,.18):passTarget;
   const shooterMoving=last.find(p=>p.id===shooter?.id)||shooterStart,run=shooterMoving?advanceToward(shooterMoving,runTarget,.19):runTarget;
   add(.51,"공격 전개",layout(side,passPoint,{...playerAt(passer,passPoint),...playerAt(shooter,run)}),passer,null,"pass");
   const shotPose=layout(side,path.shooter,playerAt(shooter,path.shooter));
   add(.70,"슈팅 기회",shotPose,shooter,null,"pass");
   const keeper=byId.get(event.keeperId)||opp.find(p=>p.position==="GK");
   const keeperPoint={x:fieldX(.963,dir),y:event.type==="goal"?clamp(path.end.y+(path.end.y>.5?-.065:.065),.38,.62):clamp(path.end.y,.35,.65)};
   const outcome=shotPose.map(p=>p.id===keeper?.id?{...p,...keeperPoint}:p);
   const endBall=event.type==="save"||event.type==="on-target"?(keeper?foot({...keeper,...keeperPoint}):{...path.end,side:other(side)}): {...path.end,side};
   const label=event.type==="goal"?"GOAL!":event.type==="miss"?"골문을 벗어납니다":event.type==="save"?"골키퍼 선방":"유효 슈팅";
   add(.82,label,outcome,null,endBall,"shot");
   if(event.type==="goal"){
    const point={x:fieldX(.88,dir),y:path.shooter.y<.5?.16:.84};
    const support=out.filter(p=>p.id!==shooter?.id).sort((a,b)=>Math.hypot(a.x-point.x,a.y-point.y)-Math.hypot(b.x-point.x,b.y-point.y)).slice(0,3);
    const cheer={...playerAt(shooter,point)};support.forEach((p,i)=>cheer[p.id]={x:clamp(point.x-dir*(.032+i*.025),.06,.94),y:clamp(point.y+(i-1)*.047,.06,.94)});
    add(.94,"득점 세리머니",layout(side,point,cheer),null,endBall,"celebrate");
    // The following scene restarts from the centre, with defenders back in shape.
    const {players:reset,starter:kickoff}=kickoffPlayers(base,other(side));
    add(1,"킥오프 준비",reset,kickoff,{x:.5,y:.5,side:other(side),carrierId:kickoff?.id},"restart");
   }else if(event.type==="miss"){
    const restart=keeper||opp[0],restartPoint=restart?{x:fieldX(.065,restart.dir),y:.5}:{x:fieldX(.94,dir),y:.5};
    const reset=base.map(p=>p.id===restart?.id?{...p,...restartPoint}:p);
    add(1,"골킥 준비",reset,restart,null,"restart");
   }else add(1,label,outcome,keeper,endBall,"carry");
  }else{
   const plan=out[0]?.tactics||{},roll=rand(s,m,"route"),progress=plan.passing==="direct"?.17:plan.passing==="short"?.075:.11;
   const recycle=!counter&&(startD>.69||roll<.23),switchPlay=!counter&&roll>.70;
   const d1=clamp(startD+(counter?.19:recycle?-.14:progress),.13,.83),d2=clamp(d1+(recycle?.035:counter?.13:roll<.47?-.045:progress*.7),.13,.86);
   const flank=switchPlay?(lane>.5?.20:.80):clamp(lane+(rand(s,m,"next-lane")-.5)*.25,.15,.85);
   const wanted1=target(d1,flank),second=outlet([first?.id],wanted1,first),label=recycle?"후방 재전개":switchPlay?"측면 전환":counter?"역습 전개":"패스 연결";
   add(.57,label,layout(side,second.point,playerAt(second.player,second.point),counter?"counter":"build"),second.player,null,"pass");
   const wanted2=target(d2,clamp(second.point.y+(rand(s,m,"third-lane")-.5)*.22,.13,.87)),third=outlet([second.player?.id],wanted2,second.player);
   add(1,counter?"빠른 공격 전환":label,layout(side,third.point,playerAt(third.player,third.point),counter?"counter":"build"),third.player,null,"pass");
  }
  const outcomeAt=event?.type==="goal"?.72:.82;
  if(event?.type==="goal")for(const stage of stages)if(stage.t<=.82)stage.t*=outcomeAt/.82;
  return withPhysics({minute:m,event,stages,outcomeAt,colors:colors(team(s,"home"),team(s,"away")),venue:venueFor(s),counter},base,previous);
 }
 // A shared easing curve made every dot accelerate, turn and stop together.
 // Carriers, runners and defenders now have separate reaction and arrival windows.
 function movementPose(from,to,t,stage,actor=false){
  if(t<=0)return {x:from.x,y:from.y};if(t>=1)return {x:to.x,y:to.y};
  const d=distance(from,to);if(d<.003)return {x:from.x,y:from.y};
  const n=seedNumber(to.id+"|"+stage),urgent=actor||to.motion==="press"||to.motion==="run"||to.motion==="overlap",
   delay=actor?.015+n*.055:urgent?.025+n*.15:.085+n*.23,
   arrival=actor?.94+n*.06:urgent?.78+n*.20:.79+n*.20,
   u=smooth(clamp((t-delay)/Math.max(.2,arrival-delay),0,1)),
   bend=actor?0:Math.min(.014,d*.12)*(n>.5?1:-1)*Math.sin(Math.PI*u);
  const dx=to.x-from.x,dy=to.y-from.y,norm=Math.max(.001,Math.hypot(dx,dy));
  return {x:clamp(lerp(from.x,to.x,u)-dy/norm*bend,.04,.96),y:clamp(lerp(from.y,to.y,u)+dx/norm*bend,.04,.96)};
 }
 function withPhysics(scene,base,previous){
  if(root.FIFOSPitchPhysics)scene.physics=root.FIFOSPitchPhysics.sequence(scene,base,previous);
  return scene;
 }
 function sample(scene,progress){
  if(scene.physics){const q=clamp(progress,0,1),live=root.FIFOSPitchPhysics.sample(scene.physics,q);return {...live,minute:scene.minute,event:scene.event,eventProgress:q,colors:scene.colors,venue:scene.venue,goal:scene.event?.type==="goal"&&q>=scene.outcomeAt&&q<.997};}
  const q=clamp(progress,0,1),stages=scene.stages;let i=1;while(i<stages.length-1&&q>stages[i].t)i++;
  const a=stages[i-1],b=stages[i],t=clamp((q-a.t)/(b.t-a.t),0,1),ease=smooth(t),instant=b.kind==="restart";
  const move=instant?(t>=.95?1:0):ease,old=new Map(a.players.map(p=>[p.id,p])),actors=new Set([a.ball.carrierId,b.ball.carrierId].filter(Boolean)),
   stage=scene.minute+"|"+i,players=b.players.map(p=>{const from=old.get(p.id)||p;return {...p,...(instant?{x:lerp(from.x,p.x,move),y:lerp(from.y,p.y,move)}:movementPose(from,p,t,stage,actors.has(p.id))),active:false};});
  if(!instant&&t>.025&&t<.985)spreadPlayers(players,new Set([...actors,scene.event?.playerId].filter(Boolean)),30,2);
  const kicked=b.kind==="pass"||b.kind==="shot",launch=b.kind==="shot"?.18:b.kind==="pass"?.24:0,flight=kicked?clamp((t-launch)/(1-launch),0,1):move;
  const carrier=t<launch?a.ball.carrierId:t>=.995?b.ball.carrierId:!kicked&&a.ball.carrierId===b.ball.carrierId?b.ball.carrierId:null;
  const from=players.find(p=>p.id===carrier),ball=from&&(!kicked||t<launch)?{...foot(from)}:{x:lerp(a.ball.x,b.ball.x,flight),y:lerp(a.ball.y,b.ball.y,flight),side:t<.5?a.ball.side:b.ball.side,carrierId:carrier};
  // Actual pass begins at the passer's moving foot, not the previous stage's fixed coordinate.
  if(kicked&&t>=launch&&t<.995){const actor=old.get(a.ball.carrierId),endActor=b.players.find(p=>p.id===a.ball.carrierId),start=actor&&endActor?foot({...actor,...movementPose(actor,endActor,launch,stage,true)}):a.ball;
   const receiver=b.players.find(p=>p.id===b.ball.carrierId),destination=receiver?foot(receiver):b.ball;
   ball.x=lerp(start.x,destination.x,flight);ball.y=lerp(start.y,destination.y,flight)+Math.sin(Math.PI*flight)*.012*(b.ball.y>a.ball.y?-1:1);
   ball.carrierId=null;ball.side=a.ball.side;
  }
  if(t>=.995)Object.assign(ball,b.ball);
  ball.height=kicked&&t>=launch?Math.sin(Math.PI*flight)*(b.kind==="shot"?12:7):0;
  const active=players.find(p=>p.id===ball.carrierId);if(active)active.active=true;
  if(scene.event&&q>=scene.outcomeAt-.12&&q<.997){const shooter=players.find(p=>p.id===scene.event.playerId);if(shooter)shooter.active=true;}
  const phase=b.kind==="shot"&&q<scene.outcomeAt?"슈팅":b.kind==="restart"&&t<.95?a.label:b.label||a.label;
  return {minute:scene.minute,players,ball,event:scene.event,eventProgress:q,phase,colors:scene.colors,venue:scene.venue,trail:kicked&&t>=launch&&t<.995?{x:a.ball.x,y:a.ball.y,shot:b.kind==="shot"}:null,goal:scene.event?.type==="goal"&&q>=scene.outcomeAt&&q<.997};
 }
 function frame(s,minute,event=null,progress=1){return sample(createScene(s,minute,event),progress);}
 function xy(p){return [G.left+p.x*(G.right-G.left),G.top+p.y*(G.bottom-G.top)];}
 // Presentation only. Keep the recorded positions intact for replays and 3D.
 function goalFrame(model,scene,reduce=false){
  const e=scene.event,t=reduce?0:clamp(scene.elapsedMs,0,scene.durationMs)/1000;
  const scorer=model.players.find(p=>p.id===e.playerId),end=e.end||model.ball,dir=end.x<.5?-1:1;
  const distance=p=>Math.hypot((p.x-scorer.x)*105,(p.y-scorer.y)*68);
  const mates=scorer?model.players.filter(p=>p!==scorer&&p.side===e.side&&p.position!=="GK")
   .sort((a,b)=>distance(a)-distance(b)).slice(0,3):[];
  const players=model.players.map(p=>{
   const primary=p===scorer,i=mates.indexOf(p),active=primary;
   if(!t||!primary&&i<0)return {...p,active};
   const lane=scorer.y<.5?-1:1;
   const x=clamp(scorer.x+(-dir*3+(primary?0:(i-1)*3.6))/105,.03,.97);
   const y=clamp(scorer.y+lane*(primary?8:i===1?3:5)/68,.05,.95);
   const d=Math.hypot((x-p.x)*105,(y-p.y)*68);
   const travel=primary?t*4.1:Math.max(0,t-.19-i*.1)*5.5;
   const u=clamp(travel/Math.max(.01,d),0,1);
   return {...p,active,x:lerp(p.x,x,u),y:lerp(p.y,y,u)};
  });
  const drift=1-(1-Math.min(1,t/.23))**3,settle=clamp((t-.23)/.48,0,1);
  const ball={...model.ball,x:end.x+dir*(.98*drift-.17*settle)/105,y:end.y,height:(model.ball.height||0)*(1-settle),visibility:1,carrierId:null};
  return {...model,players,ball,trail:t<.2?model.trail:null,goal:true,phase:"득점",event:e,eventProgress:t*.2,cheer:t};
 }
 const playerFont="bold 12px Arial,sans-serif";
 function paintMarker(ctx,p,c,x,y){
  ctx.fillStyle="#071d1770";ctx.beginPath();ctx.ellipse(x+2,y+5,12,8,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=c;ctx.strokeStyle=p.own?"#ffffff":"#d8e1e8";ctx.lineWidth=p.own?2.6:1.9;
  ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle=contrast(c);ctx.font=playerFont;ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.fillText(String(p.number),x,y+.5);
 }
 // Batch all marker changes before reading the canvas. A normal frame reuses
 // the same 22 numbered shirts, even as the ball, names and selection move.
 function markerSheet(){
  const layer=root.document?.createElement?.("canvas");
  if(!layer)return null;
  const size=32,columns=8,rows=3,scale=2,cell=size*scale,slots=[];
  layer.width=cell*columns;layer.height=cell*rows;
  const ctx=layer.getContext?.("2d");
  if(!ctx)return null;
  ctx.setTransform(scale,0,0,scale,0,0);
  return {
   prepare({players,colors}){
    for(let i=0;i<players.length&&i<rows*columns;i++){
     const p=players[i],color=colors[p.side],slot=slots[i];
     if(slot&&slot.color===color&&slot.number===p.number&&slot.own===p.own)continue;
     const x=i%columns*size,y=Math.floor(i/columns)*size;
     if(slot)ctx.clearRect(x,y,size,size);
     paintMarker(ctx,p,color,x+size/2,y+size/2);
     slots[i]={color,number:p.number,own:p.own,x:x*scale,y:y*scale};
    }
   },
   blit(target,i,x,y){
    const slot=slots[i];
    if(!slot)return false;
    target.drawImage(layer,slot.x,slot.y,cell,cell,x-size/2,y-size/2,size,size);
    return true;
   }
  };
 }
 function draw(ctx,model,stadium,markers){
  if(stadium)stadium.draw(ctx,model.venue);else{
  ctx.clearRect(0,0,W,H);ctx.fillStyle="#12372d";ctx.fillRect(0,0,W,H);
  const fieldW=G.right-G.left,fieldH=G.bottom-G.top;ctx.fillStyle="#2b7254";ctx.fillRect(G.left,G.top,fieldW,fieldH);
  for(let i=0;i<12;i++){ctx.fillStyle=i%2===0?"#ffffff08":"#00000009";ctx.fillRect(G.left+i*fieldW/12,G.top,fieldW/12,fieldH);}
  ctx.strokeStyle="#d8efdfb7";ctx.lineWidth=1.8;ctx.strokeRect(G.left,G.top,fieldW,fieldH);ctx.beginPath();ctx.moveTo(W/2,G.top);ctx.lineTo(W/2,G.bottom);ctx.stroke();ctx.beginPath();ctx.arc(W/2,H/2,75,0,Math.PI*2);ctx.stroke();ctx.fillStyle="#d8efdf";ctx.beginPath();ctx.arc(W/2,H/2,3,0,Math.PI*2);ctx.fill();
  for(const dir of [1,-1]){const x=dir===1?G.left:G.right,sign=dir;ctx.strokeStyle="#d8efdfb7";ctx.strokeRect(Math.min(x,x+sign*150),H/2-151,150,302);ctx.strokeRect(Math.min(x,x+sign*54),H/2-72,54,144);ctx.fillStyle="#d8efdf";ctx.beginPath();ctx.arc(x+sign*105,H/2,2.8,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#cfe6d8";ctx.lineWidth=2.5;ctx.strokeRect(Math.min(x,x-sign*22),H/2-42,22,84);ctx.lineWidth=.7;ctx.strokeStyle="#d6e8de55";for(let i=1;i<6;i++){ctx.beginPath();ctx.moveTo(x,H/2-42+i*14);ctx.lineTo(x-sign*22,H/2-42+i*14);ctx.stroke();}for(let i=1;i<3;i++){ctx.beginPath();ctx.moveTo(x-sign*i*7,H/2-42);ctx.lineTo(x-sign*i*7,H/2+42);ctx.stroke();}}
  }
  if(model.cheer){
   ctx.save();
   const side=model.event.side,t=model.cheer;
   ctx.globalAlpha=Math.min(1,t*6)*.85;
   for(let i=0;i<96;i++){
    if((i>=74)!==(side==="away"))continue;
    const x=G.left+i*9.5,rise=4*Math.sin(t*12-i*.36);
    ctx.fillStyle=i%3?model.colors[side]:"#f4f7fb";
    ctx.fillRect(x,14+rise,7,3);ctx.fillRect(x,H-14-rise,7,3);
   }
   ctx.restore();
  }
  const [bx,by]=xy(model.ball),lift=model.ball.height||0;
  if(model.trail){const [sx,sy]=xy(model.trail);ctx.save();ctx.strokeStyle=model.trail.cross?"#fff6bcbb":model.trail.shot?"#ffffffb0":"#ffffff60";ctx.lineWidth=model.trail.shot?3:1.8;ctx.beginPath();const k=model.trail.cross?.25:.63;ctx.moveTo(lerp(sx,bx,k),lerp(sy,by,k));if(model.trail.cross)ctx.quadraticCurveTo(lerp(sx,bx,.67),lerp(sy,by,.67)-lift*1.35,bx,by-lift);else ctx.lineTo(bx,by-lift);ctx.stroke();ctx.restore();}
  for(const q of model.assistants||[]){
   const [x,y]=xy({...q,x:q.trackX??q.x});
   ctx.save();ctx.translate(x,y);ctx.fillStyle="#dbff09";ctx.strokeStyle="#101725";ctx.lineWidth=2;
   ctx.beginPath();ctx.arc(0,0,6,0,Math.PI*2);ctx.fill();ctx.stroke();
   ctx.rotate(q.raised?0:1.9);ctx.fillStyle="#ff7821";ctx.fillRect(6,-16,11,8);
   ctx.fillStyle="#ffea00";ctx.fillRect(6,-16,5,4);ctx.fillRect(11,-12,6,4);ctx.restore();
  }
  if(model.official){
   const [x,y]=xy(model.official);
   ctx.save();ctx.fillStyle="#daff14";ctx.strokeStyle="#121a25";ctx.lineWidth=2;
   ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.fill();ctx.stroke();
   if(model.official.point>0){
    const [px,py]=xy({x:model.official.spotX,y:.5});
    const angle=Math.atan2(py-y,px-x);
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+21*model.official.point*Math.cos(angle),y+21*model.official.point*Math.sin(angle));ctx.stroke();
   }
   ctx.restore();
  }
  if(model.restart?.kind==="corner"||model.restart?.delivery){const [x,y]=xy(model.restart);ctx.save();ctx.strokeStyle="#ffe8a3";ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.stroke();ctx.restore();}
  if(model.goal){const dir=eventPath({},model.event).dir,gx=dir>0?G.right:G.left,depth=(G.right-G.left)/105*2.2,half=(G.bottom-G.top)/68*7.32/2;ctx.fillStyle="#ffffff30";ctx.fillRect(dir>0?gx:gx-depth,H/2-half,depth,half*2);ctx.strokeStyle="#ffffff";ctx.lineWidth=3;ctx.strokeRect(dir>0?gx:gx-depth,H/2-half,depth,half*2);}
  const hit=model.challenge,duel=hit?.foul&&hit.age>=.1&&hit.age<1.3&&(hit.fall||hit.offenderFall||hit.penalty);
  markers?.prepare(model);
  ctx.textAlign="center";
  for(let i=0;i<model.players.length;i++){
   const p=model.players[i],[x,y]=xy(p);
   if(p.active){if(model.goal){ctx.strokeStyle="#ffffff70";ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,24+5*Math.sin(model.eventProgress*40),0,Math.PI*2);ctx.stroke();}ctx.strokeStyle="#cefb58";ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,18,0,Math.PI*2);ctx.stroke();}
   const air=model.release?.aerial;
   const claim=model.ball.claim,hit=claim?.event.contact;
   const rival=hit?.impact?.rivalId===p.id;
   let jump=0;
   if(claim&&(claim.event.keeperId===p.id||rival)){
    const hang=hit.hang??.32,t=rival?claim.seconds+.043:claim.seconds;
    const peak=hit.hang==null?clamp((hit.height-2)*8,0,6):Math.min(6,49*hang*hang);
    if(hang>0)jump=peak*(rival?.72:1)*Math.max(0,1-(t/hang)**2);
   }else if((air||model.release?.header)&&(p.id===air?.rivalId||p.id===model.release.playerId)){
    const rival=p.id===air?.rivalId,t=model.release.age+(rival?(air.offset??.043):0);
    const peak=clamp((model.release.height-1.55)*9,0,6)*(rival?.78:1);
    jump=Math.max(0,peak-49*t*t);
   }
   if(!markers?.blit(ctx,i,x,y-jump))paintMarker(ctx,p,model.colors[p.side],x,y-jump);
   if(!duel&&p.active){const label=String(model.goal&&model.event?.playerName||p.name||p.profile?.nameKo||p.number).slice(0,18),width=Math.min(150,ctx.measureText(label).width+12);ctx.fillStyle="#142439de";ctx.fillRect(x-width/2,y+21,width,19);ctx.fillStyle="#fff";ctx.fillText(label,x,y+30);}
  }
  const air=clamp(lift/14,0,1);
  ctx.save();ctx.globalAlpha=(model.ball.visibility??1)*(1-.72*air);ctx.fillStyle="#071d1770";
  ctx.beginPath();ctx.ellipse(bx+1+air,by+3,5.1+1.5*air,3+.8*air,0,0,Math.PI*2);ctx.fill();
  ctx.globalAlpha=model.ball.visibility??1;ctx.fillStyle="#fff";ctx.strokeStyle="#243449";ctx.lineWidth=1.1;
  ctx.beginPath();ctx.arc(bx,by-lift,5.15,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle="#243449";
  ctx.beginPath();ctx.arc(bx,by-lift,1.8,0,Math.PI*2);ctx.fill();ctx.restore();
  const phase=model.phase||"경기 진행";ctx.textAlign="left";const labelW=Math.min(230,ctx.measureText(phase).width+20);ctx.fillStyle="#142439df";ctx.fillRect(G.left+7,H-25,labelW,19);ctx.fillStyle="#f4f7f8";ctx.fillText(phase,G.left+17,H-15.5,labelW-16);
 }

 // Recover the eligible lineups from the saved report, including substitutions.
 // This never re-simulates or changes a match result.
 function replaySession(f,home,away){
  const r=f?.report,L=root.FIFOSLineup;
  if(!home||!away||!r||!Array.isArray(r.timeline)||!L)return null;
  const models={};
  for(const [side,t] of [["home",home],["away",away]]){
   const xi=r[side+"XI"],formation=r[side+"Formation"];
   if(!Array.isArray(xi)||!L.F[formation]||xi.length!==L.slots(formation).length)return null;
   const ids=new Set(t.players.map(p=>p.id));if(xi.some(p=>!ids.has(p.id))||new Set(xi.map(p=>p.id)).size!==xi.length)return null;
   models[side]=xi.map(p=>({id:p.id}));
  }
  const trace=[{minute:0,homeModel:models.home.slice(),awayModel:models.away.slice()}];
  for(const c of (r.changes||[]).filter(c=>c.type==="sub").slice().sort((a,b)=>a.minute-b.minute)){
   const model=models[c.side],club=c.side==="home"?home:away,idx=model?.findIndex(p=>p.id===c.out);
   if(!(idx>=0)||!club.players.some(p=>p.id===c.in)||model.some(p=>p.id===c.in))return null;
   model[idx]={id:c.in};trace.push({minute:c.minute,homeModel:models.home.slice(),awayModel:models.away.slice()});
  }
  return {fixture:f,team:home,opponent:away,ownHome:true,trace,minute:0};
 }
 function canReplay(s,event){
  if(!s||!event||!["goal","save","on-target","miss"].includes(event.type)||!s.fixture.report.timeline.includes(event))return null;
  const players=positions(s,event.side,event.minute,Math.max(0,event.minute-1));
  if(!players.some(p=>p.id===event.playerId)||event.assistId&&!players.some(p=>p.id===event.assistId))return null;
  if(event.keeperId&&!positions(s,other(event.side),event.minute,Math.max(0,event.minute-1)).some(p=>p.id===event.keeperId))return null;
  return true;
 }
 function replayScene(s,event){return canReplay(s,event)?createScene(s,event.minute,event):null;}
 // Interpolate the actual fixed-step engine samples. No scene generation,
 // synchronized team easing, or event-specific animation delay in live play.
 // Kicks between two 0.2 s samples (including one-touch finishes) still
 // have an exact direction and timestamp. Look across packet boundaries.
 const profilesByTeam=new WeakMap();
 function playerProfile(s,p){
  const t=team(s,p.side);if(!t?.players)return;
  let byId=profilesByTeam.get(t);
  if(!byId){byId=new Map(t.players.map(player=>[player.id,player]));profilesByTeam.set(t,byId);}
  return byId.get(p.id);
 }
 function releaseMotion(s,minute,at,i){
  const frames=s.frames[minute-1],stride=root.FIFOSSpatial.STRIDE||2;
  let nearest=null;
  for(let k=i-6;k<=i+10;k++){
   let frame=frames[k],step=frame?.step;
   if(k<0&&minute!==46){
    const prev=s.frames[minute-2];
    frame=prev?.[prev.length-1+k];step=k*stride;
   }else if(k>=frames.length&&minute!==45){
    frame=s.frames[minute]?.[k-frames.length+1];step=frames.at(-1).step+(frame?.step||0);
   }
   const release=frame?.release||frame?.goalContact?.release;if(!release)continue;
   // A cross can meet the forehead at the start of an unsampled step.
   // Use the swept contact there, keeping an exact recorded sample fixed.
   // An open-play volley also strikes the ball at the swept point,
   // even if its outgoing flight was recorded on an exact sample.
   const volley=release.volley&&!release.fromCross&&!release.restart;
   const early=release.early&&(release.direct||release.halfVolley||volley||Math.round(release.age*10)%stride)?release.early:0;
   // The inverse time transform can leave a tiny negative remainder at
   // exact contact and show the wind-up instead of the headed clearance.
   const elapsed=release.age+(at-step)*.10+early;
   const age=Math.abs(elapsed)<1e-7?0:elapsed;
   const throwing=release.restart==="throw";
   if(age<(throwing?-1.6:-.60)||age>(release.flying?.93:.56))continue;
   if(nearest&&nearest.restart==="throw"&&nearest.age<=.12)continue;
   if(nearest&&!throwing&&Math.abs(nearest.age)<=Math.abs(age))continue;
   nearest={...release,age};
   if(Number.isFinite(release.launchYaw))nearest.yaw=release.launchYaw;
  }
  return nearest;
 }
 // Preserve velocity through a normal stride. Limit tangents at a stop
 // or reversal so the display cannot overshoot either simulation sample.
 function stridePosition(a,b,v0,v1,t,seconds){
  const delta=b-a;
  if(!seconds||Math.abs(delta)<1e-8||!Number.isFinite(v0+v1))return lerp(a,b,t);
  const m0=clamp(v0*seconds/delta,0,2),m1=clamp(v1*seconds/delta,0,2);
  return a+delta*(t+t*(1-t)*((1-t)*(m0-1)+t*(1-m1)));
 }
 // Preserve the actual marking assignment when two defenders cross. Only
 // the changing role unloads at a handoff. Use sample time so a seek or
 // paused redraw has exactly the same feet as uninterrupted play.
 function defensivePair(model,a,b,t){
  const owner=model.ball.carrierId;
  const left=a.ball.carrierId===owner?a.defense:null,right=b.ball.carrierId===owner?b.defense:null;
  const sameOwner=a.ball.carrierId===b.ball.carrierId;
  const cue=sameOwner&&(!left||!right)?left||right:t<.5?left:right;
  if(!cue||cue.runner!==owner)return;
  const handoff=smooth(Math.abs(1-2*t));
  const sameMarker=left&&right&&left.id===right.id&&left.runner===right.runner;
  const weight=sameMarker?lerp(left.weight,right.weight,t):
   cue.weight*(sameOwner&&(!left||!right)?smooth(left?1-t:t):handoff);
  if(!(weight>0))return;
  // The sampled lineup already excludes dismissals and substitutions.
  // A missing partner leaves the first defender free to keep delaying.
  let runner,marker,cover,chaser;
  for(const p of model.players){
   if(!p.row||p.position==="GK")continue;
   if(p.id===owner)runner=p;
   if(p.id===cue.id)marker=p;
   if(p.id===cue.otherId)cover=p;
   if(p.id===cue.beatenId)chaser=p;
  }
  if(!runner||!marker||marker.side===runner.side)return;
  const otherId=cover&&cover!==marker&&cover.side===marker.side?cover.id:null;
  const beatenId=chaser&&chaser.side===marker.side?chaser.id:null;
  model.defense={...cue,weight,otherId,beatenId,
   coverWeight:otherId?weight*(sameMarker&&left.otherId!==right.otherId?handoff:1):0,
   chaseWeight:beatenId?weight*(sameMarker&&left.beatenId!==right.beatenId?handoff:1):0};
 }
 // Crossfade the runner's check, bend and burst on the sample clock.
 // Unload a changed assignment instead of passing the pose to a new runner.
 function offballRun(model,a,b,t){
  const owner=model.ball.carrierId;
  const ar=a.offball||a.runCue,br=b.offball||b.runCue;
  const left=a.ball.carrierId===owner&&ar?.owner===owner?ar:null;
  const right=b.ball.carrierId===owner&&br?.owner===owner?br:null;
  const same=left&&right&&left.runner===right.runner&&left.marker===right.marker&&left.side===right.side;
  const change=a.ball.carrierId!==b.ball.carrierId||left&&right&&!same;
  const cue=change||same?(t<.5?left:right):left||right;
  if(!cue||cue.runner===owner||Math.abs(cue.side)!==1)return;
  const u=change?smooth(Math.abs(1-2*t)):smooth(t);
  const l=left?left.weight*(change?(t<.5?u:0):1-u):0;
  const r=right?right.weight*(change?(t<.5?0:u):u):0;
  if(!(l+r>0))return;
  let carrier,runner,marker,partner;
  for(const p of model.players){
   if(!p.row||p.position==="GK")continue;
   if(p.id===owner)carrier=p;
   else if(p.id===cue.runner)runner=p;
   else if(p.id===cue.marker)marker=p;
   else if(p.id===cue.partner)partner=p;
  }
  if(!carrier||runner?.side!==carrier.side||!marker||marker.side===carrier.side)return;
  model.offball={...cue,partner:partner?.side===carrier.side?partner.id:null,weight:l+r,
   check:(left?.phase==="check"?l:0)+(right?.phase==="check"?r:0),
   bend:(left?.phase==="bend"?l:0)+(right?.phase==="bend"?r:0),
   burst:(left?.phase==="burst"?l:0)+(right?.phase==="burst"?r:0)};
 }
 // The engine timestamp, not the wall clock, drives the joint layers.
 // Read both adjacent samples so a move starting between them is visible
 // at its actual first tick. No cues or allocations for ordinary strides.
 function skillCues(a,b,at){
  let cues;
  for(const sample of [a,b]){
   if(!sample.motions)continue;
   const now=sample.motionClock+(at-sample.step)*.1;
   for(const m of sample.motions){
    const age=now-m.time;
    if(age< -1e-7||age>=m.duration)continue;
    const prior=cues?.find(c=>c.id===m.id);
    if(prior){
     if(m.time>prior.time)Object.assign(prior,m,{age:Math.max(0,age)});
    }else (cues??=[]).push({...m,age:Math.max(0,age)});
   }
   if(a.motions===b.motions)break;
  }
  return cues;
 }
 // Choose the receiver once per possession, using the recorded pass window.
 // Cache only the display cues, never the fixture or raw player objects.
 const requests=new WeakMap();
 function passingCalls(frames){
  const known=requests.get(frames);if(known)return known;
  const calls=[];
  const owner=f=>f?.restart?.takerId||f?.ball?.carrierId;
  for(let i=0;i<frames.length;){
   const start=frames[i],id=owner(start),dead=start.restart?.kind;
   let j=i+1;
   while(j<frames.length&&owner(frames[j])===id&&frames[j].restart?.kind===dead)j++;
   const first=i;i=j;
   if(!id||dead&&dead!=="corner"&&dead!=="freekick")continue;
   const end=frames[j]?.step??frames[j-1].step;
   if(end-start.step<4)continue;
   const last=frames[j-1],release=frames[j]?.release||last.release;
   const delivery=release?.playerId===id&&release.cross;
   const kind=dead||(delivery?'cross':'carry');
   const sample=frames[Math.floor((first+j-1)/2)],players=sample.players;
   const source=players.find(p=>p.id===id);
   if(!source||!source.row)continue;
   const up=source.dir||1;
   const drive=source.duel||sample.offball||source.vx*105*up>1.35;
   if(kind==='carry'&&(!drive||(source.x-.5)*up<-.14||end-start.step<7))continue;
   const preferred=sample.offball?.runner||sample.restart?.receiver;
   let best=null,score=-Infinity;
   for(const p of players){
    if(!p.row||p.id===id||p.side!==source.side)continue;
    const dx=(p.x-source.x)*105,dz=(p.y-source.y)*68,d=Math.hypot(dx,dz);
    if(d<3||d>(dead?52:38)||kind==='carry'&&dx*up<-.8)continue;
    const box=(p.x-.5)*up>.28&&Math.abs(p.y-.5)<.32;
    let room=25;
    for(const q of players){
     if(q.side===p.side)continue;
     const x=105*(p.x-q.x),z=68*(p.y-q.y);
     room=Math.min(room,x*x+z*z);
    }
    if(room<1&&!dead&&!delivery)continue;
    const rank=(p.id===preferred?6:0)+(box?4:0)+Math.min(2,p.vx*up*50)+Math.sqrt(room)-.09*Math.abs(d-15)+.09*dx*up;
    if(rank>score){best=p;score=rank;}
   }
   if(!best)continue;
   const stop=Math.min(end,start.step+(dead?23:17));
   const begin=Math.max(start.step,stop-(dead?15:12));
   calls.push({id:best.id,owner:id,kind,begin,stop,side:(source.y-best.y)*up>0?-1:1});
  }
  requests.set(frames,calls);
  return calls;
 }
 function callAt(frames,at,model){
  if(model.goal||model.challenge?.foul||model.penalty)return;
  for(const call of passingCalls(frames)){
   if(at<=call.begin||at>=call.stop||call.owner!==(model.restart?.takerId||model.ball.carrierId))continue;
   const u=(at-call.begin)/(call.stop-call.begin);
   const raise=call.kind==='carry'?.34:.39;
   const weight=smooth(Math.min(1,u/raise))*smooth(Math.min(1,(1-u)/.41));
   return {...call,u,weight};
  }
 }

 // The defender must cut across the runner and glide through contact.
 // A straight challenge or a stop followed by a new run stays on one foot.
 function contactTravel(hit,samples,first){
  const player=k=>samples[k]?.players?.find(p=>p.id===hit.id);
  const a=player(first-1),b=player(first),mid=player(first+1),c=player(first+2);
  if(!a||!b||!mid||!c||samples[first+1].restart||samples[first+2].restart)return false;
  const dx=105*(c.x-b.x),dz=68*(c.y-b.y),x=105*(b.x-a.x),z=68*(b.y-a.y);
  const speed=hit.stride??Math.hypot(105*a.vx,68*a.vy);
  const approach=Math.hypot(x,z),travel=Math.hypot(dx,dz);
  // A verified collision brakes earlier than a clean sliding tackle.
  // Still demand actual cross-lane motion on either side of contact.
  const checked=hit.foul&&hit.checked;
  if(!(speed>=3.65&&approach>(checked?.45:.72)&&approach<2.4&&travel>(checked?.42:.78)&&travel<3.6))return false;
  if(!hit.bootBlock&&Number.isFinite(hit.victimYaw)&&
     Math.abs(x*Math.cos(hit.victimYaw)-z*Math.sin(hit.victimYaw))<.42*approach)return false;
  // Project both 200 ms intervals onto the slide. Allow braking on the
  // second interval, but not a stationary pose or a turn back to the ball.
  const progress=(105*(mid.x-b.x)*dx+68*(mid.y-b.y)*dz)/travel;
  return dx*x+dz*z>.62*approach*travel&&progress>(checked?.26:.45)&&travel-progress>(checked?.04:.135)&&
   (hit.dangerous||hit.bootBlock||hit.foul||hit.reach>(hit.intercept?.85:1.04))&&
   (hit.foul||hit.bootBlock||hit.closing>1.6);
 }
 // A blocked shot may be recorded as a miss without a save/contact pose.
 // Use only an actual defender hit; a nearby runner cannot turn a goal into a block.
 function shotBlock(events,minute,q,steps,players,samples,stride=2){
  if(!events)return;
  for(const e of events){
   if(e.minute!==minute||!e.blockerId||e.type==='goal'||e.bootBlock||e.slidingBlock||!e.origin||!e.end)continue;
   const block=e.blockMotion;
   const age=(q-(block?.at??e.at))*steps*.1;
   if(!Number.isFinite(age)||age<-.21||age>1.09)continue;
   // A controlled stop can be followed by a pass inside the landing
   // window. Check the receipt at impact even when scrubbing backwards.
   if(samples){
    const first=Math.ceil((block?.at??e.at)*steps/stride-1e-6);
    if(samples[first]?.ball?.carrierId===e.blockerId||
       samples[first+1]?.ball?.carrierId===e.blockerId)continue;
   }
   const height=block?.height??(e.end.height??0)/4;
   if(!e.bodyBlock&&height<.44)continue;
   const p=players.find(p=>p.id===e.blockerId);
   if(!p?.row||p.side===e.side)continue;
   const dx=(e.origin.x-e.end.x)*105,dz=(e.origin.y-e.end.y)*68;
   return {id:p.id,kind:'body-block',bodyBlock:true,fall:false,age,height,
    leadLeft:block?.left??((e.end.y-e.origin.y)*p.dir>=0),yaw:block?.yaw??Math.atan2(dx,dz),
    closing:block?.speed??21,reach:block?.reach,foul:false};
  }
 }
 // A live report is immutable until an order replaces it. Share one
 // bounded event window between crossings, saves, blocks and VAR, and
 // keep last minute's parries only on the same side of halftime.
 const liveWindows=new WeakMap();
 function eventsAt(report,minute){
  const {timeline,decisions}=report;
  let hit=liveWindows.get(report);
  if(hit&&hit.minute===minute&&hit.timeline===timeline&&hit.shotCount===timeline.length&&
     hit.decisions===decisions&&hit.decisionCount===decisions?.length)return hit;
  const shots=[],parries=[];
  for(const e of timeline){
   if(e.minute===minute)shots.push(e);
   if(e.type==="save"&&e.contact?.parry&&
      (e.minute===minute||minute!==46&&e.minute===minute-1))parries.push(e);
  }
  hit={timeline,shotCount:timeline.length,decisions,decisionCount:decisions?.length,
       minute,shots,parries,reviews:decisions?.filter(e=>e.minute===minute)};
  liveWindows.set(report,hit);
  return hit;
 }
 // Recover the nearest real boot impulse, including touches either side
 // of a minute boundary. Never preview a different player's possession.
 // Give the swing a step to arrive at a recorded push. Only read contiguous
 // samples for this runner. A restart or new possession ends the preview.
 function carryBeat(samples,i,at,index,id){
  for(let j=i;j<=i+4;j++){
   const f=samples[j];
   if(!f||f.ball.carrierId!==id||f.restart||f.trail)return;
   const runner=f.players[index];
   if(runner?.id!==id)return;
   const move=runner.duel;
   if(!move)continue;
   const elapsed=(at-f.step)*.1;
   if(move.shoulder&&move.exit&&move.rate>0){
    // The cut uses a normalised move clock. The inside shoulder
    // commits before the opposite foot can play the ball out.
    const age=move.age+elapsed*move.rate;
    if(age<.55&&age>=-.42)
     return {cut:true,age,foot:-move.exit,until:(.30-age)/move.rate};
   }
   if(!move.knockDuration)continue;
   const age=move.knockAge+elapsed;
   if(age<-.68||age>.16)return;
   // A push can begin between two samples. Read the last controlling
   // boot once in engine coordinates, then convert to rig convention.
   const start=Math.round(f.step-10*move.knockAge);
   for(let k=j;k>=Math.max(0,j-3);k--){
    const prev=samples[k];
    if(prev.ball.carrierId!==id||prev.restart||prev.trail||prev.step<start-4)break;
    const foot=prev.step+1<start&&prev.mid?.tap||prev.step<start&&prev.tap;
    if(foot)return {age,foot:-foot,until:-age-.045};
   }
   return;
  }
 }
 // Read the next short step separately from carryTap. During follow-through
 // the last impulse still owns the ball, but the other leg can gather.
 function nextControl(samples,i,at,index,id){
  for(let j=i;j<=i+3;j++){
   const f=samples[j];
   if(!f||f.step-at>4.2||f.restart||f.trail||f.ball.carrierId!==id)return;
   for(let half=0;half<2;half++){
    const foot=half?f.mid?.tap:f.tap;
    const until=(f.step+half-at)*.1;
    if(!foot||!(until>=-1e-6&&until<=.42))continue;
    // Predict which side is open from the recorded path. A mid-step
    // ball has an exact position, while its runner is between samples.
    const p=f.players[index],end=half?samples[j+1]:f;
    if(p?.id!==id)return;
    const next={foot,until:Math.max(0,until)};
    if(end?.ball.carrierId===id&&!end.restart&&!end.trail&&end.players[index]?.id===id){
     const q=end.players[index],b=half?f.mid:f.ball;
     const vx=(p.vx+q.vx)*105,vz=(p.vy+q.vy)*68,speed=Math.hypot(vx,vz);
     if(speed>1&&Number.isFinite(b.x)&&Number.isFinite(b.y))next.side=((b.x-(p.x+q.x)*.5)*105*vz-(b.y-(p.y+q.y)*.5)*68*vx)/speed;
    }
    return next;
   }
  }
 }
 // Find the low point between two velocity samples. The same point in
 // pitch space is used before and after the cut, even on a paused seek.
 function pivotRunner(f,index,id){
  const p=f?.players[index];
  return p?.id===id&&f.ball.carrierId===id&&!f.trail&&!f.restart&&!p.duel&&
   !f.ball.height&&p;
 }
 function carryPivot(samples,i,at,index,id){
  let best;
  for(let j=Math.max(0,i-3);j<=i+2;j++){
   const a=samples[j],b=samples[j+1];
   const p=pivotRunner(a,index,id),q=pivotRunner(b,index,id);
   if(!p||!q)continue;
   const x=p.vx*105,z=p.vy*68,dx=q.vx*105-x,dz=q.vy*68-z;
   const change=dx*dx+dz*dz;
   // Two stationary samples form a short hold. Centre the transfer
   // between them when the flanking velocities confirm a reversal.
   const held=change<1e-6&&x*x+z*z<.01;
   if(!held&&!(change>.25))continue;
   const t=held?.5:-(x*dx+z*dz)/change;
   if(t<0||t>=1)continue;
   const age=(at-lerp(a.step,b.step,t))*.1;
   if(!(age>=-.4&&age<=.4)||best&&Math.abs(best.age)<=Math.abs(age))continue;
   const speed=Math.hypot(x+t*dx,z+t*dz);
   if(speed>2.6)continue;
   const from=pivotRunner(samples[j-1],index,id)||p,to=pivotRunner(samples[j+2],index,id)||q;
   const ix=from.vx*105,iz=from.vy*68,ox=to.vx*105,oz=to.vy*68;
   const enter=Math.hypot(ix,iz),leave=Math.hypot(ox,oz);
   if(enter<speed+.14||leave<speed+.45||Math.max(enter,leave)<1.6)continue;
   const arc=Math.atan2(iz*ox-ix*oz,ix*ox+iz*oz);
   if(!(Math.abs(arc)>1.16))continue;
   let clear=true;
   for(let k=Math.min(j,i);k<=Math.max(j+1,i+1);k++){
    if(!pivotRunner(samples[k],index,id)){clear=false;break;}
   }
   if(!clear)continue;
   const dt=(b.step-a.step)*.1;
   best={age,arc,entry:Math.atan2(ix,iz),speed,
    x:(stridePosition(p.x,q.x,p.vx,q.vx,t,dt)-.5)*105,
    z:(stridePosition(p.y,q.y,p.vy,q.vy,t,dt)-.5)*68};
  }
  return best;
 }
 function carryTap(s,minute,i,at,id,model){
  const frames=s.frames[minute-1];
  let nearest,skip=0;
  for(let k=i-1;k<=i+1;k++){
   let f=frames[k],step=f?.step;
   if(k<0&&minute!==46){
    const prev=s.frames[minute-2];f=prev?.at(-2);step=-2;
   }else if(k===frames.length-1&&minute!==45)f=s.frames[minute]?.[0]||f;
   if(!f||f.ball.carrierId!==id||f.restart)continue;
   for(let j=0;j<2;j++){
    const foot=j?f.mid?.tap:f.tap;
    if(!foot)continue;
    const age=(at-step-j)*.1;
    // A new backswing can be nearer than the last push. Finish the
    // outgoing arc independently of which boot the pose follows.
    if(age>=0&&age<.2)skip=bootSkip((j?f.mid:f).skipSpeed,age,false);
    if(age<0&&skip)skip*=smooth(clamp(-age/.055,0,1));
    // When touches are one tick apart, share the 100 ms between
    // follow-through and the new backswing instead of snapping legs.
    const pair=nearest?.receipt!=null&&Math.abs(nearest.age-age-.1)<1e-6;
    if(pair&&age<0)nearest.shortExit=true;
    if(age>=-.12&&age<.22&&(!nearest||Math.abs(age)<Math.abs(nearest.age))){
     nearest={foot,age};
     if(pair&&age<0)nearest.shortEntry=true;
     // Tie the push to its own sample. The receiver cue on the current
     // frame may have expired, or belong to a different possession.
     const hit=f.groundTouch;
     if(hit?.ground&&!hit.spill&&hit.id===id){
      const elapsed=hit.age+j*.1,point=j?f.mid:f.ball;
      if(elapsed>=.10&&elapsed<=hit.duration+1e-6&&Number.isFinite(point.x+point.y)){
       nearest.receipt=hit.time;nearest.x=point.x;nearest.y=point.y;
      }
     }
    }
   }
  }
  if(skip){
   const next=model.release?.age;
   model.skipHeight=skip*(next<0?smooth(clamp(-next/.07,0,1)):1);
  }
  return nearest;
 }
 // Metres above the running surface. Time comes from the recorded boot,
 // never the render rate. Only a driven pass has enough pace to skip twice.
 function bootSkip(speed,age,pass){
  if(!speed||age<=0)return 0;
  const flight=speed/4.9;
  if(age<flight)return age*(speed-4.9*age);
  if(!pass)return 0;
  age-=flight;
  return Math.max(0,age*(.42*speed-4.9*age));
 }
 function spatialFrame(s,minute,progress=0,appearance=null){
  if(s.penaltyScene?.minute===minute)return root.FIFOSPenalty.sample(s.penaltyScene);
  const samples=s.frames?.[Math.max(0,minute-1)];if(!samples?.length)return kickoffFrame(s);
  const q=clamp(progress,0,1),steps=samples.at(-1)?.step||root.FIFOSSpatial.STEPS,stride=root.FIFOSSpatial.STRIDE||2;
  // A swept receipt can land exactly on the first step of a packet.
  // Remove clock subtraction noise before selecting the interpolation pair.
  const raw=q*steps,boundary=Math.round(raw/stride)*stride,at=Math.abs(raw-boundary)<1e-7?boundary:raw;
  const i=Math.min(samples.length-2,Math.floor(at/stride)),a=samples[i],next=samples[i+1]||a;
  // The whistle is at the collision. The PK setup is a separate camera cut,
  // never an interpolated run of the fouled player, taker, keeper and ball.
  const deliveryCut=next.restart?.delivery&&!a.restart?.delivery;
  const setup=at<next.step&&(deliveryCut||a.challenge?.foul&&!a.restart&&next.restart&&
   (next.restart.kind==="penalty"||next.restart.kind==="freekick"));
  // The corner uses a broadcast cut. Keep the ball crossing the byline
  // but don't slide both teams across the field into their set positions.
  const cornerCut=a.restart?.kind!=="corner"&&next.restart?.kind==="corner"&&at<next.step;
  const b=setup?a:next,fromStep=a.step??i*stride,toStep=b.step??Math.min(steps,(i+1)*stride),t=clamp((at-fromStep)/Math.max(1,toStep-fromStep),0,1);

  const from=a.ball,to=b.ball,discontinuous=Math.hypot(from.x-to.x,from.y-to.y)>.22,bt=discontinuous?(t<.8?0:1):t,ball={...((t<.5)?from:to),x:lerp(from.x,to.x,bt),y:lerp(from.y,to.y,bt),height:lerp(from.height||0,to.height||0,bt)};
  ball.visibility=lerp(from.visibility??1,to.visibility??1,t);
  if(from.coast||to.coast)ball.coast=lerp(from.coast||0,to.coast||0,t);
  let release=releaseMotion(s,minute,at,i);
  // A header can land between the two recorded ball samples. Split the
  // trajectory at forehead height instead of cutting the corner at knee level.
  if((release?.header||release?.volley||release?.aerial)&&Number.isFinite(release.height)&&!setup){
   const impact=at-release.age*10;
   if(impact>=fromStep-1e-6&&impact<=toStep+1e-6){
    const before=release.age<0,other=before?from:to;
    const blend=clamp(Math.abs(at-impact)/Math.max(1e-6,before?impact-fromStep:toStep-impact),0,1);
    ball.x=lerp(release.x,other.x,blend);ball.y=lerp(release.y,other.y,blend);
    ball.height=lerp(release.height*4,other.height||0,blend);ball.carrierId=null;
   }
  }
  const deliveryKick=release?.kind==="pass"&&(release.restart==="corner"||
   release.restart==="freekick"&&release.cross);
  if(release&&(deliveryKick||release.restart==="penalty"||release.restart==="freekick"||release.restart==="goalkick"||release.restart==="throw"||release.restart==="kickoff")&&release.age>=0&&release.age<.20&&!a.trail?.bend){
   const u=release.age/Math.max(.001,release.age+(toStep-at)*.1);
   ball.x=lerp(release.x,to.x,u);ball.y=lerp(release.y,to.y,u);
   ball.height=lerp((release.height??(release.restart==="throw"?2.05:.12))*4,to.height||0,u);
  }
  if(release?.age<0&&["kickoff","goalkick","penalty","freekick","corner"].includes(a.restart?.kind)&&!b.restart)Object.assign(ball,from);
  // At a scored shot the engine resets the ball to the centre spot in
  // the same step. Preserve its final segment through the goal plane.
  const inSegment=e=>e.minute===minute&&e.end&&e.at*steps>=fromStep-1e-6&&e.at*steps<=toStep+1e-6;
  const windowEvents=eventsAt(s.fixture.report,minute);
  const crossing=windowEvents.shots.find(e=>e.minute===minute&&(e.type==="goal"||e.type==="miss"&&!e.blocked&&(e.end?.x===0||e.end?.x===1))&&inSegment(e))||
   windowEvents.reviews?.find(e=>e.type==="var"&&e.subject==="goal"&&e.result==="overturned"&&inSegment(e));
  // The next engine sample may already contain a raised flag and a restart.
  // Keep both outcomes visually identical until the referee announces the call.
  const flagPending=crossing?.type==="var"&&q<=crossing.at+1e-7&&s.ruling?.stage!=="result";
  let phase=t<.5?a.phase:b.phase,trail=t<.5?a.trail:b.trail,restart=t<.5?a.restart:b.restart;
  if(cornerCut)restart=null;
  if(a.restart?.direct&&release?.restart==="freekick"||deliveryKick&&(a.restart?.kind==="corner"||a.restart?.delivery)){
   restart=release.age<0?a.restart:null;
   if(restart){phase=a.phase;trail=null;}
   else if(deliveryKick){phase=b.phase;trail=b.trail;}
  }
  if(restart?.direct&&restart.wall){
   const age=lerp(a.restart?.setupAge??0,b.restart?.setupAge??a.restart?.setupAge??0,t);
   restart={...restart,setupAge:age};
  }
  if(restart?.supplyAge!=null){
   const age=restart.supplyAge+(at-(restart===a.restart?fromStep:toStep))*.1;
   restart=age< -1e-7?null:{...restart,supplyAge:Math.max(0,age)};
  }
  // Between samples the departing ball still heads for the crossed line,
  // not the future throw-in mark or the corner arc.
  if(b.restart?.exitBall&&!a.restart&&!restart&&!crossing){
   const exit=b.restart.exitBall,edge=toStep-b.restart.supplyAge*10;
   const u=clamp((at-fromStep)/Math.max(1e-6,edge-fromStep),0,1);
   ball.x=lerp(from.x,exit.x/105,u);ball.y=lerp(from.y,exit.y/68,u);
   ball.height=lerp(from.height||0,Math.max(0,exit.z)*4,u);
   if(at>=edge)restart={...b.restart,supplyAge:(at-edge)*.1};
  }
  // Retain the goalmouth line-up through the exact contact and celebration.
  // Cut to the restart formation on the next instant, never interpolate across it.
  const atNet=crossing?.type==="goal"||crossing?.type==="var",before=atNet&&q<=crossing.at+1e-7;
  const contact=before&&(b.goalContact||a.goalContact);
  const previousPlayers=a.players;
  const target=contact?.players||(cornerCut?previousPlayers:b.players);
  const movement=atNet?(before&&fromStep<crossing.at*steps-1e-6?clamp((at-fromStep)/(crossing.at*steps-fromStep),0,1):1):t;
  const seconds=atNet||a.restart||b.restart?0:(toStep-fromStep)*.1;
  // Adjacent engine samples usually keep the same 22 slots. Skip a Map
  // and 22 temporary entries per frame, but still handle a reshuffled XI,
  // a dismissal and a substitute with no previous position by player ID.
  let previousById;
  const players=target.map((p,index)=>{
   let from=previousPlayers[index];
   if(from?.id!==p.id){
    previousById??=new Map(previousPlayers.map(row=>[row.id,row]));
    from=previousById.get(p.id)||p;
   }
   // A corner taker can start outside the touchline. His stored field
   // position stays legal for tactics and statistics.
   const start=a.restart?.takerId===p.id&&a.restart.approach||from;
   const end=!cornerCut&&b.restart?.takerId===p.id&&b.restart.approach||p;
   // Interpolate the recorded move clock, including the first partial sample.
   let duel=p.duel;
   if(seconds&&duel){
    const lead=(1-t)*seconds;
    duel={...duel};
    // A feint fits the time to the marker. Its sweep uses a normalized
    // move clock, while burst and knock-on ages are elapsed seconds.
    if(Number.isFinite(duel.age))duel.age-=lead*(duel.rate??1);
    if(Number.isFinite(duel.burstAge))duel.burstAge-=lead;
    if(Number.isFinite(duel.knockAge))duel.knockAge-=lead;
    if(from.duel?.kind===duel.kind&&from.duel.markerId===duel.markerId)duel.lean=lerp(from.duel.lean,duel.lean,t);
    else if(duel.age<0)duel=from.duel;
   }
   // An exit stride can finish between two samples; keep its own
   // clock up to the instant of catch-up, even if the feint is over.
   if(from.duel?.knockDuration&&!duel?.knockDuration&&from.active&&p.active){
    const knockAge=from.duel.knockAge+t*seconds;
    if(knockAge<from.duel.knockDuration)duel={...(duel||{kind:"burst",lean:0}),knockAge,knockDuration:from.duel.knockDuration};
   }
   // Only look ahead within an uninterrupted carry. The upper body can
   // read the next plant before the feet finish their current stride.
   let carryCue;
   if(seconds>0&&a.ball.carrierId===p.id&&b.ball.carrierId===p.id&&!a.trail&&!b.trail){
    const after=samples[i+2],q=after?.players[index];
    const more=q?.id===p.id&&after.ball.carrierId===p.id&&!after.restart&&!after.trail;
    const ahead=more?q:p;
    carryCue={vx:105*lerp(p.vx||0,ahead.vx||0,movement),vz:68*lerp(p.vy||0,ahead.vy||0,movement)};
    const beat=carryBeat(samples,i,at,index,p.id);
    if(beat)carryCue.beat=beat;
    else if(!duel&&!a.restart&&!b.restart){
     const next=nextControl(samples,i,at,index,p.id);
     if(next)carryCue.next=next;
     const pivot=carryPivot(samples,i,at,index,p.id);
     if(pivot)carryCue.pivot=pivot;
    }
   }
   return {...p,duel,carryCue,profile:playerProfile(s,p),own:(p.side==="home")===s.ownHome,
    x:stridePosition(start.x,end.x,from.vx,p.vx,movement,seconds),
    y:stridePosition(start.y,end.y,from.vy,p.vy,movement,seconds),
    vx:lerp(from.vx??0,p.vx??0,movement),vy:lerp(from.vy??0,p.vy??0,movement),active:false};
  });
  // Move into the measured wall marks from staggered starting positions.
  // Remove the last correction before the kick so collisions stay authoritative.
  if(restart?.direct&&restart.wall&&Number.isFinite(restart.yaw)){
   const {yaw,wall,setupAge:age}=restart,dx=Math.sin(yaw),dy=Math.cos(yaw);
   for(const p of players){
    const i=wall.indexOf(p.id);
    if(i>=0){
     const outer=i-(wall.length-1)/2;
     const slide=1-smooth(clamp((age-.045*(i%3))/.82,0,1));
     p.x+=(.25*dx-.22*outer*dy)*slide/105;
     p.y+=(.25*dy+.22*outer*dx)*slide/68;
    }
    if(p.id===restart.takerId){
     const behind=(restart.x-p.x)*105*dx+(restart.y-p.y)*68*dy;
     const arc=.52*smooth(clamp((behind-.8)/2.3,0,1));
     p.x-=dy*arc/105;p.y+=dx*arc/68;
    }
   }
  }
  // A kick can occur halfway between recorded frames. Pass through the
  // recorded contact point rather than starting the ball before the swing.
  const hit=release?at-release.age*10:-1;
  const split=release&&(!release.restart||release.header||release.volley)&&hit>fromStep+1e-6&&hit<toStep-1e-6;
  if(a.mid&&seconds&&!discontinuous&&!split&&from.carrierId&&
     (from.carrierId===to.carrierId||release?.playerId===from.carrierId&&Math.abs(hit-toStep)<1e-6)){
   // Do not average the free roll into the next tap. The intermediate
   // point is an actual position, not an extra simulated player frame.
   const left=t<.5?from:a.mid,right=t<.5?a.mid:to,u=t<.5?2*t:2*t-1;
   if(a.mid.tap){
    // A real push changes velocity at this point.
    ball.x=lerp(left.x,right.x,u);ball.y=lerp(left.y,right.y,u);
   }else{
    // Join the two roll segments without an artificial velocity step
    // halfway through the stride. Preserve every measured position.
    const vx=(to.x-from.x)/seconds,vy=(to.y-from.y)/seconds;
    const dx=(right.x-left.x)*2/seconds,dy=(right.y-left.y)*2/seconds;
    ball.x=stridePosition(left.x,right.x,t<.5?dx:vx,t<.5?vx:dx,u,seconds*.5);
    ball.y=stridePosition(left.y,right.y,t<.5?dy:vy,t<.5?vy:dy,u,seconds*.5);
   }
  }
  // Hold a grounded strike until its contact. A keeper is already
  // lowering the ball, and a first-time rebound is still in play.
  const grounded=release&&!release.header&&!release.volley&&!release.keeperMethod&&
   !release.secondEffort&&!from.height&&from.carrierId===release.playerId;
  if(grounded&&!release.restart&&
     Math.abs(hit-toStep)<1e-6&&release.age<0){
   ball.carrierId=from.carrierId;trail=a.trail;phase=a.phase;ball.height=from.height;
  }
  if(split&&(!discontinuous||before)){
   const beforeKick=at<hit,u=beforeKick?(at-fromStep)/(hit-fromStep):(at-hit)/(toStep-hit);
   const point={x:release.x,y:release.y,height:release.height*4};
   const l=beforeKick?from:point,r=beforeKick?point:to;
   // A first-time relay has two free segments. The instep changes the
   // velocity at the measured point, without an intervening owned frame.
   const v=release.direct&&beforeKick?u+.5*(a.trail?.loss??.205)*(hit-fromStep)*.1*u*(1-u):u;
   ball.x=lerp(l.x,r.x,v);ball.y=lerp(l.y,r.y,v);ball.height=lerp(l.height,r.height,u);
   if(beforeKick&&grounded)ball.height=from.height;
   ball.carrierId=beforeKick?from.carrierId:null;
   trail=beforeKick?a.trail:b.trail;
  }
  // A sampled kick at the end of the step bypasses the split above.
  // Keep possession through the glance and plant, up to boot contact.
  if((release?.sidePass||release?.runPass)&&release.age<0&&from.carrierId===release.playerId&&!restart&&!setup)
   ball.carrierId=release.playerId;
  // Split at glove or boot impact so a rebound cannot cut the corner
  // between samples. Only a keeper contact can credit a save.
  const deflection=!crossing&&windowEvents.shots.find(e=>(e.type==="save"&&e.contact||e.bootBlock||e.blocked&&e.end?.height!=null)&&inSegment(e));
  if(deflection){
   const contact=deflection.bootBlock||deflection.contact||{height:deflection.end.height/4};
   const impact=deflection.at*steps,beforeHit=at<=impact+1e-6;
   // A deflected shot may leave play and trigger a corner inside the
   // same packet. Never interpolate from the glove to the corner flag.
   const exit=contact.parry&&b.restart?.exitBall;
   const edge=exit?Math.max(impact,toStep-b.restart.supplyAge*10):toStep;
   const struck=split&&release.kind==="shot"&&hit<impact;
   const start=struck?hit:fromStep;
   if(!beforeHit||at>=start-1e-6){
    const u=beforeHit?clamp((impact-at)/Math.max(.0001,impact-start),0,1):clamp((at-impact)/Math.max(.0001,edge-impact),0,1);
    const other=beforeHit?(struck?{x:release.x,y:release.y,height:release.height*4}:from):
     exit?{x:exit.x/105,y:exit.y/68,height:exit.z*4}:to;
    ball.x=lerp(deflection.end.x,other.x,u);ball.y=lerp(deflection.end.y,other.y,u);
    ball.height=lerp(contact.height*4,other.height||0,u);
    // Between contact and the first free sample, follow gravity
    // while preserving both recorded endpoints and any subsequent pick-up.
    if(!beforeHit&&(contact.parry||deflection.bootBlock)&&!other.carrierId&&other.height>0&&
       contact.height>.12&&!restart&&toStep-impact<=2.001){
     const flight=(toStep-impact)*.1;
     ball.height+=4*4.9*flight*flight*u*(1-u);
    }
    ball.carrierId=beforeHit?null:to.carrierId;
    if(beforeHit||!restart)ball.visibility=1;
    if(exit&&at>=edge&&!beforeHit){
     restart={...b.restart,supplyAge:(at-edge)*.1};
     trail=null;
    }
    // End spin at the glove or blocking boot, even when the impact is
    // in the first half of a packet and the old shot is still nearer.
    if(deflection.bootBlock||a.trail?.shot)trail=beforeHit?a.trail:b.trail;
   }
  }
  // A high block can be credited to the defender a few milliseconds
  // before a snapshot. Bring the ball down to the next controlled boot
  // sample rather than dropping it a metre in the remaining fraction.
  // The contact and both ends are keyed to replay time, including seeks.
  if(to.carrierId&&!setup&&!crossing&&!b.restart&&(deflection?.blocked||
     from.carrierId===to.carrierId&&samples[i-1]?.ball?.carrierId!==to.carrierId)){
   const block=deflection||s.fixture.report.timeline.find(e=>e.minute===minute&&e.blocked&&
    e.blockerId===to.carrierId&&e.at*steps<=fromStep+1e-6&&e.at*steps>fromStep-stride+1e-6);
   if(block?.blocked&&block.type==="miss"&&block.blockerId===to.carrierId&&
      !block.bootBlock&&!block.slidingBlock&&block.end?.height>=.44*4&&q>block.at){
    const impact=block.at*steps,first=Math.ceil((impact-1e-6)/stride);
    const touch=samples[first],hold=samples[first+1];
    if(touch?.ball.carrierId===block.blockerId&&hold?.ball.carrierId===block.blockerId&&
       !touch.restart&&!hold.restart&&!touch.ball.height&&!hold.ball.height&&
       samples[first-1]?.ball?.carrierId!==block.blockerId&&
       touch.step-impact<1.4&&at<hold.step){
     const span=(hold.step-impact)*.1,u=(at-impact)*.1/span;
     ball.x=lerp(block.end.x,hold.ball.x,u);
     ball.y=lerp(block.end.y,hold.ball.y,u);
     // The cue is stored at four times the height in metres.
     ball.height=(1-u)*(block.end.height+Math.min(block.end.height,19.6*span*span)*u);
     ball.carrierId=null;trail=null;
    }
   }
  }
  // A second touch is a change of possession, not a second save event.
  // Route both views through the actual point where the gloves close.
  const cue=b.scoop?b:a.scoop?a:samples[i+2];
  if(cue?.scoop&&!restart){
   const scoop=cue.scoop,age=scoop.seconds+(at-cue.step)*.1;
   const event=scoop.event,impact=at-age*10;
   if(impact>=fromStep-1e-6&&impact<=toStep+1e-6){
    const other=age<0?from:to;
    const mix=clamp(Math.abs(at-impact)/Math.max(.0001,age<0?impact-fromStep:toStep-impact),0,1);
    ball.x=lerp(event.end.x,other.x,mix);ball.y=lerp(event.end.y,other.y,mix);
    ball.height=lerp(event.contact.height*4,other.height||0,mix);
    ball.carrierId=age< -1e-6?null:event.keeperId;
   }
   // The keeper can hold the ball after standing up. End glove tracking
   // with the same recovery window as the 3D keeperContact pose.
   const recovery=event.contact.smother||(event.contact.lunge?1.12:.87);
   if(age>=-.4&&age<recovery&&(age<0||ball.carrierId===event.keeperId))
    ball.scoop={event,seconds:Math.abs(age)<1e-6?0:age};
  }
  // Follow a successful catch or punch into the next minute, but never
  // anticipate a jump through a restart or a half-time break.
  if(!restart&&!crossing&&!deflection&&!ball.scoop){
   for(let k=i;k<=i+4;k++){
    const here=k<samples.length;
    const frame=here?samples[k]:minute===45?null:s.frames[minute]?.[k-samples.length+1];
    if(!frame||frame.restart)break;
    if(!frame.claim)continue;
    const {event,seconds:offset}=frame.claim;
    const age=offset+(at-frame.step-(here?0:steps))*.1;
    const {punch,hold,height}=event.contact;
    if(age<-.55||age>(punch?.68:hold??1.4))break;
    const impact=at-age*10;
    if(impact>=fromStep-1e-6&&impact<=toStep+1e-6){
     const before=age< -1e-6,other=before?from:to;
     const blend=clamp(Math.abs(at-impact)/Math.max(.0001,before?impact-fromStep:toStep-impact),0,1);
     ball.x=lerp(event.end.x,other.x,blend);ball.y=lerp(event.end.y,other.y,blend);
     ball.height=lerp(height*4,other.height||0,blend);
     ball.carrierId=before||punch?null:event.keeperId;
     if(!before)trail=b.trail;
    }
    if(age<=0||punch||ball.carrierId===event.keeperId){
     ball.claim={event,seconds:Math.abs(age)<1e-6?0:age};
     if(age>=-1e-6&&age<.6)phase=punch?"골키퍼 펀칭":"골키퍼 공중볼 캐치";
    }
    break;
   }
  }
  if(crossing&&q<=crossing.at+1e-7){
   const struck=split&&release.kind==="shot"&&hit<crossing.at*steps;
   const originStep=struck?hit:fromStep;
   const end=crossing.end,progress=clamp((at-originStep)/Math.max(.0001,crossing.at*steps-originStep),0,1);
   const start=fromStep>=crossing.at*steps-1e-6?end:struck?(at<hit?ball:{x:release.x,y:release.y,height:release.height*4}):from;
   ball.x=lerp(start.x,end.x,progress);ball.y=lerp(start.y,end.y,progress);
   ball.height=lerp(start.height||0,end.height||0,progress);ball.side=crossing.side;
   ball.visibility=1;ball.carrierId=null;phase=q>=crossing.at-1e-7?(s.ruling?.stage==="checking"?"VAR 판독":crossing.type==="var"&&!flagPending?"득점 취소":atNet?"골":"골라인 아웃"):"슈팅";restart=null;
   trail={...crossing.origin,shot:true,...(crossing.chip?{chip:true}:{})};
  }else if(crossing?.type==="miss"&&q>crossing.at){
   const u=clamp((at-crossing.at*steps)/Math.max(.0001,toStep-crossing.at*steps),0,1);
   ball.x=lerp(crossing.end.x,to.x,u);ball.y=lerp(crossing.end.y,to.y,u);
   ball.height=lerp(crossing.end.height||0,to.height||0,u);restart=b.restart;trail=null;phase=b.phase;
  }else if(crossing&&q>crossing.at&&(b.restart?.kind==="kickoff"||crossing.type==="var")){
   Object.assign(ball,to);restart=b.restart;trail=null;phase=b.phase;
  }
  if(restart?.kind==="kickoff"&&release?.restart!=="kickoff")release=null;
  // The renderer samples at 0.2 s intervals. Add just the curvature
  // missing from each chord, keeping the boot, glove and frame contacts
  // exact. Do not carry the arc over a deflection or restart.
  const impact=crossing||deflection;
  const arc=impact?a.trail:b.trail;
  if(arc?.shot&&(!impact||at<=impact.at*steps)&&(!b.restart||impact)){
   const launch=!a.trail?.shot;
   if(!launch||release?.kind==="shot"&&release.age>=0){
    const x0=launch?release.x:from.x,x1=impact?impact.end.x:to.x;
    const endStep=impact?impact.at*steps:toStep,startStep=launch?hit:fromStep;
    const duration=(endStep-startStep)*.1;
    if(duration>1e-6&&at>=startStep){
     const u=clamp((at-startStep)/(endStep-startStep),0,1);
     if(ball.height>.08)ball.height+=4*4.9*duration*duration*u*(1-u);
     if(arc.bend||arc.flutter){
      // Keep the spin through the very last segment to the glove or line.
      // The receiver, restart or rebound owns the next segment.
      trail=arc;
      const {shotBend,shotDip}=root.FIFOSSpatial;
      const span=arc.goalX-arc.x||1;
      const k0=clamp((x0-arc.x)/span,0,1),k1=clamp((x1-arc.x)/span,0,1);
      const y0=(launch?release.y:from.y)*68,y1=(impact?impact.end.y:to.y)*68;
      const a0=shotBend(arc,k0),a1=shotBend(arc,k1);
      const dx=(x1-x0)*105,dy=y1-y0,straight=dy-(a1-a0);
      // Interpolate progress with the local tangents. Linear x makes a
      // curler visibly accelerate on the final turn of each sample.
      const length=Math.hypot(dx,dy);
      const rate=k=>{
       const slope=(shotBend(arc,k+.001)-shotBend(arc,k-.001))*500;
       return clamp(length/Math.max(.001,Math.hypot(dx,straight+slope*(k1-k0))),.5,1.5);
      };
      let v=u+u*(1-u)*lerp(rate(k0)-1,1-rate(k1),u);
      if(arc.turn&&length>.001&&u>0&&u<1){
       // A tangent fit alone accelerates then brakes on tight curves.
       // Match distance travelled on the same arc as the engine, using
       // two bounded corrections and the flight's .992 / 200 ms drag.
       const metric=t=>{
        const h=lerp(k0,k1,t),w=1-2*h,m=arc.turn;
        const slope=4*arc.bend*(w+m*(1-2*h*(1-h)))/(1+m*w)**2;
        return Math.hypot(dx,straight+slope*(k1-k0));
       };
       const start=metric(0),along=(t,end)=>t*(start+4*metric(t*.5)+end)/6;
       const target=along(1,metric(1))*u*(1+.02008*duration*(1-u));
       for(let j=0;j<2;j++){
        const speed=metric(v);
        v=clamp(v+(target-along(v,speed))/Math.max(.001,speed),0,1);
       }
      }
      const k=lerp(k0,k1,v);
      ball.x=lerp(x0,x1,v);
      ball.y=(y0+straight*v+shotBend(arc,k)-a0)/68;
      if(arc.dip)ball.height=Math.max(0,ball.height+4*(shotDip(arc,k)-lerp(shotDip(arc,k0),shotDip(arc,k1),u)));
      if(!impact&&arc.restart!=="freekick")phase=arc.knuckle?"무회전 슈팅":"감아차기";
     }
    }
   }
  }
  // Restore the missing part of each flight arc. No lift is added to
  // rolling passes. Keep one curve through each uninterrupted delivery.
  if(seconds&&!discontinuous&&!deflection&&!crossing&&!b.turf&&!from.carrierId&&!to.carrierId&&
     !split&&!ball.claim&&!ball.scoop&&a.trail&&!a.trail.shot&&b.trail&&!b.trail.shot&&
     a.trail.x===b.trail.x&&a.trail.y===b.trail.y){
   if(from.height>0&&to.height>0)ball.height+=19.6*seconds*seconds*t*(1-t);
   else if(!from.height&&!to.height&&a.trail.receiver){
    // The measured speed falls on grass throughout the interval. Keep
    // the endpoints fixed even when a replay is scrubbed in reverse.
    const u=t+.5*(a.trail.loss??.205)*seconds*t*(1-t);
    ball.x=lerp(from.x,to.x,u);ball.y=lerp(from.y,to.y,u);
   }
  }
  // The first few centimetres slide faster than the settled roll. A
  // finite push at contact converges to the measured pace with no snap
  // at the next sample, including a kick halfway through the interval.
  if(release?.kind==="pass"&&!release.height&&hit>=fromStep-1e-6&&hit<toStep-1e-6&&
     release.age>=0&&!to.height&&b.trail?.receiver&&!to.carrierId&&!b.restart&&!setup&&
     !discontinuous&&!deflection&&!crossing&&!ball.scoop&&!ball.claim){
   const u=clamp((at-hit)/(toStep-hit),0,1);
   const skid=release.direct?.5*(b.trail.loss??.205)*(toStep-hit)*.1*u*(1-u):.14*u*(1-u)*(1-u);
   ball.x+=(to.x-release.x)*skid;ball.y+=(to.y-release.y)*skid;
   ball.carrierId=null;trail=b.trail;
  }
  // A reception can be one tick before the next recorded frame. Split
  // the path at the instep, including when the ball squirts loose.
  let groundTouch;
  const receiptFrame=a.midReceipt?{step:fromStep,groundTouch:a.midReceipt}:
   b.groundTouch?b:a.groundTouch?a:samples[i+2]?.groundTouch?samples[i+2]:null;
  if(receiptFrame&&seconds&&!discontinuous&&!deflection&&!crossing&&!setup){
   const cue=receiptFrame.groundTouch,impact=receiptFrame.step-cue.age*10;
   const age=Math.abs(at-impact)<1e-7?0:(at-impact)*.1;
   const receiving=a.trail&&!a.trail.shot&&(a.trail.receiver===cue.id||cue.ground||cue.airborne);
   const returning=release?.playerId===cue.id&&hit>impact&&hit<=toStep+1e-6;
   if(impact>=fromStep-1e-7&&impact<=toStep+1e-7&&!from.carrierId&&receiving&&
      (returning?at<hit:!split)){
    const other=age<0?from:returning?release:to;
    const span=age<0?impact-fromStep:(returning?hit:toStep)-impact;
    const u=clamp(Math.abs(age)*10/Math.max(1e-7,span),0,1);
    // Preserve the velocity break at the instep. The incoming pass
    // decelerates through the last segment. After impact the ball rolls
    // independently, even if the player is already taking the next step.
    const v=cue.ground&&age<0?u-.5*(a.trail.loss??.205)*span*.1*u*(1-u):u;
    ball.x=lerp(cue.x,other.x,v);ball.y=lerp(cue.y,other.y,v);
    if(cue.coast&&age>0){
     const travel=age*(1-.74*age),end=span*.1*(1-.074*span);
     const drift=smooth(u);
     ball.x=cue.x+cue.rollX*travel+(other.x-cue.x-cue.rollX*end)*drift;
     ball.y=cue.y+cue.rollY*travel+(other.y-cue.y-cue.rollY*end)*drift;
    }
    ball.height=lerp((cue.height||0)*4,other.height||0,u);
    if(cue.height&&age<0)ball.height+=.196*span*span*u*(1-u);
    ball.carrierId=age<0||cue.spill?null:cue.id;
    trail=age<0?a.trail:returning?null:b.trail;phase=age<0?a.phase:b.phase;
   }
   if(cue.height&&age>=0&&ball.carrierId===cue.id&&age<cue.duration+seconds){
    ball.height=4*root.FIFOSSpatial.dropHeight(cue,age);
    if(age<cue.duration)phase="발등 트래핑";
   }
   if(age>=-.18&&age<(cue.exit&&!cue.spill?.45:.35)&&(age<0?trail?.receiver===cue.id||(cue.ground||cue.airborne)&&!!trail&&!trail.shot:cue.spill?!ball.carrierId&&!trail?.receiver:ball.carrierId===cue.id))
    groundTouch={...cue,age};
  }
  // A tackle, evasion or interception can land between snapshots.
  // Use the actual contact (including fractional pass time) for both
  // ownership and motion. Never pull the ball to the winner at t=.5.
  const bootHit=Number.isFinite(b.challenge?.ballX)&&(!b.bootTouch||b.challenge.id===b.bootTouch.id&&
   Math.abs(b.challenge.time-b.bootTouch.time)<.10001||b.challenge.time>=b.bootTouch.time)?b.challenge:b.bootTouch;
  let bootTransition=false;
  if(seconds&&bootHit&&!bootHit.foul&&Number.isFinite(bootHit.ballX)&&Number.isFinite(bootHit.ballY)&&
     !split&&!discontinuous&&!deflection&&!crossing&&!setup&&!b.restart){
   const impact=toStep-bootHit.age*10;
   if(impact>fromStep+1e-6&&impact<=toStep+1e-6){
    bootTransition=true;
    const before=at<impact-1e-6,other=before?from:to;
    const span=before?impact-fromStep:toStep-impact;
    const u=span<1e-6?0:clamp(Math.abs(at-impact)/span,0,1);
    ball.x=lerp(bootHit.ballX,other.x,u);ball.y=lerp(bootHit.ballY,other.y,u);
    ball.height=lerp(bootHit.spill?.28:0,other.height||0,u);
    ball.carrierId=other.carrierId;
    trail=before?a.trail:b.trail;phase=before?a.phase:b.phase;
   }
  }
  // Blend a contested pickup through the winning boot. Meet the loose
  // ball at the contact tick even when it falls between recorded frames.
  let secondBall;
  if(seconds&&!deflection&&!crossing&&!setup&&!discontinuous&&!ball.scoop&&!ball.claim){
   for(let k=i;k<=i+3;k++){
    const here=k<samples.length;
    const frame=here?samples[k]:minute!==45&&s.frames[minute]?.[k-samples.length+1];
    if(!frame||frame.restart)break;
    const cue=frame.secondBall;
    if(!cue)continue;
    const impact=frame.step+(here?0:steps)-(cue.bounce||cue.swept?cue.age*10:Math.round(cue.age*10));
    const age=Math.abs(at-impact)<1e-7?0:(at-impact)*.1;
    if(age< -cue.lead||age>=.44)continue;
    if(!cue.clear&&!split&&impact>fromStep&&impact<=toStep&&!from.carrierId&&to.carrierId===cue.id){
     if(age<0){
      const u=clamp((at-fromStep)/(impact-fromStep),0,1);
      ball.x=lerp(from.x,cue.x,u);ball.y=lerp(from.y,cue.y,u);
      ball.height=lerp(from.height,cue.height*4,u);
     }
     ball.carrierId=age<0?null:cue.id;
     trail=age<0?a.trail:null;
    }
    // A rebound shot can be stamped exactly on the next sample. Keep
    // the winning foot and its cushion until that kick, not the midpoint.
    if(!cue.clear&&age>=0&&from.carrierId===cue.id&&!to.carrierId&&
       release?.playerId===cue.id&&release.age<0&&Math.abs(hit-toStep)<1e-6){
     ball.carrierId=cue.id;trail=a.trail;
    }
    if(age<0||cue.clear){
     if(ball.carrierId)continue;
    }else if(ball.carrierId!==cue.id)continue;
    secondBall={...cue,age};
    if(!cue.clear&&age>=0&&age<.20&&!split){
     const u=smooth(age/.20);
     ball.x=lerp(cue.x,ball.x,u);ball.y=lerp(cue.y,ball.y,u);
     ball.height=lerp(cue.height*4,ball.height,u);
    }
    if(age<0)phase="세컨드볼 경합";
    else if(!cue.clear)phase="세컨드볼 확보";
    else if(age<.20)phase=release?.halfVolley?"바운드 논스톱 발리":"세컨드볼 걷어내기";
    break;
   }
  }
  // A loft may meet a different boot than the intended receiver's, or
  // arrive between ticks. Split at the measured contact without rounding
  // it to the frame midpoint. Keep the ball free until the actual hit.
  let loftTouch;
  if(seconds&&!setup&&!discontinuous&&!crossing&&!deflection&&!secondBall&&
     !ball.scoop&&!ball.claim&&!restart&&(a.loftTouch||b.loftTouch||samples[i+2]?.loftTouch)){
   const packet=b.loftTouch?b:a.loftTouch?a:samples[i+2],cue=packet.loftTouch;
   const impact=packet.step-cue.age*10,delta=(at-impact)*.1;
   const age=Math.abs(delta)<1e-7?0:delta;
   const kick=release?.playerId===cue.id&&hit>impact+1e-6&&hit<=toStep+1e-6;
   const until=kick?hit:toStep;
   // A turnover can follow the passer's release within this same
   // interval. Preserve the kick split up to the interception.
   const arriving=impact>=fromStep-1e-6&&impact<=toStep+1e-6&&(!from.carrierId||age===0);
   if(arriving&&(!kick||release.age<0)){
    const before=age<0,other=before?from:kick?release:to;
    const span=before?impact-fromStep:until-impact;
    const u=clamp(Math.abs(age)*10/Math.max(1e-6,span),0,1);
    ball.x=lerp(cue.x,other.x,u);ball.y=lerp(cue.y,other.y,u);
    if(before)ball.height=lerp(cue.height*4,from.height,u);
    ball.carrierId=before?null:cue.id;ball.side=before?from.side:cue.side;
    trail=before?a.trail:null;phase=before?a.phase:b.phase;
   }
   if(kick&&release.age<0&&from.carrierId===cue.id){ball.carrierId=cue.id;trail=null;}
   // A defender's winning boot can meet the drop at shin height.
   // Its contact interpolation already brings the ball down to that boot.
   if(!bootTransition&&age>=0&&ball.carrierId===cue.id&&(!kick||release.age<0))
    ball.height=4*root.FIFOSSpatial.loftHeight(cue,age);
   if(age>=-.15&&age<.42&&(age<0?!ball.carrierId:ball.carrierId===cue.id)){
    loftTouch={...cue,age};
    if(cue.surface==="instep")groundTouch=loftTouch;
    else if(age>=0&&age<cue.duration)phase="허벅지 트래핑";
   }
  }
  for(const p of players)if(p.id===ball.carrierId)p.active=true;
  const e=s.goalScene?.review?s.goalScene.event:s.ruling?.stage!=="checking"&&restart?.kind!=="kickoff"&&windowEvents.shots.find(e=>e.minute===minute&&e.type==="goal"&&q>=e.at&&q<e.at+.14/(steps/root.FIFOSSpatial.STEPS));
  const ref=a.official,nextRef=b.official;
  const official=ref&&nextRef?{
   x:lerp(ref.x,nextRef.x,t),y:lerp(ref.y,nextRef.y,t),
   vx:lerp(ref.vx,nextRef.vx,t),vy:lerp(ref.vy,nextRef.vy,t)
  }:null;
  if(official&&ref.pointAge!=null&&!s.ruling){
   const age=ref.pointAge+(at-fromStep)*.1;
   official.point=clamp((age-.04)/.26,0,1)*clamp((1.04-age)/.24,0,1);
   official.spotX=ref.spotX;
   if(age>=1.04)official.card=ref.card;
  }
  const sample=t<.5?a:b;
  // A clean tackle can occur on either half of a 200 ms sample.
  // Recover the approach frame without showing the whistle early.
  const windUp=h=>h.bodyBlock||h.slide||h.evade||h.intercept||h.avoid>0||Math.abs(h.sweep)>.25||h.kind==="tackle"&&h.closing>3.4&&h.reach>1.2;
  const incoming=b.challenge&&!b.challenge.foul&&b.challenge.age<.2&&
   b.challenge.age+(at-b.step)*.1>=(windUp(b.challenge)?-.21:-.12)&&a.challenge?.time!==b.challenge.time;
  // An interception between samples needs enough lead for the hip
  // to drop. Never preview a whistle or replace an active challenge.
  const future=samples[i+2],candidate=future?.challenge;
  const lead=candidate&&!candidate.foul&&windUp(candidate)&&candidate.age<.2&&candidate.age+(at-future.step)*.1>=-.21;
  const source=incoming?b:!sample.challenge&&lead?future:sample,tackle=source.challenge;
  const body=b.contact||a.contact;
  const bodyAge=body&&body.age+(at-(b.contact?b:a).step)*.1;
  const shoulder=body&&!restart&&!e&&bodyAge>=0&&bodyAge<.4?{...body,age:bodyAge}:null;
  // Read the converging shoulders for the last half-step only. This
  // visual cue must never move the collision or reveal an upcoming foul.
  const brace=body?.pressure>0&&bodyAge>=-.1&&bodyAge<0&&!restart&&!e&&
   !a.challenge&&!b.challenge&&b.contact?{...body,age:bodyAge}:null;
  let challenge=tackle&&!(tackle.foul&&restart)?{...tackle,age:tackle.age+(at-source.step)*.1}:null;
  // Treat a checked reach as the wind-up to a real contact when the
  // defender follows through immediately, rather than playing two tackles.
  if(challenge?.kind==="checked-reach"&&!challenge.evade){
   const first=Math.ceil((source.step-tackle.age*10-.0001)/stride);
   if(samples[first+1]?.challenge?.time!==challenge.time||
      samples[first+2]?.challenge?.time!==challenge.time)challenge=null;
  }
  // Decide once from the contact sample, not a changing release preview.
  // Keep the player upright for an immediate pass or another challenge.
  if((challenge?.kind==="tackle"||challenge?.kind==="missed-tackle")&&!challenge.foul&&!challenge.standing&&!challenge.pull&&
     challenge.closing>3&&challenge.reach>1.15&&!challenge.bootBlock&&!challenge.slide){
   const first=Math.ceil((source.step-tackle.age*10-.0001)/stride);
   const won=challenge.kind==="tackle",last=first+(won?3:4);
   let glide=first>=0&&last<samples.length&&(!won||challenge.closing>3.4&&challenge.reach>1.2);
   for(let k=first;glide&&k<=last;k++){
    const frame=samples[k];
    glide=(won?frame.ball.carrierId===challenge.id:frame.ball.carrierId!==challenge.id)&&
     !frame.restart&&frame.challenge?.time===challenge.time;
   }
   if(glide){
    const from=samples[first].players.find(p=>p.id===challenge.id);
    const to=samples[first+2].players.find(p=>p.id===challenge.id);
    const yaw=challenge.approach??challenge.yaw;
    glide=!!(from&&to&&(to.x-from.x)*105*Math.sin(yaw)+(to.y-from.y)*68*Math.cos(yaw)>.49);
   }
   if(won)challenge.slideWin=glide;
   else challenge.slideMiss=glide;
  }
  if(challenge&&(challenge.slide||challenge.slideMiss||challenge.slideWin)&&challenge.kind!=="keeper"){
   const first=Math.ceil((source.step-tackle.age*10-.0001)/stride);
   if(challenge.pull||challenge.standing||!contactTravel(challenge,samples,first)){
    challenge.slide=challenge.slideMiss=challenge.slideWin=false;
    challenge.standing=true;
    challenge.offenderFall=0;
    if(!challenge.foul&&!challenge.bootBlock&&!challenge.intercept&&(challenge.reach<.92||challenge.closing<.8))challenge.poke=false;
   }
  }
  if(!restart&&!e&&(!challenge||!challenge.foul&&!challenge.bodyBlock&&!challenge.bootBlock)){
   const hit=shotBlock(windowEvents.shots,minute,q,steps,players,samples,stride);
   if(hit&&hit.id!==ball.carrierId&&(!challenge||challenge.id===hit.id&&challenge.kind==='tackle'))challenge=hit;
  }
  if(release?.header&&release.age>=-.15&&release.age<=.34&&!restart&&!e)phase=release.keeperHeader?"골키퍼 헤더":release.relay?"헤더 연결":release.delivery==="lobThrough"?"로빙 스루패스 · 헤더 슈팅":release.cross?"크로스 · 헤더 슈팅":"헤더 슈팅";
  else if(release?.chip&&!restart&&!e&&release.age>=-.14)phase="1대1 칩슛";
  else if(release?.volley&&!restart&&!e&&release.age>=-.15&&release.age<.4)phase=release.halfVolley?"바운드 논스톱 발리":release.shotSkill==="scissorsKick"?"시저스 킥":release.shotSkill==="bicycle"?"바이시클 킥":"발리 슈팅";
  else if(release?.aerial&&!restart&&!e&&release.age>=-.34&&release.age<.4)
   phase=release.age<0&&release.aerial.rivalId?"공중볼 경합":release.kind==="clearance"?"헤더 클리어링":"경합 · 세컨드볼";
  // Replay the exact contact inside a camera interval. Connecting two
  // positive heights with a line would leave the ball hovering over grass.
  let turfCue;
  if(b.turf&&seconds&&!split&&!deflection&&!crossing&&!discontinuous&&!from.carrierId&&!to.carrierId&&!ball.scoop&&!ball.claim){
   const end=b.turf,remaining=(toStep-at)*.1;
   const gap=end.previous?end.time-end.previous.time:0;
   const both=gap>0&&end.age+gap<=seconds+1e-7;
   const first=both&&remaining>end.age+1e-7;
   const turf=first?end.previous:end,offset=end.age+(first?gap:0)-remaining;
   const age=Math.abs(offset)<1e-7?0:offset;
   if(end.age<=seconds+1e-7){
    const other=age<0?from:first?end:to;
    const span=age<0?seconds-end.age-(first?gap:0):first?gap:end.age;
    const u=clamp(Math.abs(age)/Math.max(.000001,span),0,1);
    ball.x=lerp(turf.x,other.x,u);ball.y=lerp(turf.y,other.y,u);
   }
   ball.height=4*Math.max(0,age*((age<0?-turf.down:turf.speed)-4.9*age));
   if(age>=0)turfCue={...turf,age};
  }
  // A bounce cue may disappear from the next sample because the player
  // strikes or collects it. Keep the pre-contact parabola through the
  // same recorded point, even when the bounce and strike share a tick.
  const bounceContact=release?.halfVolley&&release.age<=.000001?release:
   secondBall?.bounce&&secondBall.age<0?secondBall:null;
  const incomingBounce=bounceContact?.bounce;
  if(incomingBounce&&!restart&&!crossing&&!deflection&&!discontinuous&&seconds&&!from.carrierId){
   const age=incomingBounce.age+bounceContact.age;
   const impact=at-age*10,contact=at-bounceContact.age*10;
   if(impact>=fromStep-1e-6&&impact<=contact&&contact>=fromStep){
    const before=age<0,other=before?from:bounceContact;
    const u=clamp(Math.abs(at-impact)/Math.max(.000001,before?impact-fromStep:contact-impact),0,1);
    ball.x=lerp(incomingBounce.x,other.x,u);ball.y=lerp(incomingBounce.y,other.y,u);
   }
   if(age>=0||impact>=fromStep-1e-6){
    ball.height=4*Math.max(0,age*((age<0?-incomingBounce.down:incomingBounce.speed)-4.9*age));
    ball.carrierId=null;
    if(age>=0)turfCue={...incomingBounce,age};
   }
  }
  // The ball used for the restart is not the one the keeper tipped
  // behind. Keep the camera and 2D view on the outgoing ball until
  // the attendant actually releases the spare.
  if(restart?.kind==="corner"&&restart.exitBall&&restart.supplyAge<.42){
   const exit=restart.exitBall,age=restart.supplyAge;
   const travel=(1-Math.exp(-age*6))/6;
   ball.x=clamp(exit.x+exit.vx*travel,-3.1,108.1)/105;
   ball.y=clamp(exit.y+exit.vy*travel,-3.4,71.4)/68;
   ball.height=4*Math.max(0,exit.z+exit.vz*age-4.9*age*age);
   ball.visibility=1;ball.carrierId=null;
  }
  // Track the live line, leaving the actual decision frozen at pass release.
  const assistants=[-1,1].map((dir,index)=>{
   const depth=x=>dir===1?x:1-x;
   let last=0,second=0;
   for(const p of players)if(p.dir===-dir){
    const x=depth(p.x);
    if(x>last){second=last;last=x;}else if(x>second)second=x;
   }
   const start=a.lines?.[index],end=b.lines?.[index],x=depth(Math.max(.5,second,depth(ball.x)));
   const trackX=end?lerp(start?.x??end.x,end.x,t)/105:x;
   return {dir,x,trackX,speed:end?lerp(start?.vx??end.vx,end.vx,t):0,y:dir===1?1.012:-.012,raised:!flagPending&&sample.flag===dir};
  });
  const model={minute,official,assistants,challenge,contact:shoulder,players,ball,phase,release,event:e||null,eventProgress:q,goal:!!e,trail,restart,...(appearance||{colors:colors(team(s,"home"),team(s,"away")),venue:venueFor(s)})};
  if(ball.carrierId&&!restart&&!e&&!setup&&!discontinuous&&!ball.height&&!trail){
   const tap=carryTap(s,minute,i,at,ball.carrierId,model);
   if(tap)model.carryTap=tap;
  }
  // Hold possession through the last fraction of the delivery stride.
  // Sampling the nearer frame alone can detach the ball 100 ms early.
  const outlet=a.outlet||b.outlet;
  if(outlet&&!restart&&!crossing&&!s.goalScene){
   const start=a.outlet||outlet,end=b.outlet||outlet;
   const left=outlet.left-(at-(a.outlet?fromStep:toStep))*.1;
   if(left>1e-6&&from.carrierId===outlet.id){
    model.outlet={id:outlet.id,look:lerp(start.look,end.look,t),yaw:lerp(start.yaw,end.yaw,t),
     ready:lerp(a.outlet?start.ready:0,end.ready,t),left};
    ball.carrierId=outlet.id;model.trail=null;
   }else if(release?.keeperMethod&&release.age>=0)ball.carrierId=null;
  }
  if(sample.protest){
   const age=sample.protest.age+(at-sample.step)*.1;
   if(age>=0&&age<sample.protest.duration)model.protest={...sample.protest,age};
  }
  // Keep the rebound footwork alive between the first landing and
  // the next shot. Only use past contacts, never the eventual receiver.
  if(!restart&&!ball.claim&&!s.goalScene){
   let nearest=2.85;
   for(const shot of windowEvents.parries){
    if(shot.type!=="save"||!shot.contact?.parry||shot.minute>minute||
       minute-shot.minute>1||(minute>45)!==(shot.minute>45))continue;
    const age=(at+(shot.minute===minute?-shot.at*steps:
     (1-shot.at)*(s.frames[minute-2]?.at(-1)?.step||root.FIFOSSpatial.STEPS)))*.1;
    if(age<0||age>=nearest)continue;
    nearest=age;
    model.reboundKeeper={id:shot.keeperId,age,plant:shot.contact.rise??(shot.contact.brace?.46:.22)};
   }
   if(model.reboundKeeper&&ball.carrierId&&players.some(p=>p.id===ball.carrierId&&
    p.side===players.find(k=>k.id===model.reboundKeeper.id)?.side))delete model.reboundKeeper;
  }
  if(a.motions||b.motions)model.motions=skillCues(a,b,at);
  if(restart?.joiningId)model.phase="골키퍼 공격 가담 · 코너킥";
  // Blend the ball-centre offset at the sample edges, including the
  // descent just before a bounce and the handoff to the receiving boot.
  if(seconds&&!discontinuous&&(a.turf||b.turf))
   model.turfBlend=a.turf&&b.turf?1:smooth(a.turf?1-t:t);
  if(b.turf&&!a.turf&&model.turfBlend!=null){
   // Reach the full centre offset by first impact, even for a complete
   // low hop contained within a single pair of camera samples.
   const end=b.turf,first=end.previous||end;
   const lead=seconds-end.age-(end.time-first.time);
   model.turfBlend=lead>0?smooth(clamp(t*seconds/lead,0,1)):1;
  }
  if(turfCue)model.turf=turfCue;
  // Keep the visual radius correction through the actual boot contact
  // and fade only after the new shot has left the foot.
  if(incomingBounce)model.turfBlend=1;
  else if(release?.halfVolley&&release.age>=0&&release.age<.28)model.turfBlend=Math.max(model.turfBlend||0,1-smooth(release.age/.28));
  if(groundTouch)model.groundTouch=groundTouch;
  if(loftTouch?.surface==="thigh")model.chest=loftTouch;
  if(secondBall)model.secondBall=secondBall;
  if(brace)model.shoulderSet=brace;
  // Carry the original normal through separation. The opponent's current
  // position can cross the runner's axis before the outside boot lands.
  const shove=a.shoulderRecovery||a.contact;
  if(shove?.impulse>0&&!restart&&!e&&!setup&&!brace&&
     !(challenge&&(challenge.id===shove.id||challenge.id===shove.otherId||
                   challenge.victim===shove.id||challenge.victim===shove.otherId))){
   const age=shove.age+(at-fromStep)*.1;
   if(age>.14&&age<.6&&(!shoulder||shoulder.time===shove.time))
    model.shoulderRecovery={...shove,age};
  }
  // Split the incoming parabola at the actual sternum contact. The ball
  // then loses most of its speed, drops under gravity and rejoins the boot.
  let chestIndex=a.chest?i:i+1,chestFrame=samples[chestIndex];
  // Frames are 200 ms apart. A late contact in the next pair can first
  // appear three samples ahead, including across the minute boundary.
  if(!chestFrame?.chest&&a.trail?.receiver&&!a.trail.shot&&!a.trail.cross){
   for(;chestIndex<=i+3;chestIndex++){
    chestFrame=chestIndex<samples.length?samples[chestIndex]:
     minute!==45&&minute!==90&&s.frames[minute]?.[chestIndex-samples.length+1];
    if(!chestFrame||chestFrame.restart)break;
    if(chestFrame.chest?.id===a.trail.receiver)break;
    if(chestFrame.trail?.receiver!==a.trail.receiver){chestFrame=null;break;}
   }
  }
  if(chestFrame?.chest&&!restart&&!e&&!setup){
   const cue=chestFrame.chest,stamp=chestFrame.step+(chestIndex>=samples.length?steps:0);
   const delta=cue.age+(at-stamp)*.1,age=Math.abs(delta)<1e-7?0:delta;
   const startAge=age-(at-fromStep)*.1;
   const duration=cue.duration;
   if(age>=(cue.surface==="chest"?-.35:-.2)&&age<duration){
    model.chest={...cue,age};
    if(age<0&&startAge+seconds>=-1e-7){
     const u=clamp(1-age/startAge,0,1);
     ball.x=lerp(from.x,cue.x,u);ball.y=lerp(from.y,cue.y,u);
     ball.height=lerp(from.height,cue.height*4,u)+19.6*u*(1-u)*startAge*startAge;
     ball.carrierId=null;model.trail=a.trail;
    }else if(age>=0){
     if(startAge<0){
      const end=Math.max(.00001,startAge+seconds);
      const blend=cue.surface==="chest"?clamp(smooth(clamp(age/duration,0,1))/Math.max(.000001,smooth(clamp(end/duration,0,1))),0,1):clamp(age/end,0,1);
      ball.x=lerp(cue.x,to.x,blend);ball.y=lerp(cue.y,to.y,blend);
     }
     ball.height=4*root.FIFOSSpatial.dropHeight(cue,age);
     ball.carrierId=cue.id;model.phase=cue.surface==="thigh"?"허벅지 트래핑":"가슴 트래핑";model.trail=null;
    }
   }else if(startAge<duration&&age>=duration&&(split?at<hit:to.height===0))ball.height=0;
  }
  // Measure only live open-play passes. A split launch uses the actual
  // boot contact, not the half-step while the passer still owned the ball.
  if(trail?.receiver&&!trail.shot&&!trail.cross&&!trail.restart&&!restart&&!ball.carrierId&&seconds>0){
   const start=split&&at>=hit?release:from;
   const end=split&&at<hit&&release.direct?release:to;
   const span=end===release?(hit-fromStep)*.1:start===from?seconds:(toStep-hit)*.1;
   model.incomingPace=model.chest?.pace??clamp(Math.hypot((end.x-start.x)*105,(end.y-start.y)*68)/Math.max(.01,span),6,36);
   if(!ball.height&&!turfCue&&!deflection&&release?.skipSpeed&&release.kind==="pass"&&
      release.age>0&&release.age<.35&&trail.x===release.x&&trail.y===release.y){
    const contact=groundTouch?.age;
    const clearance=contact==null?1:smooth(clamp(-contact/.075,0,1));
    model.skipHeight=bootSkip(release.skipSpeed,release.age,true)*clearance;
   }
  }
  // Show the decoy step only for the marker who committed to this runner.
  // Preserve the final balancing stride over sample and minute boundaries.
  const nextRead=samples[i+2]||(minute!==45&&s.frames[minute]?.[1]);
  const markerFrame=a.recovery||a.rejoin?a:b.recovery||b.rejoin?b:nextRead;
  const check=markerFrame&&(markerFrame.recovery||markerFrame.rejoin);
  if(check&&!restart&&!e&&!setup&&ball.carrierId!==check.id){
   const stamp=markerFrame.step+(markerFrame===nextRead&&i+2>=samples.length?steps:0);
   const delta=check.age+(at-stamp)*.1,age=Math.abs(delta)<1e-7?0:delta;
   const reading=age<0&&age>=-(check.pre||0)&&ball.carrierId===check.runner&&
    players.some(p=>p.id===check.runner&&p.duel?.markerId===check.id);
   if(reading||age>=0&&age<(check.duration??.62))model.recovery={...check,age};
  }
  if((a.defense||b.defense||a.offball||b.offball||a.runCue||b.runCue)&&ball.carrierId&&seconds&&!discontinuous&&!setup&&!crossing&&!e&&!restart&&
     !model.trail&&!ball.claim&&!ball.scoop&&!challenge?.foul&&!s.goalScene&&!s.medicalScene&&!s.ruling&&
     !s.penaltyRun&&!s.halftimeBreak&&!s.firstKickoffDeadline&&!s.secondKickoffDeadline&&!s.fulltimePending&&
     !(q===1&&(minute===45||minute===90))){
   if(a.defense||b.defense)defensivePair(model,a,b,t);
   if((a.offball||b.offball||a.runCue||b.runCue)&&!secondBall&&!model.chest)offballRun(model,a,b,t);
  }
  // A reception can fall halfway between two camera samples. Only expose it
  // once playback actually reaches the touch, including at the minute boundary.
  const touch=next.passTouch && at+1e-7>=next.step-next.passTouch.age*10?next.passTouch:a.passTouch;
  if(touch&&!(loftTouch?.age<0&&touch.time>loftTouch.time-1e-6))model.passTouch=touch.time;
  else if(a.midReceipt?.ground&&!a.midReceipt.spill&&groundTouch?.age>=0&&ball.carrierId===groundTouch.id)
   model.passTouch=groundTouch.time;
  if(!s.penaltyRun&&!s.ruling&&!s.goalScene&&!s.medicalScene){
   const call=callAt(samples,at,model);
   if(call)model.passCall=call;
  }
  return s.penaltyRun?root.FIFOSPenalty.run(s.penaltyRun,model,q,steps):model;

 }
 function mount(canvas,onSelect){
  const ctx=canvas?.getContext?.("2d");if(!ctx)return null;canvas.width=W;canvas.height=H;let stadium;let raf=null,last=null,stopped=false,current=null,appearance=null,markers;
  const reduce=()=>root.document?.documentElement?.dataset?.forzaReduceMotion==="true"||root.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches,now=()=>root.performance?.now?.()??Date.now(),request=fn=>root.requestAnimationFrame(fn),cancel=id=>root.cancelAnimationFrame(id);
  function paint(preview=false){
   if(markers===undefined){
    markers=markerSheet();
    ctx.font=playerFont;ctx.textBaseline="middle";
   }
   // Keep lines, players, ball and hit targets in the temporary preview.
   // The full grass, crowd and sponsor cache belongs to actual 2D play.
   if(preview)dropStadium();
   else stadium??=root.FORZAStadium2D?.createPainter(W,H,G);
   draw(ctx,current,stadium,markers);
  }
  function render(s,model,preview=false){current=s?.goalScene?goalFrame(model,s.goalScene,reduce()):model;last=s;paint(preview);}
  function stop(){if(raf!==null){cancel(raf);raf=null;}}
  function play(s,events=[],speed=1,onEvent=()=>{}){
   stop();if(stopped)return 0;let prev=current;const scenes=(events.length?events:[null]).map(e=>{const scene=createScene(s,s.minute,e,prev);prev=sample(scene,1);return scene;});
   const durations=scenes.map(scene=>(scene.event?.restart==="penalty"?3800:scene.event?.type==="goal"?4400:scene.event?2600:scene.physics?1650:scene.counter?1450:1180)/Math.max(.5,speed)),total=durations.reduce((a,b)=>a+b,0),start=now(),notified=new Set();let index=-1;
   function notifyOutcome(i){if(!notified.has(i)){notified.add(i);if(scenes[i].event)onEvent(scenes[i].event);}}
   function tick(ts){if(stopped)return;let elapsed=Math.max(0,ts-start),i=0;while(i<scenes.length-1&&elapsed>=durations[i]){notifyOutcome(i);elapsed-=durations[i];i++;}
    if(i!==index){index=i;onEvent(null);}
    const q=clamp(elapsed/durations[i],0,1);render(s,sample(scenes[i],q));if(q>=scenes[i].outcomeAt)notifyOutcome(i);
    if(i===scenes.length-1&&q>=1){raf=null;return;}raf=request(tick);
   }
   if(reduce()||!root.requestAnimationFrame){onEvent(null);scenes.forEach((_,i)=>notifyOutcome(i));const scene=scenes.at(-1);render(s,sample(scene,1));return 0;}
   tick(start);return total;
  }

  function replay(scene,onProgress=()=>{}){
   stop();if(stopped||!scene)return 0;
   const duration=scene.event.type==="goal"?4700:3300,start=now(),end=scene.event.type==="goal"?.94:.94;
   function show(q){current=sample(scene,q);paint();}
   if(reduce()||!root.requestAnimationFrame){show(scene.event.type==="goal"?.90:.84);onProgress(1,true);return 0;}
   function tick(ts){if(stopped)return;const t=clamp((ts-start)/duration,0,1),outcome=scene.outcomeAt;
    // Keep the shot approach at a single playback rate. Ease only after the outcome.
    const q=t<.80?lerp(0,outcome,t/.80):lerp(outcome,end,(t-.80)/.20);
    show(q);onProgress(t,t>=1);if(t>=1){raf=null;return;}raf=request(tick);}
   tick(start);return duration;
  }
  function select(e){if(!current||!last||!onSelect)return;const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;const x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height,own=last.ownHome?"home":"away",target=current.players.filter(p=>p.side===own).map(p=>({p,d:Math.hypot(x-xy(p)[0],y-xy(p)[1])})).sort((a,b)=>a.d-b.d)[0];if(target&&target.d<26)onSelect(target.p.id);}
  canvas.addEventListener("click",select);
  function dropStadium(){stadium?.destroy();stadium=null;}
  return {play,replay,dropStadium,drawModel(s,model,preview=false){if(!stopped)render(s,model,preview);},spatial(s,minute,progress){if(stopped)return;appearance??={colors:colors(team(s,"home"),team(s,"away")),venue:venueFor(s)};render(s,spatialFrame(s,minute,progress,appearance));},show(s){stop();if(s.minute===0){render(s,kickoffFrame(s));return;}const scene=createScene(s,s.minute,null,current),sameRoster=current?.players.length===scene.stages[0].players.length&&scene.stages[0].players.every(p=>current.players.some(q=>q.id===p.id));render(s,sample(scene,current?.minute===s.minute&&sameRoster?0:1));},destroy(){stop();stopped=true;markers=current=last=appearance=null;dropStadium();canvas.removeEventListener("click",select);}};
 }
 root.FIFOSPitch={goalFrame,frame,spatialFrame,kickoffFrame,spreadPlayers,mount,colors,eventPath,createScene,sample,replaySession,replayScene,canReplay};
})(globalThis);

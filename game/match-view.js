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
 function positions(s,side,minute,sourceMinute=minute){
  const tr=s.trace.findLast(x=>x.minute<=sourceMinute)||s.trace[0],ids=(side==="home"?tr.homeModel:tr.awayModel).map(x=>x.id),
  formation=s.fixture.report[side+"Formation"],slots=root.FIFOSLineup.slots(formation),shape=root.FIFOSLineup.F[formation],dir=(side==="home"?1:-1)*(minute>45?-1:1),t=team(s,side),by=new Map(t.players.map(p=>[p.id,p]));
  const removed=new Set((s.fixture.report.incidents||[]).filter(e=>e.side===side&&e.minute<=sourceMinute&&(e.type==="red"||e.type==="injury")).map(e=>e.playerId));
  return ids.map((id,i)=>{const p=by.get(id),slot=slots[i];if(!p||!slot||removed.has(id))return null;
   const row=slot.row,depth=row===0?.055:.20+(row-1)*(.51/Math.max(1,shape.length-2)),x=dir>0?depth:1-depth;
   // Opposite attacking direction mirrors the formation; alternating lanes prevent rigid pairings.
   const columns=shape[row].length,lane=columns===1?.5:.13+slot.index/(columns-1)*.74,
    y=clamp((dir>0?lane:1-lane)+(row===0?0:(seedNumber(id+"lane")-.5)*.035),.07,.93),
    tactic=(side==="home"?tr.homeTactic:tr.awayTactic)||"balanced";
   return {id,side,own:(side==="home")===s.ownHome,index:i,row,position:slot.position,number:p.shirtNumber??i+1,name:p.nameKo||p.name,x,y,dir,tactic};}).filter(Boolean);
 }

 // A visual reconstruction of the observed match, never a second results engine.
 const rand=(s,m,key)=>seedNumber(s.fixture.home+"|"+s.fixture.away+"|"+m+"|"+key);
 const other=side=>side==="home"?"away":"home", depth=(x,dir)=>dir>0?x:1-x, fieldX=(d,dir)=>dir>0?d:1-d;
 const foot=p=>({x:clamp(p.x+p.dir*.013,.012,.988),y:p.y,side:p.side,carrierId:p.id});
 const nearest=(players,x,y)=>players.slice().sort((a,b)=>Math.hypot(a.x-x,(a.y-y)*.75)-Math.hypot(b.x-x,(b.y-y)*.75))[0];
 // Keep visual markers legible at the keyframes. Preserve explicit ball/shot targets
 // and goalkeeper positions; this is presentation only, not the match simulation.
 function spreadPlayers(players,locked=new Set()){
  const fw=G.right-G.left,fh=G.bottom-G.top,min=35;
  for(let pass=0;pass<4;pass++)for(let i=0;i<players.length;i++)for(let j=i+1;j<players.length;j++){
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
 function kickoffPlayers(base,side){
  const players=base.map(p=>({...p,x:fieldX(.065+(depth(p.x,p.dir)-.065)*.57,p.dir)}));
  const starter=nearest(players.filter(p=>p.side===side&&p.position!=="GK"),.5,.5);
  if(starter){starter.x=.5-starter.dir*.013;starter.y=.5;starter.active=true;}
  return {players,starter};
 }
 // Only the opening visual frame changes; the simulation and results are untouched.
 function kickoffFrame(s){
  const {players,starter}=kickoffPlayers([...positions(s,"home",0),...positions(s,"away",0)],"home");
  return {minute:0,players,ball:{x:.5,y:.5,side:"home",carrierId:starter?.id,height:0},event:null,eventProgress:0,phase:"킥오프 준비",colors:colors(team(s,"home"),team(s,"away")),venue:venueFor(s),trail:null,goal:false};
 }
 function eventPath(s,e){const dir=(e.side==="home"?1:-1)*(e.minute>45?-1:1),r=seedNumber(e.playerId+"|"+e.minute+"|"+e.type),shooter=e.restart==="penalty"?{x:fieldX(.895,dir),y:.5}:{x:fieldX(.79+r*.095,dir),y:.32+r*.36},goalX=fieldX(1.011,dir),goalY=.455+r*.09;
  return {dir,shooter,end:e.type==="goal"?{x:goalX,y:goalY}:e.type==="save"||e.type==="on-target"?{x:fieldX(.963,dir),y:goalY}:{x:goalX,y:r>.5?.68:.32}};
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
  function layout(owner,focus,overrides={},mode="build"){
   const d=depth(focus.x,dir),advance=(d-.45)*.30;
   const players=base.map(p=>{
    const isOwn=p.side===owner,keeper=p.position==="GK",toward=focus.y-.5,w=(rand(s,m,p.id+"lane")-.5)*.035;
    const baseD=depth(p.x,p.dir),role=p.row===1?"defender":p.row===2?"midfield":"forward";
    const tacticShift=p.tactic==="attack"?.065:p.tactic==="defend"?-.05:0;
    // The back line holds its shape; midfield and forward lines move independently and open channels.
    const support=role==="defender"?.50:role==="midfield"?1:1.15;
    const delta=isOwn?advance*support+tacticShift+(mode==="counter"&&role!=="defender"?.075:.015):
      // Defensive line recovers towards its own goal as the attack enters the final third.
      -(d-.38)*(role==="defender"?.18:role==="midfield"?.24:.12)+tacticShift*.55;
    const x=keeper?fieldX(.055+clamp((depth(focus.x,p.dir)-.4)*.035,-.008,.02),p.dir):
       fieldX(clamp(baseD+delta,.065,.935),p.dir);
    const y=keeper?clamp(.5+toward*.28,.39,.61):clamp(p.y+toward*(isOwn?.13:.27)+w,.055,.945);
    const target=overrides[p.id];return {...p,x:target?.x??x,y:target?.y??y};
   });
   // One presser attacks the ball lane; the second covers the passing lane instead of stacking.
   const defenders=players.filter(p=>p.side!==owner&&p.position!=="GK"&&!overrides[p.id]).sort((a,b)=>Math.hypot(a.x-focus.x,a.y-focus.y)-Math.hypot(b.x-focus.x,b.y-focus.y)).slice(0,2);
   defenders.forEach((p,i)=>{const k=i===0?.47:.23;p.x=clamp(lerp(p.x,focus.x+dir*(.04+i*.065),k),.06,.94);p.y=clamp(lerp(p.y,focus.y+(i===0?-.04:.12),k),.06,.94);});
   return spreadPlayers(players,new Set(Object.keys(overrides)));
  }
  function add(t,label,players,carrier,ball=null,kind="carry"){
   last=players;const p=carrier&&players.find(x=>x.id===carrier.id);
   stages.push({t,label,players,ball:ball|| (p?foot(p):{x:.5,y:.5,side}),kind});
  }
  function playerAt(p,point){return p?{[p.id]:point}:{};}
  function target(d,y){return {x:fieldX(clamp(d,.07,.94),dir),y:clamp(y,.09,.91)};}
  function choose(exclude,d,y){const pool=out.filter(p=>!exclude.includes(p.id)),list=(pool.length?pool:out).map(p=>last.find(q=>q.id===p.id)||p);return nearest(list,fieldX(d,dir),y)||first;}
  function supportPoint(p,wanted,limit=.16){const q=last.find(x=>x.id===p?.id)||p;if(!q)return wanted;const dx=wanted.x-q.x,dy=wanted.y-q.y,d=Math.hypot(dx,dy*.7),k=d>limit?limit/d:1;return {x:clamp(q.x+dx*k,.065,.935),y:clamp(q.y+dy*k,.07,.93)};}
  const startBall=sameHalf?{...previous.ball}:first?foot(first):{x:.5,y:.5,side};
  add(0,"",initial,current,startBall,"carry");
  const startD=clamp(depth(anchor.x,dir),.17,.77),lane=clamp(anchor.y+(rand(s,m,"lane")-.5)*.18,.15,.85);
  const startPoint=supportPoint(first,target(counter?clamp(depth(anchor.x,dir),.06,.94):Math.min(.79,startD),counter?anchor.y:lane),.13);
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
    return {minute:m,event,stages,outcomeAt:.82,colors:colors(team(s,"home"),team(s,"away")),venue:venueFor(s),counter:false};
   }
   const passer=assist?.side===side&&assist.id!==shooter?.id?assist:choose([shooter?.id,first?.id],.63,path.shooter.y>.5?.29:.71);
   const midfield=target(counter?Math.min(.52,startD+.19):.56, lane>.5?.68:.32),passPoint=target(.68,path.shooter.y>.5?.28:.72);
   const second=choose([first?.id,shooter?.id,passer?.id],depth(midfield.x,dir),midfield.y);
   const midPoint=supportPoint(second,midfield,.20);
   add(.34,initialLabel,layout(side,midPoint,playerAt(second,midPoint),counter?"counter":"build"),second,null,"pass");
   const assistPoint=supportPoint(passer,passPoint,.22),runPoint=supportPoint(shooter,{x:fieldX(.76,dir),y:path.shooter.y},.25);
   add(.51,"공격 전개",layout(side,assistPoint,{...playerAt(passer,assistPoint),...playerAt(shooter,runPoint)}),passer,null,"pass");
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
   const recycle=startD>.68&&rand(s,m,"recycle")<.72,flank=rand(s,m,"flank")>.5;
   const d1=clamp(startD+(recycle?-.14:counter?.21:.08),.11,.83),d2=clamp(d1+(recycle?-.08:counter?.11:.05),.13,.86);
   const p1=target(d1,flank?.22:.78),p2=target(d2,flank?.60:.40);
   const second=choose([first?.id],d1,p1.y),pt1=supportPoint(second,p1,.12);
   add(.58,recycle?"공격 재정비":initialLabel,layout(side,pt1,playerAt(second,pt1),counter?"counter":"build"),second,null,"pass");
   const third=choose([first?.id,second?.id],d2,p2.y),pt2=supportPoint(third,p2,.12);
   add(1,counter?"빠른 공격 전환":recycle?"볼 순환":"패스 연결",layout(side,pt2,playerAt(third,pt2),counter?"counter":"build"),third,null,"pass");
  }
  const outcomeAt=event?.type==="goal"?.72:.82;
  if(event?.type==="goal")for(const stage of stages)if(stage.t<=.82)stage.t*=outcomeAt/.82;
  return {minute:m,event,stages,outcomeAt,colors:colors(team(s,"home"),team(s,"away")),venue:venueFor(s),counter};
 }
 function sample(scene,progress){
  const q=clamp(progress,0,1),stages=scene.stages;let i=1;while(i<stages.length-1&&q>stages[i].t)i++;
  const a=stages[i-1],b=stages[i],t=clamp((q-a.t)/(b.t-a.t),0,1),ease=smooth(t),instant=b.kind==="restart";
  const move=instant?(t>=.95?1:0):ease,old=new Map(a.players.map(p=>[p.id,p])),players=b.players.map(p=>{const from=old.get(p.id)||p;return {...p,x:lerp(from.x,p.x,move),y:lerp(from.y,p.y,move),active:false};});
  const kicked=b.kind==="pass"||b.kind==="shot",launch=b.kind==="shot"?.18:b.kind==="pass"?.24:0,flight=kicked?clamp((t-launch)/(1-launch),0,1):move;
  const carrier=t<launch?a.ball.carrierId:t>=.995?b.ball.carrierId:!kicked&&a.ball.carrierId===b.ball.carrierId?b.ball.carrierId:null;
  if(!instant&&t>.004&&t<.996)spreadPlayers(players,new Set([carrier,a.ball.carrierId,b.ball.carrierId,scene.event?.playerId].filter(Boolean)));
  const from=players.find(p=>p.id===carrier),ball=from&&(!kicked||t<launch)?{...foot(from)}:{x:lerp(a.ball.x,b.ball.x,flight),y:lerp(a.ball.y,b.ball.y,flight),side:t<.5?a.ball.side:b.ball.side,carrierId:carrier};
  // Actual pass begins at the passer's moving foot, not the previous stage's fixed coordinate.
  if(kicked&&t>=launch&&t<.995){const actor=old.get(a.ball.carrierId),endActor=b.players.find(p=>p.id===a.ball.carrierId),start=actor&&endActor?foot({...actor,x:lerp(actor.x,endActor.x,smooth(launch)),y:lerp(actor.y,endActor.y,smooth(launch))}):a.ball;
   const receiver=players.find(p=>p.id===b.ball.carrierId),destination=receiver?foot(receiver):b.ball;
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
 function draw(ctx,model,stadium){
  if(stadium)stadium.draw(ctx,model.venue);else{
  ctx.clearRect(0,0,W,H);ctx.fillStyle="#12372d";ctx.fillRect(0,0,W,H);
  const fieldW=G.right-G.left,fieldH=G.bottom-G.top;ctx.fillStyle="#2b7254";ctx.fillRect(G.left,G.top,fieldW,fieldH);
  for(let i=0;i<12;i++){ctx.fillStyle=i%2===0?"#ffffff08":"#00000009";ctx.fillRect(G.left+i*fieldW/12,G.top,fieldW/12,fieldH);}
  ctx.strokeStyle="#d8efdfb7";ctx.lineWidth=1.8;ctx.strokeRect(G.left,G.top,fieldW,fieldH);ctx.beginPath();ctx.moveTo(W/2,G.top);ctx.lineTo(W/2,G.bottom);ctx.stroke();ctx.beginPath();ctx.arc(W/2,H/2,75,0,Math.PI*2);ctx.stroke();ctx.fillStyle="#d8efdf";ctx.beginPath();ctx.arc(W/2,H/2,3,0,Math.PI*2);ctx.fill();
  for(const dir of [1,-1]){const x=dir===1?G.left:G.right,sign=dir;ctx.strokeStyle="#d8efdfb7";ctx.strokeRect(Math.min(x,x+sign*150),H/2-151,150,302);ctx.strokeRect(Math.min(x,x+sign*54),H/2-72,54,144);ctx.fillStyle="#d8efdf";ctx.beginPath();ctx.arc(x+sign*105,H/2,2.8,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#cfe6d8";ctx.lineWidth=2.5;ctx.strokeRect(Math.min(x,x-sign*22),H/2-42,22,84);ctx.lineWidth=.7;ctx.strokeStyle="#d6e8de55";for(let i=1;i<6;i++){ctx.beginPath();ctx.moveTo(x,H/2-42+i*14);ctx.lineTo(x-sign*22,H/2-42+i*14);ctx.stroke();}for(let i=1;i<3;i++){ctx.beginPath();ctx.moveTo(x-sign*i*7,H/2-42);ctx.lineTo(x-sign*i*7,H/2+42);ctx.stroke();}}
  }
  const [bx,by]=xy(model.ball),lift=model.ball.height||0;
  if(model.trail){const [sx,sy]=xy(model.trail);ctx.strokeStyle=model.trail.shot?"#ffffffb0":"#ffffff60";ctx.lineWidth=model.trail.shot?3:1.8;ctx.beginPath();ctx.moveTo(lerp(sx,bx,.63),lerp(sy,by,.63));ctx.lineTo(bx,by-lift);ctx.stroke();}
  if(model.goal){const dir=eventPath({},model.event).dir,gx=dir>0?G.right:G.left,depth=(G.right-G.left)/105*2.2,half=(G.bottom-G.top)/68*7.32/2;ctx.fillStyle="#ffe19b30";ctx.fillRect(dir>0?gx:gx-depth,H/2-half,depth,half*2);ctx.strokeStyle="#ffe19b";ctx.lineWidth=3;ctx.strokeRect(dir>0?gx:gx-depth,H/2-half,depth,half*2);}
  for(const p of model.players){const [x,y]=xy(p),c=model.colors[p.side];ctx.fillStyle="#071d1770";ctx.beginPath();ctx.ellipse(x+2,y+5,14,10,0,0,Math.PI*2);ctx.fill();if(p.active){if(model.goal){ctx.strokeStyle="#ffe19b70";ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,24+5*Math.sin(model.eventProgress*40),0,Math.PI*2);ctx.stroke();}ctx.strokeStyle="#ffec98";ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,20,0,Math.PI*2);ctx.stroke();}
   ctx.fillStyle=c;ctx.strokeStyle=p.own?"#ffffff":"#d8e1e8";ctx.lineWidth=p.own?2.6:1.9;ctx.beginPath();if(p.own||typeof ctx.roundRect!=="function")ctx.arc(x,y,14,0,Math.PI*2);else ctx.roundRect(x-13,y-13,26,26,5);ctx.fill();ctx.stroke();ctx.fillStyle=contrast(c);ctx.font="bold 13px Arial,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(String(p.number),x,y+.5);
   if(p.active){ctx.font="bold 12px Arial,sans-serif";const label=String(p.name).slice(0,18),width=Math.min(150,ctx.measureText(label).width+12);ctx.fillStyle="#142439de";ctx.fillRect(x-width/2,y+21,width,19);ctx.fillStyle="#fff";ctx.fillText(label,x,y+30);}
  }
  ctx.fillStyle="#071d1766";ctx.beginPath();ctx.ellipse(bx+2,by+4,6,4,0,0,Math.PI*2);ctx.fill();ctx.fillStyle="#fff";ctx.strokeStyle="#243449";ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(bx,by-lift,6,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle="#243449";ctx.beginPath();ctx.arc(bx,by-lift,2.1,0,Math.PI*2);ctx.fill();
  const phase=model.phase||"경기 진행";ctx.font="bold 12px Arial,sans-serif";ctx.textAlign="left";ctx.textBaseline="middle";const labelW=Math.min(230,ctx.measureText(phase).width+20);ctx.fillStyle="#142439df";ctx.fillRect(G.left+7,H-25,labelW,19);ctx.fillStyle="#f4f7f8";ctx.fillText(phase,G.left+17,H-15.5,labelW-16);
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
 function replayScene(s,event){
  if(!s||!event||!["goal","save","on-target","miss"].includes(event.type)||!s.fixture.report.timeline.includes(event))return null;
  const players=positions(s,event.side,event.minute,Math.max(0,event.minute-1));
  if(!players.some(p=>p.id===event.playerId)||event.assistId&&!players.some(p=>p.id===event.assistId))return null;
  if(event.keeperId&&!positions(s,other(event.side),event.minute,Math.max(0,event.minute-1)).some(p=>p.id===event.keeperId))return null;
  return createScene(s,event.minute,event);
 }
 function mount(canvas,onSelect){
  const ctx=canvas?.getContext?.("2d");if(!ctx)return null;canvas.width=W;canvas.height=H;const stadium=root.FORZAStadium2D?.createPainter(W,H,G);let raf=null,last=null,stopped=false,current=null;
  const reduce=()=>root.document?.documentElement?.dataset?.forzaReduceMotion==="true"||root.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches,now=()=>root.performance?.now?.()??Date.now(),request=fn=>root.requestAnimationFrame(fn),cancel=id=>root.cancelAnimationFrame(id);
  function render(s,model){current=model;last=s;draw(ctx,current,stadium);}
  function stop(){if(raf!==null){cancel(raf);raf=null;}}
  function play(s,events=[],speed=1,onEvent=()=>{}){
   stop();if(stopped)return 0;let prev=current;const scenes=(events.length?events:[null]).map(e=>{const scene=createScene(s,s.minute,e,prev);prev=sample(scene,1);return scene;});
   const durations=scenes.map(scene=>(scene.event?.restart==="penalty"?3900:scene.event?.type==="goal"?4400:scene.event?2400:scene.counter?1350:1150)/Math.max(1,speed)),total=durations.reduce((a,b)=>a+b,0),start=now(),notified=new Set();let index=-1;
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
   function show(q){current=sample(scene,q);draw(ctx,current,stadium);}
   if(reduce()||!root.requestAnimationFrame){show(scene.event.type==="goal"?.90:.84);onProgress(1,true);return 0;}
   function tick(ts){if(stopped)return;const t=clamp((ts-start)/duration,0,1),outcome=scene.outcomeAt;
    // Slow the approach to the shot and hold on the outcome instead of replaying kickoff.
    const q=t<.55?lerp(0,outcome-.12,t/.55):t<.82?lerp(outcome-.12,outcome,(t-.55)/.27):lerp(outcome,end,(t-.82)/.18);
    show(q);onProgress(t,t>=1);if(t>=1){raf=null;return;}raf=request(tick);}
   tick(start);return duration;
  }
  function select(e){if(!current||!last||!onSelect)return;const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;const x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height,own=last.ownHome?"home":"away",target=current.players.filter(p=>p.side===own).map(p=>({p,d:Math.hypot(x-xy(p)[0],y-xy(p)[1])})).sort((a,b)=>a.d-b.d)[0];if(target&&target.d<26)onSelect(target.p.id);}
  canvas.addEventListener("click",select);
  return {play,replay,show(s){stop();if(s.minute===0){render(s,kickoffFrame(s));return;}const scene=createScene(s,s.minute,null,current),sameRoster=current?.players.length===scene.stages[0].players.length&&scene.stages[0].players.every(p=>current.players.some(q=>q.id===p.id));render(s,sample(scene,current?.minute===s.minute&&sameRoster?0:1));},destroy(){stop();stopped=true;stadium?.destroy();canvas.removeEventListener("click",select);}};
 }
 root.FIFOSPitch={frame,kickoffFrame,spreadPlayers,mount,colors,eventPath,createScene,sample,replaySession,replayScene};
})(globalThis);

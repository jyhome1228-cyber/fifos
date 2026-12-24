"use strict";
// Deterministic fixed-step football. One authoritative ball, one decision loop per
// player. The viewer only interpolates samples; it cannot create a goal or pass.
(function(root){
 const W=105,H=68,DT=.10,STEPS=50,STRIDE=2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
 const rate=p=>1-Math.pow(1-clamp(p,0,1),DT/.20);
 const blank=()=>({passes:0,completedPasses:0,interceptions:0,tackles:0}),metrics=()=>({home:blank(),away:blank()}),count=(w,side,key)=>{if(w.metrics?.[side])w.metrics[side][key]++;};
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),other=s=>s==="home"?"away":"home",dir=(s,m)=>(s==="home"?1:-1)*(m>45?-1:1),depth=(p,d)=>d>0?p.x:W-p.x,fx=(x,d)=>d>0?x:W-x;
 const stat=(p,k)=>clamp(Number(p.stats?.[k]??p.overall??65),1,109);
 const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return(h>>>0)/4294967296};
 const goal=(d)=>({x:d>0?W:0,y:H/2});
 function roles(team,side,m,old,base,tactic,detail){
  const slots=root.FIFOSLineup.slots(team.formation||"4-3-3"),shape=root.FIFOSLineup.F[team.formation||"4-3-3"],d=dir(side,m),by=new Map(team.players.map(p=>[p.id,p]));
  return team.startingXI.map((id,i)=>{const p=by.get(id),slot=slots[i],prev=old?.find(q=>q.id===id)||old?.find(q=>q.side===side&&q.index===i),row=slot.row,n=shape[row].length,
   x=fx(row===0?4.5:22+(row-1)*52/Math.max(1,shape.length-2),d),lane=n===1?34:8+slot.index*52/(n-1),y=d>0?lane:H-lane;
   return {id,side,index:i,row,role:p.tacticalRole||"normal",position:slot.position,number:p.shirtNumber??i+1,name:p.nameKo||p.name,dir:d,ax:x,ay:y,x:prev?.x??x,y:prev?.y??y,vx:prev?.vx??0,vy:prev?.vy??0,
    pace:stat(p,"pace"),pass:row===0?stat(p,"kicking"):stat(p,"passing"),shoot:stat(p,"shooting"),dribble:stat(p,"dribbling"),def:stat(p,"defending"),physical:stat(p,"physical"),keeper:stat(p,"diving")*.28+stat(p,"handling")*.20+stat(p,"reflexes")*.32+stat(p,"positioning")*.20,
    fatigue:root.FIFOSFitness.value(base,id),tactic,detail,think:prev?.id===id?prev.think:hash(id)*.6,hold:prev?.id===id?prev.hold:0,shotCount:prev?.id===id?prev.shotCount||0:0,lastShot:prev?.id===id?prev.lastShot??-100:-100,tx:prev?.tx??x,ty:prev?.ty??y,active:true};
  });
 }
 function foot(p){const speed=Math.hypot(p.vx,p.vy);return {x:clamp(p.x+(speed>1?p.vx/speed:p.dir)*.75,.12,W-.12),y:clamp(p.y+(speed>1?p.vy/speed:0)*.75,.12,H-.12)}}
 function startWorld(players,side="home"){
  for(const p of players){p.x=fx(Math.min(49,depth({x:p.ax},p.dir)*.64+2),p.dir);p.y=p.ay;p.vx=p.vy=0;p.hold=0;}
  const taker=players.filter(p=>p.active&&p.side===side&&p.row>0).sort((a,b)=>distance(a,{x:W/2,y:H/2})-distance(b,{x:W/2,y:H/2}))[0];
  taker.x=W/2-taker.dir*.76;taker.y=H/2;taker.think=.35;
  return {players,ball:{x:W/2,y:H/2,z:0,vx:0,vy:0,vz:0,owner:taker.id,side,flight:null},restart:null,lastPass:null,phase:"킥오프",time:0};
 }
 function nearest(list,point){let best=null,bd=Infinity;for(const p of list){const d=distance(p,point);if(d<bd){bd=d;best=p;}}return best;}
 function capture(w,minute){const b=w.ball;return {minute,step:w.sampleStep||0,phase:w.phase,players:w.players.filter(p=>p.active).map(p=>({id:p.id,side:p.side,index:p.index,row:p.row,position:p.position,number:p.number,name:p.name,dir:p.dir,x:p.x/W,y:p.y/H,vx:p.vx/W,vy:p.vy/H,active:p.id===b.owner})),ball:{x:b.x/W,y:b.y/H,height:Math.max(0,b.z)*4,side:b.side,carrierId:b.owner||null},trail:b.flight?{x:b.flight.origin.x/W,y:b.flight.origin.y/H,shot:b.flight.kind==="shot"}:null,restart:w.restart?{kind:w.restart.kind,x:w.restart.point.x/W,y:w.restart.point.y/H}:null};}
 function restart(w,side,point,kind,delay=1.5){
  const b=w.ball;const taker=nearest(w.players.filter(p=>p.active&&p.side===side&&(kind==="goalkick"?p.row===0:p.row>0)),point);w.restart={side,point,kind,left:delay,takerId:taker?.id||null};w.lastPass=null;b.owner=null;b.flight=null;b.vx=b.vy=b.vz=0;w.phase=kind==="kickoff"?"킥오프 준비":kind==="throw"?"스로인 준비":kind==="corner"?"코너킥 준비":kind==="freekick"?"프리킥 준비":"골킥 준비";
 }
 function pickUp(w,p){const b=w.ball,old=b.flight;if(old?.kind==="pass"&&p.side===old.side&&p.id!==old.playerId){w.lastPass={from:old.playerId,to:p.id,side:p.side,time:w.time};count(w,p.side,"completedPasses");}else if(p.side!==b.side){if(old?.kind==="pass")count(w,p.side,"interceptions");w.lastPass=null;}
  b.owner=p.id;b.side=p.side;b.flight=null;b.vx=b.vy=b.vz=b.z=0;p.hold=0;p.think=.15+hash(p.id+"control")*.22;Object.assign(b,foot(p));}
 function kick(w,p,point,kind,rng,extra={}){
  const b=w.ball,origin=foot(p),dx=point.x-origin.x,dy=point.y-origin.y,d=Math.max(.01,Math.hypot(dx,dy)),speed=kind==="shot"?23+stat({overall:p.shoot},"shooting")*.10:clamp(10+d*.34,12,24);
  Object.assign(b,{...origin,z:.12,vx:dx/d*speed,vy:dy/d*speed,vz:kind==="shot"?2.8:extra.loft?4.4:.8,owner:null,side:p.side,flight:{kind,side:p.side,playerId:p.id,playerName:p.name,origin,point,age:0,dir:p.dir,...extra}});
  if(kind==="pass")count(w,p.side,"passes");p.think=.7;p.hold=0;w.phase=kind==="shot"?"슈팅":extra.loft?"측면 전환":depth(point,p.dir)-depth(p,p.dir)>10?"전진 패스":"패스 연결";
 }
 function passChoice(p,mates,opps,rng){
  let best=null,value=-Infinity;
  const d=p.dir,facing=depth(p,d),direct=p.detail.passing==="direct",short=p.detail.passing==="short";
  for(const q of mates){if(q.id===p.id)continue;const len=distance(p,q);if(len<4||len>(direct?51:short?27:40))continue;
   const lead=clamp(len/clamp(10+len*.34,12,24)*(q.row>=2?.76:.50),.15,1.45),point={x:clamp(q.x+q.vx*lead,1,W-1),y:clamp(q.y+q.vy*lead,1,H-1)},gain=depth(point,d)-facing;
   // Reject offside receiving positions in the opponent's half.
   const line=opps.map(o=>depth(o,d)).sort((a,b)=>b-a)[1]??W;
   if(depth(q,d)>W/2&&depth(q,d)>Math.max(line,facing)+.5)continue;
   let clearance=20,space=20;
   const dx=point.x-p.x,dy=point.y-p.y,l2=dx*dx+dy*dy;
   for(const o of opps){const u=clamp(((o.x-p.x)*dx+(o.y-p.y)*dy)/Math.max(1,l2),0,1),dist=Math.hypot(o.x-(p.x+u*dx),o.y-(p.y+u*dy));if(u>.12&&u<.98)clearance=Math.min(clearance,dist);space=Math.min(space,distance(o,point));}
   const risk=clearance<2?13:clearance<4?6:0;
   const score=(p.row===0?(q.row===1?8:-5):0)+gain*(direct?.38:short?.19:.28)+Math.min(space,14)*.78+Math.min(clearance,9)*.45-risk-Math.abs(len-(direct?25:short?12:19))*.21+(q.row===0?-9:0)+(q.pass-65)*.04+rng()*2.4;
   if(score>value){value=score;best={q,point,len,clearance,value};}
  }return best;
 }
 function steer(p,target,max,dt=DT){let dx=target.x-p.x,dy=target.y-p.y,dist=Math.hypot(dx,dy),speed=Math.min(max,dist*1.8),vx=dist>.01?dx/dist*speed:0,vy=dist>.01?dy/dist*speed:0;
  const dvx=vx-p.vx,dvy=vy-p.vy,a=Math.hypot(dvx,dvy),k=a>5.8*dt?5.8*dt/a:1;p.vx+=dvx*k;p.vy+=dvy*k;p.x=clamp(p.x+p.vx*dt,.65,W-.65);p.y=clamp(p.y+p.vy*dt,.65,H-.65);
 }
 function targetFor(p,w,owner,press,cover,chasers,minute){
  const b=w.ball,d=p.dir,own=b.side===p.side,bd=depth(b,d),row=p.row,base=depth({x:p.ax},d),attack=p.tactic==="attacking",defense=p.tactic==="defensive",width=p.detail.width==="wide"?1.13:p.detail.width==="narrow"?.82:1;
  if(w.restart){const r=w.restart;if(p.id===r.takerId)return{x:clamp(r.point.x-p.dir*.75,.65,W-.65),y:r.point.y};if(r.kind==="kickoff")return{x:fx(Math.min(49,base*.64+2),d),y:p.ay};}
  if(row===0){const dangerous=!own&&bd<22;return{x:fx(dangerous?clamp(bd*.24,2.3,8):p.role==="sweep"?8:4.5,d),y:clamp(34+(b.y-34)*(dangerous?.56:.13),26,42)}}
  if(owner===p){
   const target={x:fx(clamp(bd+12,5,96),d),y:lerp(p.y,34,.15)};
   const blocker=nearest(w.players.filter(q=>q.active&&q.side!==p.side),target);
   if(blocker&&distance(blocker,p)<9)target.y=clamp(p.y+(blocker.y>p.y?-8:8),3,H-3);
   return target;
  }
  if(!b.owner&&p===chasers[p.side]&&!w.restart){const f=b.flight;if(f?.kind==="pass"&&f.side===p.side&&f.receiver===p.id&&f.age<(f.travelTime??1.5)+.25&&((f.point.x-b.x)*b.vx+(f.point.y-b.y)*b.vy)>0)return f.point;return{x:clamp(b.x+b.vx*.20,.8,W-.8),y:clamp(b.y+b.vy*.20,.8,H-.8)};}
  if(!w.restart&&!own&&p===press){return{x:clamp(b.x+(owner?.vx||0)*.20,.8,W-.8),y:clamp(b.y+(owner?.vy||0)*.20,.8,H-.8)};}
  if(!w.restart&&!own&&p===cover){return{x:clamp(b.x-d*5,2,W-2),y:clamp(lerp(b.y,34,.35)+(p.ay>34?5:-5),3,H-3)};}
  const line=p.detail.line==="high"?6:p.detail.line==="deep"?-6:0,shift=clamp((bd-50)*(own?(row===1?.40:.65):(row===1?.34:.54)),-19,19);
  let tx=base+shift+line+(attack?4:defense?-4:0),ty=34+(p.ay-34)*width+(b.y-34)*(own?.10:.23);
  if(own){
   if(row>=3||p.role==="overlap"||p.role==="box"){
    const wave=Math.sin(w.time*(.36+hash(p.id)*.19)+hash(p.id+"run")*6.28),open=owner&&depth(owner,d)>36&&depth(owner,d)<83;
    if(open&&wave>-.1)tx=Math.max(tx,Math.min(91,bd+7+wave*8+(p.role==="overlap"?4:0)));
    if(p.role==="inside"||p.position==="ST")ty=lerp(ty,34,.22);
    const offside=w.players.filter(q=>q.active&&q.side!==p.side).map(q=>depth(q,d)).sort((a,b)=>b-a)[1]??W;
    tx=Math.min(tx,Math.max(bd+1,offside-1));
   }
   if(row===2&&owner){tx=lerp(tx,bd+(p.position==="CDM"?-12:5),.32);ty=lerp(ty,b.y+(p.ay>34?10:-10),.19);}
  }else if(row===1){tx=Math.min(tx,Math.max(14,bd-7));ty=lerp(ty,34,.10);}
  // Each player's reaction cadence and lane vary independently, not with a team tween.
  ty+=Math.sin(w.time*.31+hash(p.id+"lane")*6.28)*2.1;
  return {x:fx(clamp(tx,6,98),d),y:clamp(ty,3,H-3)};
 }
 function separate(players){for(let i=0;i<players.length;i++)for(let j=i+1;j<players.length;j++){const a=players[i],b=players[j];let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>=2.15)continue;if(d<.001){dx=.01;dy=.01;d=.014;}const n=(2.15-d)*.48,ux=dx/d*n,uy=dy/d*n;a.x=clamp(a.x-ux,.65,W-.65);a.y=clamp(a.y-uy,.65,H-.65);b.x=clamp(b.x+ux,.65,W-.65);b.y=clamp(b.y+uy,.65,H-.65);}}
 function resolveShot(w,flight,type,keeper,minute,events,substep,point){
  const e={minute,side:flight.side,type,playerId:flight.playerId,playerName:flight.playerName,keeperId:keeper?.id||flight.keeperId,xg:flight.xg,assistId:type==="goal"?flight.assistId||null:null,origin:{x:flight.origin.x/W,y:flight.origin.y/H},end:{x:point.x/W,y:point.y/H},at:substep/STEPS};
  if(flight.penalty){e.restart="penalty";e.decisionId=flight.decisionId;e.offenderId=flight.offenderId;}
  if(type==="miss"&&point.x>0&&point.x<W&&point.y>0&&point.y<H)e.blocked=true;events.push(e);w.phase=type==="goal"?"GOAL!":type==="save"?"골키퍼 선방":"슈팅 종료";
 }
 function step(w,minute,index,rng,events){
  w.time+=DT;const b=w.ball,players=w.players.filter(p=>p.active),sides={home:players.filter(p=>p.side==="home"),away:players.filter(p=>p.side==="away")};
  let owner=players.find(p=>p.id===b.owner);if(b.owner&&!owner)b.owner=null;
  const chasers={};for(const side of ["home","away"]){const list=sides[side].filter(p=>p.row>0),f=b.flight,receiver=f?.kind==="pass"&&f.age<(f.travelTime??1.5)+.25?list.find(p=>p.id===f.receiver):null;chasers[side]=receiver||nearest(list,b);}
  const defend=other(b.side),defenders=sides[defend].filter(p=>p.row>0).sort((a,q)=>distance(a,b)-distance(q,b)),press=defenders[0],cover=defenders[1];
  for(const p of players){p.think-=DT;const urgent=p===owner||p.id===w.restart?.takerId||!w.restart&&(p===press||p===chasers[p.side]&&!b.owner);
   if(p.think<=0||urgent){const target=targetFor(p,w,owner,press,p===cover&&p.detail.pressing!=="low"?cover:null,chasers,minute);p.tx=target.x;p.ty=target.y;if(!urgent)p.think=.25+hash(p.id+"think")*.26;}
   const max=(3.5+p.pace*.045)*(.78+.22*p.fatigue/100)*(owner===p?.81:urgent?1:.79);
   steer(p,{x:p.tx,y:p.ty},max);}
  separate(players);
  if(w.restart){
   const r=w.restart;r.left-=DT;
   if(r.left<=0){let taker=sides[r.side].find(p=>p.id===r.takerId);if(!taker){taker=nearest(sides[r.side].filter(p=>r.kind==="goalkick"?p.row===0:p.row>0),r.point)||sides[r.side][0];r.takerId=taker?.id||null;}
    if(taker){if(distance(taker,r.point)>1.8)return;Object.assign(b,r.point,{z:0});pickUp(w,taker);w.phase=r.kind==="kickoff"?"킥오프":"경기 재개";}w.restart=null;}
   return;
  }
  if(owner){
   Object.assign(b,foot(owner));b.z=0;owner.hold+=DT;
   const opp=sides[other(owner.side)],mates=sides[owner.side],threat=nearest(opp,owner),pressure=threat?distance(threat,owner):20,d=owner.dir,distToGoal=distance(owner,goal(d)),shotDist=depth(owner,d);
   if(threat&&pressure<2.5&&threat.row!==0&&owner.hold>.26&&rng()<rate(clamp(.13+(threat.def-owner.dribble)*.004+(threat.physical-owner.physical)*.002,.055,.29))){count(w,threat.side,"tackles");pickUp(w,threat);w.phase="볼 탈취 · 역습";return;}
   const chanceToShoot=owner.row>0&&shotDist>73&&distToGoal<34&&Math.abs(owner.y-34)<24;
   const cooldown=3.5+Math.min(5,owner.shotCount*.38), shooting=chanceToShoot&&owner.hold>.36&&(w.time-owner.lastShot>cooldown||distToGoal<11)&&(distToGoal<17||pressure<4||owner.hold>1.25||rng()<rate(.15));
   if(shooting){const keeper=opp.find(p=>p.row===0),xg=clamp((.027+.29*Math.exp(-distToGoal/13))*(.80+owner.shoot/125)*(pressure<3?.70:1)*(1-Math.abs(owner.y-34)/70),.025,.58),
    aim=34+(rng()>.5?1:-1)*(1.2+rng()*2.25),error=(rng()+rng()-1)*(8.5+(85-owner.shoot)*.13+distToGoal*.14+(pressure<3?2.8:0)),point={x:d>0?W+1: -1,y:aim+error};
    owner.shotCount++;owner.lastShot=w.time;kick(w,owner,point,"shot",rng,{xg,keeperId:keeper?.id,assistId:w.lastPass?.to===owner.id&&w.time-w.lastPass.time<6?w.lastPass.from:null});w.lastPass=null;return;}
   const tempo=owner.detail.tempo==="fast"?.58:owner.detail.tempo==="slow"?1.42:.93;
   if(owner.hold>tempo&&(pressure<7||owner.hold>tempo+1.2||owner.row===0||rng()<rate(.28))){
    const choice=passChoice(owner,mates,opp,rng);
    if(choice&&(choice.value>0||pressure<4||owner.row===0||owner.hold>2.8)){
     // Accuracy changes the angle of the pass, not an arbitrary fixed x/y
     // offset. Tight pressure and longer passes are harder to execute.
     const dx=choice.point.x-owner.x,dy=choice.point.y-owner.y,len=Math.max(1,Math.hypot(dx,dy)),err=(rng()+rng()-1)*(.45+(99-Math.min(99,owner.pass))*.085+choice.len*.044+(pressure<3?1.6:pressure<6?.7:0)),point={x:choice.point.x-dy/len*err,y:choice.point.y+dx/len*err};
     kick(w,owner,point,"pass",rng,{receiver:choice.q.id,travelTime:len/clamp(10+len*.34,12,24),loft:choice.len>29&&choice.clearance<5});return;}
   }if(owner.hold>.48&&w.phase!=="킥오프")w.phase=owner.row===0?"골키퍼 볼 소유":"볼 운반";return;
  }
  const f=b.flight,old={x:b.x,y:b.y,z:b.z};b.x+=b.vx*DT;b.y+=b.vy*DT;b.z=Math.max(0,b.z+b.vz*DT-4.9*DT*DT);b.vz=b.z>0?b.vz-9.8*DT:0;
  const friction=Math.pow(b.z>0?.992:.977,DT/.20);b.vx*=friction;b.vy*=friction;if(f)f.age+=DT;
  // Segment/point intersection prevents tunnelling at high ball speed.
  const dx=b.x-old.x,dy=b.y-old.y,l2=dx*dx+dy*dy;
  let intercept=null,interceptT=2,edgeT=1;
  if(b.x<0||b.x>W)edgeT=Math.min(edgeT,clamp(((b.x<0?0:W)-old.x)/(dx||1),0,1));
  if(b.y<0||b.y>H)edgeT=Math.min(edgeT,clamp(((b.y<0?0:H)-old.y)/(dy||1),0,1));
  if(f?.age>.12||!f)for(const p of players){if(f?.playerId===p.id&&f.age<.65)continue;const u=clamp(((p.x-old.x)*dx+(p.y-old.y)*dy)/Math.max(.001,l2),0,1),px=old.x+u*dx,py=old.y+u*dy,height=lerp(old.z,b.z,u),dist=Math.hypot(p.x-px,p.y-py),keeper=p.row===0&&depth(p,p.dir)<17;
   const radius=keeper?2.7+p.keeper*.016:f?.kind==="shot"?1.05:f?.kind==="pass"?(p.side===f.side?(p.id===f.receiver?1.06:0.88)+p.dribble*.006:1.23+p.def*.008):1.35+p.def*.005;
   if(dist>radius||height>(keeper?2.7:1.15)||u>=interceptT||u>edgeT)continue;
   if(f?.kind==="shot"){if(p.side===f.side||f.attempted?.includes(p.id))continue;(f.attempted??=[]).push(p.id);
    if(!keeper&&rng()>.43||keeper&&rng()>clamp(.70+p.keeper*.0035-dist*.045,.32,.94))continue;}
   intercept=p;interceptT=u;}
  if(intercept){b.x=old.x+dx*interceptT;b.y=old.y+dy*interceptT;
   if(f?.kind==="shot"){const keeper=sides[other(f.side)].find(p=>p.row===0);resolveShot(w,f,intercept.row===0?"save":"miss",keeper,minute,events,index,b);}
   pickUp(w,intercept);w.phase=f?.kind==="shot"?(intercept.row===0?"골키퍼 선방":"슈팅 차단"):f?.side!==intercept.side?"패스 차단":"패스 연결";return;}
  if(b.x<0||b.x>W||b.y<0||b.y>H){
   const crossedX=b.x<0||b.x>W,edge=b.x<0?0:W,xT=crossedX?clamp((edge-old.x)/(dx||1),0,1):Infinity,
    yT=b.y<0||b.y>H?clamp(((b.y<0?0:H)-old.y)/(dy||1),0,1):Infinity,overGoal=xT<=yT,u=Math.min(xT,yT),atY=lerp(old.y,b.y,u),atZ=lerp(old.z,b.z,u),
    scoring=overGoal&&atY>30.34&&atY<37.66&&atZ<2.44,attacker=overGoal?(dir("home",minute)>0)===(edge===W)?"home":"away":null;
   b.x=lerp(old.x,b.x,u);b.y=atY;b.z=atZ;
   if(f?.kind==="shot"){const keeper=sides[other(f.side)].find(p=>p.row===0),type=scoring&&attacker===f.side?"goal":"miss";resolveShot(w,f,type,keeper,minute,events,index-1+u,{x:overGoal?edge:b.x,y:atY});if(type==="goal"){restart(w,other(f.side),{x:W/2,y:34},"kickoff",2.3);return;}}
   // b.y has already been clipped to the crossed line. Use that line, not
   // a negative-coordinate test which always fails after clipping.
   if(!overGoal)restart(w,other(b.side),{x:clamp(b.x,2,W-2),y:atY<H/2?1:H-1},"throw",.75);
   else if(b.side===attacker)restart(w,other(attacker),{x:edge===0?4:W-4,y:34},"goalkick",1.1);
   else restart(w,attacker,{x:edge===0?1:W-1,y:atY<34?1:H-1},"corner",1.1);
   return;
  }
  if(f?.kind==="shot"&&(f.age>3||Math.hypot(b.vx,b.vy)<2)){resolveShot(w,f,"miss",sides[other(f.side)].find(p=>p.row===0),minute,events,index,b);b.flight=null;}
  if(f?.kind==="pass"&&(f.age>4.4||Math.hypot(b.vx,b.vy)<1.25)){b.flight=null;w.phase="루즈볼";}
  if(!b.flight&&Math.hypot(b.vx,b.vy)<1){const p=nearest(players,b);if(p&&distance(p,b)<2)pickUp(w,p);}
 }
 function run(home,away,opts){
  const {afterMinute:after=0,endMinute:end=90,seed,homeFitness,awayFitness,homeTactic,awayTactic,homeDetails,awayDetails,incidents,penalties=[],previous,captureFrames=false}=opts;
  const players=[...roles(home,"home",after+1,previous?.players,homeFitness,homeTactic,homeDetails),...roles(away,"away",after+1,previous?.players,awayFitness,awayTactic,awayDetails)];
  let w=previous?{...previous,players,ball:{...previous.ball,flight:previous.ball.flight?{...previous.ball.flight}:null},restart:previous.restart?{...previous.restart}:null}:startWorld(players),timeline=[],possessions=[],frames=[],teamMetrics=[];
  const removed=new Map(incidents.filter(e=>e.type==="injury"||e.type==="red").map(e=>[e.playerId,e.minute]));
  for(let minute=after+1;minute<=end;minute++){
   const rng=root.FIFOSMatch.rng(seed+"|spatial|"+minute),samples=[],events=[],pk=penalties.find(e=>e.minute===minute);
   for(const p of players){p.active=!(removed.get(p.id)<minute);p.fatigue=clamp(p.fatigue-.20,35,100);}
   if(minute===46){for(const p of players){const nextDir=dir(p.side,minute);if(p.dir!==nextDir){p.dir=nextDir;p.ax=W-p.ax;p.ay=H-p.ay;}}const time=w.time;w=startWorld(players,"away");w.time=time;}
   if(pk){const p=players.find(p=>p.id===pk.playerId&&p.active),g=players.find(p=>p.side===other(pk.side)&&p.row===0);if(p&&g){p.x=fx(94,p.dir)-p.dir*.75;p.y=34;g.x=fx(103,p.dir);g.y=34;w.restart=null;pickUp(w,p);const xg=pk.xg,point={x:p.dir>0?W+1:-1,y:34+(rng()-.5)*8};kick(w,p,point,"shot",rng,{xg,keeperId:g.id,penalty:true,decisionId:pk.decisionId,offenderId:pk.offenderId});}}
   w.metrics=metrics();w.sampleStep=0;
   if(captureFrames)samples.push(capture(w,minute));let homeTicks=0;
   for(let i=1;i<=STEPS;i++){step(w,minute,i,rng,events);w.sampleStep=i;if(w.ball.side==="home")homeTicks++;if(captureFrames&&(i%STRIDE===0||i===STEPS))samples.push(capture(w,minute));}
   possessions.push(Math.round(homeTicks/STEPS*100));teamMetrics.push(w.metrics);timeline.push(...events);if(captureFrames)frames.push(samples);
  }
  return {timeline,possessions,teamMetrics,frames,world:w};
 }
 root.FIFOSSpatial={run,DT,STEPS,STRIDE,W,H};
})(globalThis);

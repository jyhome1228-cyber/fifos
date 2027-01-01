"use strict";
(function(root){
 // Coordinates in the choreography are metres. The simulation stays on the
 // first restart sample until the official releases the kicker.
 const W=105,H=68,clamp=t=>Math.max(0,Math.min(1,t)),mix=(a,b,t)=>a+(b-a)*t;
 const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
 const turn=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*ease(t);
 const metres=p=>({x:p.x*W,y:p.y*H});
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const angle=(a,b,fallback)=>dist(a,b)<.01?fallback:Math.atan2(b.x-a.x,b.y-a.y);
 const offset=(p,yaw,d)=>({x:p.x+d*Math.sin(yaw),y:p.y+d*Math.cos(yaw)});
 const labels={approach:"페널티킥 선언",pickup:"공을 집는 중",carry:"페널티 마크로 이동",place:"공 배치",retreat:"도움닫기 준비",wait:"주심 신호 대기",signal:"주심 휘슬"};
 function locate(s,event){
  if(!s.frames||event.type!=="penalty")return null;
  // A whistle can precede the restart in the next packet, even in added time.
  for(let minute=event.minute;minute<=event.minute+1;minute++){
   const frames=s.frames[minute-1],steps=frames?.at(-1)?.step;
   if(!steps||minute===46&&event.minute===45)break;
   for(const frame of frames){
    const progress=frame.step/steps;
    if(minute===event.minute&&progress+1e-7<event.at)continue;
    if(frame.restart?.kind==="penalty"&&frame.restart.takerId===event.playerId)
     return {event,minute,progress,steps};
   }
  }
  return null;
 }
 // Short acceleration and braking ramps with an even stride in between.
 function walk(p,a,b,t,ms){
  const r=.21,d=Math.min(t,1-t),u=d<r?d*d/(2*r):d-r/2;
  const f=t<.5?u/(1-r):1-u/(1-r),v=Math.min(1,d/r)*1000/(ms*(1-r));
  p.x=mix(a.x,b.x,f)/W;p.y=mix(a.y,b.y,f)/H;
  p.vx=(b.x-a.x)*v/W;p.vy=(b.y-a.y)*v/H;
 }
 function create(s,pending){
  const {event,minute,progress,steps}=pending;
  const frame=q=>root.FIFOSPitch.spatialFrame(s,minute,q);
  const prior=progress>0?frame(progress-.01/steps):root.FIFOSPitch.spatialFrame(s,minute-1,1);
  const end=frame(Math.min(1,progress+.00001/steps));
  const takerId=event.playerId,runner=end.players.find(p=>p.id===takerId);
  const prev=new Map(prior.players.map(p=>[p.id,p]));
  if(!runner||!prev.has(takerId)||end.restart?.kind!=="penalty")return null;
  const spot=metres(end.ball),dir=spot.x>W/2?1:-1,forward=dir*Math.PI/2;
  const ball=metres(prior.ball),back=metres(runner),start=metres(prev.get(takerId));
  const pickupYaw=angle(start,ball,forward),pickup=offset(ball,pickupYaw,-.54);
  // In a wide shot the designated taker may still be at halfway. Join
  // his final strides at the foul, keeping the ball where play stopped.
  const approach=dist(start,pickup)>7?offset(pickup,pickupYaw,-7):start;
  const place=offset(spot,forward,-.54),carryYaw=angle(pickup,place,forward);
  // Read the actual strike, including a release between recorded frames.
  // Preserve its timestamp when the restart spans two simulation packets.
  let kickAt=null;
  for(let m=minute;m<=minute+1&&kickAt===null;m++){
   if(m===46&&minute===45)break;
   for(const f of s.frames[m-1]||[]){
    const r=f.release;
    if(r?.restart!=="penalty"||r.playerId!==takerId)continue;
    const sec=((m===minute?0:steps)+f.step-progress*steps)*.1-r.age;
    if(sec>.1&&sec<5){kickAt=sec;break;}
   }
  }
  const timings={approach:Math.max(660,dist(approach,pickup)*200),pickup:1080,
   carry:Math.max(920,dist(pickup,place)*320),place:1340,retreat:1610,wait:650,signal:740};
  const durationMs=Object.values(timings).reduce((n,v)=>n+v,0);
  const ref={x:spot.x-dir*2.6,y:spot.y-5.6};
  const refStart=prior.official?metres(prior.official):{...ref};
  const protest=end.protest;
  if(!protest&&dist(refStart,ref)>10)Object.assign(refStart,offset(ref,angle(ref,refStart,-forward),10));
  // Clear the area while the ball is collected. Separate the two opponents
  // at the foul even if their recorded positions were almost identical.
  const moves=new Map(),line=[];
  for(const p of end.players){
   if(p.id===takerId)continue;
   const a=metres(prev.get(p.id)||p),b=metres(p);
   if(p.row&&dir*(b.x-spot.x)>-9.5&&Math.abs(b.y-34)<21){
    b.x=spot.x-dir*9.6;
    while(line.some(q=>dist(q,b)<1.55))b.x-=dir*1.6;
    line.push(b);
   }
   if(!p.row&&p.side!==runner.side){
    b.x=spot.x+dir*10.87;b.y=34;
   }
   moves.set(p.id,{a,b,ms:Math.min(durationMs-1350,Math.max(650,dist(a,b)*215))});
  }
  const scene={...pending,takerId,dir,forward,spot,ball,approach,pickup,pickupYaw,carryYaw,place,back,
   ref,refStart,moves,end,kickAt,timings,durationMs,elapsedMs:0};
  // The simulation clock stops during collection. Continue the same players'
  // approaches on scene time, then let them jog back outside the area.
  if(protest){
   const exit=angle(refStart,ref,forward);
   let arrival=960,firstYaw;
   for(const [i,id] of protest.ids.entries()){
    const m=moves.get(id);
    if(!m)continue;
    // Leave a lane for the referee's walk to the penalty mark.
    const delta=angle(refStart,m.a,forward)-exit;
    let yaw=Math.atan2(Math.sin(delta),Math.cos(delta));
    if(Math.abs(yaw)<1.52)yaw=yaw<0?-1.52:1.52;
    if(i&&Math.cos(yaw-firstYaw)>.56)yaw=firstYaw+(firstYaw<0?-1:1);
    firstYaw=yaw;
    m.stop=offset(refStart,exit+yaw,1.75+.38*i);
    m.arrive=Math.max(720,dist(m.a,m.stop)*200);
    arrival=Math.max(arrival,Math.min(1850,m.arrive));
   }
   scene.depart=arrival+350;
   scene.refMs=Math.max(1950,Math.min(durationMs-scene.depart-700,dist(refStart,ref)*203));
   const u=clamp(protest.age/protest.duration),duration=(scene.depart+180)/1000/Math.max(.25,1-u);
   scene.protest={...protest,age:duration*u,duration};
   for(const id of protest.ids){
    const m=moves.get(id);
    if(!m?.stop)continue;
    // A distant runner may not have time to get all the way to the referee.
    const t=clamp(arrival/m.arrive);
    m.stop={x:mix(m.a.x,m.stop.x,t),y:mix(m.a.y,m.stop.y,t)};
    m.arrive=Math.min(arrival,m.arrive);
    m.ms=Math.min(durationMs-scene.depart-850,Math.max(680,dist(m.stop,m.b)*225));
   }
  }
  advance(scene,0);
  return scene;
 }
 function advance(scene,dt){
  scene.elapsedMs=Math.min(scene.durationMs,scene.elapsedMs+dt);
  let left=scene.elapsedMs;
  for(const phase in scene.timings){
   const ms=scene.timings[phase];
   if(left<ms||phase==="signal"){
    scene.phase=phase;scene.phaseT=clamp(left/ms);scene.label=labels[phase];break;
   }
   left-=ms;
  }
  return scene.elapsedMs>=scene.durationMs;
 }
 function playersAtRestart(scene){
  return scene.end.players.map(p=>({...p,active:p.id===scene.takerId}));
 }
 // Only the live 3D view consumes a frame synchronously and retains its
 // last sample for redraws. Alternate two private rosters so that sampling
 // the next pose never writes into that previous frame. Public samples
 // and replays must remain independently writable.
 function createSampler(scene){
  const buffers=[playersAtRestart(scene),playersAtRestart(scene)];
  let next=0;
  return ()=>{const players=buffers[next];next=1-next;return sample(scene,players);};
 }
 function sample(scene,players=playersAtRestart(scene)){
  const {end,takerId,dir,forward,spot,approach,pickup,pickupYaw,carryYaw,place,back,ref,refStart,
   phase,phaseT:t,elapsedMs:ms,timings}=scene;
  const official={spotX:spot.x/W,point:0,whistle:0};
  const travel=ms-(scene.depart||0),refMs=scene.refMs||3000;
  walk(official,refStart,ref,clamp(travel/refMs),refMs);
  let keeper,taker;
  for(const q of players){
   // walk writes x/y and both velocities from the absolute scene time
   // even for a keeper who has already reached the line.
   if(q.id===takerId){taker=q;continue;}
   if(!keeper&&!q.row&&q.side!==scene.event.side)keeper=q;
   const move=scene.moves.get(q.id);
   if(move?.stop&&travel<0)walk(q,move.a,move.stop,clamp(ms/move.arrive),move.arrive);
   else if(move)walk(q,move.stop||move.a,move.b,clamp((move.stop?travel:ms)/move.ms),move.ms);
  }
  if(keeper){
   const ready=clamp((ms-timings.approach-timings.pickup-timings.carry)/1350);
   const rhythm=(ms-scene.durationMs)*.0047;
   keeper.y+=.19*ready*Math.sin(rhythm)/H;
   keeper.vy+=.89*ready*Math.cos(rhythm)/H;
  }
  let yaw=forward,crouch=0,hold=0,grip=0;
  const ball={...end.ball,carrierId:null,visibility:1,height:0};
  if(phase==="approach"||phase==="pickup"){
   walk(taker,approach,pickup,phase==="approach"?t:1,timings.approach);
   yaw=pickupYaw;
   if(phase==="pickup"){
    hold=ease((t-.44)/.46);grip=ease(t/.39);crouch=ease(t/.41)-hold;
    yaw=turn(yaw,carryYaw,(t-.77)/.42);
   }
   ball.x=scene.ball.x/W;ball.y=scene.ball.y/H;
  }else if(phase==="carry"){
   walk(taker,pickup,place,t,timings.carry);
   yaw=turn(pickupYaw,carryYaw,(.23+t*.98)/.42);
   yaw=turn(yaw,forward,(t-.68)/.32);
   hold=grip=1;
  }else{
   walk(taker,place,back,phase==="place"?0:phase==="retreat"?t:1,timings.retreat);
   // Turn slightly towards the keeper as the final backward step settles.
   yaw=turn(forward,angle(back,spot,forward),phase==="place"?0:phase==="retreat"?t:1);
   if(phase==="place"){
    hold=1-ease(t/.47);grip=1-ease((t-.63)/.24);crouch=1-hold-ease((t-.67)/.33);
   }else if(phase==="wait"){
    official.whistle=ease((t-.42)/.58);
   }else if(phase==="signal"){
    official.point=ease((t-.12)/.35);official.whistle=1-ease((t-.43)/.42);
   }
  }
  if(phase==="retreat"){
   // Three backwards steps with a small outside arc, always facing goal.
   const arc=Math.sin(Math.PI*t);
   taker.y+=dir*.29*arc*arc/H;
   taker.vy+=dir*.29*Math.PI*Math.sin(2*Math.PI*t)*1000/timings.retreat/H;
  }
  if(hold){
   const b=offset(metres(taker),yaw,.54-.12*hold);
   ball.x=b.x/W;ball.y=b.y/H;ball.height=4*1.03*hold;
  }
  const penalty={takerId,dir,phase,phaseT:t,elapsed:ms/1000,staging:true,yaw,crouch,hold,grip,
   spotX:spot.x/W,spotY:spot.y/H,x:taker.x,y:taker.y,refX:official.x,refY:official.y};
  const cue=scene.protest,age=cue&&cue.age+ms/1000;
  const protest=cue&&age<cue.duration?{...cue,age}:null;
  return {...end,players,official,ball,penalty,protest,phase:scene.label,challenge:null,contact:null,release:null,trail:null};
 }
 function run(scene,model,progress,stepsNow){
  // Resume the real run-up, foot contact and ball flight. The referee
  // lowers the pointing arm while the outfield players stay outside.
  const {takerId,dir,spot,ref,minute,steps}=scene;
  const sec=((model.minute===minute?progress-scene.progress:1-scene.progress)*steps+
   (model.minute===minute?0:progress*stepsNow))*.1;
  const p=model.players.find(p=>p.id===takerId);
  if(!p||sec<0||sec>6||model.minute>minute+1)return model;
  if(scene.protest&&model.protest?.time===scene.protest.time)model.protest=null;
  const shot=scene.resultClock!=null||(model.release?.restart==="penalty"?model.release.age>=-1e-6:model.trail?.shot);
  // Hold the same formation at the goal line. Blend out after a live save
  // so the referee and markers do not snap back on the catch frame.
  const after=scene.after||0,recover=ease(after/2.2),base=model.official;
  const age=scene.kickAt==null?(shot?0:-1):sec-scene.kickAt;
  if(scene.kickAt!=null&&age<.26&&!after){
   const span=Math.min(1.12,scene.kickAt),u=clamp(1+age/span);
   const f=u*u*(1.54-.54*u),df=(3.08*u-1.62*u*u)/span;
   const toX=spot.x-dir*.61,toY=spot.y-dir*.13;
   const blend=ease(age/.26);
   p.x=mix(mix(scene.back.x,toX,f)/W,p.x,blend);
   p.y=mix((mix(scene.back.y,toY,f)+dir*.17*Math.sin(Math.PI*f))/H,p.y,blend);
   p.vx=mix((toX-scene.back.x)*df/W,p.vx,blend);
   p.vy=mix((toY-scene.back.y+dir*.17*Math.PI*Math.cos(Math.PI*f))*df/H,p.vy,blend);
  }
  const o=model.official={x:mix(ref.x/W,base?.x??ref.x/W,recover),y:mix(ref.y/H,base?.y??ref.y/H,recover),
   vx:(base?.vx||0)*recover,vy:(base?.vy||0)*recover,point:1-ease(sec/.36),spotX:spot.x/W};
  for(const q of model.players){
   const m=scene.moves.get(q.id);
   if(!m||q.id===model.ball.carrierId||q.id===model.release?.playerId)continue;
   if(!q.row){
    if(q.side!==scene.event.side){
     const plant=ease((age+.04)/.25);
     q.x=mix(m.b.x/W,q.x,plant);
     q.y=mix((34+.13*Math.sin(sec*5)*(1-ease((age+.32)/.31)))/H,q.y,plant);
     q.vx*=plant;q.vy*=plant;
    }
    continue;
   }
   // Runners enter on contact. Join the live second-ball race before
   // the next touch rather than pinning everyone to the arc after a save.
   const f=ease(Math.max(0,age)/.82);
   q.x=mix(m.b.x/W,q.x,f);q.y=mix(m.b.y/H,q.y,f);q.vx*=f;q.vy*=f;
  }
  // Hold the goalmouth through the first deflection, then follow play.
  if(after&&(!scene.parried||after>.46))return model;
  model.penalty={takerId,dir,phase:shot?"shot":"run",phaseT:shot?1:clamp((dist(scene.back,spot)-dist(metres(p),spot))/(dist(scene.back,spot)-.8)),
   elapsed:scene.durationMs/1000+sec,spotX:spot.x/W,spotY:spot.y/H,x:p.x,y:p.y,refX:o.x,refY:o.y};
  return model;
 }
 root.FIFOSPenalty={locate,create,advance,sample:scene=>sample(scene),createSampler,run};
})(globalThis);

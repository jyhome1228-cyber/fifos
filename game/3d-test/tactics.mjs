// Original FORZA ELEVEN role-based 4-3-3 decision layer.
// Coordinates in team space: +u attacks the opposite goal, +v is the right channel.
// Decisions run at 5 Hz; locomotion/ball integration stays at 20 Hz.
import {clamp,angleDelta,PLAYERS} from './motion.mjs';
import {effective,speedFactor} from './player-abilities.mjs';
import {presetFor} from './manager-tactics.mjs';
import {roleFor,roleType,isDefaultShape,isBackType,ROLE_INFO} from './lineup.mjs';
export const ROLES=['GK','LB','LCB','RCB','RB','LCM','DM','RCM','LW','ST','RW'];
export const teamOf=i=>i<0?-1:i<11?0:1,dir=t=>t===0?1:-1;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const mix=(a,b,k)=>a+(b-a)*k;
const along=(p,t)=>dir(t)*p.x;
const channel=(p,t)=>dir(t)*p.z;
const pos=(u,v,t,speedCap,purpose='shape')=>({x:dir(t)*clamp(u,-49.8,49.8),z:dir(t)*clamp(v,-30,30),speedCap,purpose,space:2.35});
const ballTeam=b=>b.owner>=0?teamOf(b.owner):b.mode==='pass'||b.mode==='shot'?teamOf(b.passFrom):-1;
export function createTactics(s){
 return {lastTick:-Infinity,lastTeam:ballTeam(s.ball),transitionAt:-100,previousTeam:-1,phase:['build','defend'],press:[-1,-1],cover:[-1,-1],coverUntil:[0,0],marks:Array(PLAYERS).fill(-1),pressUntil:[0,0],runs:[-1,-1],runUntil:[0,0],nextRunAt:[0,0],presets:[presetFor(s,0).id,presetFor(s,1).id],formationRevisions:[...(s.lineup?.revisions??[0,0])],shape:[],targets:[],replans:0,changes:0,transitions:[0,0],pressTime:[0,0],runTime:[0,0]};
}
function phaseFor(t,ownerTeam,ballU,elapsed,transition,b,preset){
 if(b.mode==='goal'||b.mode==='restart')return 'restart';
 if(ownerTeam<0)return 'contest';
 if(ownerTeam===t){
   if(transition&&elapsed<preset.counterWindow&&ballU>-22)return 'counter';
   return ballU<-17?'build':ballU>23?'final':'advance';
 }
 return transition&&elapsed<preset.counterpressWindow?'counterpress':'defend';
}
function nextPress(s,t,old,until,ball,preset){
 const bx=ball.x+clamp(ball.vx*.20,-3,3),bz=ball.z+clamp(ball.vz*.20,-3,3),u=dir(t)*bx;
 let best=-1,bestCost=Infinity,oldCost=Infinity;
 for(let i=t*11+1;i<t*11+11;i++){
   const p=s.players[i];if(p.dismissed)continue;const r=roleType(s,i),distance=Math.hypot(p.x-bx,p.z-bz);
   if(ball.mode!=='loose'&&distance>(u<-17?preset.deepPressRange:preset.pressRange))continue;
   // Keep centre backs protecting depth unless the ball threatens their third.
   const penalty=r==='centerback'?(u>-17?9.5:1.5):r==='fullback'&&u>3?4:r==='anchor'&&u>11?4.5:r==='striker'&&u<-22?7:0;
   const bearing=Math.atan2(bx-p.x,bz-p.z),turn=Math.abs(angleDelta(p.heading,bearing));
   const abilityCost=p.profile?distance*(1/speedFactor(p)-1)+(78-effective(p,'defending'))*.045:0;
   const cost=distance+penalty+turn*.8-Math.min(p.speed,5)*.18+abilityCost;
   if(i===old)oldCost=cost;
   if(cost<bestCost){bestCost=cost;best=i;}
 }
 // Commit to the press long enough for a readable approach; only switch for a clearly better arrival.
 if(old>=0&&s.time<until&&oldCost<bestCost+7)return old;
 if(old>=0&&oldCost<bestCost+2.8)return old;
 return best;
}
function chooseCover(s,t,press,ball,preset){
 if(press<0)return -1;
 const u=along(ball,t),v=channel(ball,t),target={x:dir(t)*(u-(preset.id==='balanced'?6.3:preset.coverDepth)),z:dir(t)*(v*.65)};
 let pick=-1,best=Infinity;
 for(let i=t*11+1;i<t*11+11;i++){
   if(s.players[i].dismissed||i===press||(isDefaultShape(s,t)?i>=t*11+8:['striker','wing','attackingMid'].includes(roleType(s,i))))continue;
   const p=s.players[i],r=roleType(s,i),score=dist(p,target)+(r==='centerback'&&u>-22?8:r==='anchor'?-3:0);
   if(score<best){best=score;pick=i;}
 }
 return pick;
}
function attackLine(s,t){
 const rival=(1-t)*11;const depth=s.players.slice(rival+1,rival+11).filter((p,j)=>!p.dismissed&&isBackType(roleType(s,rival+1+j))).map(p=>along(p,t)).sort((a,b)=>b-a);
 // Conservative depth cue; not offside adjudication. The ball can be ahead of the line.
 return clamp((depth[0]??40)-1.2,11,46);
}
function attacking(s,i,u,v,line,phase,preset){
 const t=teamOf(i),r=ROLES.indexOf(roleFor(s,i)),lane=[0,-1,-1,1,1,-1,0,1,-1,0,1][r];
 const ballSide=Math.abs(v)<3?1:Math.sign(v),near=lane===ballSide,front=phase==='counter'?4:0;
 const cb=clamp(u-32,-40,10),anchor=clamp(u-13,-30,24),attack=clamp(Math.max(u+9+front,9),8,Math.max(u+3,line));
 switch(r){
  case 0:return pos(clamp(u*.05-48,-50,-44),clamp(v*.10,-2.6,2.6),t,2.3,'keeper');
  case 2:case 3:return pos(cb,lane*9+clamp(v*.17,-5,5),t,4.1,'rest-defense');
  case 1:case 4:{
   // Only the ball-side fullback may advance aggressively; the far fullback tucks into rest defense.
   const canOverlap=preset.overlap&&near&&u>(preset.id==='attacking'?-20:-12)&&u<34;
   return pos(canOverlap?clamp(u+4+front,-20,36):clamp(u-15,-35,15),lane*(canOverlap?27:16)+clamp(v*.10,-2,2),t,canOverlap?5.6:4.2,canOverlap?'overlap':'rest-defense');
  }
  case 6:return pos(anchor,clamp(v*.36,-11,11),t,4.3,'anchor');
  case 5:case 7:return pos(clamp(u+(near?-3:5)+front,-23,35),lane*(near?10:13)+clamp(v*.35,-7,7),t,near?4.8:5.2,'support');
  case 8:case 10:return pos(clamp(attack+(near?0:3),8,46),lane*(u>25&&!near?13:24)+clamp(v*.07,-2,2),t,5.6,u>25&&!near?'far-post':'width');
  case 9:return pos(clamp(Math.max(u+12+front,attack+3),11,Math.max(u+3,line+1)),clamp(v*.22,-8,8),t,5.9,'depth');
 }
}
function defending(s,i,u,v,phase){
 const t=teamOf(i),r=ROLES.indexOf(roleFor(s,i)),lane=[0,-1,-1,1,1,-1,0,1,-1,0,1][r],shift=clamp(v*.38,-11,11);
 const line=clamp(u-16,-44,-8),middle=line+10,high=phase==='counterpress'?4:0;
 // Compact ball-side block with a back line, a screening midfielder and a higher outlet.
 switch(r){
  case 0:return pos(-49+clamp((-u-10)/18,0,2),clamp(v*.16,-2.8,2.8),t,2.3,'keeper');
  case 2:case 3:return pos(line,lane*7.5+shift*.6,t,5.0,'back-line');
  case 1:case 4:return pos(line+1.5,lane*17+shift*.70,t,5.1,'back-line');
  case 6:return pos(line+6.5,shift*.80,t,5.0,'screen');
  case 5:case 7:return pos(middle+2+high,lane*10+shift,t,5.1,'screen');
  case 8:case 10:return pos(middle+12+high,lane*15+shift*.8,t,5.2,'track');
  case 9:return pos(clamp(middle+21+high,-18,24),shift*.6,t,4.7,'outlet');
 }
}
// Contextual line positions for the additional formations, not just a label switch.
// Two holding mids in 4-2-3-1 and three centerbacks in 3-5-2 retain their own channels.
function alternateShape(s,i,u,v,line,phase,preset,hasBall){
 const t=teamOf(i),role=roleFor(s,i),{type,lane}=ROLE_INFO[role],near=lane===(Math.abs(v)<3?1:Math.sign(v)),front=phase==='counter'?4:0,shift=clamp(v*.34,-9,9);
 const back=clamp(u-16,-44,-8),mid=back+11,high=phase==='counterpress'?4:0;
 if(type==='keeper')return hasBall?pos(clamp(u*.05-48,-50,-44),clamp(v*.10,-2.6,2.6),t,2.3,'keeper'):pos(-49+clamp((-u-10)/18,0,2),clamp(v*.16,-2.8,2.8),t,2.3,'keeper');
 if(!hasBall){
   if(type==='centerback')return pos(back,lane*(s.lineup.formations[t]==='3-5-2'?11:7.5)+shift*.6,t,5,'back-line');
   if(type==='fullback'||type==='wingback')return pos(back+1.5,lane*(type==='wingback'?24:17)+shift*.65,t,5.2,'back-line');
   if(type==='anchor')return pos(back+6.5,lane*9+shift*.78,t,5,'screen');
   if(type==='midfield')return pos(mid+high,lane*10+shift,t,5.1,'screen');
   if(type==='wideMid'||type==='wing')return pos(mid+high+3,lane*20+shift*.65,t,5.2,'track');
   if(type==='attackingMid')return pos(mid+11+high,shift*.55,t,5.1,'screen');
   return pos(clamp(mid+21+high,-19,24),lane*9+shift*.5,t,4.9,'outlet');
 }
 const cb=clamp(u-32,-40,10),attack=clamp(Math.max(u+9+front,9),8,Math.max(u+3,line));
 if(type==='centerback')return pos(cb,lane*(s.lineup.formations[t]==='3-5-2'?13:9)+shift*.4,t,4.1,'rest-defense');
 if(type==='fullback'||type==='wingback'){
   const wb=type==='wingback',over=preset.overlap&&near&&u>-14&&u<34;
   return pos(over?clamp(u+(wb?8:4)+front,-18,38):clamp(u-(wb?7:15),-35,18),lane*(over||wb?27:16)+clamp(v*.10,-2,2),t,over?5.8:4.6,over?'overlap':wb?'width':'rest-defense');
 }
 if(type==='anchor')return pos(clamp(u-14,-31,21),lane*10+clamp(v*.24,-7,7),t,4.5,'anchor');
 if(type==='midfield')return pos(clamp(u+(near?-3:4)+front,-23,32),lane*12+clamp(v*.29,-7,7),t,5,'support');
 if(type==='attackingMid')return pos(clamp(u+7+front,-10,Math.max(u+2,line-2)),clamp(v*.23,-10,10),t,5.7,'support');
 if(type==='wideMid')return pos(clamp(u+3+front,-19,Math.max(u+1,line-1)),lane*24+clamp(v*.07,-2,2),t,5.5,'width');
 if(type==='wing')return pos(s.lineup.formations[t]==='4-2-3-1'?clamp(u+7+front,-10,Math.max(u+2,line-2)):clamp(attack+(near?0:3),8,46),lane*(u>25&&!near?13:24)+clamp(v*.07,-2,2),t,5.6,u>25&&!near?'far-post':'width');
 return pos(clamp(Math.max(u+12+front,attack+3),11,Math.max(u+3,line+1)),lane*10+clamp(v*.18,-5,5),t,5.9,'depth');
}
function applyPresetShape(s,g,i,t,u,line,attackingTeam,preset){
 if(preset.id==='balanced'||i%11===0)return g;
 const r=i%11,role=roleType(s,i),sg=dir(t);
 let depth=attackingTeam?preset.attackDepth:preset.backDepth;
 if(attackingTeam){
   // Rest defense remains behind the attack even in aggressive mentality.
   const factor=role==='centerback'?.58:role==='anchor'?.68:role==='fullback'?.85:role==='midfield'?1:role==='wing'?.7:.6;
   depth*=factor;
 }else depth*=role==='centerback'||role==='fullback'?1:role==='anchor'?.92:role==='midfield'?.75:.55;
 const width=attackingTeam?preset.attackWidth:preset.defenseWidth;
 let x=along(g,t)+depth;
 if(attackingTeam&&(isDefaultShape(s,t)?r>=8:['wing','striker','attackingMid','wideMid'].includes(role)))x=Math.min(x,Math.max(u+3,line+1));
 if(!attackingTeam&&(isDefaultShape(s,t)?r<=4:isBackType(role)))x=clamp(x,-46.5,preset.id==='attacking'?0:-8);
 const speed=g.speedCap+(preset.id==='attacking'?.25:-.30);
 return {...g,x:sg*clamp(x,-49.8,49.8),z:sg*clamp(channel(g,t)*width,-30,30),speedCap:clamp(speed,2.8,6.4)};
}
function markThreats(s,t,u,v,desired,press,cover,marks){
 const used=new Set();
 const defenders=isDefaultShape(s,t)?[2,3,1,4]:[...Array(11).keys()].filter(r=>isBackType(roleType(s,t*11+r))).sort((a,b)=>Number(roleType(s,t*11+b)==='centerback')-Number(roleType(s,t*11+a)==='centerback'));
 for(const r of defenders){
   const i=t*11+r,g=desired[i],prior=marks[i];marks[i]=-1;
   if(s.players[i].dismissed||i===press||i===cover||u>-11)continue;
   const gu=along(g,t),gv=channel(g,t),rival=(1-t)*11;
   let best=-1,bestScore=Infinity;
   for(let j=rival+1;j<rival+11;j++){
     if(s.players[j].dismissed||(isDefaultShape(s,1-t)?j<rival+5:isBackType(roleType(s,j)))||j===s.ball.owner||used.has(j))continue;
     const q=s.players[j],qu=along(q,t),qv=channel(q,t);
     if(qu>gu+10||qu<gu-10||Math.abs(qv-gv)>13)continue;
     const score=Math.abs(qv-gv)*1.22+Math.abs(qu-gu)*.55+(j===prior?-3.2:0);
     if(score<bestScore){bestScore=score;best=j;}
   }
   if(best>=0){
     const q=s.players[best],qu=along(q,t),qv=channel(q,t),weight=clamp((-u-11)/20,.25,.70);
     desired[i]=pos(clamp(mix(gu,qu-(s.players[i].profile?clamp(3.8-effective(s.players[i],'defending')*.014,2.4,3.8):2.8),weight),-44,-6),clamp(mix(gv,qv,weight),-25,25),t,5.0,'mark');
     marks[i]=best;used.add(best);
   }
 }
}
function chooseRunner(s,t,targets,line,preset){
 const b=s.ball,owner=b.owner>=0?b.owner:b.receiver;
 if(owner<0||teamOf(owner)!==t)return -1;
 const u=along(b,t);if(u<preset.runMin||u>preset.runMax)return -1;
 let index=-1,best=-Infinity;
 const candidates=isDefaultShape(s,t)?[1,4,5,7,8,9,10]:[...Array(11).keys()].filter(r=>!['keeper','centerback','anchor'].includes(roleType(s,t*11+r)));
 for(const r of candidates){
   const i=t*11+r,type=roleType(s,i);if(s.players[i].dismissed||i===owner||(preset.id==='defensive'&&(isDefaultShape(s,t)?r<8:!['wing','striker'].includes(type))))continue;
   const g=targets[i],p=s.players[i],du=along(g,t)-u;
   if(du<2||du>26)continue;
   let open=10;
   for(let j=(1-t)*11+1;j<(2-t)*11;j++)if(!s.players[j].dismissed)open=Math.min(open,dist(s.players[j],g));
   const score=open*.82+Math.min(du,16)*.25-dist(p,g)*.18+(isDefaultShape(s,t)?(r===9?1.4:r>=8?.9:0):(type==='striker'?1.4:type==='wing'?.9:0))+(p.profile?(effective(p,'decisions')-78)*.045+(speedFactor(p)-1)*3:0);
   if(score>best){best=score;index=i;}
 }
 return best<1.6?-1:index;
}
export function updateTactics(s,dt=.05,force=false){
 const a=s.tactics??(s.tactics=createTactics(s)),b=s.ball,ownerTeam=ballTeam(b);
 const teamChange=ownerTeam>=0&&ownerTeam!==a.lastTeam;
 if(teamChange){
   if(a.lastTeam>=0){a.previousTeam=a.lastTeam;a.transitionAt=s.time;a.transitions[ownerTeam]++;}
   a.lastTeam=ownerTeam;a.pressUntil=[0,0];a.runUntil=[0,0];a.nextRunAt=[0,0];a.runs=[-1,-1];
 }
 const presets=[presetFor(s,0),presetFor(s,1)];
 const orderRevisions=s.lineup?.revisions??[0,0];
 const orders=presets.map((p,t)=>p.id!==a.presets[t]||orderRevisions[t]!==a.formationRevisions[t]);
 const orderChanged=orders.some(Boolean);
 for(let t=0;t<2;t++)if(orders[t]){
   a.presets[t]=presets[t].id;a.formationRevisions[t]=orderRevisions[t];a.pressUntil[t]=0;a.coverUntil[t]=0;a.runUntil[t]=0;a.nextRunAt[t]=0;a.runs[t]=-1;a.press[t]=-1;a.cover[t]=-1;
 }
 const elapsed=s.time-a.transitionAt,transition=a.previousTeam>=0;
 if(force||orderChanged||teamChange||s.tick-a.lastTick>=4||!a.shape.length){
   const desired=Array(PLAYERS);
   a.lastTick=s.tick;a.replans++;
   for(let t=0;t<2;t++){
     const preset=presets[t],u=along(b,t),v=channel(b,t),phase=phaseFor(t,ownerTeam,u,elapsed,transition,b,preset),line=attackLine(s,t);
     a.phase[t]=phase;
     const attackingTeam=ownerTeam===t||(b.mode==='restart'&&teamOf(s.restart?.player??-1)===t);
     for(let i=t*11;i<t*11+11;i++){
       const base=(s.lineup?.formations[t]??'4-3-3')==='4-3-3'?(attackingTeam?attacking(s,i,u,v,line,phase,preset):defending(s,i,u,v,phase)):alternateShape(s,i,u,v,line,phase,preset,attackingTeam);
       desired[i]=applyPresetShape(s,base,i,t,u,line,attackingTeam,preset);if(orders[t]||!isBackType(roleType(s,i)))a.marks[i]=-1;
     }
     const pressable=b.mode!=='goal'&&b.mode!=='restart'&&ownerTeam!==t&&(b.mode!=='shot');
     const next=pressable?nextPress(s,t,a.press[t],a.pressUntil[t],b,preset):-1;
     if(next!==a.press[t]){a.press[t]=next;a.pressUntil[t]=s.time+preset.pressHold;a.changes++;}
     const press=next,oldCover=a.cover[t];
     let cover=press>=0?chooseCover(s,t,press,b,preset):-1;
     if(cover>=0&&oldCover>=0&&oldCover!==press&&!s.players[oldCover].dismissed&&s.time<a.coverUntil[t]&&dist(s.players[oldCover],b)<17)cover=oldCover;
     if(cover!==oldCover){a.cover[t]=cover;a.coverUntil[t]=s.time+.9;}
     if(!attackingTeam)markThreats(s,t,u,v,desired,press,cover,a.marks);
     else for(let i=t*11;i<t*11+11;i++)a.marks[i]=-1;
     if(press>=0){
       const lead=b.mode==='owned'?.24:.17;
       desired[press]={...pos(u+dir(t)*clamp(b.vx*lead,-3,3),v+dir(t)*clamp(b.vz*lead,-3,3),t,preset.pressSpeed,'press'),space:1.55,engage:b.owner};
       if(cover>=0)desired[cover]=pos(clamp(u-preset.coverDepth,-44,30),clamp(v*.70,-23,23),t,preset.coverSpeed,'cover');
     }
     let runner=attackingTeam&&b.mode!=='restart'?a.runs[t]:-1;
     if(!attackingTeam||runner===b.owner||s.players[runner]?.dismissed||s.time>=a.runUntil[t]||runner<0){
       if(preset.runCooldown>0&&runner>=0&&s.time>=a.runUntil[t])a.nextRunAt[t]=s.time+preset.runCooldown;
       runner=attackingTeam&&b.mode!=='restart'&&s.time>=a.nextRunAt[t]?chooseRunner(s,t,desired,line,preset):-1;
       a.runs[t]=runner;a.runUntil[t]=s.time+preset.runDuration;
     }
     if(runner>=0){
       const g=desired[runner],role=roleType(s,runner);
       const lead=clamp(along(g,t)+(phase==='counter'?preset.counterLead:preset.runLead),-25,Math.max(u+2,line+1));
       desired[runner]=pos(lead,channel(g,t)+(role==='wing'?Math.sign(channel(g,t))*1.2:0),t,preset.runSpeed,'run');
     }
   }
   a.shape=desired;
 }
 // Targets (not players) are filtered; event-driven owner, kick and receiver overrides remain immediate.
 const alpha=1-Math.exp(-dt*6.8);
 for(let i=0;i<PLAYERS;i++){
   const g=a.shape[i],prior=a.targets[i],urgent=g.purpose==='press';
   a.targets[i]=!prior||force||urgent?{...g}:{...g,x:mix(prior.x,g.x,alpha),z:mix(prior.z,g.z,alpha),speedCap:mix(prior.speedCap,g.speedCap,alpha)};
 }
 for(let t=0;t<2;t++){if(a.press[t]>=0)a.pressTime[t]+=dt;if(a.runs[t]>=0)a.runTime[t]+=dt;}
 return a.targets.map(g=>({...g}));
}
export function tacticsSnapshot(s){
 const a=s.tactics;
 return {roles:s.lineup?s.lineup.roles.flat():ROLES,phase:[...a.phase],press:[...a.press],cover:[...a.cover],runs:[...a.runs],marks:[...a.marks],intentions:a.shape.map(g=>g.purpose),presets:[...a.presets],replans:a.replans,changes:a.changes,transitions:[...a.transitions]};
}
// Select an actual open dribble channel, not a time-driven zigzag.
// Hold lane briefly unless its score deteriorates to avoid indecisive steering.
export function dribbleGoal(s,owner){
 const p=s.players[owner],t=teamOf(owner),u=along(p,t),v=channel(p,t),old=s.dribblePlan,preset=presetFor(s,t);
 if(old?.owner===owner&&s.time<old.until)return {...old.target};
 let best=null;
 for(const shift of [-5.0,-2.5,0,2.5,5.0]){
   const nu=clamp(u+preset.carryDepth,-49,48.8),nv=clamp(v+shift+(Math.abs(v)>21?-Math.sign(v)*2.0:0),-28.8,28.8);
   const target=pos(nu,nv,t,4.25,'carry');let clearance=8,lane=8;
   for(let j=(1-t)*11;j<(2-t)*11;j++){
     const o=s.players[j],dx=target.x-p.x,dz=target.z-p.z,L=dx*dx+dz*dz,q=clamp(((o.x-p.x)*dx+(o.z-p.z)*dz)/Math.max(L,.001),.15,1);
     lane=Math.min(lane,Math.hypot(o.x-p.x-q*dx,o.z-p.z-q*dz));clearance=Math.min(clearance,dist(o,target));
   }
   const bearing=Math.atan2(target.x-p.x,target.z-p.z),score=lane*1.6+clearance*.55-Math.abs(shift)*.19-Math.abs(angleDelta(p.heading,bearing))*.7+(old?.owner===owner&&old.shift===shift?.4:0);
   if(!best||score>best.score)best={target,score,shift,lane};
 }
 best.target.speedCap=clamp(2.6+best.lane*.45,preset.carryMin,preset.carryMax)*(p.profile?clamp(.78+effective(p,'control')*.0026,.79,1.04):1);best.target.space=1.72;
 s.dribblePlan={owner,until:s.time+preset.carryHold*(p.profile?clamp(1.45-effective(p,'decisions')*.005,.9,1.4):1),shift:best.shift,target:best.target};return {...best.target};
}

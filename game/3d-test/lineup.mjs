// V8: formation assignments are slot -> role; identity/condition stays attached to the player.
// Match-only synthetic bench. No career data or rendering dependencies.
import {TEST_ROSTER,normalizeProfile} from './player-abilities.mjs';
export const FORMATIONS=Object.freeze({
 '4-3-3':Object.freeze(['GK','LB','LCB','RCB','RB','LCM','DM','RCM','LW','ST','RW']),
 '4-4-2':Object.freeze(['GK','LB','LCB','RCB','RB','LCM','RCM','RST','LM','LST','RM']),
 '4-2-3-1':Object.freeze(['GK','LB','LCB','RCB','RB','LDM','RDM','CAM','LW','ST','RW']),
 '3-5-2':Object.freeze(['GK','LWB','LCB','RCB','RWB','LCM','CB','RCM','CAM','LST','RST'])
});
export const FORMATION_IDS=Object.keys(FORMATIONS);
export const MAX_SUBS=5;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const info=(type,lane,x,z)=>Object.freeze({type,lane,x,z});
export const ROLE_INFO=Object.freeze({
 GK:info('keeper',0,-49,0),LB:info('fullback',-1,-34,-23),RB:info('fullback',1,-34,23),
 LCB:info('centerback',-1,-37,-8),CB:info('centerback',0,-39,0),RCB:info('centerback',1,-37,8),
 LWB:info('wingback',-1,-20,-26),RWB:info('wingback',1,-20,26),
 LCM:info('midfield',-1,-13,-18),RCM:info('midfield',1,-13,18),
 DM:info('anchor',0,-17,0),LDM:info('anchor',-1,-20,-9),RDM:info('anchor',1,-20,9),
 CAM:info('attackingMid',0,1,0),LM:info('wideMid',-1,-10,-25),RM:info('wideMid',1,-10,25),
 LW:info('wing',-1,11,-22),RW:info('wing',1,11,22),
 ST:info('striker',0,16,0),LST:info('striker',-1,15,-9),RST:info('striker',1,15,9)
});
export function rolesFor(s,t){return s.lineup?.roles[t]??FORMATIONS['4-3-3'];}
export function roleFor(s,i){return rolesFor(s,i<11?0:1)[i%11];}
export function roleType(s,i){return ROLE_INFO[roleFor(s,i)].type;}
export function isDefaultShape(s,t){return rolesFor(s,t).every((r,i)=>r===FORMATIONS['4-3-3'][i]);}
export const isBackType=t=>t==='centerback'||t==='fullback';
const isTeam=t=>t===0||t===1;
const isSlot=(t,i)=>Number.isInteger(i)&&i>=t*11&&i<t*11+11;
export function fitFor(native,role){
 const a=ROLE_INFO[native],b=ROLE_INFO[role];if(!a||!b)return 1;
 if(native===role)return 1;
 if(a.type===b.type)return a.lane===b.lane||a.lane===0||b.lane===0?.98:.94;
 const pair=[a.type,b.type].sort().join(':');
 const fit={'anchor:midfield':.96,'anchor:centerback':.91,'attackingMid:midfield':.95,'attackingMid:wing':.89,'attackingMid:striker':.91,'fullback:wingback':.97,'wideMid:wing':.95,'wideMid:wingback':.90,'striker:wing':.90,'midfield:wideMid':.90,'attackingMid:wideMid':.89,'centerback:fullback':.88,'fullback:wideMid':.88,'midfield:striker':.83}[pair]??.76;
 return fit;
}
const statRecord=()=>({passes:0,completed:0,shots:0,goals:0,steals:0,saves:0});
const benchRoles=['GK','CB','LB','DM','LCM','RW','ST'];
const benchSource=[0,2,1,6,5,10,9];
function benchPlayer(t,j){
 const source=TEST_ROSTER[t*11+benchSource[j]],profile=normalizeProfile(Object.fromEntries(Object.entries(source).map(([k,v],i)=>[k,clamp(v-5+(j*3+i*5+t)%11,1,99)])),source);
 return {id:t*100+12+j,shirt:12+j,native:benchRoles[j],profile,status:'bench'};
}
export function createLineup(s){
 if(!s.abilityMode)throw new Error('Lineup requires ability profiles');
 const lineup={formations:['4-3-3','4-3-3'],roles:[[...FORMATIONS['4-3-3']],[...FORMATIONS['4-3-3']]],revisions:[0,0],revision:0,
   bench:[0,1].map(t=>benchRoles.map((_,j)=>benchPlayer(t,j))),used:[0,0],queue:[],history:[],archive:[],lastBatch:null,batchSerial:0};
 for(let i=0;i<22;i++){const t=i<11?0:1,p=s.players[i];p.identity={id:t*100+i%11+1,shirt:i%11+1,native:FORMATIONS['4-3-3'][i%11]};p.roleFit=1;p.fitRole=p.identity.native;p.joinedAt=0;}
 s.lineup=lineup;return lineup;
}
export function setFormation(s,t,id){
 if(!s.lineup||!isTeam(t)||typeof id!=='string'||!Object.hasOwn(FORMATIONS,id))return false;
 const l=s.lineup;if(l.formations[t]===id)return true;
 l.formations[t]=id;l.roles[t]=[...FORMATIONS[id]];l.revisions[t]++;l.revision++;
 return true;
}
export function swapRoles(s,t,a,b){
 if(!s.lineup||!isTeam(t)||!isSlot(t,a)||!isSlot(t,b)||a===b||s.players[a].dismissed||s.players[b].dismissed||a%11===0||b%11===0)return false;
 const l=s.lineup,r=l.roles[t];[r[a%11],r[b%11]]=[r[b%11],r[a%11]];l.revisions[t]++;l.revision++;return true;
}
export function refreshFits(s){
 if(!s.lineup)return;
 for(let i=0;i<22;i++){const p=s.players[i],role=roleFor(s,i);if(p.fitRole!==role){p.roleFit=fitFor(p.identity.native,role);p.fitRole=role;}}
}
// Queue reservations are validated against actual active identity and remaining quota.
export function queueSub(s,t,slot,incomingId,outgoingId){
 const l=s.lineup;if(!l||!isTeam(t)||!isSlot(t,slot))return {ok:false,reason:'slot'};
 if(s.players[slot].dismissed)return {ok:false,reason:'dismissed'};
 if(s.players[slot].identity.id!==outgoingId)return {ok:false,reason:'stale'};
 const pick=l.bench[t].find(p=>p.id===incomingId);
 if(!pick||pick.status!=='bench')return {ok:false,reason:'bench'};
 if((slot%11===0)!==(pick.native==='GK'))return {ok:false,reason:'keeper'};
 if(l.queue.some(q=>q.slot===slot||q.incoming===incomingId))return {ok:false,reason:'reserved'};
 if(l.used[t]+l.queue.filter(q=>q.team===t).length>=MAX_SUBS)return {ok:false,reason:'limit'};
 l.queue.push({team:t,slot,outgoing:outgoingId,incoming:incomingId,requestedAt:s.time});l.revision++;
 return {ok:true};
}
export function cancelSub(s,t,slot){
 const l=s.lineup;if(!l||!isTeam(t)||!isSlot(t,slot))return false;
 const index=l.queue.findIndex(q=>q.team===t&&q.slot===slot);if(index<0)return false;
 l.queue.splice(index,1);l.revision++;return true;
}
function record(p,slot,role,time){
 return {...p.identity,slot,role,profile:{...p.profile},energy:p.energy,roleFit:p.roleFit,joinedAt:p.joinedAt,leftAt:time,distanceRun:p.distanceRun,individual:{...p.individual}};
}
// Only execute from the simulation step at a dead-ball cut. Never during an active pass,
// shot or owned-ball action. Active slots and renderer skeletons stay at exactly 22.
export function applyQueuedSubs(s,boundary){
 const l=s.lineup;
 if(!l?.queue.length||!['kickoff','restart'].includes(boundary)||s.ball.owner>=0||s.pending||
   (boundary==='kickoff'?!s.goal||s.ball.mode!=='goal'||s.time<s.goal.until:!s.restart||s.ball.mode!=='restart'))return [];
 const batch=[];
 const queued=l.queue.splice(0);
 for(const q of queued){
  const p=s.players[q.slot],bench=l.bench[q.team].find(x=>x.id===q.incoming);
  if(p.dismissed||!bench||bench.status!=='bench'||p.identity.id!==q.outgoing||l.used[q.team]>=MAX_SUBS)continue;
  const role=roleFor(s,q.slot),out=record(p,q.slot,role,s.time);
  l.archive.push(out);bench.status='used';l.used[q.team]++;
  p.identity={id:bench.id,shirt:bench.shirt,native:bench.native};p.profile=bench.profile;p.energy=1;
  p.distanceRun=0;p.individual=statRecord();p.nextChallengeAt=0;p.joinedAt=s.time;p.roleFit=fitFor(bench.native,role);p.fitRole=role;
  // New identity appears on a stopped-play cut at the same location; clear outgoing locomotion/action.
  p.speed=0;p.accel=0;p.turn=0;p.phase=0;s.actions[q.slot]={kind:0,start:0};
  const e={team:q.team,slot:q.slot,role,outgoing:out.id,outShirt:out.shirt,incoming:bench.id,inShirt:bench.shirt,outEnergy:Math.round(out.energy*1000)/10,time:s.time,boundary};
  batch.push(e);l.history.push(e);
  if(s.dribblePlan?.owner===q.slot)s.dribblePlan=null;
 }
 if(batch.length){l.lastBatch={serial:++l.batchSerial,time:s.time,items:batch};l.revision++;s.previousPasser=-1;}
 return batch;
}
const snapshotCache=new WeakMap();
export function lineupSnapshot(s){
 const l=s.lineup;if(!l)return null;
 const cached=snapshotCache.get(l);if(cached?.revision===l.revision)return cached;
 const result={formations:[...l.formations],roles:l.roles.flat(),revisions:[...l.revisions],revision:l.revision,used:[...l.used],limit:MAX_SUBS,
  active:s.players.map((p,i)=>({...p.identity,role:roleFor(s,i),dismissed:!!p.dismissed,fit:Math.round(fitFor(p.identity.native,roleFor(s,i))*100),profile:p.profile})),
  bench:l.bench.map(b=>b.map(p=>({...p}))),queue:l.queue.map(q=>({...q})),history:l.history.map(e=>({...e})),
  archive:l.archive.map(p=>({...p,energy:Math.round(p.energy*1000)/10})),lastBatch:l.lastBatch?{...l.lastBatch,items:l.lastBatch.items.map(e=>({...e}))}:null};
 snapshotCache.set(l,result);return result;
}

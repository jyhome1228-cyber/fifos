// Original FORZA ELEVEN match controller. Canonical coordinates: home attacks +X.
import '../referees.js';
import {FIELD_X,FIELD_Z,BALL_RADIUS} from './shot-physics.mjs';
import {seededUnit} from './player-abilities.mjs';
export const refereeRoster=globalThis.FIFOSReferees;
export const RULE_LABELS={foul:'파울',yellow:'경고',red:'퇴장',offside:'오프사이드',freeKick:'프리킥',indirectFreeKick:'간접 프리킥',penalty:'페널티킥',corner:'코너킥',goalKick:'골킥',throwIn:'스로인',halftime:'하프타임',fulltime:'경기 종료',abandoned:'경기 중단'};
const team=i=>i<0?-1:i<11?0:1,dir=t=>t===0?1:-1;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const inPenaltyArea=(t,x,z)=>-dir(t)*x>=FIELD_X-16.5&&Math.abs(z)<=20.16;
export function createRules(options={}){
 const career={leagueId:'3d-test',season:1},fixture={round:1,home:'home',away:'away'};
 const assigned=refereeRoster.assign(career,fixture);
 if(refereeRoster.byId(options.referee)?.role==='chief')assigned.chief=options.referee;
 fixture.referees=assigned;
 const stats=Object.fromEntries(['foul','yellow','red','offside','freeKick','indirectFreeKick','penalty','corner','goalKick','throwIn'].map(k=>[k,[0,0]]));
 return {phase:'first',half:1,elapsed:0,halfSeconds:clamp(Number(options.halfSeconds)||2700,15,2700),scale:6,added:0,dead:0,locked:false,serial:0,referee:refereeRoster.policy(career,fixture),crew:refereeRoster.crew(career,fixture).map(p=>({id:p.id,name:p.nameKo,role:p.role,traits:p.traits})),stats,cards:{},incidents:[],last:null,decisionSerial:0,offside:[],result:null};
}
export function recordRule(s,type,t,player=-1,target=-1){
 const r=s.rules;if(r.stats[type]&&t>=0)r.stats[type][t]++;
 const entry={seq:++r.serial,type,team:t,player,target,playerId:s.players[player]?.identity?.id??null,targetId:s.players[target]?.identity?.id??null,minute:Math.floor(((r.half-1)*r.halfSeconds+r.elapsed)/60)};
 r.last=entry;r.incidents.push(entry);return entry;
}
export function advanceClock(s,dt){
 const r=s.rules;if(r.phase==='halftime'||r.phase==='fulltime'||r.phase==='abandoned')return false;
 r.elapsed+=dt*r.scale;
 if(!r.locked){if(['restart','goal'].includes(s.ball.mode))r.dead+=dt*r.scale;
 if(r.elapsed+1e-7>=r.halfSeconds){r.added=Math.min(360,Math.ceil(r.dead*.35/60)*60);r.locked=true;}}
 // Resolve a penalty already awarded and any immediate shot/goal before the whistle.
 return r.elapsed+1e-7>=r.halfSeconds+r.added&&(!(s.restart?.kind==='penalty'||s.ball.mode==='shot'||s.goal)||r.elapsed>=r.halfSeconds+r.added+60);
}
export function offsideCandidates(s,from,exempt=false){
 if(exempt)return [];
 const t=team(from),sg=dir(t),op=s.players.filter((p,i)=>team(i)!==t&&!p.dismissed).map(p=>p.x*sg).sort((a,b)=>b-a);
 const line=Math.max(0,s.ball.x*sg,op[1]??op[0]??0);
 return s.players.flatMap((p,i)=>team(i)===t&&i!==from&&!p.dismissed&&p.x*sg>line+.05?[i]:[]);
}
// First whole-ball crossing, including simultaneous diagonal crossings.
export function boundaryDecision(a,b,lastTouch){
 const tx=Math.abs(b.x)>FIELD_X+BALL_RADIUS?(Math.sign(b.x)*(FIELD_X+BALL_RADIUS)-a.x)/(b.x-a.x||1e-9):Infinity;
 const tz=Math.abs(b.z)>FIELD_Z+BALL_RADIUS?(Math.sign(b.z)*(FIELD_Z+BALL_RADIUS)-a.z)/(b.z-a.z||1e-9):Infinity;
 if(!Number.isFinite(tx)&&!Number.isFinite(tz))return null;
 const last=team(lastTouch),t=last<0?0:1-last;
 if(tz<tx)return {time:clamp(tz,0,1),kind:'throwIn',team:t,x:clamp(a.x+(b.x-a.x)*clamp(tz,0,1),-FIELD_X+.2,FIELD_X-.2),z:Math.sign(b.z)*(FIELD_Z-.12)};
 const attack=b.x>0?0:1;
 if(last===attack||last<0)return {time:clamp(tx,0,1),kind:'goalKick',team:1-attack,x:Math.sign(b.x)*(FIELD_X-5.5),z:clamp(b.z,-5,5)};
 return {time:clamp(tx,0,1),kind:'corner',team:attack,x:Math.sign(b.x)*(FIELD_X-.22),z:Math.sign(b.z||1)*(FIELD_Z-.22)};
}
// A deterministic contact sample must exist before a referee can call a foul.
export function judgeContact(policy,severity,uCall,uCard,booked=0){
 const chance=clamp(.025+severity*.36+(policy.foul-50)*.004+(policy.strictness-50)*.002,.015,.82);
 if(uCall>=chance)return {called:false,card:null};
 const yellow=clamp(.03+severity*.35+(policy.warning-50)*.006,.015,.72);
 const direct=severity>.83&&uCard<.07+severity*.05;
 return {called:true,card:direct?'red':uCard<yellow?(booked?'secondYellow':'yellow'):null};
}
export function challengeDecision(s,defender,owner){
 const p=s.players[defender],q=s.players[owner];
 const relative=Math.hypot(Math.sin(p.heading)*p.speed-Math.sin(q.heading)*q.speed,Math.cos(p.heading)*p.speed-Math.cos(q.heading)*q.speed);
 const n=s.rules.decisionSerial++,severity=clamp(.13+relative*.07+(1-(p.energy??1))*.18+seededUnit(n,defender,14)*.48,0,1);
 return judgeContact(s.rules.referee,severity,seededUnit(n,defender,15),seededUnit(n,defender,16),p.yellows||0);
}
export function discipline(s,player,card){
 if(!card)return;
 const p=s.players[player],t=team(player),key=p.identity?.id??player;
 if(card==='yellow'||card==='secondYellow'){p.yellows=(p.yellows||0)+1;recordRule(s,'yellow',t,player);}
 if(card==='red'||card==='secondYellow'){p.dismissed=true;p.speed=0;recordRule(s,'red',t,player);}
 s.rules.cards[key]={yellow:p.yellows||0,red:!!p.dismissed};
 if(s.lineup){s.lineup.queue=s.lineup.queue.filter(q=>q.slot!==player||!p.dismissed);s.lineup.revision++;}
}
export function activeCounts(s){return [0,1].map(t=>s.players.filter((p,i)=>team(i)===t&&!p.dismissed).length);}
export function matchResult(s){
 const all=[...s.players.map((p,i)=>({...p,...p.identity,slot:i})),...(s.lineup?.archive??[])];
 const ratings=all.map(p=>{const a=p.individual??{},card=s.rules.cards[p.id??p.slot]??{};return {id:p.id,shirt:p.shirt,team:team(p.slot),rating:Math.round(clamp(6+(a.goals||0)*.95+(a.saves||0)*.18+(a.steals||0)*.08+(a.completed||0)*.018-(card.yellow||0)*.25-(card.red?1:0),1,10)*10)/10};});
 return {score:[...s.stats.goals],ratings,abandoned:s.rules.phase==='abandoned'};
}
export function rulesSnapshot(s){const r=s.rules;if(!r)return null;return {phase:r.phase,half:r.half,elapsed:r.elapsed,halfSeconds:r.halfSeconds,added:r.added,crew:r.crew,referee:r.referee,stats:r.stats,cards:r.cards,active:activeCounts(s),dismissed:s.players.map(p=>!!p.dismissed),last:r.last,incidents:r.incidents.slice(-6),restart:s.restart?.kind??null,result:r.result};}

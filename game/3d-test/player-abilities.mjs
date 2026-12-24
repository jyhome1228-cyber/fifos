// Original synthetic test roster. Ratings are not imported career/player data.
// 1–99 ratings and a continuous condition reserve; no render-side decision making.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const ATTRIBUTES=['pace','acceleration','passing','control','finishing','defending','decisions','stamina','keeping'];
// GK, LB, LCB, RCB, RB, LCM, DM, RCM, LW, ST, RW; two independently rated sides.
const rows=[
 [51,52,72,73,22,28,82,75,87],[87,82,73,76,48,77,74,92,20],[63,62,70,66,35,90,82,77,20],[71,67,76,71,42,84,86,82,20],[78,81,82,79,51,74,79,86,20],
 [75,80,91,88,75,60,92,81,20],[67,69,86,82,55,89,87,94,20],[82,84,80,85,82,64,79,78,20],[92,94,76,90,84,38,77,74,20],[85,88,72,87,94,36,85,79,20],[89,92,82,92,78,42,82,85,20],
 [56,60,67,70,21,27,79,80,80],[83,87,78,80,52,76,78,84,20],[65,65,73,69,36,87,88,81,20],[74,73,68,67,39,86,81,90,20],[91,90,72,77,43,79,73,91,20],
 [76,78,87,86,76,67,89,85,20],[72,72,82,80,58,86,84,92,20],[80,82,79,83,80,61,76,83,20],[88,90,80,89,80,40,82,88,20],[79,83,70,84,90,39,88,86,20],[95,95,74,91,85,36,75,76,20]
];
export const TEST_ROSTER=Object.freeze(rows.map(r=>Object.freeze(Object.fromEntries(ATTRIBUTES.map((k,i)=>[k,r[i]])))));
export function normalizeProfile(input,fallback=TEST_ROSTER[0]){
 return Object.freeze(Object.fromEntries(ATTRIBUTES.map(k=>[k,Number.isFinite(input?.[k])?clamp(Math.round(input[k]),1,99):fallback[k]])));
}
export function attachAbilities(s,profiles=TEST_ROSTER){
 if(!Array.isArray(profiles)||profiles.length!==22)throw new Error('Expected 22 player profiles');
 for(let i=0;i<22;i++){
  const p=s.players[i];p.profile=normalizeProfile(profiles[i],TEST_ROSTER[i]);p.energy=1;p.distanceRun=0;
  p.individual={passes:0,completed:0,shots:0,goals:0,steals:0,saves:0};p.nextChallengeAt=0;
 }
 s.abilityMode=true;s.kickSerial=0;s.challengeSerial=0;return s;
}
// Neutral factors for the unchanged v1–v6 benchmark when no profile is attached.
export function effective(p,key){
 if(!p?.profile)return 78;
 const energy=clamp(p.energy??1,.25,1);
 return clamp(p.profile[key]*(.76+.24*energy)*(key==='stamina'||key==='pace'||key==='acceleration'?1:(p.roleFit??1)),1,99);
}
export function speedFactor(p){return p?.profile?(.68+.32*p.profile.pace/99)*(.78+.22*p.energy):1;}
export function accelerationFactor(p){return p?.profile?(.60+.40*p.profile.acceleration/99)*(.80+.20*p.energy):1;}
export function updateCondition(p,speed,dt,travel){
 if(!p.profile)return;
 p.distanceRun+=travel;
 // Actual metres and exertion; more high-intensity running drains more energy.
 // Slow/stationary movement recovers a little, including celebration, never past 100%.
 const effort=clamp(speed/6.4,0,1),endurance=p.profile.stamina/99;
 const drain=(.000035+.00030*effort**2+.00046*effort**4)*(1.35-.72*endurance);
 const regain=.000075*Math.max(0,1-effort*3);
 p.energy=clamp(p.energy+(regain-drain)*dt,.25,1);
}
export function decisionDelay(p){return p?.profile?clamp(1.30-effective(p,'decisions')*.004,.88,1.28):1;}
export function controlReach(p,base){return p?.profile?base*clamp(.78+effective(p,'control')*.0028,.79,1.06):base;}
export function defensiveReach(p,base){return p?.profile?base*clamp(.76+effective(p,'defending')*.0033,.77,1.09):base;}
export function keeperReach(p,base){return p?.profile?base*clamp(.70+effective(p,'keeping')*.0041,.72,1.11):base;}
export function keeperReaction(p,base){return p?.profile?base*clamp(1.60-effective(p,'keeping')*.0075,.86,1.6):base;}
// Stable, stateless samples. No Math.random or dependence on display frame rate.
export function seededUnit(serial,player,channel=0){
 let x=(Math.imul(serial+1,0x9e3779b1)^Math.imul(player+11,0x85ebca6b)^Math.imul(channel+3,0xc2b2ae35))>>>0;
 x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return ((x^(x>>>16))>>>0)/4294967296;
}
// Scalar error magnitude in metres, multiplied by a symmetric reproducible sample.
export function passError(p,length,pressure){
 return p?.profile?(.12+(100-effective(p,'passing'))*.018)*clamp(length/20,.30,1.65)*(1+clamp((3-pressure)/3,0,1)*.60):0;
}
export function shotError(p,length,pressure){
 return p?.profile?(.25+(100-effective(p,'finishing'))*.047)*clamp(length/19,.45,1.45)*(1+clamp((3-pressure)/3,0,1)*.38):0;
}
export function challengeChance(p,owner){
 if(!p?.profile)return 1;
 return clamp(.62+(effective(p,'defending')-effective(owner,'control'))*.006,.18,.93);
}
export function abilitySnapshot(s){
 if(!s.abilityMode)return null;
 const energy=s.players.map(p=>Math.round(p.energy*10000)/100);
 return {energy,average:[0,1].map(t=>Math.round(energy.slice(t*11,t*11+11).reduce((a,b)=>a+b,0)/11*10)/10),
  distance:s.players.map(p=>Math.round(p.distanceRun)),individual:s.players.map(p=>({...p.individual}))};
}

import {roleType} from './lineup.mjs';
// Original live manager instructions for the FORZA ELEVEN 4-3-3 drill.
// Presets describe tactical intent, never directly rewrite player positions or match outcomes.
export const TACTIC_PRESETS=Object.freeze({
 defensive:Object.freeze({
   id:'defensive',label:'수비형',line:'낮음',pressure:'보수적',attackDepth:-4.5,backDepth:-7.5,
   attackWidth:.83,defenseWidth:.85,overlap:false,pressRange:16.5,deepPressRange:23,pressSpeed:4.85,
   pressHold:.95,coverDepth:8.5,coverSpeed:4.35,counterWindow:2.8,counterpressWindow:.75,
   runMin:-4,runMax:40,runDuration:1.55,runCooldown:2.25,runLead:2.2,counterLead:3.2,runSpeed:5.30,
   passRange:29,passClearance:2.8,passSpace:1.12,progress:.21,counterProgress:.38,passDistance:.14,
   runnerBonus:.85,carryDepth:5.7,carryMax:3.75,carryMin:2.65,carryHold:.60,
   passMin:1.05,passUnderPressure:1.12,passNormal:2.45,shotMin:28,shotDistance:24
 }),
 balanced:Object.freeze({
   id:'balanced',label:'균형형',line:'보통',pressure:'보통',attackDepth:0,backDepth:0,
   attackWidth:1,defenseWidth:1,overlap:true,pressRange:Infinity,deepPressRange:Infinity,pressSpeed:6.1,
   pressHold:1.2,coverDepth:6.5,coverSpeed:4.8,counterWindow:3.4,counterpressWindow:2.2,
   runMin:-15,runMax:41,runDuration:2.2,runCooldown:0,runLead:4,counterLead:6,runSpeed:6.15,
   passRange:34,passClearance:2.30,passSpace:.95,progress:.34,counterProgress:.53,passDistance:.10,
   runnerBonus:1.5,carryDepth:7.2,carryMax:4.35,carryMin:2.8,carryHold:.48,
   passMin:.90,passUnderPressure:1.05,passNormal:2.15,shotMin:24,shotDistance:29
 }),
 attacking:Object.freeze({
   id:'attacking',label:'공격형',line:'높음',pressure:'강함',attackDepth:5.5,backDepth:7.5,
   attackWidth:1.13,defenseWidth:1.08,overlap:true,pressRange:Infinity,deepPressRange:Infinity,pressSpeed:6.4,
   pressHold:1.45,coverDepth:5.1,coverSpeed:5.35,counterWindow:4.4,counterpressWindow:4.0,
   runMin:-24,runMax:44,runDuration:2.9,runCooldown:0,runLead:7,counterLead:9,runSpeed:6.4,
   passRange:37,passClearance:1.95,passSpace:.84,progress:.47,counterProgress:.65,passDistance:.075,
   runnerBonus:2.0,carryDepth:8.5,carryMax:4.65,carryMin:3.05,carryHold:.42,
   passMin:.80,passUnderPressure:.92,passNormal:1.82,shotMin:21,shotDistance:32
 })
});
export const PRESET_IDS=['defensive','balanced','attacking'];
export const isPreset=id=>typeof id==='string'&&Object.hasOwn(TACTIC_PRESETS,id);
export function createManager(){
 return {presets:['balanced','balanced'],revision:0,changes:[0,0],changedAt:[null,null]};
}
export function presetFor(s,t){return TACTIC_PRESETS[s.manager?.presets?.[t]]||TACTIC_PRESETS.balanced;}
export function setTeamPreset(s,t,id){
 if((t!==0&&t!==1)||!isPreset(id))return false;
 const m=s.manager??(s.manager=createManager());
 if(m.presets[t]===id)return true;
 m.presets[t]=id;m.revision++;m.changes[t]++;m.changedAt[t]=s.time;
 // Discard only the old carry lane, and only for the instructed team.
 if(s.dribblePlan&&Math.floor(s.dribblePlan.owner/11)===t)s.dribblePlan=null;
 return true;
}
export function managerSnapshot(s){
 const m=s.manager??createManager(),meters=n=>Math.round(n*10)/10;
 return {presets:[...m.presets],revision:m.revision,changes:[...m.changes],changedAt:[...m.changedAt],
  shape:[0,1].map(t=>{
    const start=t*11,sg=t===0?1:-1;
    const zs=s.players.slice(start+1,start+11).map(p=>p.z);
    const centerbacks=s.players.slice(start,start+11).filter((p,j)=>roleType(s,start+j)==='centerback');
    const line=centerbacks.reduce((sum,p)=>sum+p.x,0)/centerbacks.length*sg+52.5;
    const press=s.tactics?.press?.[t]??-1;
    return {line:meters(line),width:meters(Math.max(...zs)-Math.min(...zs)),pressSpeed:press<0?0:meters(s.players[press].speed),advanced:s.players.slice(start+1,start+11).filter(p=>sg*p.x>0).length};
  })};
}

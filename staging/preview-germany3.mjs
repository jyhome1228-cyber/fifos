// Creates an isolated preview; NEVER changes production registry or game files.
import {readFileSync as read,writeFileSync as write,mkdtempSync,mkdirSync,readdirSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {league,teams,rivalries} from './germany-division-3.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const json=f=>JSON.parse(read(join(root,f),'utf8'));
export function build(source=root){
 if(league.enabled||league.ready)throw Error('Release gate must remain closed');
 const base=JSON.parse(read(join(source,'data/germany-division-2.json'),'utf8')).league;
 const derbies=rivalries.map(d=>({...d,priority:'PRIMARY',fictional:true,name:d.nameKo}));
 const clubs=teams.map(plan=>{
  const t=json(plan.rosterPath),r=derbies.find(d=>d.teamIds.includes(t.id));
  if(t.assetStatus.active!==false||t.players.length!==27||!r)throw Error('Private staging guard: '+t.id);
  return {...t,stadium:{...t.stadium,nameKo:t.stadium.nameKo||t.stadium.name},rivalries:[{priority:r.priority,rivalryId:r.id,opponentTeamId:r.teamIds.find(id=>id!==t.id)}]};
 });
 return {league:{...league,enabled:true,ready:true,season:base.season,ageReferenceDate:base.ageReferenceDate,overallWeights:base.overallWeights,attributeKeys:base.attributeKeys,ratingScale:base.ratingScale},teams:clubs,rivalries:derbies};
}
const overrides={
 'game/engine.js':[
 ['"germany-division-2","france-division-1"','"germany-division-2","germany-division-3","france-division-1"'],
 ['GER2:"마이스터리가 2",','GER2:"마이스터리가 2",GER3:"마이스터리가 3",'],
 ['italyCupTierCount:4,id,manager','italyCupTierCount:4,germanyCupTierCount:3,id,manager']],
 'game/competitions.js':[['n===(/^(ENG|FRA|ITA)/.test(id)?4:2)','n===(/^(ENG|FRA|ITA)/.test(id)?4:id.startsWith("GER")?3:2)']],
 'game/world-season.js':[
 ['["FRA3","FRA4","ITA3","ITA4"].includes(l.id)','["FRA3","FRA4","ITA3","ITA4","GER3"].includes(l.id)'],
 ['worldMembership:next,franceCupExpanded:true,italyCupTierCount:4,season:','worldMembership:next,franceCupExpanded:true,italyCupTierCount:4,germanyCupTierCount:3,season:']],
 'game/club-theme.css':[['#game-app[data-club-theme="true"] .broadcast-topbar .competition-mark:is([src*="ITA3.svg"],[src*="ITA4.svg"]){filter:none}','#game-app[data-club-theme="true"] .broadcast-topbar .competition-mark:is([src*="ITA3.svg"],[src*="ITA4.svg"],[src*="GER3.svg"]){filter:none}']],
 'game/game.js':[
 ['"GER2":"#a90918",','"GER2":"#a90918","GER3":"#222E3A",'],
 ['const clubIds=entrants?.length?new Set(entrants):null;','const legacyGermany=code==="GER"&&s.round>1&&!s.germanyCupTierCount&&["GER1","GER2"].includes(s.leagueId);\n const clubIds=entrants?.length?new Set(entrants):null;'],
 ['(legacyFrance||legacyItaly)?divisions.filter(l=>Number(l.id.slice(3))<=(legacyFrance?2:legacyItalyMax))','(legacyFrance||legacyItaly||legacyGermany)?divisions.filter(l=>Number(l.id.slice(3))<=(legacyItaly?legacyItalyMax:2))']]
};
export function preview(source=process.env.FORZA_QA_SOURCE||root){
 if(league.enabled||league.ready)throw Error('Public release gate must be closed');
 const out=mkdtempSync(join(tmpdir(),'ger3-private-preview-'));
 for(const f of readdirSync(source))if(/^(database)$|\.(js|css|html|json|webmanifest)$/.test(f)&&!f.startsWith('.'))symlinkSync(join(source,f),join(out,f));
 symlinkSync(join(root,'public'),join(out,'public'));
 for(const dir of ['game','data']){
  mkdirSync(join(out,dir));
  for(const f of readdirSync(join(source,dir)))if(!Object.hasOwn(overrides,dir+'/'+f)&&!(dir==='data'&&f==='germany-division-3.json'))symlinkSync(join(source,dir,f),join(out,dir,f));
 }
 for(const [f,changes] of Object.entries(overrides)){
  let src=read(join(source,f),'utf8');
  for(const [from,to] of changes){if(!src.includes(from)||src.indexOf(from)!==src.lastIndexOf(from))throw Error('Preview patch requires review: '+f+' '+from);src=src.replace(from,to);}
  write(join(out,f),src);
 }
 write(join(out,'data/germany-division-3.json'),JSON.stringify(build(source)));
 return out;
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url))console.log(preview());

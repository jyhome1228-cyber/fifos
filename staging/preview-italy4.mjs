// FORZA ELEVEN: private local QA only. No production files are edited by this preview.
import {readFileSync as read,writeFileSync as write,mkdtempSync,mkdirSync,readdirSync,symlinkSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as ita3 from './italy-division-3.mjs';
import * as ita4 from './italy-division-4.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const json=f=>JSON.parse(read(join(root,f),'utf8'));
export function build(tier){
 const {league,teams,rivalries}=tier===3?ita3:ita4;
 if(league.enabled||league.ready)throw Error(league.id+' must remain staged');
 const base=json('data/italy-division-2.json').league;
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
 ['"italy-division-2","netherlands-division-1"','"italy-division-2","italy-division-3","italy-division-4","netherlands-division-1"'],
 ['ITA2:"세리에 세콘다",','ITA2:"세리에 세콘다",ITA3:"세리에 테르차",ITA4:"세리에 콰르타",'],
 ['franceCupExpanded:true,id,manager','franceCupExpanded:true,italyCupTierCount:4,id,manager']],
 'game/competitions.js':[['n===(/^(ENG|FRA)/.test(id)?4:2)','n===(/^(ENG|FRA|ITA)/.test(id)?4:2)']],
 'game/world-season.js':[
 ['["FRA3","FRA4"].includes(l.id)','["FRA3","FRA4","ITA3","ITA4"].includes(l.id)'],
 ['worldMembership:next,franceCupExpanded:true,season:','worldMembership:next,franceCupExpanded:true,italyCupTierCount:4,season:']],
 'game/club-theme.css':[['#game-app[data-club-theme="true"] .broadcast-topbar .competition-mark{filter:brightness(0) invert(1)}','#game-app[data-club-theme="true"] .broadcast-topbar .competition-mark{filter:brightness(0) invert(1)}\n#game-app[data-club-theme="true"] .broadcast-topbar .competition-mark:is([src*="ITA3.svg"],[src*="ITA4.svg"]){filter:none}']],
 'game/game.js':[
 ['"ITA2":"#064426",','"ITA2":"#064426","ITA3":"#122944","ITA4":"#526177",'],
 ['const clubIds=entrants?.length?new Set(entrants):null;','const legacyItaly=code==="ITA"&&s.round>1&&!s.italyCupTierCount&&["ITA1","ITA2","ITA3"].includes(s.leagueId);\n const legacyItalyMax=s.italyCupExpanded||s.leagueId==="ITA3"?3:2;\n const clubIds=entrants?.length?new Set(entrants):null;'],
 [':legacyFrance?divisions.filter(l=>Number(l.id.slice(3))<=2).flatMap(l=>l.teams):all;',':(legacyFrance||legacyItaly)?divisions.filter(l=>Number(l.id.slice(3))<=(legacyFrance?2:legacyItalyMax)).flatMap(l=>l.teams):all;']]
};
export function preview(source=process.env.FORZA_QA_SOURCE||root){
 if(ita3.league.enabled||ita3.league.ready||ita4.league.enabled||ita4.league.ready)throw Error('Public release gate must be closed');
 const out=mkdtempSync(join(tmpdir(),'ita4-private-preview-'));
 for(const f of readdirSync(source))if(/^(database)$|\.(js|css|html|json|webmanifest)$/.test(f)&&!f.startsWith('.'))symlinkSync(join(source,f),join(out,f));
 symlinkSync(join(root,'public'),join(out,'public'));
 for(const dir of ['game','data']){
  mkdirSync(join(out,dir));
  for(const f of readdirSync(join(source,dir)))if(!Object.hasOwn(overrides,dir+'/'+f)&&!(dir==='data'&&/^italy-division-[34]\.json$/.test(f)))symlinkSync(join(source,dir,f),join(out,dir,f));
 }
 for(const [f,changes] of Object.entries(overrides)){
  let src=read(join(source,f),'utf8');
  for(const [from,to] of changes){if(!src.includes(from)||src.indexOf(from)!==src.lastIndexOf(from))throw Error('Preview patch requires review: '+f);src=src.replace(from,to);}
  write(join(out,f),src);
 }
 for(const tier of [3,4])write(join(out,'data/italy-division-'+tier+'.json'),JSON.stringify(build(tier)));
 return out;
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url))console.log(preview());

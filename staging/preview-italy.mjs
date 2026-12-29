// An isolated, temporary local-only integration preview. The published catalog is never changed.
import {readFileSync as read,writeFileSync as write,mkdtempSync,mkdirSync,readdirSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {fileURLToPath} from 'node:url';
import {league,teams,rivalries} from './italy-division-3.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const json=f=>JSON.parse(read(join(root,f),'utf8'));
export function build(){
 const base=json('data/italy-division-2.json').league;
 const derbies=rivalries.map(d=>({...d,priority:'PRIMARY',fictional:true,name:d.nameKo}));
 const clubs=teams.map(plan=>{const t=json(plan.rosterPath),r=derbies.find(d=>d.teamIds.includes(t.id));
 if(t.assetStatus.active!==false||t.players.length!==27)throw Error('ITA3 staging guard failed: '+t.id);
 return {...t,stadium:{...t.stadium,nameKo:t.stadium.nameKo||t.stadium.name},rivalries:[{priority:r.priority,rivalryId:r.id,opponentTeamId:r.teamIds.find(id=>id!==t.id)}]};});
 return {league:{...league,enabled:true,ready:true,season:base.season,ageReferenceDate:base.ageReferenceDate,overallWeights:base.overallWeights,attributeKeys:base.attributeKeys,ratingScale:base.ratingScale},teams:clubs,rivalries:derbies};
}
const overrides={
 'game/engine.js':[['"italy-division-2","netherlands-division-1"','"italy-division-2","italy-division-3","netherlands-division-1"'],['ITA2:"세리에 세콘다",','ITA2:"세리에 세콘다",ITA3:"세리에 테르차",'],['franceCupExpanded:true,id,manager','franceCupExpanded:true,italyCupExpanded:true,id,manager']],
 'game/competitions.js':[['n===(/^(ENG|FRA)/.test(id)?4:2)','n===(/^(ENG|FRA)/.test(id)?4:/^ITA/.test(id)?3:2)']],
 'game/world-season.js':[['["FRA3","FRA4"].includes(l.id)','["FRA3","FRA4","ITA3"].includes(l.id)'],['worldMembership:next,franceCupExpanded:true,season:','worldMembership:next,franceCupExpanded:true,italyCupExpanded:true,season:']],
 'game/game.js':[['"ITA2":"#064426",','"ITA2":"#064426","ITA3":"#122944",'],['const clubIds=entrants?.length?new Set(entrants):null;','const legacyItaly=code==="ITA"&&!s.italyCupExpanded&&s.round>1&&["ITA1","ITA2"].includes(s.leagueId);\n const clubIds=entrants?.length?new Set(entrants):null;'],[':legacyFrance?divisions.filter',':(legacyFrance||legacyItaly)?divisions.filter']]
};
export function preview(){
 if(league.enabled||league.ready)throw Error('ITA3 must stay staged');
 const out=mkdtempSync(join(tmpdir(),'ita3-private-preview-'));
 for(const f of readdirSync(root))if(/^(public|database)$|\.(js|css|html|json|webmanifest)$/.test(f)&&!f.startsWith('.'))symlinkSync(join(root,f),join(out,f));
 for(const dir of ['game','data']){
  mkdirSync(join(out,dir));
  for(const f of readdirSync(join(root,dir)))if(!Object.hasOwn(overrides,dir+'/'+f)&&!(dir==='data'&&f==='italy-division-3.json'))symlinkSync(join(root,dir,f),join(out,dir,f));
 }
 for(const [f,changes] of Object.entries(overrides)){let src=read(join(root,f),'utf8');for(const [from,to] of changes){if(!src.includes(from)||src.indexOf(from)!==src.lastIndexOf(from))throw Error('Preview patch requires review: '+f);src=src.replace(from,to);}write(join(out,f),src);}
 write(join(out,'data/italy-division-3.json'),JSON.stringify(build()));
 return out;
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url))console.log(preview());

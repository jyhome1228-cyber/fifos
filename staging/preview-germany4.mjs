// FORZA ELEVEN — isolated GER3/GER4 QA. Never modifies the production registry.
import {readFileSync as read,writeFileSync as write,mkdtempSync,mkdirSync,readdirSync,symlinkSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as ger3 from './germany-division-3.mjs';
import * as ger4 from './germany-division-4.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const json=(source,f)=>JSON.parse(read(join(source,f),'utf8'));
function closed(){for(const p of [ger3,ger4])if(p.league.enabled||p.league.ready)throw Error('Private release gate must stay closed: '+p.league.id);}
export function build(tier,source=root){
 closed();const {league,teams,rivalries}=tier===3?ger3:ger4;
 if(![3,4].includes(tier))throw Error('Unsupported tier');
 const base=json(source,'data/germany-division-2.json').league;
 const derbies=rivalries.map(d=>({...d,priority:'PRIMARY',fictional:true,name:d.nameKo}));
 const clubs=teams.map(plan=>{
  const t=json(root,plan.rosterPath),r=derbies.find(d=>d.teamIds.includes(t.id));
  if(t.assetStatus.active!==false||t.players.length!==27||!r)throw Error('Private staging guard: '+t.id);
  return {...t,stadium:{...t.stadium,nameKo:t.stadium.nameKo||t.stadium.name},rivalries:[{priority:r.priority,rivalryId:r.id,opponentTeamId:r.teamIds.find(id=>id!==t.id)}]};
 });
 return {league:{...league,enabled:true,ready:true,season:base.season,ageReferenceDate:base.ageReferenceDate,overallWeights:base.overallWeights,attributeKeys:base.attributeKeys,ratingScale:base.ratingScale},teams:clubs,rivalries:derbies};
}
const overrides={
 'game/engine.js':[
 ['"germany-division-2","france-division-1"','"germany-division-2","germany-division-3","germany-division-4","france-division-1"'],
 ['GER2:"마이스터리가 2",','GER2:"마이스터리가 2",GER3:"마이스터리가 3",GER4:"마이스터리가 4",'],
 ['italyCupTierCount:4,id,manager','italyCupTierCount:4,germanyCupTierCount:4,id,manager']],
 'game/competitions.js':[['n===(/^(ENG|FRA|ITA)/.test(id)?4:2)','n===(/^(ENG|FRA|ITA|GER)/.test(id)?4:2)']],
 'game/world-season.js':[
 ['["FRA3","FRA4","ITA3","ITA4"].includes(l.id)','["FRA3","FRA4","ITA3","ITA4","GER3","GER4"].includes(l.id)'],
 ['worldMembership:next,franceCupExpanded:true,italyCupTierCount:4,season:','worldMembership:next,franceCupExpanded:true,italyCupTierCount:4,germanyCupTierCount:4,season:']],
 'game/club-theme.css':[
 ['#game-app .night-mark{filter:brightness(0) invert(1);background:transparent!important}', '#game-app .night-mark{filter:brightness(0) invert(1);background:transparent!important}\n#game-app .night-mark:is([src*="/leagues/GER3.svg"],[src*="/leagues/GER4.svg"]){filter:none}'],
 ['#game-app[data-club-theme="true"] .broadcast-topbar .competition-mark:is([src*="ITA3.svg"],[src*="ITA4.svg"]){filter:none}','#game-app[data-club-theme="true"] .broadcast-topbar .competition-mark:is([src*="ITA3.svg"],[src*="ITA4.svg"],[src*="GER3.svg"],[src*="GER4.svg"]){filter:none}']],
 'game/air.css':[
 ['#crown-show .cup-night-mark{background:transparent;object-fit:contain;padding:0;border:0;box-shadow:none;filter:brightness(0) invert(1)}','#crown-show .cup-night-mark{background:transparent;object-fit:contain;padding:0;border:0;box-shadow:none;filter:brightness(0) invert(1)}\n#game-app #crown-show .cup-night-mark:is([src*="/crests/GER3-"],[src*="/crests/GER4-"]){filter:none}']
 ],
 'game/special-competition-ui.css':[
 ['#game-app .sp-hub-card .sp-hub-brand{width:min(186px,58%);height:50px;margin:0 0 10px}', '#game-app .pm-fixture-label .pm-league-logo.night-mark:is([src*="/leagues/GER3.svg"],[src*="/leagues/GER4.svg"]){filter:none!important}\n#game-app .sp-hub-card .sp-hub-brand{width:min(186px,58%);height:50px;margin:0 0 10px}']
 ],
 'game/matchday-ui.css':[
 ['#game-app .broadcast-shell .broadcast-topbar .competition-mark{width:74px;height:22px}', '#game-app .broadcast-shell .broadcast-topbar .competition-mark{width:74px;height:22px}\n#game-app .broadcast-shell .broadcast-topbar .competition-mark:is([src*="GER3.svg"],[src*="GER4.svg"]){width:24px;height:24px}'],
 ['#game-app .broadcast-shell .broadcast-topbar .competition-mark{display:none}', '#game-app .broadcast-shell .broadcast-topbar .competition-mark{display:none}\n #game-app .broadcast-shell .broadcast-topbar .competition-mark:is([src*="GER3.svg"],[src*="GER4.svg"]){display:block;width:18px;height:18px}']
 ],
 'game/game.js':[
 ['"GER2":"#a90918",','"GER2":"#a90918","GER3":"#222E3A","GER4":"#2B302F",'],
 ['const clubIds=entrants?.length?new Set(entrants):null;','const legacyGermanyMax=Math.max(2,Number(s.germanyCupTierCount)||Number(s.leagueId.slice(3))||2);\n const legacyGermany=code==="GER"&&(s.round>1||s.germanyCupTierCount)&&legacyGermanyMax<4;\n const clubIds=entrants?.length?new Set(entrants):null;'],
 ['(legacyFrance||legacyItaly)?divisions.filter(l=>Number(l.id.slice(3))<=(legacyFrance?2:legacyItalyMax))','(legacyFrance||legacyItaly||legacyGermany)?divisions.filter(l=>Number(l.id.slice(3))<=(legacyGermany?legacyGermanyMax:legacyFrance?2:legacyItalyMax))']],
 'game/portrait-palette.mjs':[
 ['const id=String(player?.id??\'\'), fallback={id,skin:null,hair:null};',`const id=String(player?.id??''), fallback={id,skin:null,hair:null};
  const a=player?.appearance;
  // The staged portraits have manually checked per-player colours/cuts. No asynchronous sampling race.
  if(/^GER[34]-/.test(id)&&a&&[a.skinRgb,a.hairRgb].every(rgb=>Array.isArray(rgb)&&rgb.length===3&&rgb.every(x=>Number.isInteger(x)&&x>=0&&x<=255))&&Number.isInteger(a.haircut)&&a.haircut>=0&&a.haircut<20)return {id,skin:a.skinRgb.slice(),hair:a.hairRgb.slice(),cut:a.haircut,bald:!!a.bald};`]],
 'game/match-3d.mjs':[
 ['const face=selectFace(profile,look);\n  return {...fitted,faceId:face.id,cut:face.cut,bald:face.bald,skin:look.skin||face.skin};',`const staged=/^GER[34]-/.test(String(profile?.id||look.id))&&!!profile?.appearance;
  const face=selectFace(staged?{...profile,hairStyle:fitted.cut,bald:fitted.bald}:profile,look);
  return {...fitted,faceId:face.id,cut:staged?fitted.cut:face.cut,bald:staged?fitted.bald:face.bald,skin:look.skin||face.skin};`]]
};
export function preview(source=process.env.FORZA_QA_SOURCE||root){
 closed();source=resolve(source);const out=mkdtempSync(join(tmpdir(),'ger4-private-preview-'));
 for(const f of readdirSync(source))if(/^(database)$|\.(js|css|html|json|webmanifest)$/.test(f)&&!f.startsWith('.'))symlinkSync(join(source,f),join(out,f));
 symlinkSync(join(root,'public'),join(out,'public'));
 for(const dir of ['game','data']){
  mkdirSync(join(out,dir));
  for(const f of readdirSync(join(source,dir)))if(!Object.hasOwn(overrides,dir+'/'+f)&&!(dir==='data'&&/^germany-division-[34]\.json$/.test(f)))symlinkSync(join(source,dir,f),join(out,dir,f));
 }
 for(const [f,changes] of Object.entries(overrides)){
  let src=read(join(source,f),'utf8');
  for(const [from,to] of changes){if(!src.includes(from)||src.indexOf(from)!==src.lastIndexOf(from))throw Error('Preview patch requires review: '+f+' '+from);src=src.replace(from,to);}
  write(join(out,f),src);
 }
 for(const tier of [3,4])write(join(out,'data/germany-division-'+tier+'.json'),JSON.stringify(build(tier,source)));
 return out;
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url))console.log(preview());

// Generates an isolated local preview. No live catalog or game assets are overwritten.
import {readFileSync as read,writeFileSync as write,mkdtempSync,mkdirSync,readdirSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as third from './france-division-3.mjs';
import * as fourth from './france-division-4.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const json=f=>JSON.parse(read(join(root,f),'utf8'));
export function build(division=3){
 if(![3,4].includes(division))throw Error("Invalid preview division");
 const {league,teams,rivalries}=division===4?fourth:third;
 const base=json('data/france-division-2.json').league;
 const derbies=rivalries.map(d=>({...d,priority:'PRIMARY',fictional:true,name:d.nameKo}));
 const clubs=teams.map(plan=>{
  const t=json(plan.rosterPath),r=derbies.find(d=>d.teamIds.includes(t.id));
  return {...t,stadium:{...t.stadium,nameKo:t.stadium.nameKo||t.stadium.name},rivalries:[{priority:r.priority,rivalryId:r.id,opponentTeamId:r.teamIds.find(id=>id!==t.id)}]};
 });
 return {league:{...league,season:base.season,ageReferenceDate:base.ageReferenceDate,overallWeights:base.overallWeights,attributeKeys:base.attributeKeys,ratingScale:base.ratingScale},teams:clubs,rivalries:derbies};
}
export function preview({division=4}={}){
 if(![3,4].includes(division))throw Error("Invalid preview division");
 const out=mkdtempSync(join(tmpdir(),'fra-live-'));
 for(const f of readdirSync(root))if(/^(public|database|game|data)$|\.(js|css|html)$/.test(f))symlinkSync(join(root,f),join(out,f));
 return out;
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url))console.log(preview());

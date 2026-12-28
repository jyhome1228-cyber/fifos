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
export function preview({division=3}={}){
 if(![3,4].includes(division))throw Error("Invalid preview division");
 const out=mkdtempSync(join(tmpdir(),'fra'+division+'-'));
 const link=f=>symlinkSync(join(root,f),join(out,f));
 for(const f of readdirSync(root))if(/^(public|database)$|\.(js|css|html)$/.test(f))link(f);
 const patches={
 'engine.js':[['function world(raw)', 'FILES.push("france-division-3"); NAMES.FRA3="리그 루아얄 3";'+(division===4?' FILES.push("france-division-4"); NAMES.FRA4="리그 루아얄 4";':'')+'\n function world(raw)']],
 'competitions.js':[['id.startsWith("ENG")?4:2','id.startsWith("ENG")?4:id.startsWith("FRA")?'+division+':2']],
 'world-season.js':[['(newNation?l.teams.map','(newNation||["FRA3","FRA4"].includes(l.id)&&!Object.hasOwn(c.worldMembership,l.id)?l.teams.map']],
 'game.js':[['"FRA2":"#c10416"','"FRA2":"#c10416","FRA3":"#254c85","FRA4":"#72512e"']]
 };
 for(const dir of ['game','data']){
  mkdirSync(join(out,dir));
  for(const f of readdirSync(join(root,dir))){
   if(dir==='data'&&/^france-division-[34]\.json$/.test(f))continue;
   const path=join(dir,f);
   if(dir!=='game'||!Object.hasOwn(patches,f)){link(path);continue;}
   let src=read(join(root,path),'utf8');
   for(const [a,b] of patches[f]){
    if(!src.includes(a))throw Error('Preview patch needs review '+f);
    src=src.replace(a,b);
   }
   write(join(out,path),src);
  }
 }
 write(join(out,'data/france-division-3.json'),JSON.stringify(build(3)));
 if(division===4)write(join(out,'data/france-division-4.json'),JSON.stringify(build(4)));
 return out;
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url))console.log(preview({division:process.argv.includes("--fra4")?4:3}));

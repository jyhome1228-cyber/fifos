import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {teams,league,rivalries} from '../staging/germany-division-4.mjs';
const root=new URL('../',import.meta.url),read=p=>fs.readFileSync(new URL(p,root));
const plan=teams[14],club=JSON.parse(read(plan.rosterPath));
const weights={GK:[.23,.20,.1,.27,.2],CB:[.12,.03,.13,.06,.39,.27],LB:[.24,.05,.2,.14,.25,.12],RB:[.24,.05,.2,.14,.25,.12],CDM:[.1,.05,.28,.1,.27,.2],CM:[.13,.12,.32,.22,.1,.11],CAM:[.15,.23,.27,.29,.02,.04],RW:[.3,.2,.13,.29,.03,.05],LW:[.3,.2,.13,.29,.03,.05],ST:[.21,.37,.07,.2,.02,.13],RM:[.27,.13,.25,.24,.05,.06],LM:[.27,.13,.25,.24,.05,.06]};
const styles=['crop','crew','left part','right part','textured','swept','flat top','curls','afro','waves','long','bun','ponytail','cornrows','braids','twists','locs','fringe','high curls','bob'];
test('GER4-O roster, player positions, ratings, appearance and release gate',()=>{
 assert.equal(league.enabled,false);assert.equal(league.ready,false);assert.equal(club.assetStatus.active,false);
 assert.equal(club.id,plan.id);assert.equal(club.name,plan.name);assert.equal(club.city,plan.city);
 assert.equal(club.primaryColor,plan.primaryColor);assert.equal(club.secondaryColor,plan.secondaryColor);
 assert.equal(club.kitPlan.branding,false);assert.equal(club.players.length,27);assert.equal(club.players.filter(p=>p.position==='GK').length,3);
 assert.equal(new Set(club.players.map(p=>p.name)).size,27);assert.equal(new Set(club.players.map(p=>p.shirtNumber)).size,27);
 assert.equal(club.startingXI.length,11);assert.equal(new Set(club.startingXI).size,11);assert.deepEqual(club.rivalries,rivalries.filter(r=>r.teamIds.includes(plan.id)));
 for(let i=0;i<27;i++){
   const p=club.players[i],s=plan.slots[i],a=p.appearance;
   assert.equal(p.id,s.id);assert.equal(p.position,s.position);assert.equal(p.portrait.sheet,s.sheet);
   assert.equal(p.portrait.column,s.column);assert.equal(p.portrait.row,s.row);assert.equal(p.portrait.index,i%9);
   assert.deepEqual(p.portrait.crop,{x:s.column*418,y:s.row*418,width:418,height:418});
   const b=new Date(p.birthDate),d=new Date('2026-12-23');assert.equal(d.getUTCFullYear()-b.getUTCFullYear()-(d.getUTCMonth()<b.getUTCMonth()||(d.getUTCMonth()===b.getUTCMonth()&&d.getUTCDate()<b.getUTCDate())?1:0),p.age);
   const vals=Object.values(p.stats);assert(vals.every(n=>Number.isInteger(n)&&n>=1&&n<=99));assert.equal(Math.round(vals.reduce((sum,n,j)=>sum+n*weights[p.position][j],0)),p.overall);
   assert.equal(a.haircut,p.haircut);assert.equal(a.hairStyle,styles[p.haircut]);assert.equal(typeof a.bald,'boolean');
   for(const rgb of [a.skinRgb,a.hairRgb])assert(rgb.length===3&&rgb.every(n=>Number.isInteger(n)&&n>=0&&n<=255));
   const sheet=club.portraitSheets[s.sheet-1];assert.equal(p.portrait.path,sheet.path);assert.equal(p.portrait.assetVersion,sheet.sha256.slice(0,12));
 }
 const starters=club.players.filter(p=>club.startingXI.includes(p.id)),bench=club.players.filter(p=>!club.startingXI.includes(p.id));assert.equal(starters.length,11);assert.equal(starters.filter(p=>p.position==='GK').length,1);const avg=a=>a.reduce((sum,p)=>sum+p.overall,0)/a.length;assert.equal(club.strength.rating,Math.round((.8*avg(starters)+.2*avg(bench))*10)/10);
});
test('GER4-O 3 portrait sheets and both original SVG marks',()=>{
 assert.equal(club.portraitSheets.length,3);
 for(const s of club.portraitSheets){const data=read(s.path);assert.equal(data.length,s.bytes);assert.equal(createHash('sha256').update(data).digest('hex'),s.sha256);
 assert.equal(data.toString('ascii',0,4),'RIFF');assert.equal(data.toString('ascii',8,16),'WEBPVP8X');
 assert(data[20]&0x10,'alpha flag missing');assert.equal(data.readUIntLE(24,3)+1,1254);assert.equal(data.readUIntLE(27,3)+1,1254);assert.equal(s.width,1254);assert.equal(s.height,1254);}
 for(const path of [club.crest.primaryPath,club.crest.reversePath]){const svg=read(path).toString('utf8');assert(svg.includes('viewBox="0 0 400 400"'));assert(svg.includes('Schussenturm Ravensburg'));}
});


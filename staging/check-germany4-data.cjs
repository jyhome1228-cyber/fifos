'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),sharp=require('sharp');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p)));
(async()=>{
 const all=[],sheetPaths=new Set,ids=new Set,globalNames=new Set,clubIds=new Set;let images=0;
 for(const c of 'ABCDEFGHIJKLMNOP'){
 const j=read('staging/ger4/GER4-'+c+'.json');
 assert.equal(j.id,'GER4-'+c);assert.equal(j.players.length,27);assert.equal(j.portraitSheets.length,3);assert.equal(j.assetStatus.active,false);assert.equal(j.players.filter(p=>p.position==='GK').length,3);
 assert.equal(new Set(j.players.map(p=>p.shirtNumber)).size,27);assert.ok(!clubIds.has(j.id));clubIds.add(j.id);
 for(const crest of [j.crest.primaryPath,j.crest.reversePath])assert(fs.existsSync(path.join(root,crest)),crest);
 for(let i=0;i<3;i++){
  const s=j.portraitSheets[i],b=fs.readFileSync(path.join(root,s.path));assert(!sheetPaths.has(s.path));sheetPaths.add(s.path);const m=await sharp(b).metadata();assert.equal(m.width,1254);assert.equal(m.height,1254);assert.equal(m.hasAlpha,true);assert.equal(b.length,s.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),s.sha256);images++;
  const raw=await sharp(b).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  for(let k=0;k<9;k++){
   const p=j.players[i*9+k];assert.equal(p.id,j.id+'-'+String(i*9+k+1).padStart(2,'0'));assert(!ids.has(p.id));ids.add(p.id);assert(!globalNames.has(p.name),p.name);globalNames.add(p.name);
   assert(p.name&&p.nameKo&&p.nationality&&p.position);assert(p.age>=17&&p.age<=40,p.id);assert(p.heightCm>=160&&p.heightCm<=205);assert(p.weightKg>=50&&p.weightKg<=115);
   const dob=new Date(p.birthDate),ref=new Date('2026-12-23');let age=ref.getUTCFullYear()-dob.getUTCFullYear()-(ref.getUTCMonth()<dob.getUTCMonth()||ref.getUTCMonth()===dob.getUTCMonth()&&ref.getUTCDate()<dob.getUTCDate()?1:0);assert.equal(age,p.age,p.id);
   assert(Number.isInteger(p.overall)&&p.overall>=1&&p.overall<=99);assert(Object.values(p.stats).every(v=>Number.isInteger(v)&&v>=1&&v<=99));
   assert.equal(p.portrait.path,s.path);assert.equal(p.portrait.index,k);assert.equal(p.portrait.sheet,i+1);assert.equal(p.portrait.assetVersion,s.sha256.slice(0,12));assert.deepEqual(p.portrait.crop,{x:k%3*418,y:(k/3|0)*418,width:418,height:418});
   assert.equal(p.haircut,p.appearance.haircut);assert(Number.isInteger(p.haircut)&&p.haircut>=0&&p.haircut<20,p.id);
   for(const rgb of [p.appearance.skinRgb,p.appearance.hairRgb])assert(rgb.length===3&&rgb.every(v=>Number.isInteger(v)&&v>=0&&v<=255),p.id);
   let opaque=0;const tx=k%3*418,ty=(k/3|0)*418;for(let y=0;y<418;y++)for(let x=0;x<418;x++){if(raw.data[((ty+y)*1254+tx+x)*4+3]>=180)opaque++;}
   assert(opaque>20000&&opaque<160000,p.id);all.push(p.id);
  }
 }
 }
 assert.equal(all.length,432);assert.equal(images,48);assert.equal(clubIds.size,16);
 require(path.join(root,'game/engine.js'));require(path.join(root,'game/competitions.js'));
 assert(!FIFOSCore.FILES.includes('germany-division-3'));assert(!FIFOSCore.FILES.includes('germany-division-4'));assert.equal(FIFOSCompetitions.leagueRules('GER2').relegation,0);assert(!fs.existsSync(path.join(root,'data/germany-division-3.json')));assert(!fs.existsSync(path.join(root,'data/germany-division-4.json')));
 console.log('PASS: 16 clubs, 432 unique players, IDs, birth dates, nationality, positions, shirt numbers, stats, appearance, 48 alpha sheets, crops, SHA-256, 32 crests, GER3/4 closed.');
})().catch(e=>{console.error(e);process.exitCode=1});


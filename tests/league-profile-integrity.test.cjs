"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const root=path.resolve(__dirname,".."),data=path.join(root,"data");
require("../data/player-profiles.js");
const P=globalThis.FORZAPlayerProfiles;
const leagues=["england-division-1","england-division-2","england-division-3","england-division-4","france-division-1","france-division-2","france-division-3","france-division-4","germany-division-1","germany-division-2","germany-division-3","germany-division-4","italy-division-1","italy-division-2","italy-division-3","italy-division-4","spain-division-1","spain-division-2"];
const norm=s=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
const names=new Map(),koNames=new Map(),slots=new Set(),assets=new Map(),assetHashes=new Map(),ids=new Set();
function unique(map,key,p,what){assert.ok(!map.has(key),what+": "+p.id+" and "+map.get(key));map.set(key,p.id);}
function identity(p){assert.match(p.name,/^[\p{L}\p{M}][\p{L}\p{M} .'’\-]+$/u,p.id);assert.match(p.nameKo,/^[가-힣][가-힣\s·.'’\-]+$/u,p.id);unique(names,norm(p.name),p,"Duplicate roman name");unique(koNames,norm(p.nameKo),p,"Duplicate Korean name");}
for(const p of require("../data/special-players.json").players)identity(p);
const manifest=require("../data/portrait-manifest.json").files,entries=new Map();
for(const a of manifest){assert.ok(!entries.has(a.path),"Duplicate manifest path: "+a.path);entries.set(a.path,a);}
const clips={...require("../data/portrait-clips.json").clips,...require("../data/portrait-clips-france-lower.json").clips,...require("../data/portrait-clips-italy-lower.json").clips,...require("../data/portrait-clips-germany-lower.json").clips},report={};
function assetInfo(q){
 if(assets.has(q.path))return assets.get(q.path);
 const meta=entries.get(q.path);assert.ok(meta,"Unregistered atlas: "+q.path);
 const b=fs.readFileSync(path.join(root,q.path)),sha256=crypto.createHash("sha256").update(b).digest("hex");
 assert.equal(b.toString("ascii",0,4),"RIFF",q.path);assert.equal(b.toString("ascii",8,12),"WEBP",q.path);assert.equal(b.readUInt32LE(4)+8,b.length,q.path);assert.equal(b.toString("ascii",12,16),"VP8X",q.path);
 assert.ok(b[20]&0x10,"No alpha channel: "+q.path);assert.equal(meta.sha256,sha256,q.path);assert.equal(meta.bytes,b.length,q.path);
 assert.ok(!assetHashes.has(sha256),"Same atlas bytes linked to different teams: "+q.path+" / "+assetHashes.get(sha256));assetHashes.set(sha256,q.path);
 const info={path:q.path,width:b.readUIntLE(24,3)+1,height:b.readUIntLE(27,3)+1,sha256,bytes:b.length};assets.set(q.path,info);return info;
}
let count=0,clubs=0;
for(const file of leagues){
 const {league,teams}=require("../data/"+file+".json");let n=0;
 for(const team of teams){
  if(!team.players.length)continue;clubs++;
  assert.ok(Array.isArray(team.portraitSheets)&&team.portraitSheets.length===Math.ceil(team.players.length/9),team.id+" portrait sheets");
  const teamAssets=new Map(team.portraitSheets.map(a=>[a.path,a]));
  for(const p of team.players){
   count++;n++;assert.ok(!ids.has(p.id),"Duplicate ID "+p.id);ids.add(p.id);identity(p);
   assert.ok(typeof p.nationality==="string"&&p.nationality.trim()===p.nationality&&p.nationality,"Source nationality missing "+p.id);assert.notEqual(P.nationalityLabel(p.nationality),p.nationality,"Unknown nationality "+p.id);
   assert.ok(Number.isInteger(p.age)&&p.age>=17&&p.age<=45,"Invalid age "+p.id);
   const expanded=P.enrich(p,league.id,league.ageReferenceDate);assert.equal(expanded.age,p.age,p.id);assert.equal(P.ageAt(expanded.birthDate,league.ageReferenceDate),p.age,p.id);
   if(p.birthDate)assert.equal(expanded.birthDate,p.birthDate,p.id);
   const q=p.portrait,ordinal=Number(p.id.split("-").at(-1))-1,sheet=Math.floor(ordinal/9)+1,index=ordinal%9;
   const leagueFolder=league.id==="ENG1"?"":league.id.toLowerCase()+"/",expectedPath="public/assets/players/"+leagueFolder+team.code+"-"+String(sheet).padStart(2,"0")+".webp";
   assert.equal(q.path,expectedPath,"Club/atlas association "+p.id);
   assert.equal(q.sheet,sheet,p.id);assert.equal(q.index,index,p.id);assert.equal(q.column,index%3,p.id);assert.equal(q.row,Math.floor(index/3),p.id);
   assert.ok(!slots.has(q.path+"|"+q.index),"Duplicate portrait "+p.id);slots.add(q.path+"|"+q.index);
   const a=assetInfo(q),m=teamAssets.get(q.path);assert.ok(m,"No club-level atlas record "+p.id);
   for(const k of ["path","sha256","bytes","width","height"])assert.equal(m[k],a[k],p.id+" "+k);
   assert.equal(q.sheetWidth,a.width,p.id);assert.equal(q.sheetHeight,a.height,p.id);
   assert.equal(a.width%3,0,p.id);assert.equal(a.height%3,0,p.id);
   const w=a.width/3,h=a.height/3;assert.deepEqual(q.crop,{x:q.column*w,y:q.row*h,width:w,height:h},p.id);
   if(q.assetVersion)assert.ok(a.sha256.startsWith(q.assetVersion),"Stale portrait asset version "+p.id);
   const poly=clips[p.id];assert.ok(Array.isArray(poly)&&poly.length>=6&&poly.length%2===0,"Missing polygon "+p.id);
   poly.forEach((v,i)=>assert.ok(Number.isFinite(v)&&v>=0&&v<=(i%2?h:w),"Invalid clip "+p.id));
  }
 }
 report[league.id]=n;
}
const hanzo=require("../data/france-division-1.json").teams.flatMap(t=>t.players).find(p=>p.id==="FRA1-B-09");assert.equal(hanzo.nameKo,"한조 하루토");assert.equal(hanzo.name,"Haruto Hanzo");assert.equal(hanzo.nationality,"Japan");
const moreau=require("../data/england-division-1.json").teams.flatMap(t=>t.players).find(p=>p.id==="ENG1-N-18");assert.equal(moreau.age,34);assert.equal(moreau.nationality,"France");
const beckett=require("../data/england-division-1.json").teams.flatMap(t=>t.players).find(p=>p.id==="ENG1-H-09");assert.equal(beckett.name,"Oliver Beckett");assert.equal(beckett.nameKo,"올리버 베킷");assert.equal(beckett.nationality,"England");assert.equal(beckett.overall,86);assert.equal(beckett.portrait.index,8);
assert.ok(count>=2781&&assets.size*9===count);
console.log("PASS: "+count+" regular profiles, "+clubs+" clubs, "+assets.size+" content-verified atlases, all registered standard league files and 148 special names; exact ID/club/slot/clip mapping",report);

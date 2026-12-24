"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
require("../data/stadium-assets.js");
const {catalog,assignments,resolve}=globalThis.FORZAStadiums;
const leagues=["england-division-1","england-division-2","england-division-3","england-division-4","germany-division-1","germany-division-2","france-division-1","france-division-2","italy-division-1","italy-division-2","spain-division-1","spain-division-2"];
const clubs=leagues.flatMap(l=>require("../data/"+l+".json").teams);
assert.equal(Object.keys(catalog).length,40);
assert.deepEqual(Object.keys(assignments).sort(),clubs.map(t=>t.id).sort());
for(const club of clubs){
 const before=JSON.stringify(club.stadium),record=resolve(club),cap=club.stadium.capacity;
 assert.ok(record,club.id);
 assert.equal(record.tier,cap<10000?"small":cap<22500?"medium":cap<45000?"large":"elite",club.id);
 assert.equal(JSON.stringify(club.stadium),before);
}
for(const [id,record] of Object.entries(catalog)){
 const buf=fs.readFileSync(path.join(__dirname,"..",record.image));
 assert.equal(buf.toString("ascii",0,4),"RIFF",id);
 assert.equal(buf.toString("ascii",8,12),"WEBP",id);
 // The pack uses lossy VP8 WebP with exact 1920x1280 dimensions.
 assert.equal(buf.toString("ascii",12,16),"VP8 ",id);
 assert.equal(buf.readUInt16LE(26)&0x3fff,1920,id);
 assert.equal(buf.readUInt16LE(28)&0x3fff,1280,id);
}
assert.equal(resolve({id:"unknown"}),null);
console.log("Stadium catalogue: "+clubs.length+" clubs, 40 images, "+new Set(Object.values(assignments)).size+" assigned styles.");

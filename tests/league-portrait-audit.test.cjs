"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
global.window=global;
require("../portrait-boundaries.js");
require("../player-cards.js");
const files=fs.readdirSync(path.join(__dirname,"../data"));
const audit={clips:{},offsetY:{}};
for(const name of files.filter(n=>/^portrait-clips.*\.json$/.test(n))){
 const data=require("../data/"+name);
 Object.assign(audit.clips,data.clips);
 Object.assign(audit.offsetY,data.offsetY);
}
const ids=new Set(),slots=new Set(),base="https://forzaeleven.com/";
let leagues=0,korean=0,japanese=0;
for(const name of files.filter(n=>/-division-\d+\.json$/.test(n))){
 leagues++;
 for(const team of require("../data/"+name).teams)for(const player of team.players){
  const {id,portrait}=player;
  const f=FIFOSPlayerCards.portraitFrame(portrait,id,base,audit);
  assert.ok(f&&!ids.has(id),id);
  ids.add(id);
  const src=new URL(f.url).pathname.slice(1);
  assert.ok(fs.existsSync(path.join(__dirname,"..",src)),id);
  assert.ok(f.cropX>=0&&f.cropY>=0&&f.cropX+f.width<=f.sheetW&&f.cropY+f.height<=f.sheetH,id);
  assert.equal(f.width,f.height,id);
  const slot=[src,f.cropX,f.cropY].join("|");
  assert.ok(!slots.has(slot),id+" duplicates "+slot);
  slots.add(slot);
  if(player.nationality==="South Korea")korean++;
  if(src.includes("/korea-"))assert.equal(player.nationality,"South Korea",id);
  if(src.includes("/japan-")){assert.equal(player.nationality,"Japan",id);japanese++;assert.match(f.guard,/clip-path:polygon/,id);}
  if(FEPortraitBoundaries[id]||src.includes("/korea-"))assert.match(f.guard,/clip-path:polygon/,id);
  assert.doesNotMatch(f.guard,/NaN|undefined|Infinity/,id);
 }
}
assert.ok(leagues>=17&&ids.size>=8118&&korean>=43);
assert.equal(japanese,9);
console.log({japanese,leagues,players:ids.size,slots:slots.size,korean});

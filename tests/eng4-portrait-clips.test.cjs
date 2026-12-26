"use strict";
const assert=require("node:assert/strict");
const {league,teams}=require("../data/england-division-4.json");
const audit=require("../data/portrait-clips.json");
const manifest=new Map(require("../data/portrait-manifest.json").files.map(f=>[f.path,f]));
require("../player-cards.js");
const render=globalThis.FIFOSPlayerCards.portraitCss;
// These seven portraits trim a neighbouring player. The remaining rectangles
// are full-cell placeholders whose shared edges need the renderer's seam mask.
const trims={
 "ENG4-A-22":[0,401],"ENG4-B-02":[17,418],"ENG4-B-20":[17,418],
 "ENG4-C-02":[17,418],"ENG4-C-06":[9,418],"ENG4-C-08":[8,418],"ENG4-C-20":[17,418]
};
const base="https://example.test/fifos/";
assert.equal(teams.length,league.teamCount);
let count=0,clipped=0;
for(const team of teams){
 assert.equal(team.players.length,league.playersPerTeam,team.id);
 for(const p of team.players){
  const q=p.portrait,c=q.crop,poly=audit.clips[p.id];
  assert.ok(manifest.has(q.path),p.id+" missing atlas");
  assert.ok(Array.isArray(poly)&&poly.length>=6&&poly.length%2===0,p.id+" missing clip");
  // Polygon coordinates are relative to the cropped 418px cell, NEVER the atlas.
  assert.ok(poly.every((v,i)=>Number.isFinite(v)&&v>=0&&v<=(i%2?c.height:c.width)),p.id+" clip outside cell");
  const trim=trims[p.id],[left,right]=trim||[0,418];
  assert.deepEqual(poly,[left,0,right,0,right,418,left,418],p.id+" wrong portrait bounds");
  const css=render(q,p.id,base,audit);
  assert.ok(css.includes("background-image:url(")&&css.includes(base+q.path+"?v="+manifest.get(q.path).sha256.slice(0,12)),p.id+" wrong atlas");
  assert.ok(css.includes("background-size:300% 300%")&&css.includes(`background-position:${q.column*50}% ${q.row*50}%`),p.id+" wrong cell");
  if(trim){
   const polygon=css.match(/clip-path:polygon\(([^)]+)\)/);
   assert.ok(polygon,p.id+" renderer rejected clip");
   const points=polygon[1].split(",").flatMap(pair=>{
    assert.match(pair.trim(),/^[\d.]+%\s+[\d.]+%$/,p.id+" invalid percentage coordinates");
    return pair.trim().split(/\s+/).map(v=>Math.round(parseFloat(v)*418/100));
   });
   assert.deepEqual(points,poly,p.id+" rendered clip does not match audit");
   clipped++;
  }else{
   assert.doesNotMatch(css,/clip-path:/,p.id+" full-cell placeholder clipped");
   assert.equal(css,render(q,p.id,base),p.id+" placeholder changed the default mask");
  }
  // B/G hair reaches the row boundary. O-17 has a verified clear top.
  const closeHair=team.id==="ENG4-G"||(team.id==="ENG4-B"&&q.sheet<=2);
  function seam(edge,shared,width,fade){
   const on=shared&&!trim;
   assert.ok(css.includes(`--seam-${edge}:${on?width:0}%`),p.id+" "+edge+" seam");
   assert.ok(css.includes(`--seam-${edge}-fade:${on?fade:0}%`),p.id+" "+edge+" fade");
  }
  seam("top",q.row>0&&p.id!=="ENG4-O-17",closeHair?0.5:3,closeHair?1.25:4.5);
  seam("bottom",q.row<2,3,4.5);
  seam("left",q.column>0,7,9);
  seam("right",q.column<2,7,9);
  count++;
 }
}
assert.equal(count,league.plannedPlayerCount);
assert.equal(clipped,Object.keys(trims).length);
console.log("PASS: "+count+" ENG4 portraits, "+clipped+" audited trims, "+(count-clipped)+" seam-protected cells.");

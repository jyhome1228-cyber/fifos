"use strict";
const assert=require("node:assert/strict");
const {league,teams}=require("../data/england-division-4.json");
const audit=require("../data/portrait-clips.json");
const manifest=new Map(require("../data/portrait-manifest.json").files.map(f=>[f.path,f]));
require("../player-cards.js");
const render=globalThis.FIFOSPlayerCards.portraitCss;
assert.equal(teams.length,league.teamCount);
let count=0;
for(const team of teams){
 assert.equal(team.players.length,league.playersPerTeam,team.id);
 for(const p of team.players){
  const q=p.portrait,c=q.crop,poly=audit.clips[p.id];
  assert.ok(manifest.has(q.path),p.id+" missing atlas");
  assert.ok(Array.isArray(poly)&&poly.length>=6&&poly.length%2===0,p.id+" missing clip");
  // Polygon coordinates are relative to the cropped 418px cell, NEVER the atlas.
  assert.ok(poly.every((v,i)=>Number.isFinite(v)&&v>=0&&v<=(i%2?c.height:c.width)),p.id+" clip outside cell");
  const css=render(q,p.id,"https://example.test/",audit);
  assert.ok(css.includes("clip-path:polygon("),p.id+" renderer rejected clip");
  assert.ok(css.includes("--seam-top:0%")&&css.includes("--seam-left:0%")&&css.includes("--seam-right:0%")&&css.includes("--seam-bottom:0%"),p.id+" unexpected fallback seam");
  assert.ok(css.includes("background-image:url(")&&css.includes(q.path),p.id+" atlas URL missing");
  count++;
 }
}
assert.equal(count,league.plannedPlayerCount);
console.log("PASS: "+count+" ENG4 portraits use valid local coordinates and the real card renderer accepts every clip.");

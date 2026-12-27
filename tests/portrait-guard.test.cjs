"use strict";
const assert=require("node:assert/strict");
require("../game/portrait-identity.js");
require("../player-cards.js");
const {portraitFrame,portraitCss,art}=FIFOSPlayerCards;
const base="https://example.test/fifos/";
const q={path:"public/assets/players/example.webp",sheetWidth:1254,sheetHeight:1254,row:2,column:1,crop:{x:418,y:836,width:418,height:418}};
const full=[0,0,418,0,418,418,0,418];
const placeholder={clips:{"ENG4-G-08":full}};
const f=portraitFrame(q,"ENG4-G-08",base,placeholder);
assert.equal(f.x,50);assert.equal(f.y,100);
assert(!f.guard.includes("clip-path"));
assert(f.guard.includes("--seam-left:7%"));assert(f.guard.includes("--seam-right:7%"));
assert(f.guard.includes("--seam-bottom:0%"));
assert.equal(f.guard,portraitFrame(q,"unknown",base).guard);
const silhouette={clips:{test:[100,10,150,20,210,100,345,418,70,418]},offsetY:{test:-12}};
const traced=portraitFrame(q,"test",base,silhouette);
assert(traced.guard.includes("clip-path:polygon("));assert(traced.guard.includes("--seam-right:0%"));assert.equal(traced.cropY,824);
const isolated=portraitFrame({...q,sheetWidth:418,sheetHeight:418,row:0,column:0,crop:{x:0,y:0,width:418,height:418}},"unknown",base);
assert(isolated.guard.includes("--seam-left:0%"));assert(isolated.guard.includes("--seam-right:0%"));
assert.equal(portraitFrame({path:"../outside.webp"},"unknown",base),null);
const css=portraitCss(q,"ENG4-G-08",base,placeholder);assert(css.includes("background-size:300% 300%"));assert(css.includes("--seam-right:7%"));
for(const mini of [true,false])assert(art({id:"ENG4-G-08",portrait:q,name:"Amari Winstell",position:"ST",overall:72},null,base,{mini,audit:placeholder}).includes("--seam-right:7%"));
console.log("PASS: full-cell placeholder guard, known portrait, real silhouette offset, isolated images, mini/full cards");

// Known shared atlas with actual clear alpha crown; do not fade away
// the hair, and do not reuse a hint when the artwork version changes.
const source=require("../data/england-division-3.json").teams[0].players;
let safe=0,compared=0;
for(const p of source){
 const q=p.portrait;
 const hint=FEPortraitIdentity.get(q.path,q.column,q.row,q.assetVersion);
 if(q.row===0||!hint?.headroom)continue;
 const frame=portraitFrame(q,p.id,base),old=portraitFrame({...q,assetVersion:"000000000000"},p.id,base);
 assert.ok(old.guard.includes("--seam-top:3%"));
 assert.ok(frame.guard.includes(hint.headroom===2?"--seam-top:0%":"--seam-top:0.5%"));
 assert.equal(frame.cropX,old.cropX);assert.equal(frame.cropY,old.cropY);
 assert.equal(frame.width,old.width);assert.equal(frame.height,old.height);
 safe++;compared++;
}
assert.ok(safe>0&&compared>0);
console.log("PASS",safe,"real card crown hints retain original image crops; mismatch falls back");

"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
require("../player-cards.js");
require("../game/player-packs.js");
require("../game/legend-catalog.js");
const R=require("../game/star-challenger-roster.js"),P=FIFOSPlayerPacks,C=FIFOSLegendCatalog,F=FIFOSPlayerCards;
const raw=require("../data/star-challenger-league.json"),legends=P.validate(require("../data/special-players.json")),stars=R.cardPool(raw),all=P.catalog(legends,[],stars),base=new URL("https://example.test/");
test("418 unique collectible players in seven series; no AI cards or duplicate source IDs",()=>{
 const ai=R.materialize(raw).flatMap(t=>t.players),m=C.model([...all,...ai,stars[0]],new Map());
 assert.equal(m.total,418);
 assert.equal(m.counts["star-challenger"],270);
 assert.equal(m.total-m.counts["star-challenger"],148);
 assert.equal(m.clubs.length,15);
 const pages=Array.from({length:m.pages},(_,page)=>C.model(all,new Map(),{page}).players).flat();
 assert.equal(new Set(pages.map(p=>p.id)).size,418);
 assert(pages.every(p=>!p.aiOnly&&!p.id.startsWith("AI-")));
 assert(stars.every(p=>p.overall>=88&&p.overall<=98));
});
test("all fifteen club filters, name search, ownership and page clamping",()=>{
 const [p,q,r]=stars,status=C.ownership([{playerId:p.id,state:"storage"},{playerId:r.id,state:"sold"}],[{id:q.id}],[]);
 for(const club of raw.teams){
  const m=C.model(all,status,{series:"star-challenger",club:club.id,page:99});
  assert.equal(m.totalResults,18);assert.equal(m.page,0);assert(m.players.every(p=>p.sourceClubId===club.id));
 }
 assert.equal(C.model(all,status,{series:"star-challenger",ownedOnly:true}).totalResults,2);
 assert.equal(C.model(all,status,{series:"star-challenger",query:p.sourceClubName}).totalResults,18);
 assert.equal(C.model(all,status,{series:"all",club:p.sourceClubId}).totalResults,418);
 assert.equal(C.model(all,status,{query:p.name}).totalResults,1);
 const html=C.view(all,status,base,{series:"star-challenger",club:p.sourceClubId});
 assert.match(html,/148명/);assert.match(html,/270명/);assert.match(html,/data-legend-club/);
 assert.match(html,/data-edition="challenger"/);assert.match(html,/스타 챌린저 소속 구단/);
 assert.match(C.profile(p,status.get(p.id),base),/소속 구단/);assert(C.profile(p,status.get(p.id),base).includes(p.sourceClubName));
});
test("all premium card faces, grades, OVR, edition marks and compact variants",()=>{
 for(const p of all){
  const kind=p.collection==="star-challenger"?"challenger":"legend",markup=P.playerCard(p,base),path="collector-"+p.collection+".svg";
  assert(markup.includes('data-edition="'+kind+'"'));assert(markup.includes(path));assert(require('node:fs').existsSync(require('node:path').join(__dirname,'../public/assets/brand/competitions/',path)));
  assert(markup.includes(p.face.path));assert(markup.includes(p.nameKo));assert(markup.includes('<strong>'+p.overall+'</strong>'));
  assert.match(markup,/card-rating|card-position/);assert.equal(F.edition(p),kind);
  assert.doesNotMatch(F.art(p,null,base,{mini:true,portraitHtml:P.face(p,base)}),/data-edition|card-edition-mark|card-frame/);
 }
 const basePlayer={...stars[0],collection:"base80",id:"PACK-TEST"};
 assert.equal(F.edition(basePlayer),"");
 assert.doesNotMatch(P.playerCard(basePlayer,base),/data-edition|card-edition-mark/);
});

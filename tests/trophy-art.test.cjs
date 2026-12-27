"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const crypto=require("node:crypto");

const src=fs.readFileSync(require.resolve("../game/game.js"),"utf8");
function section(start,end){
 const a=src.indexOf(start),b=src.indexOf(end,a);
 assert.ok(a>=0&&b>a,start);
 return src.slice(a,b);
}
const ctx={base:"https://game.test/",URL,esc:String,logo:(_,cls)=>'<img class="'+cls+'">',rawClub:()=>({nameKo:"그레이브리지 시티"}),
 byClub:()=>({players:[]}),clubColor:()=>"#172943",goalVerdict:()=>"",stadiumPhoto:()=>'<img src="club-stadium.webp" loading="lazy">'};
vm.runInNewContext(section("const LEAGUE_COLORS=","function leagueLogo(")+
 section("function competitionTrophy(","function victoryStage(")+
 section("function seasonPodium(","function seasonCeremony("),ctx);

test("six national and European cups use distinct transparent standalone WebP artwork",()=>{
 const ids=["ENG-CUP","GER-CUP","FRA-CUP","ITA-CUP","CEC","CONF"];
 const forms=new Set();
 for(const id of ids){
  const webp=fs.readFileSync(path.join(__dirname,"../public/assets/brand/trophies",id+"-3D.webp"));
  assert.equal(webp.toString("ascii",0,4),"RIFF");
  assert.equal(webp.toString("ascii",8,12),"WEBP");
  assert.equal(webp.toString("ascii",12,16),"VP8X");
  assert.ok(webp[20]&0x10,"alpha channel");
  assert.equal(webp.readUIntLE(24,3)+1,768);
  assert.equal(webp.readUIntLE(27,3)+1,960);
  assert.ok(webp.length<250000,"optimized artwork");
  forms.add(crypto.createHash("sha256").update(webp).digest("hex"));
  assert.ok(ctx.competitionTrophy(id,"test").includes("/trophies/"+id+"-3D.webp?v=cup3d1"));
 }
 assert.equal(forms.size,ids.length);
 assert.equal(ctx.competitionTrophy("OUTSIDE","test"),"");
});

test("cup artwork is wired into domestic and European competition views and the cabinet",()=>{
 const domestic=section("function cupBoard(","function seasonCalendar(");
 const preview=section("function cupsPanel(","function europePanel(");
 const europe=section("function europePanel(","function savedLineup(");
 const cabinet=section("function honourHall(","function leagueCabinet(");
 assert.ok(domestic.includes('competitionTrophy(c.code+"-CUP","cup-display-trophy")'));
 assert.ok(preview.includes('competitionTrophy(c.id,"cup-display-trophy")'));
 assert.ok(europe.includes('competitionTrophy(meta.id,"cup-display-trophy")'));
 assert.ok(cabinet.includes('competitionTrophy(key,"cup-cabinet-art")'));
 const css=fs.readFileSync(path.join(__dirname,"../game/cup-trophy-art.css"),"utf8");
 assert.match(css,/object-fit:contain/);
 assert.match(css,/@media\(max-width:680px\)/);
});

test("all ten active divisions have independent transparent championship trophies, not shared cup art",()=>{
 const ids=["ENG1","ENG2","ENG3","ENG4","GER1","GER2","FRA1","FRA2","ITA1","ITA2"];
 const hashes=new Set();
 for(const id of [...ids,"ENG-CUP","GER-CUP","FRA-CUP","ITA-CUP","CEC","CONF","LEGENDARY","STAR-CHALLENGER"]){
  const webp=fs.readFileSync(path.join(__dirname,"../public/assets/brand/trophies",id+"-3D.webp"));
  assert.equal(webp.toString("ascii",12,16),"VP8X");
  assert.ok(webp[20]&0x10,"alpha channel");
  assert.ok(webp.length<250000,"optimized artwork");
  hashes.add(crypto.createHash("sha256").update(webp).digest("hex"));
  if(ids.includes(id)){
   assert.equal(webp.readUIntLE(24,3)+1,768);
   assert.equal(webp.readUIntLE(27,3)+1,960);
   assert.match(ctx.competitionTrophy(id,"test"),new RegExp("/trophies/"+id+"-3D\\.webp\\?v=league3d1"));
  }
 }
 assert.equal(hashes.size,18);
 assert.equal(ctx.competitionTrophy("ESP1","test"),"");
 assert.match(section("function leagueCabinet(","function worldSeasonPanel("),/competitionTrophy\(id,"league-cabinet-art"\)/);
 assert.match(section("function worldSeasonPanel(","function rankPanel("),/competitionTrophy\(id,"league-display-trophy"\)/);
 assert.match(section("function rankPanel(","function diaryDates("),/competitionTrophy\(l.id,"league-display-trophy"\)/);
});

test("league podium uses its division-specific trophy only when the managed team wins",()=>{
 const own={id:"G",rank:1,points:64,w:18,d:10,l:10,gf:63,ga:37};
 for(const league of ["ENG1","ENG2","ENG3","ENG4","FRA1","FRA2","GER1","GER2","ITA1","ITA2"]){
  const html=ctx.seasonPodium(league,own,null,{});
  assert.ok(html.includes("/trophies/"+league+"-3D.webp?v=league3d1"));
  assert.match(html,/CHAMPIONS/);
  assert.match(html,/data-won="true"/);
  assert.match(html,/class="champion-scene champion-cinema"/);
  assert.match(html,/class="champion-ground"[^>]+championship-night\.webp[^>]+loading="eager"/);
  assert.match(html,/class="champion-emblem"/);
  assert.match(html,/<h3>그레이브리지 시티<\/h3>/);
  assert.match(html,/<strong>리그 우승<\/strong>/);
  assert.equal((html.match(/class="champion-trophy"/g)||[]).length,1);
  assert.doesNotMatch(html,/club-stadium|undefined/);
  for(const [label,value] of [["승점",64],["승",18],["무",10],["패",10]]){
   assert.ok(html.includes('<dt>'+label+'</dt><dd>'+value+'</dd>'));
  }
  assert.equal(html.match(/승점/g)?.length,1);
  assert.match(html,/63득점.*37실점/);
  const runnerUp=ctx.seasonPodium(league,{...own,rank:2},null,{});
  assert.doesNotMatch(runnerUp,/CHAMPIONS|trophies|리그 우승|champion-cinema|championship-night/);
  assert.match(runnerUp,/data-won="false"/);
  assert.match(runnerUp,/class="season-emblem"/);
  assert.match(runnerUp,/club-stadium\.webp" loading="eager"/);
  assert.match(runnerUp,/리그 2위/);
 }
 assert.doesNotMatch(ctx.seasonPodium("ENG1",null,null,{}),/trophies|undefined/);
});
